'use client';
import { useEffect, useState } from 'react';
import { call } from '@/shared/api/client';
import { useAction } from '@/shared/api/hooks';
import { Panel, Result } from '@/shared/ui';

const steps = [
  {
    title: '시작',
    text: '업무 데스크에서 새 업무를 시작하거나 진행 중인 업무를 이어갑니다. 안내를 보는 동안 업무는 변경되지 않습니다.',
    target: '.workspace-heading',
  },
  {
    title: '입력',
    text: '양식과 입력 방식을 고르고 처리할 자료를 선택합니다. 선택한 자료만 업무 입력으로 전달됩니다.',
    target: '[data-card="work"]',
  },
  {
    title: '생성·검수',
    text: '입력 자료를 바탕으로 초안을 만들고, 원문 근거와 검수 후보를 확인해 필요한 내용을 직접 고칩니다.',
    target: '[data-card="recent"], [data-card="work"]',
  },
  {
    title: '버전·승인',
    text: '정식 버전을 확인해 독립 검토를 요청합니다. 배정된 검토자가 검토 후 승인하거나 반려합니다.',
    target: '[data-card="reviews"]',
  },
  {
    title: '정기 보고·알림',
    text: '정기 보고는 새 업무 카드의 설정에서 예약합니다. 알림은 업무 화면에서 확인하고, 확인만으로 업무가 완료되지는 않습니다.',
    target: '.desk-start-links',
  },
];

type GuideProps = {
  initial?: number;
  mode?: 'overview' | 'tour';
  onClose: () => void;
  onStart?: (step: number) => void;
  onStepChange?: (step: number) => void;
};

export function Guide({
  initial = 1,
  mode = 'overview',
  onClose,
  onStart,
  onStepChange,
}: GuideProps) {
  const [step, setStep] = useState(Math.min(steps.length, Math.max(1, initial)));
  const action = useAction();
  const current = steps[step - 1];

  useEffect(() => {
    if (mode !== 'tour') return;
    let target: HTMLElement | null = null;
    let observer: MutationObserver | null = null;
    const highlightTarget = () => {
      if (target) return;
      target = document.querySelector<HTMLElement>(current.target);
      if (!target) return;
      target.classList.add('guide-tour-target');
      target.scrollIntoView({ block: 'center', behavior: 'smooth' });
      observer?.disconnect();
    };

    observer = new MutationObserver(highlightTarget);
    highlightTarget();
    if (!target) observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer?.disconnect();
      target?.classList.remove('guide-tour-target');
    };
  }, [current, mode]);

  async function save(next: number, completed = false, skipped = false) {
    const saved = await action.run(() =>
      call('saveGuideProgress', { body: { step: next, completed, skipped } }),
    );
    if (!saved) return;
    setStep(next);
    onStepChange?.(next);
    if (completed || skipped) onClose();
  }

  if (mode === 'overview')
    return (
      <main className="workspace guide-page">
        <div className="workspace-heading">
          <div>
            <p className="eyebrow">메인 화면 둘러보기</p>
            <h1>업무 공간 사용 가이드</h1>
            <p className="muted">
              안내를 시작하면 실제 작업 화면의 영역을 차례대로 표시합니다. 업무 데이터는 변경하지
              않습니다.
            </p>
          </div>
        </div>
        <Panel title="함께 살펴볼 영역" sub={`${steps.length}단계 · 현재 ${step}단계부터 시작`}>
          <ol className="guide-overview-steps">
            {steps.map((item, index) => (
              <li key={item.title}>
                <span className="guide-step-number">{index + 1}</span>
                <div>
                  <strong>{item.title}</strong>
                  <p className="muted">{item.text}</p>
                </div>
                <button
                  type="button"
                  className="text-button"
                  disabled={action.busy}
                  onClick={() => setStep(index + 1)}
                >
                  {index + 1 === step ? '선택됨' : '여기부터'}
                </button>
              </li>
            ))}
          </ol>
          <div className="row guide-overview-actions">
            <button type="button" disabled={action.busy} onClick={() => onStart?.(step)}>
              메인 화면에서 안내 시작
            </button>
            <a className="secondary button" href="/">
              가이드 닫기
            </a>
          </div>
          <Result error={action.error} notice={action.notice} />
        </Panel>
      </main>
    );

  return (
    <>
      <div className="guide-tour-shade" aria-hidden="true" />
      <aside className="guide-tour" role="dialog" aria-labelledby="guide-tour-title">
        <div className="guide-tour-progress">
          {step} / {steps.length} 단계
        </div>
        <h2 id="guide-tour-title">{current.title}</h2>
        <p>{current.text}</p>
        <div className="guide-tour-actions">
          <button
            type="button"
            className="secondary"
            disabled={step === 1 || action.busy}
            onClick={() => void save(step - 1)}
          >
            이전
          </button>
          <button
            type="button"
            disabled={action.busy}
            onClick={() => (step === steps.length ? void save(step, true) : void save(step + 1))}
          >
            {step === steps.length ? '가이드 완료' : '다음 영역 보기'}
          </button>
          <button
            type="button"
            className="quiet"
            disabled={action.busy}
            onClick={() => void save(step, false, true)}
          >
            건너뛰기
          </button>
        </div>
        <Result error={action.error} notice={action.notice} />
      </aside>
    </>
  );
}
