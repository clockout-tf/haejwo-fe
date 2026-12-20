import { useEffect, useRef, useState } from 'react';
import { call, operations } from '@/shared/api/client';
import type { ReportDefaults, ScheduleInput } from '@/shared/api/generated/types';
import { useAction } from '@/shared/api/hooks';
import { deref, validate } from '@/shared/api/schema';
import { Result } from '@/shared/ui';
import { Field } from '@/shared/ui/SchemaForm';
import { type ScheduleMutationIdentity, scheduleMutationIdentity } from './company-schedule';
import { ScheduleOptions } from './ScheduleOptions';

const properties = deref(operations.createSchedule.body).properties!;
const defaultsSchema = deref(properties.defaults);
const templateSchema = defaultsSchema.properties!.template_id;
const weekdays = ['월', '화', '수', '목', '금', '토', '일'];

export function ScheduleDialog({
  defaults,
  timezone,
  onClose,
}: {
  defaults: ReportDefaults;
  timezone: string;
  onClose: (saved: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const action = useAction();
  const requestIdentity = useRef<ScheduleMutationIdentity | null>(null);
  const [config, setConfig] = useState<ScheduleInput>({
    frequency: 'weekly',
    timezone,
    local_time: '09:00',
    defaults,
    period_rule: {},
    enabled: true,
  });
  const [weekday, setWeekday] = useState(0);
  const [day, setDay] = useState('1');
  const [days, setDays] = useState('');
  const [customPeriod, setCustomPeriod] = useState(false);
  const repeat =
    config.frequency === 'weekly'
      ? '매주 ' + weekdays[weekday] + '요일'
      : config.frequency === 'monthly'
        ? '매월 ' + day + '일'
        : '매일';
  const zone = config.timezone === 'Asia/Seoul' ? '한국 시간' : config.timezone;
  const [error, setError] = useState('');
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    function revealSection(event: Event) {
      const section = event.target;
      if (section instanceof HTMLDetailsElement && section.open)
        section.scrollIntoView({ block: 'nearest' });
    }
    node?.addEventListener('toggle', revealSection, true);
    return () => node?.removeEventListener('toggle', revealSection, true);
  }, []);
  async function submit() {
    const personal = { ...config.defaults };
    delete personal.work_context;
    delete personal.completion_policy;
    delete personal.scope_values;
    if (!personal.input_modes.length) {
      setError('자료 수집에서 입력 방식을 선택합니다.');
      return;
    }
    if (!personal.input_modes.includes('automatic')) {
      delete personal.role_mappings;
      delete personal.title_query;
      personal.input_source_ids = [];
    }
    const body: ScheduleInput = {
      ...config,
      defaults: personal,
      period_rule: customPeriod ? { days: Number(days) } : {},
      ...(config.frequency === 'weekly'
        ? { weekday }
        : config.frequency === 'monthly'
          ? { month_day: Number(day) }
          : {}),
    };
    const errors = validate(operations.createSchedule.body, body);
    setError(errors.join(' '));
    if (errors.length) return;
    const request = scheduleMutationIdentity(body, requestIdentity.current);
    requestIdentity.current = request;
    const saved = await action.run(() => call('createSchedule', { body, key: request.key }));
    if (saved) requestIdentity.current = null;
    if (saved) onClose(true);
  }
  return (
    <dialog
      className="flow-dialog schedule-dialog"
      ref={dialog}
      aria-labelledby="schedule-heading"
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        if (!action.busy) onClose(false);
      }}
    >
      <form
        className="schedule-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (dialog.current?.querySelector('dialog[open]')) return;
          void submit();
        }}
      >
        <header>
          <h2 id="schedule-heading">정기 보고 등록</h2>
          <p aria-live="polite">
            {repeat} {config.local_time} · {zone}
          </p>
        </header>
        <div className="schedule-scroll">
          <div className="schedule-fields">
            <Field
              name="template_id"
              schema={templateSchema}
              value={config.defaults.template_id}
              onChange={(value) => {
                const updated = { ...config.defaults };
                if (value !== updated.template_id) {
                  if (
                    updated.recipients.some((r) => r.visible_section_ids.length) &&
                    !window.confirm(
                      '양식을 바꾸면 전달 대상별 공개 항목을 다시 선택해야 합니다. 양식 변경을 진행합니다.',
                    )
                  )
                    return;
                  updated.recipients = updated.recipients.map((r) => ({
                    ...r,
                    visible_section_ids: [],
                  }));
                  delete updated.role_mappings;
                }
                if (typeof value === 'string') updated.template_id = value;
                else delete updated.template_id;
                setConfig({ ...config, defaults: updated });
              }}
            />
            <div className="schedule-row">
              <label>
                반복 주기
                <select
                  value={config.frequency}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      frequency: e.target.value as ScheduleInput['frequency'],
                    })
                  }
                >
                  <option value="daily">매일</option>
                  <option value="weekly">매주</option>
                  <option value="monthly">매월</option>
                </select>
              </label>
              {config.frequency === 'weekly' && (
                <label>
                  요일
                  <select value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
                    {weekdays.map((d, i) => (
                      <option key={d} value={i}>
                        {d}요일
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {config.frequency === 'monthly' && (
                <label>
                  실행일
                  <input
                    type="number"
                    min={1}
                    max={31}
                    required
                    value={day}
                    onChange={(e) => setDay(e.target.value)}
                  />
                </label>
              )}
              <label>
                실행 시각
                <input
                  type="time"
                  required
                  value={config.local_time}
                  onChange={(e) => setConfig({ ...config, local_time: e.target.value })}
                />
              </label>
            </div>
            <label className="schedule-check">
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
              />
              등록 후 일정 활성화
            </label>
          </div>
          <ScheduleOptions
            busy={action.busy}
            value={config.defaults}
            onChange={(defaults) => {
              setError('');
              setConfig({ ...config, defaults });
            }}
          />
          <details
            className="schedule-section"
            onInvalidCapture={(e) => {
              e.currentTarget.open = true;
            }}
          >
            <summary>
              시간대와 보고 기간 <span>{customPeriod ? '최근 ' + days + '일' : '주기 기준'}</span>
            </summary>
            <div className="schedule-fields">
              <label>
                시간대
                <input
                  required
                  value={config.timezone}
                  onChange={(e) => setConfig({ ...config, timezone: e.target.value })}
                />
              </label>
              <label>
                보고 기간
                <select
                  value={customPeriod ? 'custom' : 'previous'}
                  onChange={(e) => setCustomPeriod(e.target.value === 'custom')}
                >
                  <option value="previous">이전 실행 시각부터 이번 실행 시각까지</option>
                  <option value="custom">최근 며칠간의 자료</option>
                </select>
              </label>
              {customPeriod && (
                <label>
                  일수 (1~90일)
                  <input
                    type="number"
                    min={1}
                    max={90}
                    required
                    value={days}
                    onChange={(e) => setDays(e.target.value)}
                  />
                </label>
              )}
            </div>
          </details>
        </div>
        <footer>
          <Result error={error || action.error} notice="" />
          <div className="dialog-actions">
            <button
              type="button"
              className="secondary"
              disabled={action.busy}
              onClick={() => onClose(false)}
            >
              취소
            </button>
            <button disabled={action.busy} type="submit">
              정기 일정 저장
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
