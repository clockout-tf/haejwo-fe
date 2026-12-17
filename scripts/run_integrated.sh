#!/usr/bin/env sh
# 두 저장소의 test Compose만 실행한다. 실제 외부 서비스/기존 볼륨 삭제 없음.
set -eu
cd "$(dirname "$0")/.."
front="$PWD"
back="${HAEJWO_BACKEND_DIR:-../backend}"
back="$(cd "$back" && pwd)"
command -v docker >/dev/null || { echo 'Docker Engine 및 Compose가 필요합니다.' >&2; exit 1; }
export HAEJWO_NETWORK="${HAEJWO_NETWORK:-haejwo-local-integration}"
export FRONTEND_PORT="${FRONTEND_PORT:-3000}"
export OPERATOR_FRONTEND_PORT="${OPERATOR_FRONTEND_PORT:-3150}"
export OPERATOR_ORIGIN="http://localhost:$OPERATOR_FRONTEND_PORT"
export PORT="${BACKEND_PORT:-8000}"
export ORIGIN="http://localhost:$FRONTEND_PORT"
export BACKEND_URL="http://haejwo-api:8000"
backend_project="${HAEJWO_BACKEND_PROJECT:-haejwo-local}"
frontend_project="${HAEJWO_FRONTEND_PROJECT:-haejwo-web-local}"
(cd "$back" && sh scripts/resolve_dependencies.sh)
(cd "$front/apps/user" && sh scripts/resolve_dependencies.sh)
(cd "$front/apps/operator" && sh scripts/resolve_dependencies.sh)
docker network inspect "$HAEJWO_NETWORK" >/dev/null 2>&1 || docker network create "$HAEJWO_NETWORK" >/dev/null
(cd "$back" && docker compose -p "$backend_project" up --build -d --wait)
(cd "$front" && docker compose -p "$frontend_project" up --build -d --wait)
curl -fsS "$ORIGIN/api/v1/health"
curl -fsS "$OPERATOR_ORIGIN/api/v1/health"
printf '\n로컬 테스트 앱: %s\n가상 계정 메뉴로 로그인하세요.\n' "$ORIGIN"
