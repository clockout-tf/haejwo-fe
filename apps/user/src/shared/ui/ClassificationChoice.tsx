import { useId } from 'react';
import {
  classificationLevels,
  type ClassificationLevel as Level,
  levelNames,
} from './classification-policy';

type Props = {
  label: string;
  value: Level | '';
  disabled: boolean;

  onChange: (level: Level) => void;
};
export function ClassificationChoice({ label, value, disabled, onChange }: Props) {
  const name = useId();
  return (
    <fieldset className="level-choice" disabled={disabled}>
      <legend>{label}</legend>
      <div>
        {classificationLevels.map((id) => (
          <label key={id}>
            <input
              name={name}
              type="radio"
              value={id}
              checked={value === id}
              onChange={() => onChange(id)}
            />
            <span>{levelNames[id]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
