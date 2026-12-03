'use client';

import { useState } from 'react';
import { ApiError } from '@/shared/api/client';
import { useApi } from '@/shared/api/hooks';
import { ErrorState } from './index';

export function ReviewerPicker({
  selectedId,
  onSelect,
}: {
  selectedId?: string;
  onSelect: (userId: string) => void;
}) {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const nickname = input.trim().normalize('NFC');
  const lookup = useApi('lookupReviewer', { query: { nickname: search } }, Boolean(search));
  const match = search === nickname ? lookup.data : undefined;
  return (
    <fieldset className="form-group">
      <legend>독립 검토자</legend>
      {selectedId && <p>선택한 검토자가 있습니다.</p>}
      <label>
        검토자 닉네임
        <input
          value={input}
          maxLength={60}
          onChange={(event) => {
            setInput(event.target.value);
            setSearch('');
          }}
        />
      </label>
      <button
        type="button"
        className="secondary"
        disabled={nickname.length < 2 || nickname.length > 30 || lookup.isFetching}
        onClick={() => (search === nickname ? void lookup.refetch() : setSearch(nickname))}
      >
        정확한 닉네임으로 찾기
      </button>
      {search && lookup.isFetching && <p role="status">검토자를 찾는 중입니다.</p>}
      {search &&
        lookup.error &&
        (lookup.error instanceof ApiError && lookup.error.status === 404 ? (
          <p role="status">이 닉네임으로 지정할 수 있는 검토자가 없습니다.</p>
        ) : (
          <ErrorState error={lookup.error} />
        ))}
      {match && !lookup.isFetching && !lookup.error && (
        <p>
          <strong>{match.nickname}</strong>{' '}
          <button
            type="button"
            disabled={selectedId === match.user_id}
            onClick={() => onSelect(match.user_id)}
          >
            {selectedId === match.user_id ? '선택됨' : '이 검토자 선택'}
          </button>
        </p>
      )}
    </fieldset>
  );
}
