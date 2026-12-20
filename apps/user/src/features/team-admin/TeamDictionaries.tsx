'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { Modal } from '@/features/personalization';
import { ApiError, call } from '@/shared/api/client';
import type { Dictionary, DictionaryEntry, DictionaryInput } from '@/shared/api/generated/types';
import { useAction } from '@/shared/api/hooks';
import { walkPages } from '@/shared/api/pagination';
import { Empty, Panel, QueryState, Result } from '@/shared/ui';
import { CompletionToast } from '@/shared/ui/CompletionToast';
import { AliasInput, type AliasValue, mergeAliases } from './AliasInput';
import { DictionaryBrowser } from './DictionaryBrowser';

const blankEntry = (): EditEntry => ({
  term: '',
  standard_form: '',
  enabled: true,
  aliases: { items: [], draft: '' },
});
type EditEntry = Omit<DictionaryEntry, 'aliases'> & { aliases: AliasValue };
type Draft = { scope: string; entries: EditEntry[] };

function DictionaryEditor({
  orgId,
  original,
  onSaved,
  onSavingChange,
}: {
  orgId: string;
  original?: Dictionary;
  onSaved: (saved: Dictionary) => void;
  onSavingChange: (saving: boolean) => void;
}) {
  const action = useAction();
  const { register, control, handleSubmit } = useForm<Draft>({
    defaultValues: {
      scope: original?.scope ?? '업무',
      entries: original?.entries.map((entry) => ({
        ...entry,
        aliases: { items: entry.aliases, draft: '' },
      })) ?? [blankEntry()],
    },
  });
  const { fields, append, remove } = useFieldArray({ name: 'entries', control });
  const save = handleSubmit(async ({ scope, entries }) => {
    const body: DictionaryInput = {
      scope: scope.trim(),
      expected_version_id: original?.version_id ?? null,
      entries: entries.map(({ term, standard_form, enabled, aliases, pronunciation }) => ({
        term: term.trim(),
        standard_form: standard_form.trim(),
        enabled,
        aliases: mergeAliases(aliases),
        ...(pronunciation?.trim() ? { pronunciation: pronunciation.trim() } : {}),
      })),
    };
    onSavingChange(true);
    try {
      const saved = await action.run(() =>
        original
          ? call('updateDictionary', { path: { org_id: orgId, dictionary_id: original.id }, body })
          : call('createDictionary', { path: { org_id: orgId }, body }),
      );
      if (saved) onSaved(saved);
    } finally {
      onSavingChange(false);
    }
  });
  const conflict = action.error instanceof ApiError && action.error.status === 409;
  return (
    <form onSubmit={save} className="team-editor">
      <fieldset disabled={action.busy} className="form-group">
        <label>
          단어집 이름 (적용 범위)
          <input required pattern=".*\S.*" {...register('scope')} />
        </label>
        {original && (
          <p className="muted">현재 버전 {original.version_no} · 저장하면 새 버전이 생성됩니다.</p>
        )}
        {fields.map((field, i) => (
          <div className="team-edit-entry" key={field.id}>
            <div className="team-entry-fields">
              <label>
                용어
                <input required pattern=".*\S.*" {...register(`entries.${i}.term`)} />
              </label>
              <label>
                표준 표기
                <input required pattern=".*\S.*" {...register(`entries.${i}.standard_form`)} />
              </label>
              <label className="row">
                <input type="checkbox" {...register(`entries.${i}.enabled`)} />
                활성
              </label>
              <button
                type="button"
                className="quiet team-entry-delete"
                aria-label={`${i + 1}번째 용어 삭제`}
                title="용어 삭제"
                onClick={() => remove(i)}
              >
                <svg
                  aria-hidden="true"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <use href="/desk-assets/icons.svg#Trash2" />
                </svg>
              </button>
            </div>
            <div className="team-entry-extras">
              <label>
                발음
                <input placeholder="선택 입력" {...register(`entries.${i}.pronunciation`)} />
              </label>
              <Controller
                control={control}
                name={`entries.${i}.aliases`}
                render={({ field }) => <AliasInput value={field.value} onChange={field.onChange} />}
              />
            </div>
          </div>
        ))}
        {conflict ? (
          <p role="alert">
            다른 변경 사항과 충돌했습니다. 입력한 내용을 복사한 뒤 최신 단어집을 다시 열어
            확인합니다.
          </p>
        ) : (
          <Result error={action.error} notice="" />
        )}
        <div className="team-line">
          <button type="button" className="secondary" onClick={() => append(blankEntry())}>
            용어 추가
          </button>
          <button className="primary" type="submit">
            {action.busy ? '저장 중…' : original ? '새 버전 저장' : '단어집 등록'}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

export function TeamDictionaries({ orgId }: { orgId: string }) {
  const dictionaries = useQuery({
    queryKey: ['listDictionaries', { org_id: orgId }, 'directory'],
    queryFn: async ({ signal }) => {
      const items: Dictionary[] = [];
      for await (const dictionary of walkPages(
        'listDictionaries',
        { path: { org_id: orgId }, query: { limit: 100 } },
        signal,
      )) {
        items.push(dictionary);
      }
      return items;
    },
    retry: false,
  });
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>();
  const [editing, setEditing] = useState<Dictionary | 'new' | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  function edit(target: Dictionary | 'new') {
    setNotice('');
    setEditing(target);
  }
  return (
    <Panel
      title="단어집"
      action={
        <button className="primary" type="button" onClick={() => edit('new')}>
          단어집 등록
        </button>
      }
    >
      {notice && <CompletionToast label={notice} />}
      <QueryState query={dictionaries}>
        {dictionaries.data?.length ? (
          <DictionaryBrowser
            search={search}
            setSearch={setSearch}
            items={dictionaries.data}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onEdit={edit}
          />
        ) : (
          <Empty text="등록된 단어집이 없습니다." />
        )}
      </QueryState>
      <Modal
        open={!!editing}
        title={editing === 'new' ? '단어집 등록' : '단어집 편집'}
        onClose={() => {
          if (!saving) setEditing(null);
        }}
        wide
        iconClose
      >
        {editing && (
          <DictionaryEditor
            orgId={orgId}
            onSavingChange={setSaving}
            original={editing === 'new' ? undefined : editing}
            onSaved={(saved) => {
              setEditing(null);
              setSelectedId(saved.id);
              setSearch('');
              setNotice(
                `${saved.scope} 단어집을 저장했습니다. 현재 버전은 ${saved.version_no}입니다.`,
              );
            }}
          />
        )}
      </Modal>
    </Panel>
  );
}
