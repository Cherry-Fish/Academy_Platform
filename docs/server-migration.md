# 서버 이전 기록 — 멘토 서버 → Oracle Cloud

2026-11-30. 멘토님 서버(`hyunssoo.asuscomm.com`)가 내려가면서 프로젝트가 어디서도 돌지 않게 되어,
Oracle Cloud 인스턴스에 처음부터 재구축했다.

구축 절차는 [`deploy/oracle/README.md`](../deploy/oracle/README.md).
이 문서는 **무엇이 구조적으로 달라졌고 그래서 무엇이 바뀌었는지**를 남긴다.

> 멘토 서버 내부는 직접 본 적이 없다. 아래 "이전" 항목 중 일부는
> `server-init.sh`, `deploy.sh`, `application.yml`에 남은 흔적에서 역추론한 것이며 그렇게 표시했다.

## 한 줄

> **"이미 돌아가던 환경에 올리기"** → **"아무것도 없는 상태에서 전부 세우기"**

바뀐 건 서버 성능이 아니라 **통제하고 설명할 수 있는 범위**다.

## 구조

```
[ 멘토 서버 ]                      [ Oracle Cloud ]

   인터넷                             인터넷
     |                                 |
 가정용 회선                        사업자망
     |                                 |
+------------+                  +-------------+
| ASUS 공유기 | <- DDNS          | VCN 보안목록 | <- 직접 정의
| 포트포워딩   |    (유동 IP 대응) +------+------+
+-----+------+                  +------v------+
      |                         |  iptables   | <- 직접 정의
      |                         +------+------+
+-----v--------------+          +------v--------------+
| 집 PC (상시 가동)    |          | 클라우드 VM          |
|                    |          | E3.Flex 1C/8GB      |
| PostgreSQL (기설치) |          | PostgreSQL 16 (설치) |
| Mattermost (기설치) |          | Mattermost (Docker) |
| JDK (기존재/추정)   |          | JDK 21 (설치)       |
| Nginx :8080        |          | Nginx :8080         |
| nohup java -jar &  |          | systemd academy     |
+--------------------+          +---------------------+

hyunssoo.asuscomm.com:8080       <서버IP>:8080/academy/
```

## 항목별

| | 멘토 서버 | Oracle Cloud |
|---|---|---|
| 위치 | 집 (가정 회선) | 도쿄 데이터센터 |
| 주소 | DDNS 도메인 | 생 IP |
| 공인 IP | 유동 (추정) | 고정 |
| 네트워크 | 공유기 포트포워딩 | VCN·서브넷·IGW·라우트 테이블 직접 구성 |
| 방화벽 | 공유기 NAT 1겹 | VCN 보안 목록 + iptables 2겹 |
| PostgreSQL | 기설치 EDB판 | apt로 직접 설치 |
| Mattermost | 기설치 | Docker 컨테이너 (버전 고정) |
| Java | JDK 기존재 (추정) | JDK 21 직접 설치 |
| 프로세스 관리 | `nohup java -jar &` | systemd |
| 설정 | 도메인 하드코딩 | 환경변수 주입 |
| 가동 조건 | 집 PC·전원·인터넷 | 무관 |

### 추론 근거

- **PostgreSQL** — `server-init.sh`에 `# EDB PostgreSQL이 이미 실행 중이라 가정` 주석이 있고 설치 단계가 없음
- **JDK** — 스크립트는 `jre`만 설치하는데 `deploy.sh`는 `./mvnw package`로 빌드함. JRE로는 불가능
- **디렉터리** — `mkdir` 없이 `tee /etc/academy/env`. 이미 존재했다는 뜻
- **공유기** — `asuscomm.com`은 ASUS 공유기의 DDNS 서비스

## 좋아진 것

**1. 블랙박스가 사라졌다**

이전에는 PostgreSQL도 Mattermost도 Java도 "이미 거기 있던 것"이었다.
재구축하면서 `server-init.sh`의 전제 네 가지가 전부 드러났다(설치 단계 누락, JRE/JDK 불일치,
`mkdir` 누락, systemd 등록 후 nohup 사용). 그냥 돌아가는 환경이었다면 몰랐을 것들.

**2. 프로세스가 관리된다**

`nohup`은 띄워놓고 끝이다. 죽으면 그걸로 끝, 재부팅하면 꺼진 채다.
systemd는 비정상 종료 시 5초 후 재시작하고 부팅 시 PostgreSQL 다음에 자동으로 올라온다.

**3. 설정과 코드가 분리됐다**

```yaml
# 전
api-url: http://hyunssoo.asuscomm.com:8065/api/v4
# 후
api-url: ${MATTERMOST_API_URL:http://localhost:8065/api/v4}
```

서버 주소가 코드에 박혀 있어 서버가 바뀌면 코드를 고쳐야 했다.
실제로 서버가 바뀌어서 겪은 문제이고, 그래서 고쳤다.

**4. 가동 조건이 분리됐다**

집 PC가 꺼지거나 인터넷이 끊기면 서비스가 죽던 구조에서 벗어났다.
멘토 서버가 내려가 프로젝트가 통째로 죽은 것이 정확히 이 문제였다.

**5. 의존 서비스가 격리됐다**

Mattermost가 컨테이너 안에 있어 버전이 고정되고(12.1.0), 지우면 흔적 없이 사라진다.
Apple Silicon에서는 amd64 에뮬레이션이 필요했지만 서버가 x86이라 네이티브로 돈다.

## 나빠진 것

**1. 도메인을 잃었다**

`hyunssoo.asuscomm.com` → 생 IP. 후퇴다.
IP가 바뀌면 모든 링크가 죽고, 인증서를 붙일 수 없어 **HTTPS가 불가능**하다.

**2. 데이터를 가져오지 못했다**

멘토 서버가 이미 죽은 뒤라 기존 DB를 덤프할 수 없었다. 빈 스키마에서 다시 시작했다.
운영 데이터 이관은 경험하지 못한 영역이다.

**3. 수명이 있다**

트라이얼 크레딧으로 도는 인스턴스라 크레딧이 끝나면 회수된다.
집 서버는 전기만 들어오면 계속 돌았다.

## 안 바뀐 것

- HTTPS 없음 (양쪽 다 평문 HTTP)
- DB 백업 없음
- 서버 1대 — 죽으면 서비스 전체 정지
- Mattermost 의존 — 인증 서버가 죽으면 로그인 불가 (단일 장애점)
