'use client';

import { useMemo, useState } from 'react';
import { Modal } from '@/features/personalization/Personalization';
import { call } from '@/shared/api/client';
import type { Template } from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, ErrorState, Panel } from '@/shared/ui';
import './personal-templates.css';

type UploadMode = { templateId?: string; title: string; schema: string };

const initialSchema = (title: string) =>
  JSON.stringify(
    {
      title,
      sections: ['summary'],
      'x-docx-mapping': {
        fields: [{ source: 'section', section_id: 'summary', table: 1, row: 1, column: 1 }],
        repeats: [],
      },
    },
    null,
    2,
  );

function templateGroups(templates: Template[]): Template[][] {
  const groups = new Map<string, Template[]>();
  for (const template of templates) {
    const versions = groups.get(template.template_key) || [];
    versions.push(template);
    groups.set(template.template_key, versions);
  }
  return [...groups.values()].map((versions) => versions.sort((a, b) => b.version - a.version));
}

function filesFrom(form: FormData): FormData {
  const title = String(form.get('title') || '').trim();
  const schemaText = String(form.get('schema') || '');
  const markdown = form.get('markdown');
  const docx = form.get('docx');
  const metadata = JSON.parse(schemaText) as Record<string, unknown>;
  metadata.title = title;
  if (!(markdown instanceof File) || !(docx instanceof File)) {
    throw new Error('MD 작성 기준과 DOCX 원본을 모두 선택하세요.');
  }
  const payload = new FormData();
  payload.set('metadata', JSON.stringify(metadata));
  payload.set('markdown', markdown);
  payload.set('docx', docx);
  return payload;
}

export function PersonalTemplates() {
  const list = usePagedApi('listMyTemplates', { query: { limit: 100 } });
  const dashboard = useApi('getDashboard');
  const action = useAction();
  const [upload, setUpload] = useState<UploadMode | null>(null);
  const [formError, setFormError] = useState('');
  const activeIds = useMemo(
    () => new Set(dashboard.data?.templates.map((template) => template.id) || []),
    [dashboard.data?.templates],
  );
  const groups = useMemo(() => templateGroups(list.data?.items || []), [list.data?.items]);

  async function submitUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!upload) return;
    setFormError('');
    const form = new FormData(event.currentTarget);
    try {
      const body = filesFrom(form);
      await action
        .run(
          () =>
            upload.templateId
              ? call('createMyTemplateVersion', {
                  path: { template_id: upload.templateId },
                  body,
                })
              : call('createMyTemplate', { body }),
          '검증된 양식 버전을 등록했습니다.',
        )
        .then((result) => {
          if (result) setUpload(null);
        });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : '양식 입력을 확인하세요.');
    }
  }

  async function toggle(template: Template, enabled: boolean) {
    await action.run(
      () => call('setMyTemplateEnabled', { path: { template_id: template.id }, body: { enabled } }),
      enabled ? '양식을 다시 사용할 수 있습니다.' : '새 업무에서 양식 선택을 중지했습니다.',
    );
  }

  return (
    <Panel
      title="내 개인 양식"
      sub="검증된 MD·DOCX 양식만 등록되며, 새 버전은 기존 업무를 바꾸지 않습니다."
    >
      <div className="personal-templates-actions">
        <p className="muted">개인 원본은 본인 계정에 저장되며 등록일 기준 90일 동안 보관됩니다.</p>
        <button
          type="button"
          className="primary"
          onClick={() => {
            setFormError('');
            setUpload({ title: '', schema: initialSchema('새 개인 양식') });
          }}
        >
          개인 양식 등록
        </button>
      </div>
      {list.isLoading && <p role="status">개인 양식을 불러오는 중입니다.</p>}
      {list.isError && <ErrorState error={list.error} />}
      {dashboard.isError && (
        <div role="alert" className="error">
          활성 상태를 확인할 수 없습니다. 양식의 사용 여부를 변경하려면 새로고침하세요.
        </div>
      )}
      {action.error ? <ErrorState error={action.error} /> : null}
      {action.notice && (
        <p role="status" className="success">
          {action.notice}
        </p>
      )}
      {list.data && groups.length === 0 && <Empty text="등록한 개인 양식이 없습니다." />}
      {groups.map((versions) => {
        const latest = versions[0];
        return (
          <section
            className="personal-template-group"
            key={latest.template_key}
            aria-label={`${latest.title} 버전 목록`}
          >
            <div className="personal-template-heading">
              <div>
                <h3>{latest.title}</h3>
                <p className="muted">
                  {versions.length}개 버전 · 최신 v{latest.version}
                </p>
              </div>
              <button
                type="button"
                className="secondary"
                disabled={action.busy || dashboard.isError}
                onClick={() => {
                  setFormError('');
                  setUpload({
                    templateId: latest.id,
                    title: latest.title,
                    schema: initialSchema(latest.title),
                  });
                }}
              >
                새 버전 등록
              </button>
            </div>
            <ul className="personal-template-versions">
              {versions.map((template) => {
                const enabled = activeIds.has(template.id);
                return (
                  <li key={template.id}>
                    <div>
                      <strong>v{template.version}</strong>
                      <span className={enabled ? 'template-state is-active' : 'template-state'}>
                        {dashboard.isError
                          ? '사용 여부 확인 불가'
                          : dashboard.isLoading
                            ? '상태 확인 중'
                            : enabled
                              ? '사용 가능'
                              : '사용 중지'}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="text-button"
                      disabled={action.busy || dashboard.isLoading || dashboard.isError}
                      onClick={() => void toggle(template, !enabled)}
                    >
                      {enabled ? '사용 중지' : '다시 활성화'}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {list.hasNextPage && (
        <button
          type="button"
          className="secondary"
          disabled={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          {list.isFetchingNextPage ? '불러오는 중…' : '이전 양식 더 보기'}
        </button>
      )}
      {upload && (
        <Modal
          open
          onClose={() => setUpload(null)}
          title={upload.templateId ? '개인 양식 새 버전 등록' : '개인 양식 등록'}
          wide
        >
          <form className="personal-template-form" onSubmit={(event) => void submitUpload(event)}>
            <label>
              양식 이름
              <input name="title" required maxLength={200} defaultValue={upload.title} />
            </label>
            <label>
              양식 정의 및 DOCX 출력 위치 (JSON)
              <textarea
                name="schema"
                required
                rows={12}
                defaultValue={upload.schema}
                spellCheck={false}
              />
            </label>
            <p className="muted">
              `title`, `sections`, `x-docx-mapping`을 포함해야 합니다. DOCX 표 위치와 정의가 맞지
              않으면 서버 검증 후 등록되지 않습니다. MD는 UTF-8 작성 기준 파일이어야 합니다.
            </p>
            <label>
              작성 기준 MD
              <input name="markdown" type="file" accept=".md,text/markdown,text/plain" required />
            </label>
            <label>
              출력 원본 DOCX
              <input
                name="docx"
                type="file"
                accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                required
              />
            </label>
            {formError && (
              <p className="error" role="alert">
                {formError}
              </p>
            )}
            <div className="personal-template-form-actions">
              <button
                type="button"
                className="secondary"
                disabled={action.busy}
                onClick={() => setUpload(null)}
              >
                취소
              </button>
              <button type="submit" className="primary" disabled={action.busy}>
                {action.busy ? '서버에서 검증 중…' : '검증 후 등록'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </Panel>
  );
}
