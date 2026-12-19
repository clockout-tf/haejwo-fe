import type { DeleteResource } from '@/shared/api/generated/types';

const names: Record<string, string> = {
  document: '원본 문서',
  document_version: '문서 버전',
  report: '보고서',
  report_revision: '보고서 버전',
  affected_revision: '보고서 버전',
  report_output: '보고서 파일',
  backup_package: '백업 파일',
  file_ref: '첨부파일',
  account: '내 계정',
  source: '자료 출처',
  integration: '서비스 연결',
  report_check: '보고서 검수',
  edit_session: '편집 기록',
  review_request: '검토 요청',
  review_request_output: '검토 자료',
  approval: '승인 기록',
  approval_file: '승인 파일',
  delivery_message: '전달 기록',
  delivery_recipient: '수신자',
  receipt: '수신 확인',
  storage_task: '저장 작업',
  storage_item: '저장 항목',
  evidence_task: '증빙 요청',
  evidence_submission: '제출한 증빙',
  evidence_decision: '증빙 판정',
  request: '요청',
  notification_delivery: '알림 발송',
  confirmation_record: '확인 기록',
  confirmation_correction: '확인 정정',
  job: '처리 작업',
  job_attempt: '작업 이력',
  pc_command: 'PC 작업',
  resource_grant: '접근 권한',
  backup_preservation_choice: '백업 보관 설정',
  backup_check: '백업 확인',
  workflow: '업무',
  workflow_run: '진행 기록',
  input_item: '입력 자료',
  recording: '녹음',
  audio_chunk: '녹음 파일',
  transcript: '녹음 원고',
  upload_reservation: '업로드 예약',
  review_assignment: '검토자 지정',
  schedule: '정기 보고',
  schedule_occurrence: '보고 일정',
  device: '등록 기기',
  channel_destination: '알림 수신처',
  absence_period: '휴가 일정',
  report_template: '보고서 양식',
};

export function DeletionImpactList({
  items,
  withdrawal = false,
}: {
  items: DeleteResource[];
  withdrawal?: boolean;
}) {
  return (
    <ul className="deletion-impact-list">
      {items.map((item) => (
        <li key={`${item.kind}:${item.id}`}>
          <div>
            <strong>{names[item.kind] ?? item.kind}</strong>
            {item.access_effect === 'retained_source_unavailable' ? (
              <span>보고서 유지 · 원본 접근 차단</span>
            ) : item.access_effect === 'disconnect' ? (
              <span>연결 해제</span>
            ) : (
              !withdrawal && <span>접근 차단 후 삭제</span>
            )}
          </div>
          <small>{item.id}</small>
        </li>
      ))}
    </ul>
  );
}
