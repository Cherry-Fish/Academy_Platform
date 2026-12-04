# Academy Platform

학원 관리 플랫폼. 대학 졸업작품(캡스톤)으로 팀 개발했고, 2026-11 이후 혼자 유지·배포하고 있다.

## 스택

| | |
|---|---|
| 백엔드 | Spring Boot 3.4.4 / Java 21 / Maven / JPA / Spring Security / JWT (jjwt 0.12.5) |
| 프론트 | React 19 + react-scripts 5 (CRA) |
| DB | PostgreSQL |
| 인증 | Mattermost (비밀번호 검증 위임) |
| 배포 | Nginx + systemd, Oracle Cloud |

## 구조

```
브라우저
  -> Nginx :8080
       /academy/ -> /opt/academy/frontend  (React 빌드)
       /api/     -> localhost:8081
  -> Spring Boot :8081  (systemd academy.service)
       -> PostgreSQL :5432   academy DB, 14 테이블
       -> Mattermost :8065   Docker, 비밀번호 검증만
```

외부에 열린 포트는 8080 하나. 8081·5432·8065는 내부 통신만 한다.

- 배포 절차: `deploy/oracle/README.md`
- 서버 이전 기록: `docs/server-migration.md`
- 로컬 개발: `deploy/local/docker-compose.yml` (PostgreSQL + Mattermost)

## 꼭 알아야 할 것

### 인증은 Mattermost에 위임돼 있다

`users` 테이블에 **비밀번호 컬럼이 없다.** 로그인은 `AuthController`가
Mattermost `/api/v4/users/login`을 먼저 호출해 검증하고, 성공 시 반환된 **email**로
우리 DB에서 사용자를 찾는다(`UserDirectoryService.resolveProfile`).

→ **Mattermost가 없으면 아무도 로그인할 수 없다.** 로컬 개발에도 반드시 띄워야 한다.
→ 비밀번호 정책(최소 8자 등)은 Mattermost가 강제한다. 우리 코드에 없다.

### email이 모든 연결의 키다

```
Mattermost 계정 (username / password / email)
      | 로그인 성공 시 email 반환
      v
PostgreSQL users 테이블   <- findByEmail
      ^
      | DataSeeder가 email 기준으로 생성
application.yml  academy.auth.users
```

**`application.yml`의 email을 바꾸면 DataSeeder가 새 사용자로 보고 행을 중복 생성한다.**
계정을 바꿀 일이 있으면 username만 바꿀 것.

### 스키마는 수동 관리다

`ddl-auto: none`. JPA가 테이블을 만들지 않는다.
실제 스키마는 `backend/src/main/resources/db_migration.sql` (14개 테이블).
`sql/001_init_schema.sql`은 **사용되지 않는 설계 초안**이다. 혼동 주의.

엔티티를 바꾸면 `db_migration.sql`도 같이 고쳐야 한다.

## 알려진 문제

### 1. DB 제약 누락 (가장 중요)

설계안(`sql/001_init_schema.sql`)에 있던 UNIQUE 제약과 인덱스가
실제 스키마(`db_migration.sql`)로 옮겨오면서 빠졌다. 인덱스는 0개다.

- `assignment_submissions`에 `UNIQUE (assignment_id, student_user_id)`가 없다
  → 중복 행이 생겨 `Optional` 조회에서 `NonUniqueResultException` 발생 (커밋 `b24b16c`)
  → 당시 `LIMIT 1` 쿼리로 증상만 막았고 **제약 마이그레이션은 실행되지 않았다**
- `attendance_records`에도 UNIQUE가 없다
  `AttendanceService`가 같은 check-then-act 패턴으로 조회 후 저장한다 → **경쟁 조건 잠복**

고친다면 중복 행 정리 후 UNIQUE 제약 추가가 정석이다.

### 2. teacher 역할 계정이 없다

`DataSeeder`는 `role: teacher`인 사용자에 대해서만 과목(course)을 만든다.
`application.yml`에는 admin 1명 + student 3명뿐이라 **과목이 생성되지 않고 수강 목록이 빈다.**

### 3. 미머지 브랜치 5개

`fix/offline-class-backend`에 팀원이 스키마 레벨 수정(UNIQUE, CHECK, ON DELETE CASCADE)을
해둔 것이 main에 머지되지 않았다.

### 4. 테스트 코드가 없다

`src/test`에 소스가 없다. `-DskipTests`는 사실상 무의미하다.

### 5. 배포 스크립트의 전제

`deploy/server-init.sh`는 PostgreSQL·JDK·`/etc/academy` 디렉터리가 이미 있는 환경을 전제한다.
`deploy/deploy.sh`는 systemd 서비스를 등록해놓고 `nohup java -jar &`로 띄운다.
새 서버에 올릴 때는 `deploy/oracle/README.md`를 따를 것.

## 작업 규칙

- 커밋 메시지는 한국어, `feat:` / `fix:` / `chore:` 접두사
- **비밀값을 커밋하지 말 것.** `/etc/academy/env`는 저장소에 없고 `deploy/oracle/env.example`로 구조만 남겼다
  - 참고: `deploy/server-init.sh`에 DB 비밀번호가 평문으로 남아 있다(2026-05 커밋). 교체 대상
- 프론트 빌드는 `.env.production`의 `PUBLIC_URL=/academy`에 의존한다. Nginx가 `/academy/`로 서빙해야 맞는다
- `npm ci`를 쓰려면 `package-lock.json`이 동기화돼 있어야 한다

## 자주 쓰는 명령

```bash
# 로컬
# compose는 PostgreSQL을 호스트 5433으로 띄운다 (yml 기본값은 5432). DB_URL을 빼면 접속 실패
docker compose -f deploy/local/docker-compose.yml up -d
cd backend && DB_URL=jdbc:postgresql://localhost:5433/academy ./mvnw spring-boot:run
cd frontend && npm start

# 배포 (서버에서)
git pull
cd backend && ./mvnw package -DskipTests -q
sudo cp target/academy-platform-backend-0.0.1-SNAPSHOT.jar /opt/academy/app.jar
sudo systemctl restart academy
sudo journalctl -u academy -f
```
