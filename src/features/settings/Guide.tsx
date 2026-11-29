'use client';
import { useState } from 'react';
import { call } from '@/shared/api/client';
import { useAction } from '@/shared/api/hooks';
import { Panel, Result } from '@/shared/ui';

const steps = [
  { title: '업무 시작', text: '메인에서 양식을 선택하고 녹음 또는 자료 입력을 시작합니다.' },
  {
    title: '자료 입력',
    text: '자동 수집, 직접 입력, 녹음 단독 또는 병행을 선택합니다. 전체 선택 자료 준비 후 자동 생성합니다.',
  },
  { title: '생성·검수', text: 'AI 초안의 원문 근거와 검수 후보를 읽고 보고서만 직접 수정합니다.' },
  {
    title: '버전·승인',
    text: '수정을 정식 버전으로 확정한 뒤 전달용 PDF와 공개 범위를 독립 검토자에게 요청합니다.',
  },
  {
    title: '정기 보고·알림',
    text: '일정을 예약하고 검토, 수신 확인, 증빙 요청을 각각 관리합니다. 알림 닫기는 완료가 아닙니다.',
  },
];
export function Guide({ initial = 1, onClose }: { initial?: number; onClose: () => void }) {
  const [step, setStep] = useState(Math.min(5, Math.max(1, initial)));
  const action = useAction();
  function save(n: number, completed = false, skipped = false) {
    void action.run(async () => {
      await call('saveGuideProgress', { body: { step: n, completed, skipped } });
      setStep(n);
      if (completed || skipped) onClose();
    });
  }
  return (
    <Panel title="해줘 사용 가이드" sub="샘플 체험 · 실제 업무와 분리">
      <div className="row">
        {steps.map((s, i) => (
          <button
            type="submit"
            className={step === i + 1 ? '' : 'secondary'}
            key={s.title}
            disabled={action.busy}
            onClick={() => save(i + 1)}
          >
            {i + 1}. {s.title}
          </button>
        ))}
      </div>
      <div className="step active">
        <h3>{steps[step - 1].title}</h3>
        <p>{steps[step - 1].text}</p>
        <p className="muted">
          이 화면은 설명 전용입니다. 파일 수정, AI 호출, 승인 또는 메일 발송은 발생하지 않습니다.
        </p>
      </div>
      <div className="row">
        <button
          type="submit"
          className="secondary"
          disabled={step === 1 || action.busy}
          onClick={() => save(step - 1)}
        >
          이전
        </button>
        <button
          type="submit"
          disabled={action.busy}
          onClick={() => (step === 5 ? save(5, true) : save(step + 1))}
        >
          {step === 5 ? '가이드 완료' : '다음'}
        </button>
        <button
          type="submit"
          className="secondary"
          disabled={action.busy}
          onClick={() => save(step, false, true)}
        >
          건너뛰기
        </button>
      </div>
      <Result error={action.error} notice={action.notice} />
    </Panel>
  );
}
