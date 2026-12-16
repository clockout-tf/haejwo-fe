/**
 * 녹음 시나리오의 브라우저 실행 조건.
 * - 가상 마이크는 Chromium 실행 인자(--use-fake-device-for-media-stream)로만 켜지므로,
 *   Playwright가 직접 띄운 로컬 Chromium에서만 실행한다.
 * - 영속 프로필 재시작 검증은 로컬 Chromium 프로세스를 강제 종료하므로 같은 조건을 따른다.
 * PW_TEST_CONNECT_WS_ENDPOINT로 원격 브라우저에 연결하면 실행 인자가 적용되지 않으므로 건너뛰고 사유를 남긴다.
 */
export const remoteBrowser = Boolean(process.env.PW_TEST_CONNECT_WS_ENDPOINT);

export const localChromiumOnly =
  '원격 브라우저에는 가상 마이크 실행 인자와 프로필 재시작을 적용할 수 없어 로컬 Chromium에서만 실행합니다.';
