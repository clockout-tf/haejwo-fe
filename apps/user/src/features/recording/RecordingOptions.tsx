import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { RecordingInput } from '@/shared/api/generated/types';
import { ClassificationChoice } from '@/shared/ui/ClassificationChoice';
import { classificationPolicyGuidance } from '@/shared/ui/classification-policy';

type Mode = RecordingInput['mode'];
type Level = RecordingInput['initial_classification'];
const readingTimeMs = 30_000;

function PolicyHelp() {
  const id = useId();
  const anchor = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [reading, setReading] = useState(false);
  const close = useCallback(() => {
    setOpen(false);
    setReading(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: Event) {
      if (event.target instanceof Node && !anchor.current?.contains(event.target)) close();
    }
    function dismissEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      anchor.current?.querySelector('button')?.focus();
      close();
    }
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    document.addEventListener('keydown', dismissEscape);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
      document.removeEventListener('keydown', dismissEscape);
    };
  }, [open, close]);

  useEffect(() => {
    if (!open || reading) return;
    const timer = window.setTimeout(close, readingTimeMs);
    return () => window.clearTimeout(timer);
  }, [open, reading, close]);

  return (
    <div className="recording-help" ref={anchor}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        className="text-button"
        onClick={() => (open ? close() : setOpen(true))}
      >
        기밀 등급별 처리 기준
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
          aria-hidden="true"
        >
          <use href="/desk-assets/icons.svg#Info" />
        </svg>
      </button>
      {open && (
        <section
          className="policy-bubble"
          id={id}
          aria-label="기밀 등급 안내"
          onFocus={() => setReading(true)}
          onBlur={() => setReading(false)}
          onPointerEnter={(event) => {
            if (event.pointerType === 'mouse') setReading(true);
          }}
          onPointerLeave={(event) => setReading(event.currentTarget.matches(':focus-within'))}
        >
          <p>전사 결과도 같은 등급을 상속합니다. {classificationPolicyGuidance}</p>
        </section>
      )}
    </div>
  );
}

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
        <PolicyHelp />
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
