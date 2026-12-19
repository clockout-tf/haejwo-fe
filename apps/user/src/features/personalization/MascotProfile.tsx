import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { Modal } from './Personalization';

const tapsRequired = 10;
const maxGapMs = 1000;
const dragThreshold = 8;

export function useMascotProfile(userId: string, enabled: boolean) {
  const [open, setOpen] = useState(false);
  const sequence = useRef({ count: 0, until: 0 });
  const press = useRef<{ id: number; x: number; y: number } | null>(null);
  useEffect(() => {
    if (!enabled || !userId) setOpen(false);
    function reset() {
      sequence.current = { count: 0, until: 0 };
      press.current = null;
    }
    function outside(event: PointerEvent) {
      if (!(event.target instanceof Element && event.target.matches('.desk-effects-walker')))
        reset();
    }
    document.addEventListener('pointerdown', outside, true);
    return () => {
      reset();
      document.removeEventListener('pointerdown', outside, true);
    };
  }, [enabled, userId]);

  function tap() {
    const now = performance.now();
    const count = now <= sequence.current.until ? sequence.current.count + 1 : 1;
    if (count === tapsRequired) {
      sequence.current = { count: 0, until: 0 };
      setOpen(true);
    } else sequence.current = { count, until: now + maxGapMs };
  }
  function cancel() {
    press.current = null;
    sequence.current = { count: 0, until: 0 };
  }
  function move(event: React.PointerEvent) {
    const start = press.current;
    if (
      start &&
      (event.pointerId !== start.id ||
        Math.hypot(event.clientX - start.x, event.clientY - start.y) > dragThreshold)
    )
      cancel();
  }
  const handlers = {
    onPointerDownCapture(event: React.PointerEvent) {
      if (event.button !== 0 || !event.isPrimary) return cancel();
      press.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    },
    onPointerMoveCapture: move,
    onPointerCancelCapture: cancel,
    onPointerUpCapture(event: React.PointerEvent) {
      move(event);
      if (!press.current) return;
      press.current = null;
      tap();
    },
    onKeyDownCapture(event: React.KeyboardEvent) {
      if (event.key !== ' ' && event.key !== 'Enter') return cancel();
      event.preventDefault();
      if (!event.repeat) tap();
    },
  };
  return { open, close: () => setOpen(false), handlers, sequence };
}

const details = [
  ['본명', '콘스탄틴 18세'],
  ['별명', '알바노스 폰 츄르 4세(알폰츄 4세)'],
  ['주특기', '세 줄 요약'],
  ['희망 사항', '정시 퇴근'],
  ['특이 사항', '본인이 AI라 퇴근할 수 없음.'],
];

export function MascotProfile({ open, close }: { open: boolean; close: () => void }) {
  return (
    <Modal open={open} onClose={close} title="마스코트 소개" iconClose>
      <div className="bigo-profile">
        <div className="bigo-identity">
          <Image
            src="/desk-assets/mascots/working.webp"
            alt="업무 중인 비고"
            width={124}
            height={124}
            unoptimized
          />
          <div>
            <p>칼퇴추진위원회</p>
            <h3>
              비고 <small>대리</small>
            </h3>
          </div>
        </div>
        <dl>
          {details.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Modal>
  );
}
