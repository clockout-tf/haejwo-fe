'use client';
import { useState } from 'react';
import { useSession } from '@/features/auth';
import { ApiError } from '@/shared/api/client';
import { useApi } from '@/shared/api/hooks';
import { ErrorState } from '@/shared/ui';

export function FollowupAssignee({
  reportId,
  selected,
  label,
  onSelect,
}: {
  reportId: string;
  selected: string | null;
  label?: string;
  onSelect: (id: string | null, name?: string) => void;
}) {
  const user = useSession();
  const own = useApi('getMyNickname');
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const nickname = input.trim().normalize('NFC');
  const self = !!search && search.toLowerCase() === own.data?.nickname?.toLowerCase();
  const lookup = useApi(
    'lookupReviewer',
    { query: { nickname: search } },
    !!own.data?.nickname && !!search && !self,
  );
  const match =
    self && user ? { user_id: user.id, nickname: own.data?.nickname || search } : lookup.data;
  const audience = useApi(
    'getReport',
    { path: { report_id: reportId }, query: { audience: 'nicknames' } },
    !!match && !self,
  );
  const email = self
    ? user?.email
    : audience.data?.recipient_nicknames?.find((person) => person.nickname === match?.nickname)
        ?.email;
  const canSearch = !!own.data?.nickname && nickname.length >= 2 && nickname.length <= 30;
  function find() {
    if (!canSearch) return;
    if (nickname === search && !self) void lookup.refetch();
    else setSearch(nickname);
  }
  return (
    <div className="draft-assignee">
      <div className="draft-assignee-controls">
        <label>
          담당자 닉네임
          <input
            placeholder="정확한 닉네임"
            value={input}
            maxLength={30}
            onChange={(e) => {
              setInput(e.target.value);
              setSearch('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                find();
              }
            }}
          />
        </label>
        <button
          type="button"
          className="secondary"
          disabled={!canSearch || lookup.isFetching}
          onClick={find}
        >
          찾기
        </button>
      </div>
      {own.data?.nickname === null && <p>내 닉네임을 설정한 뒤 검색할 수 있습니다.</p>}
      {own.error && <ErrorState error={own.error} />}
      {search && lookup.isFetching && <p role="status">담당자를 찾고 있습니다.</p>}
      {search &&
        !self &&
        lookup.error &&
        (lookup.error instanceof ApiError && lookup.error.status === 404 ? (
          <p role="status">일치하는 닉네임이 없습니다.</p>
        ) : (
          <ErrorState error={lookup.error} />
        ))}
      {search && match && !lookup.isFetching && !lookup.error && (
        <button
          className="secondary draft-assignee-match"
          type="button"
          onClick={() => {
            onSelect(match.user_id, match.nickname);
            setSearch('');
            setInput('');
          }}
        >
          <strong>{match.nickname}</strong>
          {email && <small>{email}</small>}
        </button>
      )}
      {selected && (
        <div className="draft-assignee-selected">
          <strong>{label || '담당자 지정됨'}</strong>
          <button type="button" className="text-button" onClick={() => onSelect(null)}>
            지정 해제
          </button>
        </div>
      )}
    </div>
  );
}
