'use client';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  defaultPreferences,
  deskMascots,
  getPreferenceSnapshot,
  type PersonalizationPreferences,
  subscribePreferences,
  writePreferences,
} from './preferences';
import './personalization.css';

export function usePersonalizationPreferences(userId: string) {
  const subscribe = useCallback(
    (notify: () => void) => subscribePreferences(userId, notify),
    [userId],
  );
  const snapshot = useCallback(() => getPreferenceSnapshot(userId), [userId]);
  const preferences = useSyncExternalStore(subscribe, snapshot, () => defaultPreferences);
  function update(patch: Partial<PersonalizationPreferences>) {
    if (!userId) return;
    const next = { ...getPreferenceSnapshot(userId), ...patch };
    writePreferences(userId, next);
  }
  return { userId, preferences, update };
}

export function Modal({
  open,
  onClose,
  title,
  children,
  iconClose = false,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  iconClose?: boolean;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={`personalization-dialog${wide ? ' personalization-dialog--wide' : ''}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={onClose}
    >
      <div className="personalization-dialog-head">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="quiet" onClick={onClose} aria-label={`${title} 닫기`}>
          {iconClose ? (
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          ) : (
            '닫기'
          )}
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function Preferences({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const { preferences, update } = usePersonalizationPreferences(userId);
  return (
    <>
      <button
        type="button"
        className="hz-round personalization-trigger"
        aria-label="화면 설정"
        data-tip="화면 설정"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />
        </svg>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="화면 설정" wide iconClose>
        <div className="desk-preferences">
          <p className="muted">변경한 설정은 이 기기에 바로 저장됩니다.</p>
          <section className="personalization-section" aria-labelledby="motion-title">
            <h3 id="motion-title">마스코트</h3>
            <div className="mascot-options">
              <label className="personalization-check">
                <input
                  type="checkbox"
                  checked={preferences.companionEnabled}
                  onChange={(event) => update({ companionEnabled: event.target.checked })}
                />{' '}
                화면을 날아다니는 마스코트 표시
              </label>
              <label className="personalization-check">
                <input
                  type="checkbox"
                  checked={preferences.companionPaused}
                  onChange={(event) => update({ companionPaused: event.target.checked })}
                />{' '}
                움직임 일시 정지
              </label>
              <label className="personalization-field">
                날아다닐 마스코트
                <select
                  value={preferences.mascot}
                  onChange={(event) =>
                    update({ mascot: event.target.value as PersonalizationPreferences['mascot'] })
                  }
                >
                  {deskMascots.map(({ id, label }) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="secondary"
                onClick={() =>
                  document.dispatchEvent(
                    new CustomEvent('haejwo:reminder-flock-preview', {
                      detail: { userId, spriteCount: 3 },
                    }),
                  )
                }
              >
                알림 효과 미리보기
              </button>
            </div>
            <p className="muted">기기에서 동작 줄이기를 켜면 마스코트가 움직이지 않습니다.</p>
          </section>
        </div>
      </Modal>
    </>
  );
}
