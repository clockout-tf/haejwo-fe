# 해줘 Frontend AI 에이전트 개발 지침

## 문서 정보

| 항목 | 내용 |
|---|---|
| 현재 버전 | 1.5 |
| 갱신일 | 2026-11-30 |
| 책임 | 공통 AI 에이전트의 작업·구현·검증·협업 규칙 |
| 상태 | 현행 개발 지침 |

## 버전 이력

| 버전 | 날짜 | 변경 내용 |
|---|---|---|
| 1.5 | 2026-11-30 | 현재 저장소·설계 기준 및 검사 적용 시점 정리 |
| 1.4 | 2026-11-28 | 기존 코드·테스트·협업 규칙 기준 |

---

## 1. 작업 시작 전

1. 루트 [CONVENTIONS.md](CONVENTIONS.md), [README.md](README.md), [공통 협업 지침](https://github.com/clockout-tf/haejwo-docs/blob/main/AGENTS.md)을 읽는다. Git 상태·기존 변경·잠금 파일·실행 설정을 확인하고 다른 작업자의 변경을 보존한다.
2. 담당 GitHub 이슈와 [백로그](https://github.com/clockout-tf/haejwo-docs/blob/main/backlog.md)에서 요구사항·UC·BR·AT와 완료 조건을 확인한다. 상태·담당·우선순위는 GitHub Issues·Projects를 기준으로 한다.
3. 관련 설계 원본([목록](https://github.com/clockout-tf/haejwo-docs/blob/main/README.md), [상세 기능](https://github.com/clockout-tf/haejwo-docs/blob/main/feature-specification.md), [유스케이스](https://github.com/clockout-tf/haejwo-docs/blob/main/use-cases.md), [시스템 구조](https://github.com/clockout-tf/haejwo-docs/blob/main/system-architecture.md), [기술 스택](https://github.com/clockout-tf/haejwo-docs/blob/main/tech-stack.md), [ERD](https://github.com/clockout-tf/haejwo-docs/blob/main/erd.md), [클래스](https://github.com/clockout-tf/haejwo-docs/blob/main/class-diagram.md), [상태 전이](https://github.com/clockout-tf/haejwo-docs/blob/main/state-machine.md), [시퀀스](https://github.com/clockout-tf/haejwo-docs/blob/main/sequence-diagram.md), [API](https://github.com/clockout-tf/haejwo-docs/blob/main/api.md), [OpenAPI](https://github.com/clockout-tf/haejwo-docs/blob/main/openapi.yaml), [ADR](https://github.com/clockout-tf/haejwo-docs/blob/main/adr/README.md))을 확인한다. 접근할 수 없는 필수 계약은 미확인으로 표시하고 임의로 추측하지 않는다.

## 2. 구현 지침

- `apps/user/`와 `apps/operator/`를 독립 Next.js App Router 앱으로 유지한다. 각 앱 안에서 `app/ → src/features/ → src/shared/` 의존 방향을 지키며 다른 앱이나 저장소 루트 소스를 import하지 않는다. 앱별 API 클라이언트·생성 계약·테스트·설정·의존성·정적 자산을 사용한다. Axios 공통 HTTP/업로드, TanStack Query 서버 상태, EventSource SSE, Zustand UI 상태를 분리한다. 생성 타입은 수동 편집하지 않는다.
- 인증·인가·업무 상태의 원본은 FastAPI다. UI에서 승인·발송·증빙 완료를 임의 확정하거나 오류를 성공으로 숨기지 않는다. 브라우저 권한·계정/탭 격리·재접속·편집 복구를 유지한다.
- 공통 UI·테마·마스코트 경계를 유지한다. 승인된 디자인만 적용하고, 이미지가 표시되지 않아도 텍스트·행동 안내를 제공한다. 팀 관리자와 신규 서비스 관리자 UI를 구분하고 서버가 허용한 운영 DTO만 표시한다.
- 기술 선정과 실제 설치·검증 상태를 분리한다. 의존성·lock·모델·API·업무 정책은 승인 없이 변경하지 않는다. 모순이 있으면 원문 위치와 영향을 기록하고 해결에 필요한 계약을 명시한다. 제외 기능을 임의로 추가하지 않는다.
- 빈 구현·가상 성공·TODO를 기능 완료로 표시하지 않는다. 실제 외부 계정·운영 환경을 무단 연결하지 않으며 비밀값·개인 데이터는 코드·로그·테스트 증빙에 남기지 않는다.

## 3. 검증

- 이슈의 Given–When–Then과 인수 조건에 해당하는 정상·실패·권한·경합 E2E 및 회귀를 실행한다. 운영 반영 이후 추가·수정은 TDD(Red → Green → Refactor)를 적용한다. 테스트명은 한국어 기본이며 파일·제품 코드 식별자는 영어로 쓴다.
- 실제 실행 명령, 종료 코드, 테스트 범위, 실패·미실행 사유 및 대상 커밋을 기록한다. 테스트 코드 존재나 PoC 성공만으로 제품 인수 완료를 주장하지 않는다.
- 앱별 검사 명령은 해당 앱 디렉터리에서 `npm ci`, `npm run verify:deps`, `npm run check`, `npm run typecheck`, `npm run test`, `npm run build`를 실행한다. Playwright는 앱별 `npm run test:e2e`를 사용하고 백엔드 통합 E2E는 루트의 격리 스크립트를 사용한다. 앱 경계는 루트의 `node scripts/verify-app-isolation.mjs`로 확인한다.
- 전용 컨벤션 검사는 현재 코드 리뷰로 진행하고 공개 전환 및 CI 구축 단계에서 자동화한다. 해당 검사기가 구현되기 전에는 실행 또는 통과를 주장하지 않는다.

## 4. Git 및 협업

- `dev` 기준 이슈 작업 브랜치에서 수정하고, 검증한 변경만 PR로 올린다. 브랜치 형식·Conventional Commits·PR 템플릿은 CONVENTIONS를 따른다. 직접 Push(main/dev), 강제 Push, 삭제 및 파괴적 작업을 임의 수행하지 않는다.
- 이슈와 PR에는 변경 목적·계약·테스트·잔여 위험을 연결한다. 팀장 리뷰 후 dev 병합, 인프라·보안 검토 후 main 승격을 적용한다. CI 구축 이후에는 필수 검사 결과를 병합 조건에 포함한다.
- 인프라·보안 전담 영역의 배포·운영·전문 검증을 대신하지 않는다. 앱의 보안 통제·계측 및 실행·검사 명령은 코드 저장소 책임이다.
- 최종 보고는 변경 파일, 실제 검증 결과, 미검증 항목 및 의사결정이 필요한 사항을 분리한다. 완료 증빙은 GitHub 이슈/PR/CI에 기록한다.
