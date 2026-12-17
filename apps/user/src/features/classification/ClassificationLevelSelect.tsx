import type { ClassificationSummary } from '@/shared/api/generated/types';
import { classificationLabel, classificationLevels } from './presentation';

export function ClassificationLevelSelect({
  label,
  value,
  onChange,
  disabled = false,
  required = false,
}: {
  label: string;
  value: ClassificationSummary['current_classification'] | '';
  onChange: (value: ClassificationSummary['current_classification'] | '') => void;
  disabled?: boolean;
  required?: boolean;
}) {
  return (
    <label>
      {label}
      <select
        value={value}
        disabled={disabled}
        required={required}
        onChange={(event) =>
          onChange(event.target.value as ClassificationSummary['current_classification'] | '')
        }
      >
        <option value="">등급 선택</option>
        {classificationLevels.map((level) => (
          <option key={level} value={level}>
            {classificationLabel(level)}
          </option>
        ))}
      </select>
    </label>
  );
}
