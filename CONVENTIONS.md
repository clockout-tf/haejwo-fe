# 해줘 Frontend 개발 컨벤션

## 문서 정보

| 항목 | 내용 |
|---|---|
| 현재 버전 | 1.5 |
| 갱신일 | 2026-11-30 |
| 책임 | 코드 스타일·아키텍처 경계·테스트·Git 및 관측 규칙 |
| 상태 | 현행 개발 지침 |

## 버전 이력

| 버전 | 날짜 | 변경 내용 |
|---|---|---|
| 1.5 | 2026-11-30 | 현재 저장소·설계 기준 및 검사 적용 시점 정리 |
| 1.4 | 2026-11-28 | 기존 코드·테스트·협업 규칙 기준 |

---

## 1. 적용 범위와 원칙
- 저장소: `haejwo-fe`. Next.js App Router + React + TypeScript 기반 CSR-first SPA, Feature-based Architecture. 제품 빌드는 Next.js/Turbopack을 따른다. 제품 범위는 [상세 기능 명세](https://github.com/clockout-tf/haejwo-docs/blob/main/feature-specification.md), 구체 기술·버전은 [기술 스택](https://github.com/clockout-tf/haejwo-docs/blob/main/tech-stack.md) 및 실제 잠금 파일을 대조한다.
- `apps/user/`와 `apps/operator/`는 각자 package/lock, Next.js·TypeScript·테스트 설정, API 생성 계약, UI, 자산 및 Dockerfile을 소유한다. 각 앱의 `app/ → src/features/ → src/shared/` 규칙은 그대로 적용하되 다른 앱이나 저장소 루트의 소스를 import하지 않는다. 저장소 루트에는 통합 Compose와 격리 E2E 오케스트레이션만 둔다.
- KISS, DRY, SOLID, YAGNI, 관심사 분리, 단일 진실 공급원(SSOT)을 적용한다. Fail Fast는 공통 원칙으로 강제하지 않는다. 단, 권한·상태·데이터 무결성 등 필수 차단 조건은 준수한다.
- 요구사항에 없는 기능 선행 개발, 불필요한 추상화, 매직 넘버, 자격증명·환경별 주소 하드코딩, 의미 없는 이름 남용, 예외 무시 및 실패의 성공 처리, 미사용 코드·주석 처리된 코드 방치, 합의 없는 API·ERD·상태 전이 변경을 금지한다.
- UTF-8, LF, 공백 2개, 줄 길이 100자 기준, 작은따옴표, 세미콜론, trailing comma. 코드 식별자는 영어, 주석·문서는 한국어 기본. TODO에는 GitHub 이슈 번호 및 남은 작업을 명시한다.
- 서버 UTC 기준 시각을 사용자 시간대로 표시한다. 상태·권한의 기준은 서버이며 UI는 이를 임의 변경하지 않는다.

## 2. 네이밍과 코드 스타일
| 대상 | 규칙 | 예시 |
|---|---|---|
| 컴포넌트·파일 | PascalCase | `ReportEditor.tsx` |
| 일반 파일·디렉터리 | kebab-case | `report-api.ts`, `document-source/` |
| 함수·변수 | camelCase | `fetchReport`, `reportVersion` |
| 타입·인터페이스 | PascalCase | `ReportResponse` |
| 상수 | UPPER_SNAKE_CASE | `MAX_FILE_SIZE` |
| Hook | use + PascalCase | `useReport` |
| 이벤트 처리/Props | handle / on + 동작 | `handleApprove`, `onApprove` |
| Boolean | is/has/can/should | `isApproved` |
| 테스트 파일 | 대상명.test.ts(x), E2E는 .spec.ts | `ReportEditor.test.tsx` |

함수는 동사+목적어, 클래스는 책임을 나타내는 명사로 명명한다. 함수형 컴포넌트, named export 기본(Next.js page/layout/error 등 프레임워크가 default export를 요구하는 파일은 예외), TypeScript strict 모드, `@/`는 `src/`를 가리키는 절대 경로 별칭으로 사용하고 기능 내부·라우트 내부에서는 상대 경로를 허용한다. `app/`의 Next.js 예약 파일명과 동적 라우트 등 프레임워크 경로 규칙은 일반 네이밍보다 우선한다. `app/providers.tsx`와 기능의 `api.ts`, `types.ts`, `schema.ts`, `store.ts`, `index.ts`는 역할 기반 소문자 파일명이다. `any` 및 타입 검사 무력화는 근거 없는 사용을 금지한다.

## 3. 아키텍처: Feature-based Architecture

### 3.1 저장소 구조
```text
haejwo-frontend/
├── apps/
│   ├── user/
│   │   ├── app/             # 회원·회사·팀 관리자 라우트
│   │   ├── src/features/    # 회원 업무 기능
│   │   ├── src/shared/      # 회원 API 계약·UI·테마·브라우저 어댑터
│   │   ├── public/          # 회원 정적 자산
│   │   ├── tests/           # 회원 단위·브라우저 테스트
│   │   ├── package.json / package-lock.json
│   │   └── Next.js·TypeScript·테스트 설정 및 Dockerfile
│   └── operator/
│       ├── app/             # 내부 운영자 라우트
│       ├── src/features/service-ops/
│       ├── src/shared/      # 운영 API 계약·UI·테마
│       ├── public/          # 운영자 앱 정적 자산
│       ├── tests/           # 운영자 단위·브라우저 테스트
│       ├── package.json / package-lock.json
│       └── Next.js·TypeScript·테스트 설정 및 Dockerfile
├── scripts/                 # Compose·격리 E2E 등 저장소 오케스트레이션
├── compose.yaml
└── compose.production.yaml
```
위 구조의 상대 경로는 앱 디렉터리를 기준으로 한다. 각 앱은 자체 파일만 사용해 설치·타입 검사·테스트·빌드·기동하며, 저장소 경계 검사는 루트 `scripts/verify-app-isolation.mjs`가 맡는다. 실제로 필요한 파일·폴더만 만들며 상세 라우트 파라미터와 화면 전이는 확정 설계를 따른다. 별도 디자인 도구 전용 설정은 기술 스택에 승인된 이후에만 추가한다.

### 3.2 계층 책임 및 의존성

| 계층 | 책임 | 허용 의존 |
|---|---|---|
| `app/` | Next.js 라우팅<br>페이지 전용 UI 및 화면 조합<br>전역 Provider | `src/features/` 공개 API<br>`src/shared/` |
| `src/features/` | 업무별 UI·API 호출<br>상태 관리·타입·기능 로직 | `src/shared/`<br>필요한 경우 다른 기능의 공개 API |
| `src/shared/` | 업무 비종속 공통 UI·테마<br>API 클라이언트·생성 타입<br>브라우저 어댑터·유틸리티·설정 | 자체 공통 모듈 |

- 기본 의존 방향은 `app → features → shared`이며 `app → shared` 직접 참조도 허용한다. `shared`에서 `features` 또는 `app`을, `features`에서 `app`을 참조하지 않는다. 상대 경로를 이용한 우회도 금지한다.
- 기능 간 연계는 `app/`에서 화면 조합과 데이터·콜백 전달로 해결하는 것을 우선한다. 직접 참조가 꼭 필요한 경우 대상 기능의 공개 API인 `index.ts`만 사용하며 순환 의존을 금지한다. 기능 외부에서 다른 기능의 내부 파일을 직접 import하지 않는다. 업무에 종속된 로직을 의존성 회피 목적으로 `shared/`에 옮기지 않는다.
- 전역 Provider는 `app/providers.tsx`에서 조합한다. 페이지 전용 UI는 해당 `app/` 라우트에 두고 업무별 기능 코드는 `src/features/`에 둔다. 공통 UI와 브라우저 기능은 업무와 무관한 범위에서 `src/shared/`에 둔다.
- `src/features/lifecycle/`는 보존·삭제·백업/재등록 등 데이터 생명주기 기능의 배치 경계다. 세부 기능 소유권·API·상태는 시스템 구조도 및 상세 계약을 따르며 업무 규칙과 삭제 권한 판정은 서버가 담당한다.

### 3.3 개별 기능 구성
```text
src/features/report/
├── components/
├── hooks/
├── api.ts
├── types.ts
├── schema.ts
├── store.ts
└── index.ts
```
- 예시이며 필요한 파일·폴더만 생성한다. 빈 폴더, 불필요한 추상화, 단순 전달용 래퍼를 강제하지 않는다. `index.ts`는 기능 외부에서 사용할 공개 계약만 내보낸다.
- API 계약 타입은 `src/shared/api/generated/`의 OpenAPI 생성 타입을 우선 사용한다. `types.ts`는 기능 내부에 필요한 타입·뷰 모델이 있을 때만 만든다. `store.ts`는 실제 공유 UI 상태가 필요할 때만 사용하며 API 상태를 복제하지 않는다.

### 3.4 경로 및 설정 기준
- 각 앱 `tsconfig.json`의 경로 별칭은 `@/*` → `./src/*`를 기준으로 한다. 기능 외부에서는 같은 앱의 `@/features/report`처럼 공개 API를, 공통 코드는 같은 앱의 `@/shared/...`를 사용한다. 앱 경계 바깥을 향한 상대 경로 import를 금지한다.
- 각 앱의 Biome·TypeScript·Vitest·Playwright 설정을 앱 디렉터리에서 실행한다. 회원·운영 API 생성 도구와 생성 결과도 각 앱 안에 둔다. 기존 기술 스택의 고정 버전 및 잠금 파일을 유지하고, 앱별 독립성을 완성하는 데 필요한 의존성 분리는 잠금 파일과 함께 반영한다. 계층 역방향·비공개 경로와 앱 간 import는 검사 및 리뷰에서 확인한다.

### 3.5 렌더링 및 상태 관리
- 컴포넌트와 업무 로직, API 및 브라우저 접근을 분리한다. 서버 상태는 TanStack Query, 공유 UI 상태는 Zustand, 지역 상태는 useState/useReducer로 구분한다. API 응답을 두 저장소에 중복 저장하지 않는다. QueryClient/Zustand는 SSR 요청 또는 Provider 범위로 격리하고 사용자 데이터를 공유 캐시에 저장하지 않는다. 렌더링은 CSR-first SPA를 기본으로 한다. 메인, 검토 상세, 마이페이지, 관리자 및 사용 가이드 등 업무 화면은 Client Component 중심으로 구현하고 필요한 클라이언트 진입점에 `use client`를 지정한다. 업무 데이터는 TanStack Query가 Axios를 사용해 브라우저에서 동일 출처 FastAPI `/api/v1`에 직접 요청한다. 업로드도 Axios를 사용하고 SSE는 EventSource로 연결한다. Axios로 SSE를 대체하지 않는다. 최초 HTML 사전 렌더링, 필요한 Server Component 및 현재 요청의 세션을 사용한 제한적 서버 내부 조회는 허용하되 일괄 SSR·서버 데이터 prefetch·Next BFF/API 중계 계층을 기본으로 강제하지 않는다. 인증·인가와 업무 규칙은 FastAPI가 담당하며 Next 서버에 중복 구현하지 않는다. 모든 컴포넌트에 `use client`를 붙이거나 정적 export를 강제하지 않는다.
- 각 앱 API는 자체 `src/shared/api/` Axios 클라이언트와 공통 OpenAPI 원본에서 앱별로 생성한 `src/shared/api/generated/` 타입을 사용한다. 생성 코드는 수동 수정하지 않는다. API JSON snake_case는 그대로 유지하고 내부 변환이 필요하면 앱 내부의 매핑 함수를 사용한다. 생성 및 검사 명령은 앱별 README를 따른다.
- PC 입력 폴더의 읽기와 별도 저장 폴더의 쓰기(File System Access API, IndexedDB), 녹음(MediaRecorder), 알림음(Web Audio), 상태 전달(SSE/EventSource 및 REST 재조회)은 독립 어댑터로 분리한다. 브라우저 권한·미지원·재접속·다중 탭을 처리한다.
- 로딩과 진행 상태는 실제 API 상태에서 파생한다. 승인·전달·증빙 완료를 UI에서 확정하지 않는다. 와이어프레임의 가상 인증, 샘플 성공, 가상 진행률을 제품 동작으로 사용하지 않는다.

### 기능 경계 (현행 상세 기능 명세 및 설계 계약)
- 사용자 앱 통합 메인은 모든 가입자에게 새 업무·내 체크리스트·검토 대기 업무·현재 기본값 네 영역과 전체 이력 조회를 제공한다. 타인 검토는 자신의 활성 슬롯과 독립이다. 검토 상세, 마이페이지, 팀 관리자, 가이드 및 비로그인 공개 `/privacy`를 지원한다. 서비스 관리자 콘솔은 별도 `apps/operator/` 앱과 origin에서 제공한다. 업무별 역할·배정·자원 권한은 서버 계약을 따른다. 팀 관리자와 서비스 관리자 화면·권한을 분리하며 운영 화면은 서버가 허용한 팀 관리와 사용량 DTO만 사용한다.
- 녹음·자동 수집·직접 입력·병행 및 정기 실행을 지원한다. 입력 선택 종료와 탐색 확정 후 모든 비제외 입력 및 선택 녹음 전사가 유효하고 유효 입력이 하나 이상일 때만 자동 생성이 진행된다. 실제 실패는 재확보 또는 명시 제외, 검색 0건은 범위 변경/추가로 안내한다. 화자 구분·전사 편집·양식별 필수 입력 자료 지정은 제외한다. 5초 조각 저장·전송·복구 및 읽기 전용 전사 원문/보정/발화 시간 근거를 제공하고 오류는 보고서에서 수정한다.
- 구조화 JSON Revision, 5초 임시 저장과 10초 편집 신호/30초 만료, 예상 버전 충돌, 내부 복원·최신본 없음, 표시 이름과 실제 제목 분리, 승인 선행 시 계속/중단 및 슬롯 재확보를 구현한다. 검토 요청 전에 고정 PDF·첨부·구성 해시를 준비하고 독립 승인 후 해당 승인 ID의 발송·저장·증빙은 새 버전과 독립이다. AI는 별도 최초 검수·재검수 후보만 제공하며 부분·전체 재생성은 제외한다. 공개 범위는 서버에서 제한한다.
- 증빙은 허용 외부 링크·설명·필수 입력값 및 인증된 시스템 기록으로 제출하고 규칙 또는 독립 검토자가 판정한다. 증빙 원본 업로드/다운로드·임시 저장 및 AI 증빙 기능은 제외한다. 웹·Slack·Discord 마스코트 알림, 본인 업무별 간격, 부재·전체 제외, 관리자 사실 검토·정정, 팀 단어집, 보존·백업/재등록·삭제 및 가이드 데이터 분리를 지원한다. PDF 존재·바이트 일치·복구 구성·복원 가능 여부와 PDF 단독 보존 선택을 구분한다. 자동 감점·순위·인사 조치는 금지한다.

## 4. 디자인 시스템 및 테마
```text
src/shared/theme/
  tokens/primitive.json
  tokens/semantic.json
  tokens/component.json
  presets/default.css
  generated/tokens.css
  ThemeProvider.tsx
src/shared/ui/         # button, input, dialog, card 등
```
- Primitive → Semantic → Component 토큰 참조 구조를 사용한다. Tailwind CSS 4와 CSS custom properties를 기본으로 하며 실제 색상·폰트·간격·그림자·모서리 값은 토큰에 집중한다. 업무 컴포넌트에 브랜드 값을 직접 넣지 않는다.
- 기본 테마 하나를 구현하고 ThemeProvider 및 테마 속성으로 교체할 수 있게 한다. 디자인 담당자는 토큰, 프리셋, 공통 UI만 변경하여 디자인을 수정할 수 있어야 한다. 화면 배치 변경까지 토큰으로 해결한다고 가정하지 않는다.
- 디자인 토큰 변환 및 독립 UI·테마 검토 도구(Style Dictionary, Storybook)는 현행 기술 스택에 포함되지 않았다. 최신 스택에서 별도 승인·버전 고정·호환성/보안 검사 후에만 도입한다. 그 전에는 Tailwind CSS 4와 CSS 변수 기반 토큰 및 공통 UI를 유지한다. 원본 토큰에서 생성된 CSS는 직접 수정하지 않는다. Tailwind `@theme inline` 또는 공통 CSS 변수 매핑으로 연결한다. Figma Variables 연계는 향후 확장 지점으로 남긴다.
- 키보드 조작, 초점, 레이블, 대비 및 브라우저 권한 안내를 유지한다. 디자인 변경으로 기능 동작이 달라지지 않아야 한다.

### 마스코트 및 오류 화면
- 대표 오류(404, 403, 500, 네트워크 단절, 외부 연동 실패, AI 처리 실패)는 승인된 마스코트 자산과 공통 오류 UI(`src/shared/ui/index.tsx`의 `ErrorState`, 필요 시 별도 모듈로 분리)를 사용한다. 승인된 자산을 사용하며 미제공 캐릭터의 최종 디자인을 임의 확정하지 않는다. 공통 마스코트 알림은 현재 `public/logo.png`와 `ThemeMascot`을 사용하며, 승인된 추가 캐릭터 자산은 `public/mascot/`에 배치할 수 있다. 외부 채널에는 승인된 공개 HTTPS 이미지 URL을 사용한다. 이미지 실패와 업무 상태는 독립이며 텍스트·행동 안내를 유지한다. Next의 `not-found.tsx`, `error.tsx`, `global-error.tsx`를 적절히 연결하고 403 등 업무 오류는 계약에 맞는 화면/인라인 상태로 처리한다. 전체 화면 전환은 복구가 불가능한 경우에 제한한다.
- 오류 화면에는 한국어 원인, 가능한 다음 행동(재연결, 최신 상태 조회, 재시도, 메인 이동), 필요 시 문의용 요청 식별자를 제공한다. 사용자 편집 내용을 가능한 한 보존하며, 민감한 서버 오류를 그대로 노출하지 않는다. 중복 발송 위험이 있는 상태에 무조건 재시도 버튼을 제공하지 않는다.

## 5. 품질 도구 및 테스트
- npm + package-lock.json, Axios, Biome(린트·포맷·import 정렬), TypeScript tsc, Playwright(E2E), Vitest(회귀·단위 테스트), Storybook 및 Style Dictionary(기술 스택에 별도 채택 후 검증·도입). 기본 E2E에서 MSW로 FastAPI 전체를 대체하지 않으며 MSW는 현재 고정 스택에 포함되지 않는다. ESLint/Prettier/pnpm은 사용하지 않는다.
- `apps/user/`와 `apps/operator/`에서 각각 `npm ci`, `npm run verify:deps`, `npm run check`, `npm run typecheck`, `npm run test`, `npm run build`, `npm run test:e2e`를 실행한다. 생성 의존성·lock 검사와 CI 경계 검사는 루트 스크립트 및 워크플로를 확인한다. 기존 실행 성공을 보장하는 것은 아니다. 기술 스택 고정값과 각 앱의 `.node-version`, `.npmrc`, lock 기준을 유지한다. Storybook·토큰 도입 후 별도 명령을 제공한다.
- 초기 구현 및 인수 검증: backlog Task별 Given–When–Then을 기준으로 사용자 E2E 정상·실패 시나리오를 구현하고 권한·경합 등 해당 인수 조건을 모두 검증한 증빙 및 검토에 따라 인수 완료를 판정한다. 모든 함수의 단위 테스트나 일률적인 커버리지 목표를 강제하지 않는다.
- 사이드 이펙트 발견: 재현 가능한 회귀 테스트를 추가하고 수정 후 재검증한다. 운영 반영 이후 추가·수정은 TDD(Red → Green → Refactor)로 진행하고 기존 E2E를 재실행한다.
- 테스트명은 한국어 기본: `test('test_보고서_정상_승인_테스트', ...)`. 파일·제품 코드 이름은 영어. Mock/Fake는 실제 외부 연동과 분리하고 실제 검증 완료로 표시하지 않는다.

### 로컬 통합 테스트
- Playwright 사용자 E2E는 Next.js와 실제 FastAPI, 실제 PostgreSQL/Redis/Elasticsearch+Nori/Celery를 연결한다. 외부 공급자만 테스트 전용 어댑터로 교체한다. 동일 Origin Gateway에서 페이지/정적 자산은 Next.js, `/api/v1`의 REST·업로드·SSE는 FastAPI에 연결한다. 브라우저의 CSR 업무 데이터 조회, 세션/CSRF/권한, hydration 및 사용자별 캐시 격리, SSE 단절 후 REST 재동기화를 실제로 검증한다. CI에서는 가능하면 제품 빌드로 실행한다.
- 테스트는 실행별 격리된 데이터, 가상 계정·자료로 재현한다. 실패 시 screenshot/trace 및 정제된 로그를 남기며 개인정보·토큰·쿠키 등은 증빙에도 노출하지 않는다. OS 폴더 선택, 브라우저 권한 및 오디오 실제 동작은 자동화 한계를 명시하고 실제 지원 브라우저로 별도 검증한다.
- 상세 실행 구성은 앱별 README 및 루트 통합 스크립트(`scripts/run_integrated.sh`, `scripts/run_isolated_e2e.sh`)를 확인한다. 제품 코드를 임시 Mock 성공으로 바꾸지 않는다.

## 6. 공통 API 및 Git 협업
- API URL은 kebab-case, 리소스 복수형, JSON/상태값은 snake_case, 오류 코드는 UPPER_SNAKE_CASE를 기본으로 하되 확정 OpenAPI가 우선한다.
- `dev`: 기본·개발 통합 브랜치, `main`: 운영 브랜치. GitHub Issue에서 `dev` 기준으로 작업 브랜치를 생성한다. 형식: `<이슈번호>-<type>-<순번>` (예: `123-feat-01`, `123-fix-02`).
- 작업 브랜치 생성 → 구현 → 로컬 검사·테스트 → PR → 팀장 리뷰 → dev 병합 → 인프라·보안 리뷰 → main 병합. CI 구축 후에는 병합 전 필수 CI 검사 통과를 추가한다. 직접 Push 금지(main/dev), 작업 PR은 Squash Merge 기본, 병합된 작업 브랜치 삭제. 장기 브랜치 dev/main은 삭제하지 않는다.
- 커밋: Conventional Commits `type(scope): 변경 내용`, 본문에 `Refs #번호`. type: feat, fix, refactor, docs, test, style, perf, build, ci, chore.
- PR은 Task 단위로 작성하며 GitHub Issue 번호를 연결한다. `dev`가 기본 브랜치이므로 해당 이슈를 완결하는 PR에는 `Closes #번호`, 일부 작업에는 `Refs #번호`를 사용한다. 실제 인수 완료 여부는 검증 증빙을 기준으로 판정한다. main 승격은 운영 반영 단계로 구분한다.

### PR 템플릿
```markdown
## 관련 이슈
- GitHub Issue: Closes #번호 (부분 작업은 Refs #번호)

## 작업 내용

## 테스트 결과

## 리뷰 요청

## 구현 요약 다이어그램 (선택)
```

## 7. 예외 처리 및 관측
- 공통 API 클라이언트에서 오류 코드를 분류하고 인증 만료는 재인증, 권한·입력·업무 오류는 차단/수정 안내, 충돌은 최신 상태 재조회로 처리한다. 안전한 읽기 등 재시도 가능한 요청에만 제한된 재시도를 적용한다. Gmail 및 외부 알림의 결과 불명확 상태는 자동 재전송하지 않는다. 권한·입력 오류는 재시도하지 않고 해결을 안내한다. `haejwo_session` HttpOnly/Secure/SameSite=Lax 쿠키와 GET `/me`의 `X-CSRF-Token`을 사용하며, API가 요구하는 변경 명령에 `Idempotency-Key`와 예상 버전을 전달한다. 브라우저는 서버 작업을 자동 중복 호출하지 않는다. 현행 계약의 일시적 API 실패 최초 포함 3회(5초·15초, 지터와 Retry-After)는 서버 작업 정책으로 적용하며 UI에서 별도로 중복 호출하지 않는다. HTTP 매핑과 오류 응답은 [API 명세](https://github.com/clockout-tf/haejwo-docs/blob/main/api.md) 및 [OpenAPI](https://github.com/clockout-tf/haejwo-docs/blob/main/openapi.yaml)을 그대로 구현한다. `origin`, `resolution_owner`, `resolution_role`, `stage`, `retryable`, `external_result`, `request_id`로 안전한 다음 행동을 결정하고 HTTP 번호만으로 책임을 추정하지 않는다.
- 렌더링 오류는 Error Boundary/Next 오류 파일, 네트워크·업무 오류는 공통 UI에서 처리한다. SSE `/events`의 `state_changed`/`state_version`은 갱신 신호이며 실제 상태는 REST 조회로 확정한다. 중복·오래된 신호를 반영하지 않고 재연결·복귀 시 최신 상태를 읽는다. 로그아웃·만료·계정 전환 시 사용자별 Query/Zustand/민감 임시 데이터와 SSE를 정리한다. 일반 확인과 요청 완료를 구분한다.
- Next 서버에는 기술 스택의 OpenTelemetry SDK를 사용한다. 브라우저 오류 수집은 허용 필드만 사용하는 별도 경계로 둔다. 브라우저에서 서버 SDK·자격증명·Collector 비밀값을 노출하지 않는다. 수집 전송 방식은 API 계약 및 인프라 협의에서 결정한다.
- `request_id`, `trace_id`, 필요 시 `workflow_id`/`job_id`를 오류 문의 및 추적에 연결한다. 서버 발급 식별자를 사용하며 사용자 제공 ID를 인가 근거로 사용하지 않는다. 브라우저 오류는 신뢰되지 않은 진단 이벤트다. 보안/업무 감사의 기준 기록은 서버에서 생성한다.
- JSON 구조화 이벤트 이름은 `domain.action.result`, 레벨은 DEBUG/INFO/WARNING/ERROR/CRITICAL에 매핑한다. `timestamp`(UTC), `level`, `service`, `environment`, `service_version`, `event`, `category`, `outcome` 및 필요한 추적 ID·오류 코드·시간을 사용한다. 민감 문서/음성/프롬프트·응답 원문, 토큰·쿠키·키·연결 문자열, 이메일·파일명·절대경로, 전체 요청/응답 및 SDK 오류 원문을 로그·trace·증빙에 넣지 않는다. Allowlist/Sanitizer와 제어문자·길이 제한을 적용한다. 콘솔 로그에 운영 민감정보를 출력하지 않는다.
- 관측 수집기, 저장소, 대시보드, 경보·보안 관제는 인프라/보안 담당이다. 현행 계약의 식별 가능한 업무/알림 이력 90일, 임시 저장본 마지막 저장 후 24시간(최초 저장부터 최대 90일), 비내용·비식별 최소 감사 기록 180일을 존중하며 브라우저 캐시·사본도 만료/삭제 상태에 맞춰 정리한다. 장기 감사 기록에는 직원 평가 정보 및 재식별 가능한 ID를 보존하지 않는다.

## 8. 설계 문서와 책임 경계
설계 기준은 [haejwo-docs](https://github.com/clockout-tf/haejwo-docs)의 현행 문서다. [문서별 책임 및 읽기 순서](https://github.com/clockout-tf/haejwo-docs/blob/main/README.md)를 따르며 요구사항·API·ERD·상태·ADR을 임의로 재정의하지 않는다. GitHub Issues·Projects가 작업 상태·담당·우선순위의 원본이며, [backlog.md](https://github.com/clockout-tf/haejwo-docs/blob/main/backlog.md)는 BL/요구/AT/이슈 연결과 계획을 관리한다. 작업은 Given–When–Then과 검증 조건을 연결하여 3일 이내 단위로 분할한다. 별도 중복 acceptance-criteria 문서를 만들지 않는다.

인프라팀을 위해 실행·빌드·검사 명령과 환경 변수 예시를 제공한다. AWS, CI/CD 파이프라인, Staging, 배포, 관측 운영 및 롤백 구성은 본 저장소의 구현 범위가 아니다. 앱 자체의 인증 UI, 입력 검증, 권한 표시 및 안전한 데이터 처리는 구현한다.

## 9. 프로젝트 전용 컨벤션 검사

- 현재: 선택된 린터와 포맷 검사는 실제 설정에 따라 실행한다. 프로젝트 고유의 계층·모듈 의존성·공개 인터페이스·네이밍 규칙은 코드 리뷰와 본 문서로 확인한다.
- 별도 전용 검사기는 현재 저장소에 없으며, 공개 전환 및 CI 구축 단계에 구현·검증한다. 공개 여부 자체는 검사기 실행의 기술적 조건이 아니다.
- CI 구축 시 기존 린트·포맷·타입(해당 시)·테스트·빌드 검사와 전용 검사를 구분하여 실행하고, 검증된 필수 검사에만 브랜치 보호/병합 조건을 적용한다. 검사기 미구현을 이유로 현재 코딩 규칙 준수를 유예하지 않는다.
- 전용 검사기는 경계 우회와 순환 참조 등을 지원 범위 내에서 검사하고 파일·줄·규칙·실패 이유를 출력하며 위반 시 비정상 종료한다. 도구가 검사하지 못하는 의미적 계약은 리뷰한다. 기존 위반을 숨기거나 무조건 예외 처리하지 않는다.
