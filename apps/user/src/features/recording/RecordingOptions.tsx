import { useId } from 'react';
import type { RecordingInput } from '@/shared/api/generated/types';
import { ClassificationChoice } from '@/shared/ui/ClassificationChoice';
import { ClassificationHelp } from '@/shared/ui/ClassificationHelp';

type Mode = RecordingInput['mode'];
type Level = RecordingInput['initial_classification'];
interface RecordingOptionsProps {
  mode: Mode;
  level: Level | '';
  disabled: boolean;
  onMode: (value: Mode) => void;
  onLevel: (value: Level) => void;
}

export function RecordingOptions({
  mode,
  level,
  disabled,
  onMode,
  onLevel,
}: RecordingOptionsProps) {
  const name = useId();
  return (
    <div className="recording-options">
      <div className="recording-headings">
        <span>녹음 모드</span>
        <ClassificationHelp scope="전사 결과도 같은 등급을 상속합니다." />
      </div>
      <div className="recording-choices">
        <fieldset
          className="level-choice recording-modes"
          aria-label="녹음 모드"
          disabled={disabled}
        >
          <div>
            {(['personal', 'meeting'] as const).map((value) => (
              <label key={value}>
                <input
                  type="radio"
                  aria-label={value === 'personal' ? '개인' : '회의'}
                  name={name}
                  value={value}
                  checked={mode === value}
                  onChange={() => onMode(value)}
                />
                <span>
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <use
                      href={
                        value === 'personal'
                          ? '/desk-assets/icons.svg#UserRound'
                          : '/desk-assets/icons.svg#UsersRound'
                      }
                    />
                  </svg>
                  {value === 'personal' ? '개인' : '회의'}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <ClassificationChoice
          label="녹음 자료 기밀 등급"
          showCode={false}
          value={level}
          disabled={disabled}
          onChange={onLevel}
        />
      </div>
      <p className="recording-policy" aria-live="polite">
        {level === 'L3'
          ? '내부 전사·직접 작성만 허용해요. 외부 AI·반출은 금지돼요.'
          : level === 'L2'
            ? '외부 AI 처리 전 보호 값 검사와 데이터 미보존 증빙이 필요해요. 전달 대상도 제한돼요.'
            : level === 'L1'
              ? '기존 접근 권한과 일반 정책을 적용해요.'
              : '전사 결과에도 같은 등급이 적용돼요.'}
      </p>
    </div>
  );
}
