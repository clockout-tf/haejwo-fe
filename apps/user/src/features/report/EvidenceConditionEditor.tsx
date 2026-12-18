'use client';

import type { EvidenceCondition, EvidenceFieldDefinition } from '@/shared/api/generated/types';
import { useStableItemKeys } from './useStableItemKeys';

const evidenceRuleLabels: Record<EvidenceCondition['rule_key'], string> = {
  delivery: '담당자가 증빙을 제출하면 확인',
  gmail_send: 'Gmail 발송 기록으로 확인',
  receipt_confirmation: '지정 수신자의 확인으로 판정',
  manual: '독립 검토자가 직접 판정',
};

export function createEvidenceCondition(): EvidenceCondition {
  return {
    description: '',
    required_information: [],
    allow_links: false,
    rule_key: 'delivery',
    rule_parameters: { require_link: false, require_description: false },
  };
}

function createRuleParameters(
  ruleKey: EvidenceCondition['rule_key'],
): EvidenceCondition['rule_parameters'] {
  switch (ruleKey) {
    case 'delivery':
      return { require_link: false, require_description: false };
    case 'gmail_send':
      return { recipient_email: '' };
    case 'receipt_confirmation':
      return { recipient_user_id: '', recipient_email: '' };
    case 'manual':
      return {};
  }
}

function updateRuleParameter(
  condition: EvidenceCondition,
  key: string,
  value: string | boolean,
): EvidenceCondition {
  return {
    ...condition,
    rule_parameters: {
      ...(condition.rule_parameters as object),
      [key]: value,
    } as EvidenceCondition['rule_parameters'],
  };
}

export function EvidenceConditionEditor({
  id,
  value,
  onChange,
}: {
  id?: string;
  value: EvidenceCondition;
  onChange: (value: EvidenceCondition) => void;
}) {
  const fieldKeys = useStableItemKeys(value.required_information.length);
  const parameters = value.rule_parameters as Record<string, unknown>;

  function updateRequiredField(index: number, update: Partial<EvidenceFieldDefinition>) {
    onChange({
      ...value,
      required_information: value.required_information.map((field, position) =>
        position === index ? { ...field, ...update } : field,
      ),
    });
  }

  return (
    <div className="report-followup-condition" id={id}>
      <label>
        증빙 조건 설명
        <textarea
          rows={2}
          value={value.description}
          onChange={(event) => onChange({ ...value, description: event.target.value })}
        />
      </label>
      <div className="report-followup-field-list">
        <div className="report-followup-subsection-heading">
          <h5>제출할 필수 정보</h5>
          <button
            type="button"
            className="text-button"
            onClick={() => {
              fieldKeys.add();
              onChange({
                ...value,
                required_information: [
                  ...value.required_information,
                  { key: '', label: '', type: 'text', required: true },
                ],
              });
            }}
          >
            항목 추가
          </button>
        </div>
        {value.required_information.map((field, index) => (
          <div className="report-followup-definition" key={fieldKeys.keys[index]}>
            <label>
              내부 키
              <input
                value={field.key}
                onChange={(event) => updateRequiredField(index, { key: event.target.value })}
              />
            </label>
            <label>
              표시 이름
              <input
                value={field.label}
                onChange={(event) => updateRequiredField(index, { label: event.target.value })}
              />
            </label>
            <label>
              입력 유형
              <select
                value={field.type}
                onChange={(event) =>
                  updateRequiredField(index, {
                    type: event.target.value as EvidenceFieldDefinition['type'],
                  })
                }
              >
                <option value="text">텍스트</option>
                <option value="number">숫자</option>
                <option value="integer">정수</option>
                <option value="boolean">예/아니요</option>
                <option value="date">날짜</option>
                <option value="url">링크</option>
              </select>
            </label>
            <label className="report-followup-check">
              <input
                type="checkbox"
                checked={field.required}
                onChange={(event) => updateRequiredField(index, { required: event.target.checked })}
              />
              필수
            </label>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                fieldKeys.remove(index);
                onChange({
                  ...value,
                  required_information: value.required_information.filter(
                    (_, position) => position !== index,
                  ),
                });
              }}
            >
              삭제
            </button>
          </div>
        ))}
        {!value.required_information.length && (
          <p className="report-followup-hint">필요한 제출 정보가 있으면 추가하세요.</p>
        )}
      </div>
      <label className="report-followup-check">
        <input
          type="checkbox"
          checked={value.allow_links}
          onChange={(event) => onChange({ ...value, allow_links: event.target.checked })}
        />
        제출할 때 링크 허용
      </label>
      <label>
        판정 방식
        <select
          value={value.rule_key}
          onChange={(event) => {
            const ruleKey = event.target.value as EvidenceCondition['rule_key'];
            onChange({
              ...value,
              rule_key: ruleKey,
              rule_parameters: createRuleParameters(ruleKey),
            });
          }}
        >
          {Object.entries(evidenceRuleLabels).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {value.rule_key === 'delivery' && (
        <div className="report-followup-checks">
          <label className="report-followup-check">
            <input
              type="checkbox"
              checked={parameters.require_link === true}
              onChange={(event) =>
                onChange(updateRuleParameter(value, 'require_link', event.target.checked))
              }
            />
            링크 제출 필수
          </label>
          <label className="report-followup-check">
            <input
              type="checkbox"
              checked={parameters.require_description === true}
              onChange={(event) =>
                onChange(updateRuleParameter(value, 'require_description', event.target.checked))
              }
            />
            설명 작성 필수
          </label>
        </div>
      )}
      {value.rule_key === 'gmail_send' && (
        <label>
          승인된 발송 대상 이메일
          <input
            type="email"
            value={typeof parameters.recipient_email === 'string' ? parameters.recipient_email : ''}
            onChange={(event) =>
              onChange(updateRuleParameter(value, 'recipient_email', event.target.value))
            }
          />
        </label>
      )}
      {value.rule_key === 'receipt_confirmation' && (
        <div className="report-followup-definition">
          <label>
            지정 수신자 사용자 ID
            <input
              value={
                typeof parameters.recipient_user_id === 'string' ? parameters.recipient_user_id : ''
              }
              onChange={(event) =>
                onChange(updateRuleParameter(value, 'recipient_user_id', event.target.value))
              }
            />
          </label>
          <label>
            지정 수신자 이메일
            <input
              type="email"
              value={
                typeof parameters.recipient_email === 'string' ? parameters.recipient_email : ''
              }
              onChange={(event) =>
                onChange(updateRuleParameter(value, 'recipient_email', event.target.value))
              }
            />
          </label>
        </div>
      )}
    </div>
  );
}
