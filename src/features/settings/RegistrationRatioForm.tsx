'use client';

import { useState } from 'react';
import type { Registration, TemplateDefinition } from '@/shared/api/generated/types';
import { buildRegistrationRatio } from './registration-ratio';

const inputs = [
  { id: 'keyColumn', label: '행 식별자 열', placeholder: 'task_id' },
  { id: 'timeColumn', label: '기록 일시 열', placeholder: 'date' },
  { id: 'stateColumn', label: '상태 열', placeholder: 'state' },
  { id: 'timeZone', label: '원자료 시간대', placeholder: 'Asia/Seoul' },
  { id: 'numerator', label: '분자에 포함할 상태', placeholder: 'completed' },
  {
    id: 'denominator',
    label: '분모에 포함할 상태 (쉼표로 구분)',
    placeholder: 'planned,completed',
  },
  {
    id: 'start',
    label: '검증 기간 시작 (UTC 오프셋 포함)',
    placeholder: '2025-01-01T00:00:00+09:00',
  },
  {
    id: 'end',
    label: '검증 기간 종료 (UTC 오프셋 포함)',
    placeholder: '2025-02-01T00:00:00+09:00',
  },
  { id: 'expected', label: '검증 CSV의 기대 비율 (%)', placeholder: '80' },
] as const;

export function RegistrationRatioForm({
  candidate,
  question,
  onApply,
}: {
  candidate: TemplateDefinition;
  question: Registration['questions'][number];
  onApply: (definition: TemplateDefinition) => void;
}) {
  const [values, setValues] = useState({
    keyColumn: '',
    timeColumn: '',
    stateColumn: '',
    timeZone: 'Asia/Seoul',
    numerator: '',
    denominator: '',
    start: '',
    end: '',
    expected: '',
    csv: '',
  });
  const [error, setError] = useState('');
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        try {
          onApply(buildRegistrationRatio(candidate, question, values));
        } catch (failure) {
          setError(failure instanceof Error ? failure.message : '계산 규칙을 다시 확인하세요.');
        }
      }}
    >
      <fieldset>
        <legend>CSV 건수 비율 설정</legend>
        <p>보고 기간 안의 행을 식별자로 세고, 선택한 상태의 분자와 분모를 계산합니다.</p>
        <div className="field-row">
          {inputs.map(({ id, label, placeholder }) => (
            <label key={id}>
              {label}
              <input
                required
                value={values[id]}
                placeholder={placeholder}
                onChange={(event) => setValues({ ...values, [id]: event.target.value })}
              />
            </label>
          ))}
        </div>
        <label>
          검증용 CSV (머리글 및 예시 데이터)
          <textarea
            required
            rows={5}
            maxLength={20000}
            value={values.csv}
            onChange={(event) => setValues({ ...values, csv: event.target.value })}
          />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button type="submit">계산 규칙을 후보에 적용</button>
      </fieldset>
    </form>
  );
}
