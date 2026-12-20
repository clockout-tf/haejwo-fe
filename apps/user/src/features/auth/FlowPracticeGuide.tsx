'use client';

import type { Driver, DriveStep } from 'driver.js';
import { useEffect, useRef, useState } from 'react';

const AUTO_GUIDE_RELEASE_EVENT = 'haejwo-flow-practice-guide-release';
let activeAutoGuide: string | null = null;

export function FlowPracticeGuide({
  enabled,
  tourId,
  steps,
  label = '이 화면 실습 안내',
}: {
  enabled: boolean;
  tourId: string;
  steps: DriveStep[];
  label?: string;
}) {
  const guide = useRef<Driver | null>(null);
  const latestSteps = useRef(steps);
  const [ready, setReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  latestSteps.current = steps;

  // biome-ignore lint/correctness/useExhaustiveDependencies: retry attempts must restart the failed import
  useEffect(() => {
    if (!enabled) {
      guide.current = null;
      setReady(false);
      return;
    }

    let disposed = false;
    let frame = 0;
    let instance: Driver | null = null;
    let ownsAutoGuide = false;
    let waitingForAutoGuide = false;
    const storageKey = `haejwo.flow-practice-tour:${tourId}`;
    let autoStart = true;
    try {
      autoStart = localStorage.getItem(storageKey) !== 'seen';
    } catch {
      // 첫 진입 안내는 브라우저 저장소를 쓸 수 없어도 실행한다.
    }

    const claimAutoGuide = () => {
      if (!autoStart || disposed || activeAutoGuide) return false;
      activeAutoGuide = storageKey;
      ownsAutoGuide = true;
      return true;
    };
    const releaseAutoGuide = () => {
      if (!ownsAutoGuide || activeAutoGuide !== storageKey) return;
      activeAutoGuide = null;
      ownsAutoGuide = false;
      window.dispatchEvent(new Event(AUTO_GUIDE_RELEASE_EVENT));
    };
    const waitForAutoGuide = () => {
      if (disposed || !waitingForAutoGuide || activeAutoGuide) return;
      window.removeEventListener(AUTO_GUIDE_RELEASE_EVENT, waitForAutoGuide);
      waitingForAutoGuide = false;
      if (claimAutoGuide()) frame = window.requestAnimationFrame(() => instance?.drive());
    };

    if (autoStart) claimAutoGuide();

    setReady(false);
    setLoadFailed(false);
    void import('driver.js')
      .then(({ driver }) => {
        if (disposed) return;
        instance = driver({
          animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          allowClose: true,
          allowPageInteraction: true,
          overlayOpacity: 0.52,
          popoverClass: 'haejwo-flow-practice-tour',
          showProgress: true,
          progressText: '{{current}} / {{total}}',
          nextBtnText: '다음',
          prevBtnText: '이전',
          doneBtnText: '완료',
          closeBtnLabel: '안내 닫기',
          skipMissingElement: true,
          waitForElement: 3000,
          steps: latestSteps.current,
          onDestroyed: (_element, _step, { reason }) => {
            if (!reason || !['done', 'close', 'escape', 'overlay'].includes(reason)) return;
            try {
              localStorage.setItem(storageKey, 'seen');
            } catch {
              // 안내를 닫아도 화면 동작은 계속 사용할 수 있다.
            }
            releaseAutoGuide();
          },
        });
        guide.current = instance;
        setReady(true);
        if (ownsAutoGuide) frame = window.requestAnimationFrame(() => instance?.drive());
        else if (autoStart) {
          waitingForAutoGuide = true;
          window.addEventListener(AUTO_GUIDE_RELEASE_EVENT, waitForAutoGuide);
          waitForAutoGuide();
        }
      })
      .catch(() => {
        releaseAutoGuide();
        if (!disposed) setLoadFailed(true);
      });

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frame);
      window.removeEventListener(AUTO_GUIDE_RELEASE_EVENT, waitForAutoGuide);
      waitingForAutoGuide = false;
      if (instance?.isActive()) {
        instance.destroy();
      }
      releaseAutoGuide();
      if (guide.current === instance) guide.current = null;
    };
  }, [enabled, tourId, attempt]);

  if (!enabled) return null;
  if (loadFailed)
    return (
      <button
        type="button"
        className="secondary flow-practice-guide-button"
        onClick={() => setAttempt((previous) => previous + 1)}
      >
        실습 안내 다시 불러오기
      </button>
    );
  return (
    <button
      type="button"
      className="secondary flow-practice-guide-button"
      disabled={!ready}
      onClick={() => guide.current?.drive()}
    >
      {label}
    </button>
  );
}
