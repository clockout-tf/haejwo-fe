'use client';

import { call } from '@/shared/api/client';
import type { Report, Revision } from '@/shared/api/generated/types';
import { useAction, useApi, useCompleteList } from '@/shared/api/hooks';
import { FileButton, QueryState, Result } from '@/shared/ui';
import { canDownloadClassifiedFile } from './classification-output-policy';
import { canFinalizeActiveRun, canPreparePersonalPdf } from './personal-completion-policy';

export function PersonalCompletion({
  report,
  revision,
  editing,
}: {
  report: Report;
  revision: Revision;
  editing: boolean;
}) {
  const workflow = useApi('getWorkflow', { path: { workflow_id: report.workflow_id } });
  const activeRunId = workflow.data?.active_run_id ?? null;
  const activeRun = useApi('getRun', { path: { run_id: activeRunId ?? '' } }, !!activeRunId);
  const runs = useApi(
    'listRuns',
    { path: { workflow_id: report.workflow_id }, query: { limit: 1 } },
    !!workflow.data && !activeRunId,
  );
  const historyRun = runs.data?.items[0];
  const finalized =
    !activeRunId &&
    historyRun?.status === 'finalized' &&
    historyRun.completion_policy === 'private_finalize';
  const canPreparePdf = canPreparePersonalPdf(report.classification);
  const canDownloadPdf = canDownloadClassifiedFile(report.classification);
  const outputs = useCompleteList(
    'listOutputs',
    { path: { revision_id: revision.id }, query: { limit: 100 } },
    finalized && canDownloadPdf,
  );
  const action = useAction();
  const canFinalize = canFinalizeActiveRun(activeRun.data, activeRunId);
  const pdfPreparationMessage =
    report.classification.confirmation_state !== 'confirmed'
      ? '등급 확인이 끝날 때까지 개인 PDF 출력이 제한됩니다.'
      : report.classification.effective_classification === 'L3'
        ? '기밀 보고서는 개인 PDF로 출력할 수 없습니다.'
        : null;
  const pdfDownloadMessage = !canDownloadPdf
    ? report.classification.confirmation_state !== 'confirmed'
      ? '등급 확인이 끝날 때까지 개인 PDF 다운로드가 제한됩니다.'
      : report.classification.effective_classification === 'L3'
        ? '기밀 보고서의 개인 PDF 다운로드는 제한됩니다.'
        : '내부용 보고서의 개인 PDF 다운로드는 제한됩니다.'
    : null;
  return (
    <section className="panel" aria-label="개인 보고서 완료">
      <h3>개인 보고서 완료</h3>
      <QueryState query={workflow}>
        {finalized ? (
          <>
            <p role="status">개인 보고서가 완료되었습니다.</p>
            <button
              type="button"
              disabled={action.busy || !canPreparePdf}
              onClick={() =>
                void action.run(
                  () =>
                    call('prepareOutputs', {
                      path: { revision_id: revision.id },
                      body: { expected_revision_id: revision.id, purpose: 'personal_export' },
                    }),
                  'PDF 출력 요청을 접수했습니다. 준비된 파일에서 확인합니다.',
                )
              }
            >
              개인 PDF 만들기
            </button>
            {pdfPreparationMessage && <p role="status">{pdfPreparationMessage}</p>}
            {pdfDownloadMessage && <p role="status">{pdfDownloadMessage}</p>}
            {canDownloadPdf && (
              <>
                <QueryState query={outputs}>
                  {outputs.data?.items
                    .filter((output) => output.purpose === 'personal_export')
                    .map((output) => (
                      <FileButton file={output.file} key={output.id} />
                    ))}
                </QueryState>
                <button type="button" className="secondary" onClick={() => void outputs.refetch()}>
                  PDF 목록 새로고침
                </button>
              </>
            )}
          </>
        ) : (
          <button
            type="button"
            disabled={!canFinalize || action.busy || editing}
            onClick={() =>
              void action.run(async () => {
                const run = activeRun.data;
                if (!run || !canFinalize) return;
                await call('finalizePersonalReport', {
                  path: { report_id: report.id },
                  body: {
                    run_id: run.id,
                    expected_revision_id: revision.id,
                    expected_state_version: run.state_version,
                  },
                });
              }, '서버에서 보고서 완료를 확인했습니다.')
            }
          >
            개인 보고서 확정
          </button>
        )}
        {editing && <p>편집 중인 내용을 정식 버전으로 저장한 뒤 완료할 수 있습니다.</p>}
      </QueryState>
      <Result error={action.error ?? activeRun.error ?? runs.error} notice={action.notice} />
    </section>
  );
}
