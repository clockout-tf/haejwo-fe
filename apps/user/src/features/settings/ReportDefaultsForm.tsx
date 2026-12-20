'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { ApiError, call } from '@/shared/api/client';
import type {
  RecipientInput,
  ReportDefaults,
  Settings,
  Source,
} from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { ErrorState } from '@/shared/ui';
import { LoadingSkeleton } from '@/shared/ui/LoadingSkeleton';
import { ReviewerPicker } from '@/shared/ui/ReviewerPicker';
import './report-defaults.css';

const modes: { id: ReportDefaults['input_modes'][number]; label: string }[] = [
  { id: 'direct', label: '직접 파일 첨부' },
  { id: 'automatic', label: '자동 수집' },
  { id: 'recording', label: '녹음' },
];

export function ReportDefaultsForm({
  settings,
  onSaved,
}: {
  settings: Settings;
  onSaved: () => void;
}) {
  const [defaults, setDefaults] = useState(settings.defaults);
  const [recipientKeys, setRecipientKeys] = useState(() =>
    settings.defaults.recipients.map(() => crypto.randomUUID()),
  );
  const dashboard = useApi('getDashboard');
  const sources = usePagedApi('listSources', { query: { limit: 100 } });
  const action = useAction();
  const queryClient = useQueryClient();
  const request = useRef<{ payload: string; key: string } | null>(null);
  const [conflict, setConflict] = useState(false);
  const availableSources = sources.data?.items.filter((source) => source.status === 'active') || [];

  function updateRecipient(index: number, change: Partial<RecipientInput>) {
    setDefaults((current) => ({
      ...current,
      recipients: current.recipients.map((recipient, i) =>
        i === index ? { ...recipient, ...change } : recipient,
      ),
    }));
  }

  function toggleSource(source: Source, checked: boolean) {
    const key = source.purpose === 'input' ? 'input_source_ids' : 'output_source_ids';
    setDefaults((current) => ({
      ...current,
      [key]: checked ? [...current[key], source.id] : current[key].filter((id) => id !== source.id),
    }));
  }

  async function save() {
    const body = { expected_settings_version: settings.settings_version, defaults };
    const payload = JSON.stringify(body);
    if (request.current?.payload !== payload)
      request.current = { payload, key: crypto.randomUUID() };
    const saved = await action.run(
      async () => {
        try {
          const updated = await call('updateSettings', { body, key: request.current?.key });
          request.current = null;
          return updated;
        } catch (error) {
          if (error instanceof ApiError && error.status === 409) setConflict(true);
          throw error;
        }
      },
      '',
      { invalidateOnFailure: false },
    );
    if (saved) onSaved();
  }

  return (
    <form
      className="report-defaults"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="defaults-actions">
        <h2>양식 및 검토자</h2>
        <button
          type="submit"
          className="primary"
          disabled={action.busy || conflict || defaults.input_modes.length === 0}
        >
          {action.busy ? '저장 중…' : '기본값 저장'}
        </button>
        <ErrorState error={action.error} />
        {conflict && (
          <p role="alert">
            서버 설정이 변경되었습니다. 현재 입력을 보관하려면 먼저 내용을 복사합니다.
            <button
              type="button"
              className="secondary"
              disabled={action.busy}
              onClick={() => {
                if (window.confirm('현재 입력을 버리고 최신 설정을 불러옵니다.')) {
                  void action.run(
                    async () => {
                      const latest = await call('getSettings');
                      queryClient.setQueryData(['getSettings', {}, {}], latest);
                    },
                    '',
                    { invalidateQueries: false },
                  );
                }
              }}
            >
              최신 설정 불러오기
            </button>
          </p>
        )}
      </div>
      {dashboard.error && <ErrorState error={dashboard.error} />}
      <label className="report-defaults-field">
        기본 보고서 양식
        <select
          aria-label="기본 보고서 양식"
          value={defaults.template_id || ''}
          disabled={!dashboard.data}
          onChange={(event) =>
            setDefaults((current) => ({ ...current, template_id: event.target.value || undefined }))
          }
        >
          <option value="">선택하지 않음</option>
          {defaults.template_id &&
            !dashboard.data?.templates.some((template) => template.id === defaults.template_id) && (
              <option value={defaults.template_id}>현재 선택한 양식은 사용할 수 없습니다</option>
            )}
          {dashboard.data?.templates.map((template) => (
            <option key={template.id} value={template.id}>
              {template.title} · v{template.version}
            </option>
          ))}
        </select>
      </label>
      <ReviewerPicker
        context={defaults.work_context}
        selectedId={defaults.reviewer_id}
        onSelect={(reviewer_id) => setDefaults((current) => ({ ...current, reviewer_id }))}
      />
      {defaults.reviewer_id && (
        <button
          type="button"
          className="text-button"
          onClick={() => setDefaults((current) => ({ ...current, reviewer_id: undefined }))}
        >
          기본 검토자 선택 해제
        </button>
      )}
      <fieldset className="report-defaults-group">
        <legend>자료 입력 방식</legend>
        <div className="defaults-options">
          {modes.map((mode) => (
            <label key={mode.id} className="report-defaults-check">
              <input
                type="checkbox"
                checked={defaults.input_modes.includes(mode.id)}
                onChange={(event) =>
                  setDefaults((current) => ({
                    ...current,
                    input_modes: event.target.checked
                      ? [...current.input_modes, mode.id]
                      : current.input_modes.filter((item) => item !== mode.id),
                  }))
                }
              />
              {mode.label}
            </label>
          ))}
        </div>
        {defaults.input_modes.length === 0 && (
          <p role="alert">자료 입력 방식을 하나 이상 선택해야 합니다.</p>
        )}
        {defaults.input_modes.includes('automatic') && (
          <label className="report-defaults-field">
            자동 수집 제목 조건{' '}
            <input
              value={defaults.title_query || ''}
              onChange={(event) =>
                setDefaults((current) => ({ ...current, title_query: event.target.value }))
              }
              placeholder="선택 사항"
            />
          </label>
        )}
      </fieldset>
      <fieldset className="report-defaults-group defaults-recipients">
        <legend>받는 사람 및 참조</legend>
        <p className="muted">보고서는 기본적으로 비공개입니다.</p>
        {defaults.recipients.map((recipient, index) => (
          <div className="report-recipient" key={recipientKeys[index]}>
            <label className="report-defaults-field">
              이메일
              <input
                type="email"
                required
                aria-label={`받는 사람 이메일 ${index + 1}`}
                value={recipient.email}
                onChange={(event) => updateRecipient(index, { email: event.target.value })}
                placeholder="name@example.com"
              />
            </label>
            <label className="report-defaults-field">
              메일 구분
              <select
                aria-label={`메일 구분 ${index + 1}`}
                value={recipient.address_kind}
                onChange={(event) =>
                  updateRecipient(index, {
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
                aria-label={`전달 역할 ${index + 1}`}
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
            <button
              type="button"
              className="text-button"
              aria-label={`받는 사람 ${index + 1} 삭제`}
              onClick={() => {
                setRecipientKeys((current) => current.filter((_, i) => i !== index));
                setDefaults((current) => ({
                  ...current,
                  recipients: current.recipients.filter((_, i) => i !== index),
                }));
              }}
            >
              삭제
            </button>
          </div>
        ))}
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setRecipientKeys((current) => [...current, crypto.randomUUID()]);
            setDefaults((current) => ({
              ...current,
              recipients: [
                ...current.recipients,
                {
                  email: '',
                  address_kind: 'to',
                  recipient_role: 'recipient',
                  visible_section_ids: [],
                  attachment_ref_ids: [],
                },
              ],
            }));
          }}
        >
          받는 사람 추가
        </button>
      </fieldset>
      <fieldset className="report-defaults-group" aria-label="연결된 폴더">
        <legend>
          <span className="defaults-folder-heading">
            <span>연결된 폴더</span>
            <a href="/mypage?section=sources">자료 연결 관리</a>
          </span>
        </legend>
        {sources.error && <ErrorState error={sources.error} />}
        {sources.isLoading && (
          <LoadingSkeleton variant="line" label="연결된 위치를 불러오는 중입니다." />
        )}
        {(['input', 'output'] as const).map((purpose) => {
          const locations = availableSources.filter((source) => source.purpose === purpose);
          if (!locations.length) return null;
          const selected =
            purpose === 'input' ? defaults.input_source_ids : defaults.output_source_ids;
          return (
            <fieldset
              className="defaults-locations"
              key={purpose}
              aria-label={purpose === 'input' ? '자료 수집' : '보고서 저장'}
            >
              <span className="muted">{purpose === 'input' ? '자료 수집' : '보고서 저장'}</span>
              <div className="defaults-options">
                {locations.map((source, index) => (
                  <label key={source.id} className="report-defaults-check">
                    <input
                      type="checkbox"
                      checked={selected.includes(source.id)}
                      onChange={(event) => toggleSource(source, event.target.checked)}
                    />
                    {source.kind === 'drive' ? 'Google Drive' : 'PC 폴더'}
                    {locations.some((other) => other !== source && other.kind === source.kind) &&
                      ` ${index + 1}`}
                  </label>
                ))}
              </div>
            </fieldset>
          );
        })}
        {!sources.isLoading && !sources.error && availableSources.length === 0 && (
          <p className="muted">연결된 위치가 없습니다.</p>
        )}
        {sources.hasNextPage && (
          <button
            type="button"
            className="secondary"
            disabled={sources.isFetchingNextPage}
            onClick={() => void sources.fetchNextPage()}
          >
            연결된 위치 더 보기
          </button>
        )}
      </fieldset>
    </form>
  );
}
