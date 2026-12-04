# 내부 서비스 운영 UI

`operator/`는 내부 운영 origin에서만 제공하는 별도 Next.js App Router 앱입니다. 공개 회원 앱에서 이 라우트와 UI를 참조하지 않습니다. 운영 화면은 `src/features/service-ops/`를 사용하고, API 세션과 경로는 운영 전용 게이트웨이에 연결합니다.

## 실행 및 빌드

저장소 루트의 lockfile과 설치된 의존성을 공유합니다. `operator/` 안에 별도 package manifest나 lockfile을 만들지 않습니다.

```sh
node_modules/.bin/next dev operator -p 3151
node_modules/.bin/next build operator
node_modules/.bin/next start operator -p 3151
```

운영 빌드는 standalone 출력을 생성합니다. 현재 서버 파일은 `operator/.next/standalone/operator/server.js`입니다. 실행 이미지는 이 디렉터리 구조를 유지해야 합니다.

## 인증 경계

- 화면은 운영 origin의 `GET /api/v1/me`에서 `is_service_admin`을 확인한 뒤에만 운영 기능을 표시합니다.
- 로그인은 `/api/v1/auth`를 통해 Google identity 범위만 요청합니다. UI는 계정을 생성하거나 운영 권한을 부여하지 않습니다.
- 팀, 소속, AI 및 저장량 화면은 `/api/v1/ops/*`의 서버 응답을 사용합니다. 서버의 접근 거부 또는 감사 차단 응답은 성공으로 바꾸지 않습니다.
- 회원 origin과 운영 origin은 별도 세션 쿠키와 게이트웨이를 사용합니다. 일반 회원 세션은 운영 origin의 인증 수단이 아닙니다.
