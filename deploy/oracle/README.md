# Oracle Cloud 배포 기록

멘토님 서버(`hyunssoo.asuscomm.com`)가 내려간 뒤, Oracle Cloud 인스턴스에 처음부터 재구축한 절차.
`deploy/server-init.sh`는 **PostgreSQL·Mattermost·JDK가 이미 설치된 환경**을 전제로 쓰여 있어
깨끗한 서버에서는 그대로 실행되지 않는다. 그 차이를 메운 기록이다.

> 이 폴더의 설정 파일은 실제 서버에 적용된 내용의 사본이다.
> 서버를 손으로 고쳤다면 이쪽도 같이 갱신할 것.

## 인스턴스

| | |
|---|---|
| 셰이프 | `VM.Standard.E3.Flex` 1 OCPU / 8GB (x86) |
| OS | Ubuntu 24.04 |
| 리전 | ap-tokyo-1 / AD-1 |
| VCN | 10.0.0.0/16, 서브넷 10.0.0.0/24 (퍼블릭) |
| 열린 포트 | 22, 8080 (VCN 보안 목록 + iptables 양쪽) |

> Always Free인 `VM.Standard.A1.Flex`(ARM)는 용량 부족으로 생성 불가했다.
> x86으로 간 덕에 Mattermost(amd64 전용) 이미지가 에뮬레이션 없이 돈다.

## 구조

```
인터넷 :8080
   ↓ VCN 보안 목록
   ↓ iptables
Nginx :8080
   ├ /academy/ → /opt/academy/frontend   (React 빌드)
   └ /api/     → localhost:8081
                   ↓
            Spring Boot :8081  (systemd academy.service)
                   ├→ PostgreSQL :5432   academy DB
                   └→ Mattermost :8065   Docker, 인증 전담
```

외부에 열린 포트는 8080 하나. 8081·5432·8065는 내부 통신만 한다.

## 구축 절차

### 1. 패키지

```bash
sudo apt-get update
sudo apt-get install -y openjdk-21-jdk-headless nginx postgresql postgresql-contrib git docker.io
```

`server-init.sh`는 `openjdk-21-jre-headless`를 깔지만, 서버에서 `./mvnw package`로 빌드하므로
컴파일러가 있는 **JDK**가 필요하다.

Node는 배포판 기본(18)이 `react-router@7`의 요구(`>=20`)에 못 미친다:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
```

### 2. PostgreSQL

`server-init.sh`에는 설치 단계가 없다(기존 환경에 이미 있다고 가정).

```bash
sudo -u postgres psql -c "CREATE USER academy WITH PASSWORD '<password>';"
sudo -u postgres psql -c "CREATE DATABASE academy OWNER academy;"

PGPASSWORD=<password> psql -h localhost -U academy -d academy \
  -f backend/src/main/resources/db_migration.sql
```

테이블 14개가 생성된다.

### 3. 빌드

```bash
cd frontend && npm install && npm run build
cd ../backend && ./mvnw package -DskipTests
```

`npm ci`는 `package-lock.json`이 `package.json`과 어긋나 있어 실패한다.

### 4. 배치

```bash
sudo mkdir -p /opt/academy/frontend /opt/academy/uploads/videos
sudo cp backend/target/academy-platform-backend-0.0.1-SNAPSHOT.jar /opt/academy/app.jar
sudo cp -r frontend/build/* /opt/academy/frontend/
sudo chown -R ubuntu:ubuntu /opt/academy
```

### 5. 환경변수

`env.example`을 참고해 `/etc/academy/env`를 만든다.

```bash
sudo mkdir -p /etc/academy        # 원본 스크립트에 이 줄이 없어 tee가 실패한다
sudo chmod 600 /etc/academy/env
```

### 6. systemd

```bash
sudo cp deploy/oracle/academy.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now academy
curl -s http://localhost:8081/actuator/health     # {"status":"UP"}
```

`deploy.sh`는 systemd를 등록해놓고 실제로는 `nohup java -jar &`로 띄운다.
그러면 프로세스가 죽어도 되살아나지 않고 재부팅 시에도 올라오지 않는다.

### 7. Nginx

```bash
sudo cp deploy/oracle/nginx-academy.conf /etc/nginx/sites-available/academy
sudo ln -sf /etc/nginx/sites-available/academy /etc/nginx/sites-enabled/academy
sudo nginx -t && sudo systemctl reload nginx
```

### 8. 방화벽 (2겹)

**iptables** — Oracle Ubuntu 이미지는 INPUT 체인 끝에 REJECT가 있다.
`-A`(뒤에 추가)로는 그 REJECT에 먼저 걸리므로 `-I`로 앞에 끼워야 한다.

```bash
sudo iptables -L INPUT -n --line-numbers         # REJECT 줄 번호 확인
sudo iptables -I INPUT <번호> -p tcp --dport 8080 -m state --state NEW -j ACCEPT
sudo netfilter-persistent save                   # 안 하면 재부팅 시 소멸
```

**VCN 보안 목록** — 콘솔에서 수신 규칙 추가:
소스 `0.0.0.0/0`, TCP, 대상 포트 `8080`.

### 9. Mattermost

로그인 시 비밀번호 검증을 Mattermost에 위임하므로 없으면 **아무도 로그인할 수 없다**
(`users` 테이블에 비밀번호 컬럼이 없다).

```bash
sudo -u postgres psql -c "CREATE USER mmuser WITH PASSWORD '<password>';"
sudo -u postgres psql -c "CREATE DATABASE mattermost OWNER mmuser;"

sudo docker run -d --name mattermost \
  --network host --restart unless-stopped \
  -e MM_SQLSETTINGS_DRIVERNAME=postgres \
  -e "MM_SQLSETTINGS_DATASOURCE=postgres://mmuser:<password>@127.0.0.1:5432/mattermost?sslmode=disable" \
  -e MM_SERVICESETTINGS_ENABLELOCALMODE=true \
  -e MM_EMAILSETTINGS_REQUIREEMAILVERIFICATION=false \
  -v mattermost-config:/mattermost/config \
  -v mattermost-data:/mattermost/data \
  mattermost/mattermost-team-edition:12.1.0
```

계정은 `mmctl` 로컬 모드로 만든다. 8065를 외부에 열 필요가 없다.
**이메일이 `application.yml`의 `academy.auth.users[].email`과 정확히 일치해야 한다** —
로그인 후 사용자 조회가 이메일 기준이다.

```bash
sudo docker exec mattermost mmctl --local user create \
  --email <email> --username <id> --password '<8자 이상>' --system-admin
```

## 재배포

```bash
cd ~/Academy_Platform && git pull
cd backend && ./mvnw package -DskipTests -q
sudo cp target/academy-platform-backend-0.0.1-SNAPSHOT.jar /opt/academy/app.jar
sudo systemctl restart academy
```

프론트엔드를 고쳤으면:

```bash
cd frontend && npm run build && sudo cp -r build/* /opt/academy/frontend/
```

## 로그

```bash
sudo journalctl -u academy -f
sudo docker logs --tail 50 mattermost
sudo tail -f /var/log/nginx/error.log
```

## 남은 과제

- **HTTPS 없음** — 도메인이 없어 인증서를 붙이지 못한다. 전부 평문 HTTP
- **DB 백업 없음** — `pg_dump` 스케줄이 없다
- **단일 서버** — 인스턴스가 죽으면 서비스 전체가 멈춘다
- **Mattermost 의존** — 인증 서버가 죽으면 로그인 불가 (단일 장애점)
- **트라이얼 크레딧** 소진 시 인스턴스 회수
