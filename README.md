# 해줘 프런트엔드

Next.js 기반 업무·보고서 웹 애플리케이션입니다. 백엔드 API와 같은 출처로 연결해 사용합니다.

## 로컬 실행

Docker Engine과 Docker Compose가 필요합니다. 백엔드를 같은 상위 디렉터리의 `backend`에 배치한 뒤:

```sh
sh scripts/run_integrated.sh
```

브라우저에서 `http://localhost:3000`을 엽니다. 기본 통합 구성은 가상 데이터와 테스트 어댑터를 사용합니다. 실제 외부 계정이나 자격증명은 넣지 마세요.

호스트 개발은 Node 26.13.1과 npm 12.2.3을 사용합니다. `npm ci`, `npm run dev`, `npm run check`, `npm run typecheck`, `npm run build`를 사용할 수 있습니다. 브라우저 E2E는 `sh scripts/run_isolated_e2e.sh --isolated`로 별도 테스트 자원을 사용합니다.

## 운영 배포

`compose.production.yaml`은 운영용 프런트엔드와 게이트웨이를 실행합니다. 테스트 구성과 별도의 이미지 태그로 빌드하여 `NEXT_PUBLIC_LOCAL_TEST_LOGIN=false`가 포함되도록 하고, 백엔드와 같은 외부 Docker 네트워크를 지정하세요. 게이트웨이는 로컬 호스트에만 바인딩됩니다. 별도 인그레스에서 HTTPS 종료, 공개 도메인, HSTS 및 요청 크기 제한을 구성해야 합니다.

기본 `compose.yaml`과 테스트 로그인은 로컬 검증 전용입니다. 운영 서비스의 외부 저장소, OAuth 및 인그레스는 배포 환경에서 별도로 준비하고 검증해야 합니다.
