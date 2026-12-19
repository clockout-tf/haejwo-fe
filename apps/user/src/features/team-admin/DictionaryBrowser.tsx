import { useState } from 'react';
import type { Dictionary } from '@/shared/api/generated/types';
import { Empty } from '@/shared/ui';

type DictionaryBrowserProps = {
  items: Dictionary[];
  search: string;
  setSearch: (value: string) => void;
  selectedId?: string;
  onSelect: (id: string) => void;
  onEdit: (dictionary: Dictionary) => void;
};

export function DictionaryBrowser({
  items,
  selectedId,
  onSelect,
  onEdit,
  search,
  setSearch,
}: DictionaryBrowserProps) {
  const selected = items.find((item) => item.id === selectedId) ?? items[0];
  const matches = items.filter((item) =>
    item.scope.toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <div className="dictionary-browser">
      <div className="dictionary-directory">
        <input
          type="search"
          aria-label="단어집 이름 검색"
          placeholder="단어집 이름 검색"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <ul aria-label="단어집 목록">
          {matches.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                aria-pressed={item.id === selected.id}
                onClick={() => onSelect(item.id)}
              >
                <span>{item.scope}</span>
                <small>{item.entries.length.toLocaleString('ko-KR')}개</small>
              </button>
            </li>
          ))}
        </ul>
        {!matches.length && <Empty text="일치하는 단어집이 없습니다." />}
      </div>
      <select
        className="dictionary-picker"
        aria-label="단어집 선택"
        value={selected.id}
        onChange={(event) => onSelect(event.target.value)}
      >
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {item.scope} · {item.entries.length}개
          </option>
        ))}
      </select>
      <DictionaryTerms key={selected.id} dictionary={selected} onEdit={() => onEdit(selected)} />
    </div>
  );
}

function DictionaryTerms({ dictionary, onEdit }: { dictionary: Dictionary; onEdit: () => void }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const query = search.trim().toLowerCase();
  const entries = dictionary.entries.filter((entry) => {
    if (status !== 'all' && entry.enabled !== (status === 'enabled')) return false;
    return [entry.term, entry.standard_form, ...entry.aliases].some((value) =>
      value.toLowerCase().includes(query),
    );
  });
  return (
    <section className="team-dictionary">
      <div className="team-line">
        <h3>
          {dictionary.scope} <small>현재 버전 {dictionary.version_no}</small>
        </h3>
        <button
          type="button"
          className="secondary"
          aria-label={`${dictionary.scope} 단어집 편집`}
          onClick={onEdit}
        >
          편집
        </button>
      </div>
      {dictionary.entries.length ? (
        <>
          <div className="dictionary-filters">
            <input
              type="search"
              aria-label="용어, 표준 표기, 별칭 검색"
              placeholder="용어, 표준 표기, 별칭 검색"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <select
              aria-label="용어 상태"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="all">전체 상태</option>
              <option value="enabled">활성</option>
              <option value="disabled">비활성</option>
            </select>
          </div>
          {entries.length ? (
            <table aria-label={`${dictionary.scope} 단어집 항목`}>
              <thead>
                <tr>
                  <th scope="col">용어</th>
                  <th scope="col">표준 표기</th>
                  <th scope="col">상태</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry, index) => (
                  <tr key={`${dictionary.version_id}:${entry.term}:${String(index)}`}>
                    <td>
                      {entry.term}
                      {entry.aliases.length > 0 && <small>별칭 · {entry.aliases.join(', ')}</small>}
                    </td>
                    <td>{entry.standard_form}</td>
                    <td className={entry.enabled ? 'team-positive' : 'muted'}>
                      {entry.enabled ? '활성' : '비활성'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty text="조건에 맞는 용어가 없습니다." />
          )}
        </>
      ) : (
        <Empty text="등록된 용어가 없습니다." />
      )}
    </section>
  );
}
