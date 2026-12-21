# 해줘 Frontend

Next.js 업무 애플리케이션을 한 저장소에서 개발합니다. 앱별 코드, API 계약, 의존성, 설정, 테스트와 Docker 빌드 컨텍스트는 `apps/user/`와 `apps/operator/`에 분리되어 있습니다. 각 앱은 자신의 디렉터리만 복사해 설치·검사·빌드할 수 있습니다.

| 앱 | 책임 | 기본 주소 |
|---|---|---|
| `apps/user/` | 일반 사용자와 회사·팀 관리자 화면 | `http://localhost:3000` |
| `apps/operator/` | 내부 서비스 운영자 콘솔 | `http://localhost:3151` |

저장소 루트에는 두 앱을 연결하는 Compose 구성과 통합 E2E 준비 스크립트가 있습니다. 한 앱에서 다른 앱의 소스 경로를 import하지 않습니다.

## 로컬 실행

Node `26.13.1`과 npm `12.2.3`을 사용합니다. 앱마다 의존성을 별도로 설치합니다.

```sh
cd apps/user
npm ci
npm run dev
```

운영자 콘솔은 별도 터미널에서 실행합니다.

```sh
cd apps/operator
npm ci
npm run dev -- --port 3151
```

백엔드와 게이트웨이를 포함한 통합 개발 환경은 저장소 루트에서 실행합니다.

```sh
sh scripts/run_integrated.sh
```

이 구성은 가상 데이터와 테스트 어댑터를 사용합니다. 실제 외부 계정이나 자격증명은 넣지 마세요.

## 검사와 테스트

각 앱 디렉터리에서 독립적으로 실행합니다.

```sh
npm run verify:deps
npm run check
npm run typecheck
npm run test
npm run build
npm run start
```

저장소 루트의 `node scripts/verify-app-isolation.mjs`는 앱 간 상대 경로 import, 생성 계약, Docker 컨텍스트 경계를 검사합니다. 통합 브라우저 시험은 격리된 백엔드 자원을 사용합니다.

```sh
sh scripts/run_isolated_e2e.sh --isolated
sh scripts/run_isolated_e2e.sh --isolated --user-core
sh scripts/run_isolated_e2e.sh --isolated --operator-same-browser
sh scripts/run_isolated_e2e.sh --isolated --template-registration
sh scripts/run_isolated_e2e.sh --isolated --company-copy
```

보고서 편집 E2E는 양식과 실제 입력이 준비된 격리 DB에서 `apps/user/` 안에서 실행합니다. `E2E_REPORT_FLOW_TEMPLATE_ID`와 `E2E_REPORT_FLOW_INPUT` 및 해당 양식의 기준일·기간·자료 역할을 지정해야 합니다.

공석 읽기 전용 E2E는 공개 flow 양식과 DOCX 양식이 등록된 격리 DB에서 저장소 루트의 `node scripts/run_ops_e2e.mjs --company-vacancy-only`로 실행합니다. 녹음 E2E는 로컬 Chromium과 가상 마이크가 필요합니다. E2E 러너는 격리 ID와 기존 개발 스택을 구분하고 테스트 계정을 정리합니다.

## Mock API

백엔드 없이 사용자 화면을 개발하려면 `apps/user/`에서 실행합니다.

```sh
npm run dev:mock
```

`apps/user/mock/fixtures/<operationId>.json`에 응답의 `data` 값을 둡니다. 응답 계약이 없는 API는 성공을 흉내 내지 않고 `501 MOCK_NOT_IMPLEMENTED`를 반환합니다. 이 서버는 개발 전용이며 E2E 백엔드를 대신하지 않습니다.

## API 계약 생성

회원과 운영자 계약은 각각 앱 안에서 관리하며 생성 파일은 직접 수정하지 않습니다.

```sh
(cd apps/user && npm run api:generate)
(cd apps/operator && npm run api:generate)
```

두 앱은 같은 [BE OpenAPI 원본](https://github.com/clockout-tf/haejwo-be/blob/dev/docs/openapi.yaml)을 읽습니다. FE 루트 기준 경로는 `../backend/docs/openapi.yaml`입니다. Python 3과 PyYAML이 필요합니다. 두 앱의 `scripts/openapi-source.json`에 고정한 SHA-256이 원본과 일치해야 합니다. 운영자 앱은 등록된 작업만 생성합니다.

생성 결과는 각 앱의 `src/shared/api/generated/`에 저장됩니다. 다음 명령으로 두 앱을 검사합니다.

```sh
(cd apps/user && npm run api:check)
(cd apps/operator && npm run api:check)
```

## Docker 및 운영 배포

`compose.yaml`과 `compose.production.yaml`은 각각 `apps/user/`와 `apps/operator/`를 독립 Docker 빌드 컨텍스트로 사용합니다. 운영자 이미지는 내부 운영 게이트웨이와 별도 네트워크에서 실행하며 회원 게이트웨이는 운영 경로를 제공하지 않습니다.

회원 앱의 S3 정적 파일은 `apps/user/`에서 생성합니다.

```sh
cd apps/user
SUPPORT_EMAIL=haejwo.help@gmail.com npm run build:static
```

정적 export에서는 테스트 로그인이 비활성화됩니다. CloudFront에서 회원 페이지를 해당 `index.html`에 연결하고 `/api/v1/*`는 같은 출처의 FastAPI로 전달해야 합니다. HTTPS 인그레스, HSTS, 요청 제한, OAuth 자격증명과 배포·롤백 설정은 운영 환경에서 별도로 검증합니다.
