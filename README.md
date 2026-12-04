# Academy Platform

학원의 출결·과제·영상 강의·오프라인 수업을 한곳에서 관리하는 웹 플랫폼입니다.
학생·강사·관리자 역할이 나뉘어 있고, 로그인은 Mattermost 계정으로 합니다.

대학 졸업작품(캡스톤)으로 팀 개발했고, 2026년 11월부터는 한 명이 유지·배포하고 있습니다.

## 주요 기능

| 역할 | 기능 |
|---|---|
| 학생 | 출석 체크, 월별 출석 달력, 과제 확인·제출·피드백 확인, 영상 강의 시청(시청 기록 저장), 오프라인 수업 신청, 기기 변경 요청 |
| 강사 | 출석 시간 예약·열기·닫기, 출석 기록 조회, 과제 등록·채점, 영상 업로드·관리, 학생별 시청 기록 조회, 오프라인 수업 등록, 담당 학생 조회, 기기 변경 승인·거절 |
| 관리자 | 사용자 등록·수정·삭제, 가입용 초대 코드 발급 |

## 기술 스택

| | |
|---|---|
| 백엔드 | Spring Boot 3.4.4 · Java 21 · Maven · JPA · Spring Security · JWT |
| 프론트엔드 | React 19 (Create React App) |
| DB | PostgreSQL |
| 인증 | Mattermost (비밀번호 검증 위임) |
| 배포 | Oracle Cloud · Nginx · systemd |

## 구조

```
브라우저
  -> Nginx :8080
       /academy/ -> React 빌드 파일
       /api/     -> Spring Boot :8081
                      -> PostgreSQL :5432   (academy DB, 14개 테이블)
                      -> Mattermost :8065   (로그인 비밀번호 검증)
```

**로그인 흐름:** 백엔드가 Mattermost에 아이디·비밀번호를 보내 검증하고,
Mattermost가 돌려준 email로 우리 DB의 사용자를 찾아 역할을 정한 뒤 JWT를 발급합니다.
`users` 테이블에는 비밀번호가 없으므로 **Mattermost가 없으면 로그인할 수 없습니다.**

## 폴더 구성

| 경로 | 내용 |
|---|---|
| `backend/` | Spring Boot 백엔드 |
| `frontend/` | React 프론트엔드 |
| `deploy/local/` | 로컬 개발용 Docker 구성 (PostgreSQL + Mattermost) |
| `deploy/oracle/` | Oracle Cloud 배포 절차와 서버 설정 파일 사본 |
| `deploy/*.sh` | 이전 멘토 서버용 스크립트 (새 서버에는 그대로 쓸 수 없음) |
| `docs/` | 서버 이전 기록, 초기 이식 계획 |
| `sql/` | 초기 스키마 설계안 (실제로 쓰지 않음) |

실제 DB 스키마는 `backend/src/main/resources/db_migration.sql`입니다.
JPA가 테이블을 만들지 않으므로(`ddl-auto: none`) 엔티티를 바꾸면 이 파일도 같이 고쳐야 합니다.

## 로컬 실행

Docker, JDK 21, Node.js가 필요합니다.

**1. PostgreSQL과 Mattermost 띄우기**

```bash
docker compose -f deploy/local/docker-compose.yml up -d
```

PostgreSQL은 호스트의 **5433** 포트로 열립니다(5432가 이미 쓰이는 환경을 피하려고).

**2. 테이블 만들기** (처음 한 번)

```bash
docker exec -i academy-postgres psql -U academy -d academy < backend/src/main/resources/db_migration.sql
```

**3. Mattermost 계정 만들기**

로그인하려면 `backend/src/main/resources/application.yml`의 `academy.auth.users`에 있는
사용자와 **email이 정확히 같은** Mattermost 계정이 있어야 합니다.

```bash
docker exec academy-mattermost mmctl --local user create \
  --email <application.yml의 email> --username <아이디> --password '<8자 이상>'
```

**4. 백엔드 실행** (http://localhost:8081)

```bash
cd backend && DB_URL=jdbc:postgresql://localhost:5433/academy ./mvnw spring-boot:run
```

`DB_URL`을 빼면 기본값 5432로 접속하다 실패합니다.
처음 실행하면 `application.yml`의 사용자가 DB에 자동으로 등록됩니다.

**5. 프론트엔드 실행** (http://localhost:3000)

```bash
cd frontend && npm install && npm start
```

API 주소 기본값은 `http://localhost:8081/api`입니다.

## 배포

서버 구축과 재배포 절차는 [`deploy/oracle/README.md`](deploy/oracle/README.md)에 있습니다.
멘토 서버에서 Oracle Cloud로 옮기면서 무엇이 바뀌었는지는 [`docs/server-migration.md`](docs/server-migration.md)에 정리했습니다.

## 알려진 한계

- **HTTPS 없음:** 도메인이 없어 인증서를 붙이지 못했습니다. 모든 통신이 평문 HTTP입니다.
- **DB 백업 없음:** 정기 백업이 설정돼 있지 않습니다.
- **단일 서버:** 서버 1대가 멈추면 서비스 전체가 멈춥니다. Mattermost가 멈춰도 로그인이 안 됩니다.
- **DB 제약 누락:** 과제 제출·출석 기록에 중복을 막는 UNIQUE 제약이 없습니다.
- **강사 계정 없음:** 기본 사용자 목록에 강사가 없어 과목이 만들어지지 않고, 학생 수강 목록이 비어 있습니다.
- **테스트 코드 없음**

자세한 내용은 [`CLAUDE.md`](CLAUDE.md)의 "알려진 문제"에 있습니다.

## 라이선스

[MIT](LICENSE)
