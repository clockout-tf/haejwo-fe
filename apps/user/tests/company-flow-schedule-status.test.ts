import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import {
  type CompanyFlowCycleSnapshot,
  type CompanyFlowCycleStatus,
  CompanyFlowScheduleStatus,
} from '@/features/workflow/CompanyFlowScheduleStatus';

const snapshot: CompanyFlowCycleSnapshot = {
  scheduleVersion: 4,
  templateTitle: '회사 주간 보고서',
  templateVersion: 2,
  scopeLabel: '회사 전체',
  sourceLabels: ['계약 현황'],
  roleMappings: [{ roleLabel: '계약 목록', sourceLabel: '계약 현황' }],
};

function renderStatus(status: CompanyFlowCycleStatus) {
  return renderToStaticMarkup(createElement(CompanyFlowScheduleStatus, { snapshot, status }));
}

test('회차 snapshot의 버전·범위·자료와 역할 연결을 표시한다', () => {
  const markup = renderStatus({ kind: 'running', stage: '계산 중' });

  expect(markup).toContain('일정 버전');
  expect(markup).toContain('v4');
  expect(markup).toContain('회사 주간 보고서');
  expect(markup).toContain('회사 전체');
  expect(markup).toContain('계약 목록: 계약 현황');
  expect(markup).toContain('설정 변경은 이미 생성된 회차에 적용되지 않습니다.');
  expect(markup).toContain('정기 예약은 자동으로 녹음을 시작하지 않습니다.');
});

test('필수 자료 누락과 오프라인 자료를 구분하고 같은 회차 재개를 안내한다', () => {
  const missing = renderStatus({ kind: 'waiting-inputs', missingRequiredRoles: ['계약 목록'] });
  const offline = renderStatus({ kind: 'offline', unavailableSources: ['계약 현황'] });

  expect(missing).toContain('필수 자료를 기다리는 중');
  expect(missing).toContain('같은 회차에 자료를 보완한 뒤 다시 진행할 수 있습니다.');
  expect(missing).toContain('계약 목록');
  expect(offline).toContain('자료를 확인할 수 없어 이 회차가 대기 중입니다.');
  expect(offline).toContain('계약 현황');
});

test('같은 회차 재개와 중복 실행 차단을 별도 상태로 표시한다', () => {
  const resumable = renderStatus({ kind: 'resumable', resumeStage: '최초 검수' });
  const duplicate = renderStatus({ kind: 'duplicate-blocked' });

  expect(resumable).toContain('같은 회차를 이어서 진행할 수 있습니다.');
  expect(resumable).toContain('재개 위치: 최초 검수');
  expect(duplicate).toContain('이 예약 회차는 이미 처리되어 중복 실행을 막았습니다.');
  expect(duplicate).toContain('role="alert"');
});

test('서버가 회차 snapshot을 제공하지 않으면 현재 설정으로 대신 표시하지 않는다', () => {
  const markup = renderToStaticMarkup(
    createElement(CompanyFlowScheduleStatus, {
      snapshot: null,
      status: { kind: 'running', stage: '자료 확인' },
    }),
  );

  expect(markup).toContain('회차 snapshot을 확인할 수 없습니다.');
  expect(markup).toContain('현재 일정 설정을 과거 회차의 설정으로 간주하지 않습니다.');
  expect(markup).not.toContain('회사 주간 보고서');
  expect(markup).not.toContain('계약 목록');
});
