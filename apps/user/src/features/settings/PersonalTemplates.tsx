'use client';

import { useMemo, useState } from 'react';
import { Modal } from '@/features/personalization/Personalization';
import { call } from '@/shared/api/client';
import type { PersonalTemplate, Template } from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import { Empty, ErrorState, Panel } from '@/shared/ui';
import { LoadingSkeleton } from '@/shared/ui/LoadingSkeleton';
import { registrationMode } from './registration-actions';
import { TemplateRegistrationPanel } from './TemplateRegistrationPanel';
import { publicTemplatesForDisplay } from './templateSelection';
import './personal-templates.css';

type TemplateGroup = {
  key: string;
  title: string;
  sections: string[];
  versions: PersonalTemplate[];
};
type UploadDraft = { templateId?: string; title: string; sections: string[] };
type SectionMapping = { table: string; row: string; column: string };

function sectionsFor(template: Template): string[] {
  const sections = template.schema.sections;
  if (!Array.isArray(sections)) return [];
  return sections.map((section) => {
    if (typeof section === 'string') return section;
    if (section && typeof section === 'object' && 'title' in section) {
      return String(section.title);
    }
    return '항목';
  });
}

function templateGroups(templates: PersonalTemplate[]): TemplateGroup[] {
  const groups = new Map<string, PersonalTemplate[]>();
  for (const template of templates) {
    const versions = groups.get(template.template_key) || [];
    versions.push(template);
    groups.set(template.template_key, versions);
  }
  return [...groups.entries()].map(([key, versions]) => {
    const sorted = versions.sort((a, b) => b.version - a.version);
    return {
      key,
      title: sorted[0].title,
      sections: sectionsFor(sorted[0]),
      versions: sorted,
    };
  });
}

function mappingFor(sections: string[], positions: SectionMapping[]) {
  return {
    fields: sections.map((section_id, index) => ({
      source: 'section',
      section_id,
      table: Number(positions[index]?.table || 1),
      row: Number(positions[index]?.row || 1),
      column: Number(positions[index]?.column || 1),
    })),
    repeats: [],
  };
}

function hasUniqueSections(sections: string[]): boolean {
  return new Set(sections.map((section) => section.trim())).size === sections.length;
}

export function PersonalTemplates() {
  const list = usePagedApi('listMyTemplates', { query: { limit: 100 } });
  const dashboard = useApi('getDashboard');
  const settings = useApi('getSettings');
  const action = useAction();
  const [flowPrevious, setFlowPrevious] = useState<PersonalTemplate>();
  const [upload, setUpload] = useState<UploadDraft | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [positions, setPositions] = useState<SectionMapping[]>([]);
  const [markdown, setMarkdown] = useState<File | null>(null);
  const [docx, setDocx] = useState<File | null>(null);
  const [formError, setFormError] = useState('');
  const activeIds = useMemo(
    () => new Set(dashboard.data?.templates.map((template) => template.id) || []),
    [dashboard.data?.templates],
  );
  const groups = useMemo(() => templateGroups(list.data?.items || []), [list.data?.items]);
  const personalListComplete =
    Boolean(list.data) && !list.isError && list.data?.next_cursor === null;
  const publicTemplates = useMemo(
    () =>
      publicTemplatesForDisplay(
        dashboard.data?.templates || [],
        list.data?.items,
        personalListComplete,
      ),
    [dashboard.data?.templates, list.data?.items, personalListComplete],
  );
  function startUpload(template?: Template) {
    setFormError('');
    setStep(1);
    setMarkdown(null);
    setDocx(null);
    const names = template ? sectionsFor(template) : ['요약'];
    setUpload({ templateId: template?.id, title: template?.title || '', sections: names });
    setPositions(names.map(() => ({ table: '1', row: '1', column: '1' })));
  }

  async function submitUpload() {
    if (!upload || !markdown || !docx) {
      setFormError('작성 기준 MD와 출력 원본 DOCX를 모두 선택하세요.');
      return;
    }
    const metadata = {
      title: upload.title.trim(),
      sections: upload.sections,
      'x-docx-mapping': mappingFor(upload.sections, positions),
    };
    const body = new FormData();
    body.set('metadata', JSON.stringify(metadata));
    body.set('markdown', markdown);
    body.set('docx', docx);
    setFormError('');
    const result = await action.run(
      () =>
        upload.templateId
          ? call('createMyTemplateVersion', { path: { template_id: upload.templateId }, body })
          : call('createMyTemplate', { body }),
      '검증된 양식 버전을 등록했습니다.',
    );
    if (result) setUpload(null);
  }

  async function toggle(template: Template, enabled: boolean) {
    await action.run(
      () => call('setMyTemplateEnabled', { path: { template_id: template.id }, body: { enabled } }),
      enabled ? '양식을 다시 사용할 수 있습니다.' : '새 업무에서 양식 선택을 중지했습니다.',
    );
  }

  async function selectTemplate(template: Template) {
    if (!settings.data) return;
    await action.run(
      () =>
        call('updateSettings', {
          body: {
            expected_settings_version: settings.data.settings_version,
            defaults: { ...settings.data.defaults, template_id: template.id },
          },
        }),
      '다음 새 업무의 기본 양식으로 설정했습니다.',
    );
  }

  function updateSection(index: number, value: string) {
    if (!upload) return;
    const sections = [...upload.sections];
    sections[index] = value;
    setUpload({ ...upload, sections });
  }

  function setSectionCount(count: number) {
    if (!upload) return;
    const next = Math.max(1, Math.min(20, count));
    const sections = upload.sections.slice(0, next);
    while (sections.length < next) sections.push(`항목 ${sections.length + 1}`);
    const nextPositions = positions.slice(0, next);
    while (nextPositions.length < next) nextPositions.push({ table: '1', row: '1', column: '1' });
    setUpload({ ...upload, sections });
    setPositions(nextPositions);
  }

  return (
    <div id="personal-templates" className="personal-templates-anchor">
      {dashboard.data?.company_contexts !== undefined && (
        <div id="flow-template-registration" tabIndex={-1}>
          <TemplateRegistrationPanel
            key={flowPrevious?.id ?? 'new'}
            previous={flowPrevious}
            onRegisterNew={() => setFlowPrevious(undefined)}
          />
        </div>
      )}
      <nav className="template-catalog-navigation" aria-label="양식 목록 바로가기">
        <a href="#personal-template-list">내 개인 양식</a>
        <a href="#official-template-list">공용 양식 · {publicTemplates.length}종</a>
      </nav>
      <div id="personal-template-list" className="personal-templates-anchor">
        <Panel title="내 개인 양식" sub="내 양식을 등록하고 버전별 사용 상태를 관리합니다.">
          <div className="personal-templates-toolbar">
            <p className="muted">
              개인 원본은 본인 계정에 저장되며 등록일 기준 90일 동안 보관됩니다.
            </p>
            <button type="button" className="primary" onClick={() => startUpload()}>
              새 개인 양식 등록
            </button>
          </div>
          {list.isLoading && (
            <LoadingSkeleton variant="line" label="개인 양식을 불러오는 중입니다." />
          )}
          {list.isError && <ErrorState error={list.error} />}
          {dashboard.isError && (
            <div role="alert" className="error">
              양식 상태를 확인할 수 없습니다. 새로고침해 주세요.
            </div>
          )}
          {!upload && action.error ? <ErrorState error={action.error} /> : null}
          {action.notice && (
            <p role="status" className="success">
              {action.notice}
            </p>
          )}
          {list.data && groups.length === 0 && <Empty text="등록한 개인 양식이 없습니다." />}
          <div className="personal-template-gallery">
            {groups.map((group) => {
              const latest = group.versions[0];
              const activeTemplate = group.versions.find(
                (template) => template.enabled && activeIds.has(template.id),
              );
              const enabled = group.versions.some((template) => template.enabled);
              return (
                <section
                  className="personal-template-card"
                  key={group.key}
                  aria-label={`${group.title} 버전 목록`}
                >
                  <div className="template-card-heading">
                    <div>
                      <p className="template-card-kicker">내 개인 양식</p>
                      <h3>{group.title}</h3>
                    </div>
                    <span className={enabled ? 'template-state is-active' : 'template-state'}>
                      {enabled ? '사용 가능' : '사용 중지'}
                    </span>
                  </div>
                  <p className="template-card-version">
                    최신 v{latest.version} · 전체 {group.versions.length}개 버전
                  </p>
                  <ul className="template-card-fields">
                    {group.sections.map((section) => (
                      <li key={section}>{section}</li>
                    ))}
                  </ul>
                  <div className="template-version-list">
                    {group.versions.map((template) => {
                      const isEnabled = template.enabled;
                      return (
                        <div className="template-version-row" key={template.id}>
                          <span>v{template.version}</span>
                          <span>{isEnabled ? '사용 가능' : '사용 중지'}</span>
                          <button
                            type="button"
                            className="text-button"
                            disabled={action.busy}
                            onClick={() => void toggle(template, !isEnabled)}
                          >
                            {isEnabled ? '중지' : '다시 사용'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <div className="template-card-actions">
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => activeTemplate && void selectTemplate(activeTemplate)}
                      disabled={action.busy || !settings.data || !activeTemplate}
                    >
                      기본 양식으로 선택
                    </button>
                    {registrationMode(latest.definition_format) === 'flow' ? (
                      dashboard.data?.company_contexts !== undefined && (
                        <button
                          type="button"
                          className="text-button"
                          onClick={() => {
                            setFlowPrevious(latest);
                            const form = document.getElementById('flow-template-registration');
                            form?.focus({ preventScroll: true });
                            form?.scrollIntoView({ block: 'start' });
                          }}
                        >
                          새 버전 등록
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => startUpload(latest)}
                      >
                        새 버전 등록
                      </button>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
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
        </Panel>
      </div>

      <div id="official-template-list" className="personal-templates-anchor">
        <Panel
          title={`공용 양식 · ${publicTemplates.length}종`}
          sub="기본 양식과 추가 등록된 공용 양식을 함께 표시합니다."
        >
          {dashboard.isLoading && (
            <LoadingSkeleton variant="line" label="공용 양식을 불러오는 중입니다." />
          )}
          {dashboard.isError && <ErrorState error={dashboard.error} />}
          {!personalListComplete && (
            <p role="status">개인 양식 목록을 모두 확인한 후 공용 양식을 표시합니다.</p>
          )}
          {personalListComplete &&
            !dashboard.isLoading &&
            !dashboard.isError &&
            publicTemplates.length === 0 && <Empty text="선택할 수 있는 공용 양식이 없습니다." />}
          <div className="personal-template-gallery">
            {publicTemplates.map((template) => (
              <article className="personal-template-card public-template-card" key={template.id}>
                <div className="template-card-heading">
                  <div>
                    <p className="template-card-kicker">공용 양식 · v{template.version}</p>
                    <h3>{template.title}</h3>
                  </div>
                  {settings.data?.defaults.template_id === template.id && (
                    <span className="template-state is-active">기본 선택</span>
                  )}
                </div>
                <ul className="template-card-fields">
                  {sectionsFor(template).map((section) => (
                    <li key={section}>{section}</li>
                  ))}
                </ul>
                <div className="template-card-actions">
                  <button
                    type="button"
                    className="secondary"
                    disabled={action.busy || !settings.data}
                    onClick={() => void selectTemplate(template)}
                  >
                    기본 양식으로 선택
                  </button>
                </div>
              </article>
            ))}
          </div>
        </Panel>
      </div>

      {upload && (
        <Modal
          open
          onClose={() => setUpload(null)}
          title={upload.templateId ? '개인 양식 새 버전 등록' : '개인 양식 등록'}
          wide
        >
          <nav className="template-wizard-progress" aria-label={`등록 단계 ${step}/2`}>
            <span className={step === 1 ? 'current' : ''}>01 기본 정보</span>
            <span className={step === 2 ? 'current' : ''}>02 파일과 배치</span>
          </nav>
          {action.error ? <ErrorState error={action.error} /> : null}
          {step === 1 ? (
            <section className="template-wizard-step" aria-label="양식 기본 정보">
              <p className="muted">
                보고서에 들어갈 항목을 정리합니다. 각 항목은 DOCX 표의 한 칸에 연결됩니다.
              </p>
              <label>
                양식 이름
                <input
                  value={upload.title}
                  required
                  maxLength={200}
                  onChange={(event) => setUpload({ ...upload, title: event.target.value })}
                />
              </label>
              <label>
                항목 수
                <select
                  value={upload.sections.length}
                  onChange={(event) => setSectionCount(Number(event.target.value))}
                >
                  {Array.from({ length: 20 }, (_, index) => index + 1).map((count) => (
                    <option key={count} value={count}>
                      {count}개
                    </option>
                  ))}
                </select>
              </label>
              <div className="template-section-editor">
                {upload.sections.map((section, index) => (
                  <label key={section}>
                    항목 {index + 1}
                    <input
                      value={section}
                      required
                      maxLength={100}
                      onChange={(event) => updateSection(index, event.target.value)}
                    />
                  </label>
                ))}
              </div>
              <div className="personal-template-form-actions">
                <button type="button" className="secondary" onClick={() => setUpload(null)}>
                  취소
                </button>
                <button
                  type="button"
                  className="primary"
                  disabled={
                    !upload.title.trim() ||
                    upload.sections.some((section) => !section.trim()) ||
                    !hasUniqueSections(upload.sections)
                  }
                  onClick={() => {
                    setFormError('');
                    setStep(2);
                  }}
                >
                  파일과 배치 설정
                </button>
              </div>
            </section>
          ) : (
            <section className="template-wizard-step" aria-label="파일과 출력 위치">
              <p className="muted">
                빈 DOCX 표 셀에 항목이 들어갑니다. 표·행·열은 1부터 시작합니다.
              </p>
              <div className="template-mapping-list">
                {upload.sections.map((section, index) => (
                  <fieldset key={section} className="template-mapping-row">
                    <legend>{section}</legend>
                    {(['table', 'row', 'column'] as const).map((field) => (
                      <label key={field}>
                        {field === 'table' ? '표' : field === 'row' ? '행' : '열'}
                        <input
                          type="number"
                          min="1"
                          required
                          value={positions[index]?.[field] || '1'}
                          onChange={(event) => {
                            const next = [...positions];
                            next[index] = { ...next[index], [field]: event.target.value };
                            setPositions(next);
                          }}
                        />
                      </label>
                    ))}
                  </fieldset>
                ))}
              </div>
              <label className="template-file-field">
                작성 기준 MD
                <input
                  type="file"
                  accept=".md,text/markdown,text/plain"
                  onChange={(event) => setMarkdown(event.target.files?.[0] || null)}
                />
              </label>
              <label className="template-file-field">
                출력 원본 DOCX
                <input
                  type="file"
                  accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(event) => setDocx(event.target.files?.[0] || null)}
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
                  onClick={() => setStep(1)}
                >
                  이전
                </button>
                <button
                  type="button"
                  className="primary"
                  disabled={action.busy || !markdown || !docx}
                  onClick={() => void submitUpload()}
                >
                  {action.busy ? '서버에서 검증 중…' : '검증 후 등록'}
                </button>
              </div>
            </section>
          )}
        </Modal>
      )}
    </div>
  );
}
