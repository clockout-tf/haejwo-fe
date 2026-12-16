# 해줘 프런트엔드

Next.js 기반 업무·보고서 웹 애플리케이션입니다. 백엔드 API와 같은 출처로 연결해 사용합니다.

## 로컬 실행

Docker Engine과 Docker Compose가 필요합니다. 백엔드를 같은 상위 디렉터리의 `backend`에 배치한 뒤:

```sh
sh scripts/run_integrated.sh
```

브라우저에서 `http://localhost:3000`을 엽니다. 기본 통합 구성은 가상 데이터와 테스트 어댑터를 사용합니다. 실제 외부 계정이나 자격증명은 넣지 마세요.

호스트 개발은 Node 26.13.1과 npm 12.2.3을 사용합니다. `npm ci`, `npm run dev`, `npm run check`, `npm run typecheck`, `npm run test`, `npm run build`를 사용할 수 있습니다. `npm run test`는 `tests/*.test.ts` 단위·계약 테스트(Vitest)만 실행합니다. 브라우저 E2E는 `sh scripts/run_isolated_e2e.sh --isolated`로 별도 테스트 자원을 사용합니다.

추가 제품 시나리오는 격리된 테스트 자원으로 별도 실행합니다.

- `sh scripts/run_isolated_e2e.sh --isolated --template-registration`은 실제 개인 양식 등록과 계산 비율 검증을 실행합니다.
- `sh scripts/run_isolated_e2e.sh --isolated --company-copy`는 테스트 운영자에게 임시 권한을 부여하고 새 회사·가상 관리자·개인 원본을 준비해 사본 등록을 확인합니다. 준비된 격리 스택과 fixture의 경우 `node scripts/run_ops_e2e.mjs --company-copy-only`로 해당 단계만 실행합니다. 같은 실행 ID의 `.e2e` 결과 경로와 운영 포트를 사용합니다.
- 보고서 편집 시험은 등록 양식과 실제 입력을 갖춘 격리 DB에서 `E2E_REPORT_EDITOR=1 npm run test:e2e -- tests/e2e/report-editor.spec.ts`로 실행합니다. `E2E_REPORT_FLOW_TEMPLATE_ID`, `E2E_REPORT_FLOW_INPUT`과 양식에 해당하는 기준일·기간·자료 역할을 지정합니다.
- 공석 읽기 전용 시험은 공개 flow 양식과 기존 DOCX 양식이 등록된 격리 DB에서 `node scripts/run_ops_e2e.mjs --company-vacancy-only`로 실행합니다. 새 가상 계정과 회사 자료를 준비하고, 실제 Worker 보고서에 명시 열람권을 부여한 뒤 이 시험의 마지막 관리자만 탈퇴시킵니다.

녹음 E2E(`recording-*.spec.ts`)는 Playwright가 직접 실행한 로컬 Chromium에서만 동작합니다. 가상 마이크는 Chromium 실행 인자(`--use-fake-device-for-media-stream`)로 켜고, 브라우저 종료 복구 검증은 로컬 Chromium 프로세스와 영속 프로필을 직접 재시작하기 때문입니다. `PW_TEST_CONNECT_WS_ENDPOINT`로 원격 브라우저에 연결하면 이 테스트들은 사유와 함께 건너뜁니다. 녹음·예약 회차 테스트는 만든 업무와 녹음을 실패 시에도 정리해 공유 작성자 계정의 활성 업무 슬롯을 비웁니다. PC 저장 E2E는 별도 기기·경로를 가진 수동 및 자동 대조 fixture를 사용하고, 실제 파일 해시와 서버 상태를 확인합니다.

## Mock API로 화면 개발 (백엔드 없이)

```sh
npm run dev:mock
```

`http://localhost:3000`을 엽니다. `/api/v1` 요청은 Mock API가 응답하고, 화면은 `next dev`(포트 3001)가 제공합니다. 개발 전용이며 실제 백엔드 검증을 대신하지 않습니다.

- 응답 데이터는 `mock/fixtures/<operationId>.json`(응답의 `data` 값)입니다. 새 응답을 추가하면 `npm run test`가 계약의 응답 스키마로 검사합니다.
- 응답이 준비되지 않은 API는 성공을 흉내 내지 않고 `501 MOCK_NOT_IMPLEMENTED` 오류를 돌려줍니다. 저장·전송 같은 변경 동작은 실제 백엔드로 확인하세요.
- 개인 실험용 응답은 `mock/local.json`(`{ "<operationId>": data }`)에 두면 우선 적용되며 커밋되지 않습니다.
- 모든 Mock 응답에는 `x-haejwo-mock: 1` 헤더가 붙고, E2E 준비 스크립트는 이 헤더가 있는 서버를 거부합니다. E2E는 실제 FastAPI로만 실행합니다.
- 포트는 `PORT`(기본 3000), `NEXT_PORT`(기본 3001)로 바꿀 수 있습니다.

## API 계약 생성

`src/shared/api/generated/`의 `contract.ts`와 `types.ts`는 [haejwo-docs `openapi.yaml`](https://github.com/clockout-tf/haejwo-docs/blob/main/openapi.yaml)에서 생성하며 직접 고치지 않습니다. 생성 도구는 Python 3.14와 PyYAML 6.0.3(기술 스택 B36)을 사용합니다.

haejwo-docs 저장소를 이 저장소 옆(`../haejwo-docs`)에 받은 경우의 예입니다.

```sh
python3 scripts/generate_api_contract.py ../haejwo-docs/openapi.yaml          # 생성 파일 갱신
python3 scripts/generate_api_contract.py ../haejwo-docs/openapi.yaml --check  # 저장소 파일이 생성 결과와 같은지 확인(다르면 종료 코드 1)
```

현재 계약은 OpenAPI v1.14.0에서 생성했습니다. `scripts/openapi-source.json`은 원본이 커밋되기 전까지 `WORKTREE@<sha256>`와 파일 바이트의 SHA-256을 기록합니다. 원본을 갱신할 때는 실제 `shasum -a 256 <openapi.yaml>` 결과로 두 값을 함께 바꾸고, 버전이 같아도 내용이 다르면 생성 검사가 실패합니다. 같은 생성 명령에 `--operator`를 붙이면 사내 운영 앱용 계약을 생성하거나 검사할 수 있습니다. 회원용 계약에는 운영 작업과 운영 전용 스키마가 들어가지 않습니다.

`contract.ts`는 `src/shared/api/contract-types.ts`의 `Contract` 타입을 붙여 출력하므로, 계약에 타입에 없는 키가 생기면 `npm run typecheck`가 실패합니다.

## 운영 배포

`compose.production.yaml`은 운영용 프런트엔드와 게이트웨이를 실행합니다. 테스트 구성과 별도의 이미지 태그로 빌드하여 `NEXT_PUBLIC_LOCAL_TEST_LOGIN=false`가 포함되도록 하고, 백엔드와 같은 외부 Docker 네트워크를 지정하세요. 게이트웨이는 로컬 호스트에만 바인딩됩니다. 별도 인그레스에서 HTTPS 종료, 공개 도메인, HSTS 및 요청 크기 제한을 구성해야 합니다.

기본 `compose.yaml`과 테스트 로그인은 로컬 검증 전용입니다. 운영 서비스의 외부 저장소, OAuth 및 인그레스는 배포 환경에서 별도로 준비하고 검증해야 합니다.

운영 게이트웨이는 HTTPS가 인그레스에서 종료되는 구성에 맞춰 `EXTERNAL_PROTO=https`를 백엔드에 전달합니다. 게이트웨이는 로컬 주소에만 바인딩하고, 외부 접속은 HTTPS 인그레스를 통해서만 허용해야 합니다. 클라이언트가 보낸 `X-Forwarded-Proto`는 사용하지 않습니다.

### 회원 앱과 운영 콘솔 연결

`compose.production.yaml`은 회원·운영 Next.js 앱을 각각 빌드합니다. 배포 시 `HAEJWO_OPERATOR_FRONTEND_IMAGE`와 별도 사내 네트워크 `HAEJWO_OPERATOR_NETWORK`를 지정합니다. 회원 인그레스는 회원 게이트웨이에만 연결하고 운영 게이트웨이는 사내 VPN 또는 조직 접근 프록시에서만 접근하도록 구성합니다. 두 게이트웨이의 호스트 게시 포트는 루프백에만 바인딩됩니다.

운영 게이트웨이는 운영 API에만 연결합니다. 내부 인증은 별도 Google OAuth 클라이언트와 쿠키를 사용하며, 운영 권한이 사전 부여된 기존 계정으로 로그인합니다. 팀 관리자 권한은 회원 앱에서 관리하는 팀의 범위에만 적용됩니다.

로컬 통합 환경에서 회원 앱은 `FRONTEND_PORT`(기본 3000), 운영 콘솔은 `OPERATOR_FRONTEND_PORT`(기본 3150)를 사용합니다. 격리 E2E는 새 테스트 계정에 한시적으로 운영 권한을 부여하고 검사가 끝나면 회수합니다.

공개 문의 화면 `/support`는 `SUPPORT_EMAIL` 환경 변수 값 또는 기본 주소 `haejwo.help@gmail.com`을 비로그인 방문자에게 안내합니다. 로그인 회원은 본인의 문의와 답변을 조회할 수 있습니다.

### 회원 앱 S3 정적 배포

회원 앱은 S3·CloudFront 배포용 정적 export를 지원합니다. 고객 문의 이메일(`SUPPORT_EMAIL`)과 공개 마스코트 주소(`NEXT_PUBLIC_MASCOT_URL`)는 빌드 시점에 HTML과 JavaScript에 고정되므로 값을 변경하면 재빌드와 재배포가 필요합니다. 정적 빌드에서는 테스트 로그인이 비활성화됩니다.

호스트에서 정적 파일을 생성합니다.

```sh
SUPPORT_EMAIL=haejwo.help@gmail.com npm run build:static
```

Docker로 생성할 때는 비어 있는 출력 디렉터리를 지정합니다.

```sh
docker build \
  --target static-export \
  --build-arg SUPPORT_EMAIL=haejwo.help@gmail.com \
  --build-arg NEXT_PUBLIC_MASCOT_URL= \
  --output type=local,dest=./out \
  .
```

`out/` 전체를 S3 정적 파일 오리진에 배포합니다. CloudFront에서 회원 페이지 URL을 대응하는 `index.html` 객체로 연결하고 `/api/v1/*`는 동일 출처의 FastAPI 오리진으로 전달해야 합니다. API 캐시는 비활성화하고 인증 쿠키·CSRF·SSE 동작을 유지합니다. 정적 HTML에는 요청별 nonce를 사용할 수 없으므로 S3 배포용 CSP는 인라인 스크립트 hash를 포함한 보안·인프라팀의 승인 정책을 적용해야 합니다.

기존 standalone Docker 실행 경로와 내부 운영자 앱은 별도로 유지됩니다.
