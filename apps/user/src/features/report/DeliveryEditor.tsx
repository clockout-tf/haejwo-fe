'use client';

import { useRef, useState } from 'react';
import type { DeliveryConfig, RecipientInput, ReportSection } from '@/shared/api/generated/types';
import '../settings/report-defaults.css';

type RecipientForm = { index: number | null; recipient: RecipientInput };

export function DeliveryEditor({
  value,
  sections,
  disabled,
  showReapprovalNotice = true,
  onChange,
}: {
  value: DeliveryConfig;
  sections: Pick<ReportSection, 'id' | 'title'>[];
  disabled: boolean;
  showReapprovalNotice?: boolean;
  onChange: (value: DeliveryConfig) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [pending, setPending] = useState<RecipientForm | null>(null);
  const { recipients } = value;
  const recipient = pending?.recipient;
  const adding = pending?.index === null;
  const title = adding ? '전달 대상 추가' : '전달 대상 수정';

  function open(index: number | null) {
    setPending({
      index,
      recipient:
        index === null
          ? {
              email: '',
              address_kind: 'to',
              recipient_role: 'recipient',
              visible_section_ids: [],
              attachment_ref_ids: [],
            }
          : recipients[index],
    });
    dialog.current?.showModal();
    requestAnimationFrame(() => dialog.current?.querySelector('input')?.focus());
  }

  function updateRecipient(update: Partial<RecipientInput>) {
    setPending((old) => old && { ...old, recipient: { ...old.recipient, ...update } });
  }

  function save() {
    if (disabled || !pending || !dialog.current?.querySelector('input')?.reportValidity()) return;
    const next = adding
      ? [...recipients, pending.recipient]
      : recipients.map((item, index) => (index === pending.index ? pending.recipient : item));
    onChange({ ...value, recipients: next });
    dialog.current.close();
  }

  function remove() {
    if (disabled || !pending || adding || !confirm('이 전달 대상을 삭제할까요?')) return;
    onChange({ ...value, recipients: recipients.filter((_, i) => i !== pending.index) });
    dialog.current?.close();
  }

  return (
    <section className="panel report-support-panel" aria-label="전달 대상">
      <header className="panel-head">
        <h3>
          전달 대상 <small>{recipients.length}명</small>
        </h3>
        <button
          type="button"
          className="text-button"
          data-flow-practice="delivery-tab"
          aria-label="전달 대상 추가"
          disabled={disabled}
          onClick={() => open(null)}
        >
          ＋ 추가
        </button>
      </header>
      {recipients.length ? (
        <ul className="report-followup-list">
          {recipients.map((person, index) => (
            <li key={person.email + person.address_kind}>
              <div className="draft-task-row">
                <div>
                  <strong>{person.email}</strong>
                  <small>{person.address_kind === 'cc' ? '참조' : '받는 사람'}</small>
                </div>
                <button
                  type="button"
                  className="text-button"
                  aria-label={`${person.email} 수정`}
                  disabled={disabled}
                  onClick={() => open(index)}
                >
                  수정
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">지정된 전달 대상이 없습니다.</p>
      )}
      <dialog
        className="flow-dialog draft-task-dialog report-editor-delivery-panel"
        ref={dialog}
        onClose={() => setPending(null)}
        aria-labelledby="recipient-title"
      >
        {recipient && (
          <>
            <h3 id="recipient-title">{title}</h3>
            <fieldset
              disabled={disabled}
              className="report-editor-fields"
              id="flow-practice-delivery-editor"
            >
              <legend className="visually-hidden">{title}</legend>
              <div className="report-recipient-fields">
                <label className="report-defaults-field">
                  이메일
                  <input
                    id="flow-practice-recipient-email"
                    required
                    type="email"
                    value={recipient.email}
                    onChange={(event) => updateRecipient({ email: event.target.value })}
                  />
                </label>
                <label className="report-defaults-field">
                  메일 구분
                  <select
                    value={recipient.address_kind}
                    onChange={(event) =>
                      updateRecipient({
                        address_kind: event.target.value === 'cc' ? 'cc' : 'to',
                      })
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
                      updateRecipient({
                        recipient_role:
                          event.target.value === 'reference' ? 'reference' : 'recipient',
                      })
                    }
                  >
                    <option value="recipient">수신</option>
                    <option value="reference">참고</option>
                  </select>
                </label>
              </div>
              <fieldset
                className="report-recipient-visibility"
                id="flow-practice-recipient-visibility"
              >
                <legend>공개할 보고서 항목</legend>
                <div className="report-recipient-section-list">
                  {sections.map((section) => (
                    <label key={section.id} className="report-defaults-check">
                      <input
                        type="checkbox"
                        checked={recipient.visible_section_ids.includes(section.id)}
                        onChange={(event) =>
                          updateRecipient({
                            visible_section_ids: event.target.checked
                              ? [...recipient.visible_section_ids, section.id]
                              : recipient.visible_section_ids.filter((id) => id !== section.id),
                          })
                        }
                      />
                      <span>{section.title || '제목 없는 항목'}</span>
                    </label>
                  ))}
                  {!sections.length && <p>공개할 보고서 항목이 없습니다.</p>}
                </div>
              </fieldset>

              {showReapprovalNotice && (
                <p className="muted">전달 대상을 변경하면 재승인이 필요합니다.</p>
              )}
            </fieldset>
            <footer>
              {!adding && (
                <button
                  type="button"
                  disabled={disabled}
                  className="text-button danger"
                  onClick={remove}
                >
                  삭제
                </button>
              )}
              <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
                취소
              </button>
              <button
                id="apply-draft-recipients"
                type="button"
                disabled={disabled || !recipient.email.trim()}
                onClick={save}
              >
                {adding ? '추가' : '수정 완료'}
              </button>
            </footer>
          </>
        )}
      </dialog>
    </section>
  );
}
