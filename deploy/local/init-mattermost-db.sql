-- postgres 컨테이너 최초 기동 시 1회 실행 (docker-entrypoint-initdb.d)
-- Mattermost 전용 DB/계정. 앱 DB(academy)와 분리한다.
CREATE USER mmuser WITH PASSWORD 'mmuser';
CREATE DATABASE mattermost OWNER mmuser;
