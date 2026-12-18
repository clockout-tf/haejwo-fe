import { expect, test } from 'vitest';
import { workflowInputModes } from '@/features/workflow/template-context';
import type { StartInput, Template, WorkContext } from '@/shared/api/generated/types';

const flowTemplate: Template = {
  id: 'flow',
  template_key: 'flow',
  version: 1,
  title: 'Flow 양식',
  schema: {},
  definition_format: 'flow_v2',
};

test('개인 일반 양식은 직접 입력·자동 수집·녹음을 함께 선택할 수 있다', () => {
  const chosen: StartInput['input_modes'] = ['direct', 'automatic', 'recording'];
  expect(workflowInputModes({ kind: 'personal' }, undefined, chosen)).toEqual(chosen);
});

test('개인 Flow 양식은 버전 숫자와 무관하게 direct만 허용한다', () => {
  const context: WorkContext = { kind: 'personal' };
  const newerFlowTemplate: Template = { ...flowTemplate, version: 99 };
  expect(workflowInputModes(context, flowTemplate, ['automatic', 'recording'])).toEqual(['direct']);
  expect(workflowInputModes(context, newerFlowTemplate, ['recording'])).toEqual(['direct']);
});

test('회사 DOCX와 회사 Flow 양식은 선택 입력 모드를 direct로 제한한다', () => {
  const company: WorkContext = { kind: 'company', company_id: 'acme', org_id: null };
  expect(workflowInputModes(company, undefined, ['automatic', 'recording'])).toEqual(['direct']);
  expect(workflowInputModes(company, flowTemplate, ['automatic', 'recording'])).toEqual(['direct']);
});
