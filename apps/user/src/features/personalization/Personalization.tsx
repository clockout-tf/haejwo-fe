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
import { useApi } from '@/shared/api/hooks';
import { presets, type ThemeName, useTheme } from '@/shared/theme/ThemeProvider';
import {
  type DeskCardDimensions,
  type DeskCardId,
  type DeskCardSize,
  type DeskLayout,
  type DeskLayoutScope,
  defaultDeskLayout,
  defaultPreferences,
  deskMascots,
  getDeskLayoutSnapshot,
  getPreferenceSnapshot,
  isDeskCardId,
  normalizeDeskCardDimensions,
  type PersonalizationPreferences,
  subscribeDeskLayout,
  subscribePreferences,
  writeDeskLayout,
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

export function ThemePicker({ userId }: { userId: string }) {
  const { theme, setTheme } = useTheme();
  const groupName = `desk-theme-${useId()}`;
  const [open, setOpen] = useState(false);
  const { preferences, update } = usePersonalizationPreferences(userId);
  function chooseTheme(value: ThemeName) {
    setTheme(value);
    update({ theme: value });
  }
  return (
    <>
      <button
        type="button"
        className="personalization-trigger"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <span aria-hidden="true">◈</span> 테마
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="화면 테마" wide>
        <fieldset className="theme-grid">
          <legend className="visually-hidden">테마 {Object.keys(presets).length}종 중 선택</legend>
          {Object.entries(presets).map(([id, preset]) => (
            <label className="theme-choice" key={id}>
              <span className="theme-sample" data-theme-preview={id} aria-hidden="true">
                <span className="sample-surface">
                  <b>보고서 A1</b>
                  <small>12월 · 일정</small>
                </span>
                <span className="sample-action" />
              </span>
              <span>
                <strong>{preset.label}</strong>
                <small>{preset.description}</small>
              </span>
              <input
                type="radio"
                name={groupName}
                value={id}
                checked={theme === id}
                onChange={() => chooseTheme(id as ThemeName)}
              />
            </label>
          ))}
        </fieldset>
        <p className="theme-source">
          디자인 시스템:{' '}
          <a href="https://www.kirupa.com/design/" target="_blank" rel="noopener noreferrer">
            Kirupa ROFL
          </a>
        </p>
        <p className="visually-hidden" aria-live="polite">
          현재 테마: {presets[preferences.theme].label}
        </p>
      </Modal>
    </>
  );
}

export type { DeskCardId, DeskCardSize };

const mobileLayoutQuery = '(max-width: 760px)';

function subscribeLayoutScope(notify: () => void) {
  const media = window.matchMedia(mobileLayoutQuery);
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
}

function getLayoutScope(): DeskLayoutScope {
  return window.matchMedia(mobileLayoutQuery).matches ? 'mobile' : 'desktop';
}

export function useDeskLayout(userId: string): {
  order: DeskCardId[];
  hidden: DeskCardId[];
  sizes: Record<DeskCardId, DeskCardSize>;
  dimensions: Record<DeskCardId, DeskCardDimensions>;
  moveCard: (id: DeskCardId, direction: -1 | 1) => void;
  moveCardTo: (id: DeskCardId, target: DeskCardId) => void;
  setHidden: (id: DeskCardId, hidden: boolean) => void;
  setSize: (id: DeskCardId, size: DeskCardSize) => void;
  setDimensions: (id: DeskCardId, dimensions: Partial<DeskCardDimensions>) => void;
  resetCardSize: (id: DeskCardId) => void;
  reset: () => void;
} {
  const scope = useSyncExternalStore<DeskLayoutScope>(
    subscribeLayoutScope,
    getLayoutScope,
    () => 'desktop',
  );
  const subscribe = useCallback(
    (notify: () => void) => subscribeDeskLayout(userId, scope, notify),
    [userId, scope],
  );
  const snapshot = useCallback(() => getDeskLayoutSnapshot(userId, scope), [userId, scope]);
  const layout = useSyncExternalStore(subscribe, snapshot, () => defaultDeskLayout);
  const dashboard = useApi('getDashboard', {}, Boolean(userId));
  const pinReviews = (dashboard.data?.review_pending.length || 0) > 0;
  const order = pinReviews
    ? (['reviews', ...layout.order.filter((id) => id !== 'reviews')] as DeskCardId[])
    : layout.order;
  function save(next: DeskLayout) {
    if (!userId) return;
    writeDeskLayout(userId, scope, next);
  }
  function moveCard(id: DeskCardId, direction: -1 | 1) {
    const index = order.indexOf(id);
    const target = index + direction;
    if (index < 0 || target < (pinReviews ? 1 : 0) || target >= order.length) return;
    const nextOrder = [...order];
    [nextOrder[index], nextOrder[target]] = [nextOrder[target], nextOrder[index]];
    save({ ...layout, order: nextOrder });
  }
  function moveCardTo(id: DeskCardId, target: DeskCardId) {
    if (id === target || (pinReviews && (id === 'reviews' || target === 'reviews'))) return;
    const targetIndex = order.indexOf(target);
    if (targetIndex < 0 || !order.includes(id)) return;
    const nextOrder = order.filter((card) => card !== id);
    nextOrder.splice(targetIndex, 0, id);
    save({ ...layout, order: nextOrder });
  }
  function setHidden(id: DeskCardId, hidden: boolean) {
    if (id === 'work') return;
    const values = new Set(layout.hidden);
    if (hidden) values.add(id);
    else values.delete(id);
    save({ ...layout, hidden: [...values] });
  }
  function setSize(id: DeskCardId, size: DeskCardSize) {
    save({
      ...layout,
      sizes: { ...layout.sizes, [id]: size },
      dimensions: { ...layout.dimensions, [id]: { width: null, height: null, anchor: null } },
    });
  }
  function setDimensions(id: DeskCardId, value: Partial<DeskCardDimensions>) {
    save({
      ...layout,
      dimensions: {
        ...layout.dimensions,
        [id]: normalizeDeskCardDimensions({ ...layout.dimensions[id], ...value }),
      },
    });
  }
  function resetCardSize(id: DeskCardId) {
    save({
      ...layout,
      sizes: { ...layout.sizes, [id]: 'regular' },
      dimensions: {
        ...layout.dimensions,
        [id]: { width: null, height: null, anchor: null },
      },
    });
  }
  function reset() {
    save({ ...defaultDeskLayout, order: [...defaultDeskLayout.order], hidden: [] });
  }
  return {
    ...layout,
    order,
    moveCard,
    moveCardTo,
    setHidden,
    setSize,
    setDimensions,
    resetCardSize,
    reset,
  };
}

const cardLabels: Record<DeskCardId, string> = {
  work: '새 업무',
  recent: '최근 업무',
  checklist: '내 체크리스트',
  reviews: '검토 대기 업무',
  defaults: '현재 기본값',
};

export function Preferences({
  userId,
  layout,
  editing,
  pendingReviews,
  onEdit,
}: {
  userId: string;
  layout: ReturnType<typeof useDeskLayout>;
  editing: boolean;
  pendingReviews: number;
  onEdit: (editing: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const { preferences, update } = usePersonalizationPreferences(userId);
  const label = editing ? '배치 편집 완료' : '화면 설정';
  return (
    <>
      <button
        type="button"
        className="personalization-trigger"
        aria-label={label}
        title={label}
        aria-haspopup={editing ? undefined : 'dialog'}
        onClick={() => (editing ? onEdit(false) : setOpen(true))}
      >
        <span aria-hidden="true">{editing ? '✓' : '✎'}</span>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="화면 설정" wide iconClose>
        <div className="desk-preferences">
          <div className="personalization-section-heading">
            <p className="muted">변경한 설정은 이 기기에 바로 저장됩니다.</p>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onEdit(true);
              }}
            >
              배치 편집
            </button>
          </div>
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
          <section className="personalization-section" aria-labelledby="layout-title">
            <div className="personalization-section-heading">
              <h3 id="layout-title">업무 데스크 카드</h3>
              <button type="button" className="quiet" onClick={layout.reset}>
                기본값 복원
              </button>
            </div>
            <ul className="layout-order">
              {layout.order.filter(isDeskCardId).map((id, index) => (
                <li key={id} data-layout-card={id}>
                  <strong>{cardLabels[id]}</strong>
                  <div className="layout-moves">
                    <button
                      type="button"
                      className="secondary"
                      aria-label={`${cardLabels[id]} 위로`}
                      disabled={
                        index === 0 || (pendingReviews > 0 && (id === 'reviews' || index === 1))
                      }
                      onClick={() => layout.moveCard(id, -1)}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      aria-label={`${cardLabels[id]} 아래로`}
                      disabled={
                        index === layout.order.length - 1 ||
                        (pendingReviews > 0 && id === 'reviews')
                      }
                      onClick={() => layout.moveCard(id, 1)}
                    >
                      ↓
                    </button>
                  </div>
                  <label className="personalization-field">
                    <span className="visually-hidden">{cardLabels[id]} 크기</span>
                    <select
                      value={layout.sizes[id]}
                      onChange={(event) => layout.setSize(id, event.target.value as DeskCardSize)}
                    >
                      <option value="compact">작게</option>
                      <option value="regular">보통</option>
                      <option value="wide">넓게</option>
                    </select>
                  </label>
                  <label className="personalization-check">
                    <input
                      type="checkbox"
                      aria-label={cardLabels[id] + ' 표시'}
                      checked={!layout.hidden.includes(id)}
                      disabled={id === 'work' || (id === 'reviews' && pendingReviews > 0)}
                      onChange={(event) => layout.setHidden(id, !event.target.checked)}
                    />{' '}
                    표시
                  </label>
                  <button
                    type="button"
                    className="quiet"
                    aria-label={`${cardLabels[id]} 자동 크기`}
                    onClick={() => layout.resetCardSize(id)}
                  >
                    자동 크기
                  </button>
                  {id === 'reviews' && pendingReviews > 0 && (
                    <small className="muted">
                      검토 대기가 있으면 메인 화면의 첫 번째 카드로 표시합니다.
                    </small>
                  )}
                </li>
              ))}
            </ul>
            <p className="muted layout-dimension-note">
              배치 편집을 켜고 카드의 옆면·아랫면 또는 모서리를 드래그해 크기를 조절합니다.
              방향키로도 바꿀 수 있고, 손잡이에서 R을 누르면 자동 크기로 돌아갑니다.
            </p>
          </section>
        </div>
      </Modal>
    </>
  );
}
