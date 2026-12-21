# 내부 서비스 운영 콘솔

이 디렉터리에는 내부 운영자용 Next.js 앱의 화면, 인증 흐름, API 클라이언트와 계약, 자산, 테스트, 설정 및 Dockerfile이 있습니다. 회원 앱이나 저장소 루트의 소스 파일에 의존하지 않습니다.

Node `26.13.1`과 npm `12.2.3`에서 실행합니다.

```sh
npm ci
npm run dev
npm run check
npm run typecheck
npm run test
npm run build
npm run start
```

개발 서버를 회원 앱과 동시에 실행하려면 `npm run dev -- --port 3151`을 사용합니다. 운영 빌드는 `standalone` 출력을 생성하며 자체 Dockerfile과 잠금 파일을 사용합니다.

## 인증과 API 경계

- `/api/v1/me`에서 서버가 반환한 `is_service_admin`을 확인한 뒤 운영 기능을 표시합니다.
- Google 로그인을 `/api/v1/ops/auth` 경로로 시작하고 운영자 전용 게이트웨이에 연결합니다.
- 운영 API 계약은 `src/shared/api/generated/`에 생성합니다. 계약과 서버 권한 확인은 프런트엔드 UI가 대신하지 않습니다.
- 회원 origin과 다른 세션 쿠키 및 게이트웨이를 사용합니다. 회원 게이트웨이는 `/api/v1/ops/*`와 `/ops` 경로를 차단합니다.

API 계약을 새로 생성하거나 검사하려면 FE 루트 기준 `../backend/docs/openapi.yaml`이 필요합니다.

```sh
npm run api:generate
npm run api:check
```
