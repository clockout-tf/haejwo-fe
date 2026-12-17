import { expect, test } from 'vitest';
import {
  availableCompanyPcOutputs,
  canSelectCompanyPcOutput,
  selectCompanyPcOutput,
} from '@/features/report/company-report-pc-output';
import type { DeliveryConfig, Revision, Source } from '@/shared/api/generated/types';

const report = {
  actor_scope: {
    owner: { kind: 'company', company_id: 'company' },
    context: { kind: 'company', company_id: 'company', org_id: null },
    assignee_user_id: 'assignee',
    created_by: 'company-admin',
    authz_revision: 1,
  },
  access_mode: 'editor',
  completion_policy: 'independent_review',
} satisfies Pick<Revision, 'actor_scope' | 'access_mode' | 'completion_policy'>;

test('PC 출력 위치는 회사 flow의 현재 작성 담당자에게만 제공한다', () => {
  expect(canSelectCompanyPcOutput(report, 'assignee')).toBe(true);
  expect(canSelectCompanyPcOutput(report, 'company-admin')).toBe(false);
  expect(canSelectCompanyPcOutput(report, undefined)).toBe(false);
  expect(canSelectCompanyPcOutput({ ...report, access_mode: 'projected' }, 'assignee')).toBe(false);
  expect(canSelectCompanyPcOutput({ ...report, access_mode: undefined }, 'assignee')).toBe(false);
  expect(
    canSelectCompanyPcOutput({ ...report, completion_policy: 'private_finalize' }, 'assignee'),
  ).toBe(false);
  expect(
    canSelectCompanyPcOutput(
      {
        ...report,
        actor_scope: { ...report.actor_scope, owner: { kind: 'user', user_id: 'assignee' } },
      },
      'assignee',
    ),
  ).toBe(false);
});

const pc = {
  id: 'active',
  kind: 'pc',
  purpose: 'output',
  status: 'active',
  device_id: 'device',
  locator: 'opaque',
  classification_defaults: [],
} satisfies Source;

test('내 자료 목록에서 활성 PC 출력 폴더만 선택 후보가 된다', () => {
  const sources: Source[] = [
    { ...pc, id: 'input', purpose: 'input' },
    { ...pc, id: 'drive', kind: 'drive' },
    pc,
    { ...pc, id: 'disconnected', status: 'disconnected' },
    { ...pc, id: 'no-device', device_id: undefined },
  ];
  expect(availableCompanyPcOutputs(sources)).toEqual([pc]);
});

test('선택과 해제는 기존 수신·첨부를 보존하며 같은 위치를 중복 추가하지 않는다', () => {
  const original: DeliveryConfig = {
    recipients: [
      {
        email: 'reviewer@example.test',
        address_kind: 'to',
        recipient_role: 'recipient',
        visible_section_ids: ['published'],
        attachment_ref_ids: [],
      },
    ],
    attachment_ref_ids: ['attachment'],
    output_format: 'pdf',
    output_source_ids: ['other-pc'],
  };
  const selected = selectCompanyPcOutput(original, pc.id, true);
  expect(selected).toEqual({ ...original, output_source_ids: ['other-pc', pc.id] });
  expect(selectCompanyPcOutput(selected, pc.id, true)).toEqual(selected);
  expect(selectCompanyPcOutput(selected, pc.id, false)).toEqual(original);
});
