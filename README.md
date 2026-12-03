# 해줘 프런트엔드

Next.js 기반 업무·보고서 웹 애플리케이션입니다. 백엔드 API와 같은 출처로 연결해 사용합니다.

## 로컬 실행

Docker Engine과 Docker Compose가 필요합니다. 백엔드를 같은 상위 디렉터리의 `backend`에 배치한 뒤:

```sh
sh scripts/run_integrated.sh
```

브라우저에서 `http://localhost:3000`을 엽니다. 기본 통합 구성은 가상 데이터와 테스트 어댑터를 사용합니다. 실제 외부 계정이나 자격증명은 넣지 마세요.

호스트 개발은 Node 26.13.1과 npm 12.2.3을 사용합니다. `npm ci`, `npm run dev`, `npm run check`, `npm run typecheck`, `npm run test`, `npm run build`를 사용할 수 있습니다. `npm run test`는 `tests/*.test.ts` 단위·계약 테스트(Vitest)만 실행합니다. 브라우저 E2E는 `sh scripts/run_isolated_e2e.sh --isolated`로 별도 테스트 자원을 사용합니다.

## API 계약 생성

`src/shared/api/generated/`의 `contract.ts`와 `types.ts`는 [haejwo-docs `openapi.yaml`](https://github.com/clockout-tf/haejwo-docs/blob/main/openapi.yaml)에서 생성하며 직접 고치지 않습니다. 생성 도구는 Python 3.14와 PyYAML 6.0.3(기술 스택 B36)을 사용합니다.

haejwo-docs 저장소를 이 저장소 옆(`../haejwo-docs`)에 받은 경우의 예입니다.

```sh
python3 scripts/generate_api_contract.py ../haejwo-docs/openapi.yaml          # 생성 파일 갱신
python3 scripts/generate_api_contract.py ../haejwo-docs/openapi.yaml --check  # 저장소 파일이 생성 결과와 같은지 확인(다르면 종료 코드 1)
```

현재 생성 파일은 OpenAPI v1.12.3(haejwo-docs 커밋 `c01c716`)에서 만들었습니다. 같은 명령에 `--operator`를 붙이면 사내 운영 앱용 계약을 생성하거나 검사할 수 있습니다. 회원용 계약에는 운영 작업과 운영 전용 스키마가 들어가지 않습니다.

`contract.ts`는 `src/shared/api/contract-types.ts`의 `Contract` 타입을 붙여 출력하므로, 계약에 타입에 없는 키가 생기면 `npm run typecheck`가 실패합니다.

## 운영 배포

`compose.production.yaml`은 운영용 프런트엔드와 게이트웨이를 실행합니다. 테스트 구성과 별도의 이미지 태그로 빌드하여 `NEXT_PUBLIC_LOCAL_TEST_LOGIN=false`가 포함되도록 하고, 백엔드와 같은 외부 Docker 네트워크를 지정하세요. 게이트웨이는 로컬 호스트에만 바인딩됩니다. 별도 인그레스에서 HTTPS 종료, 공개 도메인, HSTS 및 요청 크기 제한을 구성해야 합니다.

기본 `compose.yaml`과 테스트 로그인은 로컬 검증 전용입니다. 운영 서비스의 외부 저장소, OAuth 및 인그레스는 배포 환경에서 별도로 준비하고 검증해야 합니다.

### 회원 앱과 운영 콘솔 연결

`compose.production.yaml`은 회원·운영 Next.js 앱을 각각 빌드합니다. 배포 시 `HAEJWO_OPERATOR_FRONTEND_IMAGE`와 별도 사내 네트워크 `HAEJWO_OPERATOR_NETWORK`를 지정합니다. 회원 인그레스는 회원 게이트웨이에만 연결하고 운영 게이트웨이는 사내 VPN 또는 조직 접근 프록시에서만 접근하도록 구성합니다. 두 게이트웨이의 호스트 게시 포트는 루프백에만 바인딩됩니다.

운영 게이트웨이는 운영 API에만 연결합니다. 내부 인증은 별도 Google OAuth 클라이언트와 쿠키를 사용하며, 운영 권한이 사전 부여된 기존 계정으로 로그인합니다. 팀 관리자 권한은 회원 앱에서 관리하는 팀의 범위에만 적용됩니다.

로컬 통합 환경에서 회원 앱은 `FRONTEND_PORT`(기본 3000), 운영 콘솔은 `OPERATOR_FRONTEND_PORT`(기본 3150)를 사용합니다. 격리 E2E는 새 테스트 계정에 한시적으로 운영 권한을 부여하고 검사가 끝나면 회수합니다.
