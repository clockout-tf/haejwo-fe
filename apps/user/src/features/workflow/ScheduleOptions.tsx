import type {
  RecipientInput,
  ReportDefaults,
  Source,
  Template,
} from '@/shared/api/generated/types';
import { useApi, usePagedApi } from '@/shared/api/hooks';
import { PageMore, QueryState } from '@/shared/ui';
import { ReviewerPicker } from '@/shared/ui/ReviewerPicker';
import { DeliveryEditor } from '../report/DeliveryEditor';
import { InputRoleSourceMappings } from './InputRoleSourceMappings';

const modes = [
  ['direct', '파일'],
  ['automatic', '자동 수집'],
  ['recording', '녹음'],
] as const;

function sectionOptions(template?: Template) {
  const sections = template?.schema.sections;
  if (!Array.isArray(sections)) return [];
  return sections.flatMap((item) =>
    typeof item?.id === 'string' && typeof item.title === 'string'
      ? [{ id: item.id as string, title: item.title as string }]
      : [],
  );
}

function SourceChoices({
  query,
  purpose,
  selected,
  onChange,
}: {
  query: ReturnType<typeof usePagedApi<'listSources'>>;
  purpose: Source['purpose'];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const sources =
    query.data?.items.filter((s) => s.purpose === purpose && s.status === 'active') ?? [];
  const missing = selected.filter((id) => !sources.some((s) => s.id === id));
  return (
    <QueryState query={query}>
      {sources.map((source, i) => (
        <label key={source.id} className="schedule-check">
          <input
            type="checkbox"
            checked={selected.includes(source.id)}
            onChange={(e) =>
              onChange(
                e.target.checked
                  ? [...selected, source.id]
                  : selected.filter((id) => id !== source.id),
              )
            }
          />
          {source.kind === 'drive' ? 'Google Drive' : 'PC'} ·{' '}
          {source.kind === 'pc' ? source.locator : `폴더 ${i + 1}`}
        </label>
      ))}
      {!sources.length && !query.hasNextPage && (
        <p className="muted">
          연결된 {purpose === 'input' ? '자료 출처' : '저장 위치'}가 없습니다. 마이페이지의 연결과
          자료에서 추가합니다.
        </p>
      )}
      <PageMore query={query} />
      {!query.hasNextPage &&
        missing.map((id, i) => (
          <label className="schedule-check" key={id}>
            <input
              type="checkbox"
              checked
              onChange={() => onChange(selected.filter((item) => item !== id))}
            />
            기존 연결 {i + 1} · 상태 확인 필요
          </label>
        ))}
    </QueryState>
  );
}

const permissions = [
  ['attachment_ref_ids', '첨부 자료 참조'],
  ['visible_followup_keys', '공개할 후속 업무'],
  ['visible_assignee_keys', '담당자를 공개할 업무'],
  ['visible_deadline_keys', '기한을 공개할 업무'],
  ['visible_source_ref_keys', '공개할 원문 근거'],
  ['visible_recipient_emails', '공개할 수신자 이메일'],
] as const;

function RecipientPermissions({
  recipient,
  onChange,
}: {
  recipient: RecipientInput;
  onChange: (recipient: RecipientInput) => void;
}) {
  return (
    <details>
      <summary>{recipient.email} · 추가 공개 설정</summary>
      <div className="schedule-fields">
        <label className="schedule-check">
          <input
            type="checkbox"
            checked={!!recipient.required_recipient}
            onChange={(e) => onChange({ ...recipient, required_recipient: e.target.checked })}
          />
          필수 수신자
        </label>
        {permissions.map(([key, label]) => (
          <label key={key}>
            {label}
            <textarea
              rows={2}
              placeholder="한 줄에 하나씩 입력"
              defaultValue={recipient[key]?.join('\n')}
              onChange={(e) =>
                onChange({
                  ...recipient,
                  [key]: e.target.value
                    .split('\n')
                    .map((line) => line.trim())
                    .filter(Boolean),
                })
              }
            />
          </label>
        ))}
      </div>
    </details>
  );
}
export function ScheduleOptions({
  value,
  onChange,
  busy,
}: {
  value: ReportDefaults;
  onChange: (next: ReportDefaults) => void;
  busy: boolean;
}) {
  const dashboard = useApi('getDashboard');
  const template = dashboard.data?.templates.find((t) => t.id === value.template_id);
  const detail = useApi(
    'getTemplate',
    { path: { template_id: template?.id ?? '' } },
    template?.definition_format === 'flow_v2' && !template.editor_definition,
  );
  const definition = detail.data?.id === template?.id && detail.data ? detail.data : template;
  const sections = definition?.editor_definition?.document_spec.groups ?? sectionOptions(template);
  const automatic = value.input_modes.includes('automatic');
  const sources = usePagedApi('listSources', { query: { limit: 100 } });
  const available =
    sources.data?.items.filter((s) => s.purpose === 'input' && s.status === 'active') ?? [];
  const selectedModes = modes
    .filter(([id]) => value.input_modes.includes(id))
    .map(([, label]) => label);
  return (
    <>
      <details className="schedule-section">
        <summary>
          자료 수집 <span>{selectedModes.join(' · ') || '선택 필요'}</span>
        </summary>
        <div className="schedule-fields">
          <div className="schedule-modes">
            {modes.map(([id, label]) => (
              <label className="schedule-check" key={id}>
                <input
                  type="checkbox"
                  checked={value.input_modes.includes(id)}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      input_modes: e.target.checked
                        ? [...value.input_modes, id]
                        : value.input_modes.filter((m) => m !== id),
                    })
                  }
                />
                {label}
              </label>
            ))}
          </div>
          {automatic && (
            <>
              <label>
                제목 검색어
                <input
                  value={value.title_query ?? ''}
                  maxLength={200}
                  placeholder="비워 두면 모든 제목을 검색합니다"
                  onChange={(e) => onChange({ ...value, title_query: e.target.value })}
                />
              </label>
              <SourceChoices
                query={sources}
                purpose="input"
                selected={value.input_source_ids}
                onChange={(ids) =>
                  onChange({
                    ...value,
                    input_source_ids: ids,
                    role_mappings: value.role_mappings?.flatMap((row) => {
                      const source_ids = row.source_ids.filter((id) => ids.includes(id));
                      return source_ids.length ? [{ ...row, source_ids }] : [];
                    }),
                  })
                }
              />
              {value.input_source_ids.length > 0 && (
                <InputRoleSourceMappings
                  roles={definition?.input_roles ?? []}
                  sources={available}
                  selectedSourceIds={value.input_source_ids}
                  value={value.role_mappings ?? []}
                  onChange={(role_mappings) => onChange({ ...value, role_mappings })}
                />
              )}
            </>
          )}
        </div>
      </details>
      <details className="schedule-section">
        <summary>
          검토자 <span>{value.reviewer_id ? '지정됨' : '미지정'}</span>
        </summary>
        <div className="schedule-fields">
          <ReviewerPicker
            context={value.work_context}
            selectedId={value.reviewer_id}
            onSelect={(reviewer_id) => onChange({ ...value, reviewer_id })}
          />
          {value.reviewer_id && (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                const next = { ...value };
                delete next.reviewer_id;
                onChange(next);
              }}
            >
              검토자 지정 해제
            </button>
          )}
        </div>
      </details>
      <div className="schedule-recipients draft-followup-host">
        <DeliveryEditor
          showReapprovalNotice={false}
          disabled={busy}
          value={{
            recipients: value.recipients,
            output_source_ids: value.output_source_ids,
            attachment_ref_ids: [],
            output_format: 'pdf',
          }}
          sections={sections}
          onChange={({ recipients }) => onChange({ ...value, recipients })}
        />
        {value.recipients.map((recipient, index) => (
          <RecipientPermissions
            key={recipient.address_kind + recipient.email}
            recipient={recipient}
            onChange={(next) =>
              onChange({
                ...value,
                recipients: value.recipients.map((r, i) => (i === index ? next : r)),
              })
            }
          />
        ))}
      </div>
      <details className="schedule-section">
        <summary>
          저장 위치{' '}
          <span>
            {value.output_source_ids.length ? value.output_source_ids.length + '곳' : '미지정'}
          </span>
        </summary>
        <div className="schedule-fields">
          <SourceChoices
            query={sources}
            purpose="output"
            selected={value.output_source_ids}
            onChange={(output_source_ids) => onChange({ ...value, output_source_ids })}
          />
        </div>
      </details>
    </>
  );
}
