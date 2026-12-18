import { describe, expect, test } from 'vitest';
import { contract } from '../src/shared/api/generated/contract';
import { validate } from '../src/shared/api/schema';

describe('개인 양식과 예약 회차 계약', () => {
  test('개인 양식의 사용 가능 상태를 응답에서 허용한다', () => {
    const template = {
      id: 'd046ac81-3cba-4700-a99f-efef1df06207',
      template_key: 'personal',
      version: 1,
      title: '내 양식',
      schema: {},
      enabled: false,
    };
    expect(
      validate(contract.operations.listMyTemplates.responseSchema, {
        items: [template],
        next_cursor: null,
      }),
    ).toEqual([]);
  });

  test('예약 회차의 양식 재선택 표시와 적용 동의를 허용한다', () => {
    const occurrence = {
      id: 'd046ac81-3cba-4700-a99f-efef1df06207',
      schedule_id: null,
      schedule_version: 1,
      scheduled_at: '2026-12-04T00:00:00Z',
      period_start: '2026-12-03T00:00:00Z',
      period_end: '2026-12-04T00:00:00Z',
      status: 'queued',
      workflow_id: null,
      template_action_required: true,
    };
    expect(
      validate(contract.operations.listOccurrences.responseSchema, {
        items: [occurrence],
        next_cursor: null,
      }),
    ).toEqual([]);
    expect(contract.schemas.SchedulePatch?.properties).toHaveProperty('apply_template_to_pending');
  });
});
