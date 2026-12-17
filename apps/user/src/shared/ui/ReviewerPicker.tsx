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
  const ownNickname = useApi('getMyNickname');
  const lookup = useApi(
    'lookupReviewer',
    { query: { nickname: search } },
    Boolean(search && ownNickname.data?.nickname),
  );
  const match = search === nickname ? lookup.data : undefined;
  return (
    <fieldset className="form-group reviewer-picker-group">
      <legend>검토자 찾기</legend>
      {selectedId && <p>현재 검토자가 지정되어 있습니다.</p>}
      {ownNickname.data?.nickname === null && (
        <p className="muted">
          검토자를 찾기 전에 <a href="/mypage?section=account">내 닉네임을 설정해 주세요.</a>
        </p>
      )}
      {ownNickname.error && <ErrorState error={ownNickname.error} />}
      <div className="reviewer-picker-controls">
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
          disabled={
            !ownNickname.data?.nickname ||
            nickname.length < 2 ||
            nickname.length > 30 ||
            lookup.isFetching
          }
          onClick={() => (search === nickname ? void lookup.refetch() : setSearch(nickname))}
        >
          정확한 닉네임으로 찾기
        </button>
      </div>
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
