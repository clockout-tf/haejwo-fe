#!/usr/bin/env sh
# New test resources only. Never reuses or removes existing dev/prod volumes.
set -eu
cd "$(dirname "$0")/.."
[ "${1:-}" = --isolated ] || { echo '실행하려면 --isolated를 명시하세요.' >&2; exit 2; }
case "${2:-}" in
  '') suite_mode=standard ;;
  --user-core) suite_mode=user-core ;;
  --operator-same-browser) suite_mode=operator-same-browser ;;
  --template-registration) suite_mode=registration ;;
  --company-copy) suite_mode=company-copy ;;
  *) echo '지원 옵션은 --user-core, --operator-same-browser, --template-registration, --company-copy입니다.' >&2; exit 2 ;;
esac
command -v docker >/dev/null || { echo 'Docker Engine 및 Compose 필요' >&2; exit 1; }
command -v node >/dev/null || { echo 'Node 26.13.1 필요' >&2; exit 1; }
[ "$(node -p 'process.versions.node')" = 26.13.1 ] && [ "$(npm --version)" = 12.2.3 ] || { echo 'Node 26.13.1 / npm 12.2.3 필요' >&2; exit 1; }
run="haejwo-e2e-$(node -e 'process.stdout.write(require("node:crypto").randomBytes(8).toString("hex"))')"
export HAEJWO_E2E_RUN_ID="$run"
export HAEJWO_NETWORK="$run"
export HAEJWO_BACKEND_PROJECT="$run-api"
export HAEJWO_FRONTEND_PROJECT="$run-web"
export FRONTEND_PORT="${E2E_FRONTEND_PORT:-3100}"
export OPERATOR_FRONTEND_PORT="${E2E_OPERATOR_FRONTEND_PORT:-3150}"
export E2E_OPERATOR_BASE_URL="http://localhost:$OPERATOR_FRONTEND_PORT"
export BACKEND_PORT="${E2E_BACKEND_PORT:-8100}"
export E2E_BASE_URL="http://localhost:$FRONTEND_PORT"
export E2E_ALLOW_MUTATIONS=1
export INSTALL_DEFAULT_CATALOG_IN_TEST=true
export E2E_FIXTURE_DIR="$PWD/.e2e"
export HAEJWO_BACKEND_DIR="$(cd "${HAEJWO_BACKEND_DIR:-../backend}" && pwd)"
# Integration tests may inspect only this fresh backend stack.
export E2E_BACKEND_PROJECT="$HAEJWO_BACKEND_PROJECT"
export E2E_BACKEND_COMPOSE_FILE="$HAEJWO_BACKEND_DIR/compose.yaml"
# Port collisions must fail before creating fixture data.
node --input-type=module - "$FRONTEND_PORT" "$BACKEND_PORT" "$OPERATOR_FRONTEND_PORT" <<'JS'
import net from 'node:net';
const ports=process.argv.slice(2).map(Number);
if (ports.length!==3||new Set(ports).size!==ports.length||ports.some(p=>!Number.isInteger(p)||p<1024||p>65535)) process.exit(2);
for (const port of ports) await new Promise((resolve,reject)=>{const s=net.createServer();s.on('error',reject);s.listen(port,'127.0.0.1',()=>s.close(resolve));});
JS
# Random run names are necessary but not sufficient: refuse any existing resource.
for project in "$HAEJWO_BACKEND_PROJECT" "$HAEJWO_FRONTEND_PROJECT"; do
  [ -z "$(docker ps -aq --filter "label=com.docker.compose.project=$project")" ] || exit 2
  [ -z "$(docker volume ls -q --filter "label=com.docker.compose.project=$project")" ] || exit 2
done
if docker network inspect "$HAEJWO_NETWORK" >/dev/null 2>&1; then exit 2; fi
mkdir -p .e2e
printf '%s\n' "격리 실행: $run (자동 삭제 없음)" "테스트 종료 후 docker compose -p $HAEJWO_BACKEND_PROJECT stop / docker compose -p $HAEJWO_FRONTEND_PROJECT stop"
sh scripts/run_integrated.sh
(cd apps/user && node scripts/verify-dependencies.mjs --locked && npm ci --include=dev --no-audit --no-fund)
(cd apps/operator && node scripts/verify-dependencies.mjs --locked && npm ci --include=dev --no-audit --no-fund)
# Browser installation is an explicit prerequisite, not silently mocked.
case "$suite_mode" in
  standard)
    node scripts/prepare-e2e.mjs --run
    node scripts/run_ops_e2e.mjs
    ;;
  user-core)
    node scripts/prepare-e2e.mjs --run-core
    node scripts/run_ops_e2e.mjs --session-independence-only
    node scripts/run_ops_e2e.mjs
    ;;
  operator-same-browser)
    node scripts/prepare-e2e.mjs
    node scripts/run_ops_e2e.mjs --same-browser-session-only
    ;;
  registration)
    node scripts/prepare-e2e.mjs --run-template-registration
    ;;
  company-copy)
    node scripts/prepare-e2e.mjs
    node scripts/run_ops_e2e.mjs --company-copy-only
    ;;
esac
