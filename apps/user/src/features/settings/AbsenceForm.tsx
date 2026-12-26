'use client';

import { type FormEvent, useMemo, useRef, useState } from 'react';
import type { Absence, AbsenceInput } from '@/shared/api/generated/types';
import { useAction } from '@/shared/api/hooks';
import { type MutationIdentity, mutationIdentity } from '@/shared/api/mutation-identity';
import { Result } from '@/shared/ui';
import { absenceTypeLabels } from '@/shared/ui/absence';
import { supportedTimezone } from '@/shared/ui/timezone';
import { localDateTimeCandidates, localDateTimeValue } from './absence-time';

function resolveInstants(value: string, zone: string, original?: string): string[] {
  if (!value) return [];
  // 분 단위 입력에서 바꾸지 않은 시각은 원래 초와 시간대 오프셋을 유지합니다.
  if (original && localDateTimeValue(original, zone) === value) return [original];
  return localDateTimeCandidates(value, zone).map(({ instant }) => instant);
}

export function AbsenceForm({
  submitLabel,
  onSave,
  confirmation,
  timezone,
  absence,
  onDone,
  layout = 'stack',
}: {
  submitLabel: string;
  onSave: (body: AbsenceInput, key: string) => Promise<Absence>;
  confirmation?: string;
  timezone: string;
  absence?: Absence;
  onDone?: () => void;
  /** row: 시안 1 휴가 관리처럼 종류·시작·끝·단추를 한 줄에 둔다 */
  layout?: 'stack' | 'row';
}) {
  const row = layout === 'row';
  const action = useAction();
  const request = useRef<MutationIdentity | null>(null);
  const zone = supportedTimezone(absence?.timezone || timezone);
  const [absenceType, setAbsenceType] = useState(absence?.absence_type || 'vacation');
  const [start, setStart] = useState(() =>
    absence && zone ? localDateTimeValue(absence.start_at, zone) : '',
  );
  const [end, setEnd] = useState(() =>
    absence && zone ? localDateTimeValue(absence.end_at, zone) : '',
  );
  const startCandidates = useMemo(
    () => (zone ? resolveInstants(start, zone, absence?.start_at) : []),
    [start, zone, absence?.start_at],
  );
  const endCandidates = useMemo(
    () => (zone ? resolveInstants(end, zone, absence?.end_at) : []),
    [end, zone, absence?.end_at],
  );
  const startInstant = startCandidates.length === 1 ? startCandidates[0] : undefined;
  const endInstant = endCandidates.length === 1 ? endCandidates[0] : undefined;
  const instantRangeValid =
    !!startInstant && !!endInstant && Date.parse(startInstant) < Date.parse(endInstant);

  if (!zone)
    return (
      <p role="alert">이 브라우저에서 지원하지 않는 시간대입니다. 시간대 설정을 확인해 주세요.</p>
    );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!zone || !instantRangeValid || !startInstant || !endInstant) return;
    const body = {
      absence_type: absenceType,
      start_at: startInstant,
      end_at: endInstant,
      timezone: zone,
    };
    if (confirmation && !window.confirm(confirmation)) return;
    const identity = mutationIdentity(body, request.current);
    request.current = identity;
    const saved = await action.run(
      () => onSave(body, identity.key),
      onDone ? '' : '부재 기간을 등록했습니다.',
    );
    if (!saved) return;
    request.current = null;
    if (onDone) onDone();
    else {
      setStart('');
      setEnd('');
    }
  }

  return (
    <form className={row ? 'hz-abs-form' : 'stack'} onSubmit={(event) => void submit(event)}>
      <label className={row ? 'hz-abs-fld' : undefined}>
        {row ? '종류' : '부재 유형'}
        <select
          value={absenceType}
          onChange={(event) => {
            const value = (
              ['vacation', 'annual_leave', 'monthly_leave', 'half_day', 'unspecified'] as const
            ).find((item) => item === event.target.value);
            if (value) setAbsenceType(value);
          }}
        >
          {(['vacation', 'annual_leave', 'monthly_leave', 'half_day'] as const).map((value) => (
            <option key={value} value={value}>
              {absenceTypeLabels[value]}
            </option>
          ))}
          {absence?.absence_type === 'unspecified' && (
            <option value="unspecified">기존 미지정</option>
          )}
        </select>
      </label>
      {zone !== timezone && <p className="muted">입력 시간대: {zone}</p>}
      <label className={row ? 'hz-abs-fld' : undefined}>
        {row ? '시작' : '시작 시각'}
        <input
          type="datetime-local"
          value={start}
          required
          onChange={(event) => setStart(event.target.value)}
        />
      </label>
      {start && startCandidates.length !== 1 && (
        <p className="error" role="alert">
          {startCandidates.length === 0
            ? '이 시간대에 존재하지 않는 시각입니다. 다른 시각을 선택합니다.'
            : '시간대가 중복되는 시각입니다. 다른 시작 시각을 선택합니다.'}
        </p>
      )}
      <label className={row ? 'hz-abs-fld' : undefined}>
        {row ? '끝' : '종료 시각'}
        <input
          type="datetime-local"
          value={end}
          required
          onChange={(event) => setEnd(event.target.value)}
        />
      </label>
      {end && endCandidates.length !== 1 && (
        <p className="error" role="alert">
          {endCandidates.length === 0
            ? '이 시간대에 존재하지 않는 시각입니다. 다른 시각을 선택합니다.'
            : '시간대가 중복되는 시각입니다. 다른 종료 시각을 선택합니다.'}
        </p>
      )}
      {startInstant && endInstant && !instantRangeValid && (
        <p className="error" role="alert">
          종료 시각은 시작 시각보다 뒤여야 합니다.
        </p>
      )}
      {!row && <Result error={action.error} notice={action.notice} />}
      <button
        type="submit"
        className={row ? 'hz-abs-submit' : undefined}
        disabled={action.busy || !instantRangeValid}
      >
        {row && !absence && (
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
        )}
        {submitLabel}
      </button>
      {row && <Result error={action.error} notice={action.notice} />}
    </form>
  );
}
