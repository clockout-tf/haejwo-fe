'use client';

import { useState } from 'react';
import type { DeliveryConfig, RecipientInput, ReportSection } from '@/shared/api/generated/types';
import '../settings/report-defaults.css';

export function DeliveryEditor({
  value,
  sections,
  onChange,
}: {
  value: DeliveryConfig;
  sections: ReportSection[];
  onChange: (value: DeliveryConfig) => void;
}) {
  const [keys, setKeys] = useState(() => value.recipients.map(() => crypto.randomUUID()));
  function updateRecipient(index: number, update: Partial<RecipientInput>) {
    onChange({
      ...value,
      recipients: value.recipients.map((recipient, i) =>
        i === index ? { ...recipient, ...update } : recipient,
      ),
    });
  }

  return (
    <fieldset className="report-defaults-group">
      <legend>보고서 전달 대상</legend>
      <p className="muted">
        받는 사람마다 공개할 보고서 항목을 선택하세요. 변경하면 재승인이 필요합니다. 기존 첨부와
        저장 위치 설정은 유지됩니다.
      </p>
      {value.recipients.map((recipient, index) => (
        <fieldset className="report-recipient" key={keys[index]}>
          <legend>전달 대상 {index + 1}</legend>
          <label className="report-defaults-field">
            이메일
            <input
              type="email"
              value={recipient.email}
              onChange={(event) => updateRecipient(index, { email: event.target.value })}
            />
          </label>
          <label className="report-defaults-field">
            메일 구분
            <select
              value={recipient.address_kind}
              onChange={(event) =>
                updateRecipient(index, { address_kind: event.target.value === 'cc' ? 'cc' : 'to' })
              }
            >
              <option value="to">받는 사람</option>
              <option value="cc">참조(CC)</option>
            </select>
          </label>
          <label className="report-defaults-field">
            전달 역할
            <select
              value={recipient.recipient_role}
              onChange={(event) =>
                updateRecipient(index, {
                  recipient_role: event.target.value === 'reference' ? 'reference' : 'recipient',
                })
              }
            >
              <option value="recipient">수신</option>
              <option value="reference">참고</option>
            </select>
          </label>
          <fieldset>
            <legend>공개할 보고서 항목</legend>
            {sections.map((section) => (
              <label key={section.id} className="report-defaults-check">
                <input
                  type="checkbox"
                  checked={recipient.visible_section_ids.includes(section.id)}
                  onChange={(event) =>
                    updateRecipient(index, {
                      visible_section_ids: event.target.checked
                        ? [...recipient.visible_section_ids, section.id]
                        : recipient.visible_section_ids.filter((id) => id !== section.id),
                    })
                  }
                />
                {section.title || '제목 없는 항목'}
              </label>
            ))}
            {!sections.length && <p>공개할 보고서 항목이 없습니다.</p>}
          </fieldset>
          <button
            type="button"
            className="text-button"
            onClick={() => {
              setKeys((current) => current.filter((_, i) => i !== index));
              onChange({ ...value, recipients: value.recipients.filter((_, i) => i !== index) });
            }}
          >
            전달 대상 삭제
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        className="secondary"
        onClick={() => {
          setKeys((current) => [...current, crypto.randomUUID()]);
          onChange({
            ...value,
            recipients: [
              ...value.recipients,
              {
                email: '',
                address_kind: 'to',
                recipient_role: 'recipient',
                visible_section_ids: [],
                attachment_ref_ids: [],
              },
            ],
          });
        }}
      >
        전달 대상 추가
      </button>
    </fieldset>
  );
}
