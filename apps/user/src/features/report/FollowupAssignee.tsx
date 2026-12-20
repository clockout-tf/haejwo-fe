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
  const lookup = useApi(
    'searchReviewers',
    { query: { nickname: search, role: 'followup_assignee', report_id: reportId } },
    Boolean(own.data?.nickname && search),
  );
  const matches =
    search === nickname && !lookup.isFetching && !lookup.error ? lookup.data?.items : undefined;
  const audience = useApi(
    'getReport',
    { path: { report_id: reportId }, query: { audience: 'nicknames' } },
    Boolean(matches?.some((person) => person.user_id !== user?.id)),
  );
  const canSearch = !!own.data?.nickname && nickname.length >= 2 && nickname.length <= 30;
  function find() {
    if (!canSearch || lookup.isFetching) return;
    if (nickname === search) void lookup.refetch();
    else setSearch(nickname);
  }
  return (
    <div className="draft-assignee">
      <div className="draft-assignee-controls">
        <label>
          담당자 닉네임
          <input
            placeholder="닉네임 2자 이상"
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
        lookup.error &&
        (lookup.error instanceof ApiError && lookup.error.status === 404 ? (
          <p role="status">일치하는 닉네임이 없습니다.</p>
        ) : (
          <ErrorState error={lookup.error} />
        ))}
      {matches?.length === 0 && (
        <p className="nickname-search-error" role="status">
          일치하는 담당자가 없습니다. 회사 미소속이라면 닉네임 전체를 입력하시기 바랍니다.
        </p>
      )}
      {matches?.map((match) => {
        const self = match.user_id === user?.id;
        const email = self
          ? user?.email
          : audience.data?.recipient_nicknames?.find((person) => person.nickname === match.nickname)
              ?.email;
        return (
          <button
            key={match.user_id}
            className="secondary draft-assignee-match"
            type="button"
            onClick={() => {
              onSelect(match.user_id, match.nickname);
              setSearch('');
              setInput('');
            }}
          >
            <strong>
              {match.nickname}
              {self ? ' (나)' : ''}
            </strong>
            {email && <small>{email}</small>}
          </button>
        );
      })}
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
