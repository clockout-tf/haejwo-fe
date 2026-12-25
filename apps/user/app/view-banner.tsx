'use client';

import { useSession } from '@/features/auth';
import { deadlineBucket } from '@/features/reminder';
import { useActiveRuns } from '@/features/workflow';
import type { Request } from '@/shared/api/generated/types';
import { usePagedApi } from '@/shared/api/hooks';
import { listTitle, SubBanner } from '@/shared/ui/SubBanner';

/**
 * 업무 데스크 하위 화면의 시안 5 배너(하늘·주황 테마에서만 보임).
 * 숫자는 그 화면이 이미 불러오는 목록(같은 조회)으로만 센다. 새 API 호출은 없다.
 */
export function ViewBanner({
  view,
  checklist,
  timezone,
}: {
  view: string;
  checklist: Request[];
  timezone: string;
}) {
  if (view === 'checklist') return <ChecklistBanner items={checklist} timezone={timezone} />;
  if (view === 'active') return <ActiveBanner />;
  if (view === 'evidence') return <EvidenceBanner />;
  if (view === 'history')
    return (
      <SubBanner
        tone="sky"
        title="끝낸 업무를 여기서 다시 봐요"
        text="기간을 골라 지난 업무와 승인·반려 기록을 찾아보세요."
        mascot="hooray"
      />
    );
  if (view === 'library')
    return (
      <SubBanner
        tone="sky"
        title="받은 보고서를 여기 모아 둬요"
        text="열어 본 뒤 수신 확인을 누르면 기록이 남아요."
        mascot="cat-upload"
      />
    );
  if (view === 'absences')
    return (
      <SubBanner
        tone="sky"
        title="쉬는 날을 미리 등록해요"
        text="휴가 · 연차 · 월차 · 반차를 기간으로 등록해요."
        mascot="cat-relax"
      />
    );
  return null;
}

function ChecklistBanner({ items, timezone }: { items: Request[]; timezone: string }) {
  const urgent = items.filter((item) =>
    ['overdue', 'today'].includes(deadlineBucket(item.deadline_at, timezone)),
  ).length;
  return (
    <SubBanner
      title={
        urgent
          ? `오늘까지 ${urgent}건, 먼저 끝내요`
          : items.length
            ? `확인할 요청이 ${items.length}건 있어요`
            : '지금은 확인할 요청이 없어요'
      }
      text="확인할 요청을 기한 순서로 모았어요."
      mascot="cat-deadline"
    />
  );
}

function ActiveBanner() {
  const { runs, list } = useActiveRuns();
  return (
    <SubBanner
      tone="sky"
      title={
        runs.size
          ? `진행 중인 업무 ${runs.size}건`
          : listTitle(list, '진행 중인 업무를', '진행 중인 업무가 없어요')
      }
      text="멈춘 곳에서 바로 이어서 할 수 있어요."
      mascot="working"
    />
  );
}

function EvidenceBanner() {
  const user = useSession();
  const list = usePagedApi('listEvidence');
  const open =
    list.data?.items.filter(
      (task) => task.assignee_id === user?.id && ['waiting', 'unsatisfied'].includes(task.status),
    ).length ?? 0;
  return (
    <SubBanner
      title={listTitle(
        list,
        '증빙을',
        open ? `제출할 증빙이 ${open}건 있어요` : '지금은 제출할 증빙이 없어요',
      )}
      text="조건을 확인하고 완료 내용과 파일을 올려 주세요."
      mascot="cat-question"
    />
  );
}
