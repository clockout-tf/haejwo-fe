import { useId } from 'react';
import type { ClassificationSummary } from '@/shared/api/generated/types';

type Level = ClassificationSummary['current_classification'];
type Props = {
  label: string;
  value: Level | '';
  disabled: boolean;
  showCode?: boolean;
  onChange: (level: Level) => void;
};
const options = [
  ['L1', '일반'],
  ['L2', '내부용'],
  ['L3', '기밀'],
] as const;

export function ClassificationChoice({ label, value, disabled, showCode = true, onChange }: Props) {
  const name = useId();
  return (
    <fieldset className="level-choice" disabled={disabled}>
      <legend>{label}</legend>
      <div>
        {options.map(([id, title]) => (
          <label key={id}>
            <input
              name={name}
              type="radio"
              value={id}
              checked={value === id}
              onChange={() => onChange(id)}
            />
            <span>{showCode ? `${id} · ${title}` : title}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
