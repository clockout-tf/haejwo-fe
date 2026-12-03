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
    const next = { ...preferences, ...patch };
    writePreferences(userId, next);
  }
  return { userId, preferences, update };
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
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
      onCancel={onClose}
      onClose={onClose}
    >
      <div className="personalization-dialog-head">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="quiet" onClick={onClose} aria-label={`${title} 닫기`}>
          닫기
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
  useEffect(() => setTheme(preferences.theme), [preferences.theme, setTheme]);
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
          <legend className="visually-hidden">테마 18종 중 선택</legend>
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

export function useDeskLayout(userId: string): {
  order: DeskCardId[];
  hidden: DeskCardId[];
  sizes: Record<DeskCardId, DeskCardSize>;
  dimensions: Record<DeskCardId, DeskCardDimensions>;
  moveCard: (id: DeskCardId, direction: -1 | 1) => void;
  setHidden: (id: DeskCardId, hidden: boolean) => void;
  setSize: (id: DeskCardId, size: DeskCardSize) => void;
  setDimensions: (id: DeskCardId, dimensions: Partial<DeskCardDimensions>) => void;
  resetCardSize: (id: DeskCardId) => void;
  reset: () => void;
} {
  const subscribe = useCallback(
    (notify: () => void) => subscribeDeskLayout(userId, notify),
    [userId],
  );
  const snapshot = useCallback(() => getDeskLayoutSnapshot(userId), [userId]);
  const layout = useSyncExternalStore(subscribe, snapshot, () => defaultDeskLayout);
  const dashboard = useApi('getDashboard', {}, Boolean(userId));
  const pinReviews = (dashboard.data?.review_pending.length || 0) > 0;
  const order = pinReviews
    ? (['reviews', ...layout.order.filter((id) => id !== 'reviews')] as DeskCardId[])
    : layout.order;
  function save(next: DeskLayout) {
    if (!userId) return;
    writeDeskLayout(userId, next);
  }
  function moveCard(id: DeskCardId, direction: -1 | 1) {
    if (pinReviews && id === 'reviews') return;
    const index = order.indexOf(id);
    const target = index + direction;
    if (index < 0 || target < (pinReviews ? 1 : 0) || target >= order.length) return;
    const nextOrder = [...order];
    [nextOrder[index], nextOrder[target]] = [nextOrder[target], nextOrder[index]];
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
    save({ ...layout, sizes: { ...layout.sizes, [id]: size } });
  }
  function setDimensions(id: DeskCardId, value: Partial<DeskCardDimensions>) {
    save({
      ...layout,
      dimensions: { ...layout.dimensions, [id]: normalizeDeskCardDimensions(value) },
    });
  }
  function resetCardSize(id: DeskCardId) {
    save({
      ...layout,
      sizes: { ...layout.sizes, [id]: 'regular' },
      dimensions: {
        ...layout.dimensions,
        [id]: { width: null, height: null },
      },
    });
  }
  function reset() {
    save({ ...defaultDeskLayout, order: [...defaultDeskLayout.order], hidden: [] });
  }
  return { ...layout, order, moveCard, setHidden, setSize, setDimensions, resetCardSize, reset };
}

const cardLabels: Record<DeskCardId, string> = {
  work: '새 업무',
  checklist: '내 체크리스트',
  reviews: '검토 대기 업무',
  defaults: '현재 기본값',
};

function CardDimensionEditor({
  id,
  label,
  dimensions,
  onApply,
  onReset,
}: {
  id: DeskCardId;
  label: string;
  dimensions: DeskCardDimensions;
  onApply: (id: DeskCardId, value: Partial<DeskCardDimensions>) => void;
  onReset: (id: DeskCardId) => void;
}) {
  const [width, setWidth] = useState(dimensions.width?.toString() ?? '');
  const [height, setHeight] = useState(dimensions.height?.toString() ?? '');
  useEffect(() => {
    setWidth(dimensions.width?.toString() ?? '');
    setHeight(dimensions.height?.toString() ?? '');
  }, [dimensions.height, dimensions.width]);

  return (
    <form
      className="layout-dimension-editor"
      onSubmit={(event) => {
        event.preventDefault();
        onApply(id, {
          width: width === '' ? null : Number(width),
          height: height === '' ? null : Number(height),
        });
      }}
    >
      <fieldset>
        <legend>직접 크기</legend>
        <div className="layout-dimension-fields">
          <label>
            {label} 가로 (%)
            <input
              type="number"
              min={30}
              max={100}
              step={1}
              value={width}
              placeholder="자동"
              onChange={(event) => setWidth(event.target.value)}
            />
          </label>
          <label>
            {label} 세로 (px)
            <input
              type="number"
              min={128}
              max={1000}
              step={1}
              value={height}
              placeholder="자동"
              onChange={(event) => setHeight(event.target.value)}
            />
          </label>
        </div>
      </fieldset>
      <div className="layout-dimension-actions">
        <button type="submit" className="secondary">
          크기 적용
        </button>
        <button
          type="button"
          className="quiet"
          onClick={() => {
            setWidth('');
            setHeight('');
            onReset(id);
          }}
        >
          자동 크기
        </button>
      </div>
    </form>
  );
}

export function Preferences({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const { preferences, update } = usePersonalizationPreferences(userId);
  const layout = useDeskLayout(userId);
  const dashboard = useApi('getDashboard');
  const pendingReviews = dashboard.data?.review_pending.length || 0;
  return (
    <>
      <button
        type="button"
        className="personalization-trigger"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        설정
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="화면 설정" wide>
        <section className="personalization-section" aria-labelledby="motion-title">
          <h3 id="motion-title">마스코트</h3>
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
          <p className="muted">
            선택한 마스코트가 이동하고, 6.5초마다 짧게 표정이 바뀝니다. 기기에서 동작 줄이기를 켜면
            정지 화면으로 표시됩니다.
          </p>
        </section>
        <section className="personalization-section" aria-labelledby="layout-title">
          <div className="personalization-section-heading">
            <h3 id="layout-title">메인 화면 카드</h3>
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
                    위로
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    aria-label={`${cardLabels[id]} 아래로`}
                    disabled={
                      index === layout.order.length - 1 || (pendingReviews > 0 && id === 'reviews')
                    }
                    onClick={() => layout.moveCard(id, 1)}
                  >
                    아래로
                  </button>
                </div>
                <label className="personalization-field">
                  크기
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
                    checked={!layout.hidden.includes(id)}
                    disabled={id === 'work' || (id === 'reviews' && pendingReviews > 0)}
                    onChange={(event) => layout.setHidden(id, !event.target.checked)}
                  />{' '}
                  메인 화면에 표시
                </label>
                <CardDimensionEditor
                  id={id}
                  label={cardLabels[id]}
                  dimensions={layout.dimensions[id]}
                  onApply={layout.setDimensions}
                  onReset={layout.resetCardSize}
                />
                {id === 'reviews' && pendingReviews > 0 && (
                  <small className="muted">
                    검토 대기가 있으면 메인 화면의 첫 번째 카드로 표시합니다.
                  </small>
                )}
              </li>
            ))}
          </ul>
          <p className="muted layout-dimension-note">
            가로는 30–100%, 세로는 128–1000px로 지정할 수 있습니다. 좁은 화면에서는 카드가 화면
            너비에 맞춰지고, 높이가 짧으면 카드 안에서 스크롤됩니다.
          </p>
        </section>
      </Modal>
    </>
  );
}
