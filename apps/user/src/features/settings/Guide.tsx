'use client';
import { useEffect, useState } from 'react';
import { call } from '@/shared/api/client';
import { useAction } from '@/shared/api/hooks';
import { Panel, Result } from '@/shared/ui';

const steps = [
  {
    title: '작업 공간',
    text: '오늘의 일정과 알림을 확인하고, 새 업무를 시작하거나 진행 중인 업무를 이어갑니다.',
    target: '.workspace-heading',
  },
  {
    title: '업무 흐름',
    text: '자료 준비, 초안 작성, 독립 검토, 전달과 확인까지 이어지는 실제 기능을 안내합니다.',
    target: '.flow-overview',
  },
  {
    title: '새 업무',
    text: '양식을 고른 뒤 실제 입력 방식과 자료를 선택합니다. 선택이 끝난 자료만 서버가 처리합니다.',
    target: '[data-card="work"]',
  },
  {
    title: '내 체크리스트',
    text: '확인 요청과 후속 업무를 확인합니다. 알림을 닫는 것과 업무를 완료하는 것은 다릅니다.',
    target: '[data-card="checklist"]',
  },
  {
    title: '검토와 기본값',
    text: '배정된 검토와 현재 기본값을 살펴봅니다. 검토는 승인된 계정에서만 처리할 수 있습니다.',
    target: '[data-card="reviews"]',
  },
];

type GuideProps = {
  initial?: number;
  mode?: 'overview' | 'tour';
  onClose: () => void;
  onStart?: (step: number) => void;
};

export function Guide({ initial = 1, mode = 'overview', onClose, onStart }: GuideProps) {
  const [step, setStep] = useState(Math.min(steps.length, Math.max(1, initial)));
  const action = useAction();
  const current = steps[step - 1];

  useEffect(() => {
    if (mode !== 'tour') return;
    const target = document.querySelector<HTMLElement>(current.target);
    if (!target) return;
    target.classList.add('guide-tour-target');
    target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return () => target.classList.remove('guide-tour-target');
  }, [current, mode]);

  async function save(next: number, completed = false, skipped = false) {
    const saved = await action.run(() =>
      call('saveGuideProgress', { body: { step: next, completed, skipped } }),
    );
    if (!saved) return;
    setStep(next);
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
