<div align="center">

<img src="https://raw.githubusercontent.com/clockout-tf/haejwo-docs/main/mascot/칼추위_마스코트.png" width="84" alt="해줘 마스코트">

# 해줘 · 프런트엔드

Next.js 회원 앱과 운영자 콘솔

[회원 앱](apps/user/)　·　[운영자 콘솔](apps/operator/)　·　[백엔드](https://github.com/clockout-tf/haejwo-be)　·　[설계 문서](https://github.com/clockout-tf/haejwo-docs)

</div>

## 빠른 시작

백엔드를 `../backend`에 두고 프런트엔드 루트에서 실행하세요. Docker Engine과 Compose가 필요합니다.

```sh
sh scripts/run_integrated.sh
```

[회원 앱 · 3000](http://localhost:3000)　·　[운영자 콘솔 · 3150](http://localhost:3150)

> 테스트 전용입니다. 실제 계정·비밀값·업무 자료를 넣지 마세요.

## 폴더 구조

```text
apps/
├── user/          # 회원 앱 · 업무 작성, 검토, 전달, 팀·회사 관리
│   ├── app/       # 페이지 경로와 레이아웃
│   ├── src/
│   │   ├── features/  # 업무별 화면과 로직
│   │   └── shared/    # 앱 공통 API 클라이언트, UI, 테마
│   ├── mock/      # 개발용 모의 응답
│   └── tests/     # 회원 앱 테스트
└── operator/      # 운영자 콘솔 · 서비스 운영과 고객 문의
    ├── app/       # 페이지 경로와 레이아웃
    ├── src/
    │   ├── features/  # 운영 기능별 화면과 로직
    │   └── shared/    # 콘솔 공통 API 클라이언트, UI, 테마
    └── tests/     # 운영자 콘솔 테스트
scripts/           # 앱 간 의존성 검사와 통합 테스트 실행
```

## 개발 안내

<details>
<summary><strong>앱별 실행과 Mock API</strong></summary>

Node `26.13.1` · npm `12.2.3` · 앱별로 설치하세요.

**회원 앱**

```sh
cd apps/user
npm ci
npm run dev
```

**운영자 콘솔** · 별도 터미널에서 실행하세요. 단독 실행 포트는 `3151`입니다.

```sh
cd apps/operator
npm ci
npm run dev -- --port 3151
```

**Mock API** · 백엔드 없이 개발하려면 `apps/user/`에서 실행하세요.

```sh
npm run dev:mock
```

응답의 `data`는 `apps/user/mock/fixtures/<operationId>.json`에 둡니다. 미구현 API는 `501 MOCK_NOT_IMPLEMENTED`를 반환합니다. E2E에는 실제 백엔드를 사용하세요.

</details>

<details>
<summary><strong>앱 구조와 통합 실행</strong></summary>

| 작업 | 회원 앱 | 운영자 콘솔 |
| --- | --- | --- |
| 화면 | [회원 기능](apps/user/src/features/) | [운영 기능](apps/operator/src/features/) |
| 공통 코드 | [회원 공통 코드](apps/user/src/shared/) | [운영 공통 코드](apps/operator/src/shared/) |
| 실행 명령 | [회원 package.json](apps/user/package.json) | [운영 package.json](apps/operator/package.json) |

앱별로 설치·검사·빌드합니다. 다른 앱의 소스를 직접 import하지 마세요.

[개발 규칙](CONVENTIONS.md) · [작업 지침](AGENTS.md) · [유스케이스](https://github.com/clockout-tf/haejwo-docs/blob/main/use-cases.md) · [통합 실행 스크립트](scripts/run_integrated.sh)

백엔드 경로는 `HAEJWO_BACKEND_DIR`로 변경합니다.

</details>

<details>
<summary><strong>API 계약</strong></summary>

Python 3과 PyYAML이 필요합니다. [OpenAPI 원본](https://github.com/clockout-tf/haejwo-be/blob/dev/docs/openapi.yaml) `../backend/docs/openapi.yaml`의 SHA-256을 각 앱의 `scripts/openapi-source.json`과 대조하세요.

```sh
(cd apps/user && npm run api:generate)
(cd apps/operator && npm run api:generate)
```

운영자 앱은 등록된 작업만 생성합니다. `src/shared/api/generated/`는 직접 수정하지 마세요.

**생성 결과 검사**

```sh
(cd apps/user && npm run api:check)
(cd apps/operator && npm run api:check)
```

</details>

<details>
<summary><strong>검사와 테스트</strong></summary>

**앱별 검사** · 각 앱 폴더에서 실행하세요.

```sh
npm run verify:deps
npm run check
npm run typecheck
npm run test
npm run build
npm run start
```

**통합 검사** · 루트에서 `node scripts/verify-app-isolation.mjs`로 앱 간 의존성과 Docker 빌드 범위를 확인합니다. E2E는 격리 환경에서 실행하세요.

```sh
sh scripts/run_isolated_e2e.sh --isolated
sh scripts/run_isolated_e2e.sh --isolated --user-core
sh scripts/run_isolated_e2e.sh --isolated --operator-same-browser
sh scripts/run_isolated_e2e.sh --isolated --template-registration
sh scripts/run_isolated_e2e.sh --isolated --company-copy
```

- 보고서 편집은 `apps/user/`에서 실행합니다. 격리 DB에 양식과 자료를 준비하고 `E2E_REPORT_FLOW_TEMPLATE_ID`, `E2E_REPORT_FLOW_INPUT`, 기준일·기간·자료 역할을 지정하세요.
- 공석 조회는 공개 Flow·DOCX 양식을 등록한 뒤 루트에서 `node scripts/run_ops_e2e.mjs --company-vacancy-only`로 검사합니다.
- 녹음에는 Chromium과 가상 마이크가 필요합니다.

</details>

<details>
<summary><strong>배포</strong></summary>

`compose.yaml`과 `compose.production.yaml`은 앱별로 이미지를 빌드합니다. 운영자 콘솔은 전용 네트워크와 내부 게이트웨이로만 연결하세요.

**회원 앱 S3 빌드** · 테스트 로그인은 비활성화됩니다.

```sh
cd apps/user
SUPPORT_EMAIL=haejwo.help@gmail.com npm run build:static
```

CloudFront에서 회원 페이지는 각 `index.html`로, `/api/v1/*`는 같은 출처의 FastAPI로 연결하세요. 운영 전 HTTPS·HSTS·요청 제한·OAuth·배포와 롤백을 검증하세요.

</details>
