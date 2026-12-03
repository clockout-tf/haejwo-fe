# 해줘 프런트엔드

Next.js 기반 업무·보고서 웹 애플리케이션입니다. 백엔드 API와 같은 출처로 연결해 사용합니다.

## 로컬 실행

Docker Engine과 Docker Compose가 필요합니다. 백엔드를 같은 상위 디렉터리의 `backend`에 배치한 뒤:

```sh
sh scripts/run_integrated.sh
```

브라우저에서 `http://localhost:3000`을 엽니다. 기본 통합 구성은 가상 데이터와 테스트 어댑터를 사용합니다. 실제 외부 계정이나 자격증명은 넣지 마세요.

호스트 개발은 Node 26.13.1과 npm 12.2.3을 사용합니다. `npm ci`, `npm run dev`, `npm run check`, `npm run typecheck`, `npm run test`, `npm run build`를 사용할 수 있습니다. `npm run test`는 `tests/*.test.ts` 단위·계약 테스트(Vitest)만 실행합니다. 브라우저 E2E는 `sh scripts/run_isolated_e2e.sh --isolated`로 별도 테스트 자원을 사용합니다.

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

현재 생성 파일은 OpenAPI v1.12.2(haejwo-docs 커밋 `7f564c6`)로 만들었습니다. 같은 결과를 재현하려면 그 커밋의 `openapi.yaml`을 사용합니다(`git -C ../haejwo-docs show 7f564c6:openapi.yaml > /tmp/openapi-v1.12.2.yaml`).

`contract.ts`는 `src/shared/api/contract-types.ts`의 `Contract` 타입을 붙여 출력하므로, 계약에 타입에 없는 키가 생기면 `npm run typecheck`가 실패합니다.

## 운영 배포

`compose.production.yaml`은 운영용 프런트엔드와 게이트웨이를 실행합니다. 테스트 구성과 별도의 이미지 태그로 빌드하여 `NEXT_PUBLIC_LOCAL_TEST_LOGIN=false`가 포함되도록 하고, 백엔드와 같은 외부 Docker 네트워크를 지정하세요. 게이트웨이는 로컬 호스트에만 바인딩됩니다. 별도 인그레스에서 HTTPS 종료, 공개 도메인, HSTS 및 요청 크기 제한을 구성해야 합니다.

기본 `compose.yaml`과 테스트 로그인은 로컬 검증 전용입니다. 운영 서비스의 외부 저장소, OAuth 및 인그레스는 배포 환경에서 별도로 준비하고 검증해야 합니다.
