'use client';

import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@/shared/api/client';
import type { WorkContext } from '@/shared/api/generated/types';
import { useApi } from '@/shared/api/hooks';
import { ErrorState } from './index';
import { LoadingSkeleton } from './LoadingSkeleton';

export function ReviewerPicker({
  selectedId,
  reportId,
  context,
  onSelect,
  onCancelChange,
  busy = false,
}: {
  reportId?: string;
  context?: WorkContext;
  selectedId?: string;
  onCancelChange?: () => void;
  onSelect: (userId: string, nickname: string) => void;
  busy?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [pendingId, setPendingId] = useState('');
  const changing = Boolean(onCancelChange);
  useEffect(() => {
    if (changing) inputRef.current?.focus();
  }, [changing]);
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const nickname = input.trim().normalize('NFC');
  const ownNickname = useApi('getMyNickname');
  const lookup = useApi(
    'searchReviewers',
    {
      query: {
        nickname: search,
        ...(reportId
          ? { report_id: reportId }
          : context?.kind === 'company'
            ? {
                company_id: context.company_id,
                ...(context.org_id ? { org_id: context.org_id } : {}),
              }
            : {}),
      },
    },
    Boolean(search && ownNickname.data?.nickname),
  );
  const matches =
    search === nickname && !lookup.isFetching && !lookup.error ? lookup.data?.items : undefined;
  const canSearch =
    Boolean(ownNickname.data?.nickname) &&
    nickname.length >= 2 &&
    nickname.length <= 30 &&
    !busy &&
    !lookup.isFetching;
  function searchReviewer() {
    if (!canSearch) return;
    if (reportId) inputRef.current?.focus();
    if (search === nickname) void lookup.refetch();
    else setSearch(nickname);
  }
  return (
    <fieldset
      className="form-group reviewer-picker-group"
      onKeyDown={(event) => {
        if (!reportId || event.nativeEvent.isComposing) return;
        if (event.key === 'Enter' && event.repeat) {
          event.preventDefault();
          return;
        }
        if (event.key !== 'Escape' || busy) return;
        if (onCancelChange) {
          event.preventDefault();
          onCancelChange();
        } else if (search) {
          event.preventDefault();
          setSearch('');
          inputRef.current?.focus();
        }
      }}
    >
      <legend>검토자 찾기</legend>
      {selectedId && !reportId && <p>현재 검토자가 지정되어 있습니다.</p>}
      {ownNickname.data?.nickname === null && (
        <p className="muted">
          검토자를 찾기 전에 <a href="/mypage?section=account">내 닉네임을 설정하시기 바랍니다.</a>
        </p>
      )}
      {ownNickname.error && <ErrorState error={ownNickname.error} />}
      <div className="reviewer-picker-controls">
        <label>
          검토자 닉네임
          <input
            ref={inputRef}
            readOnly={busy}
            placeholder="닉네임 2자 이상"
            value={input}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
              event.preventDefault();
              searchReviewer();
            }}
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
          aria-label="검토자 검색"
          disabled={!canSearch}
          onClick={searchReviewer}
        >
          {reportId && search && lookup.isFetching ? '검색 중' : '검색'}
        </button>
      </div>
      {(changing || search || (reportId && nickname.length > 30)) && (
        <div className={reportId ? 'reviewer-feedback' : undefined}>
          <div>
            {reportId && nickname.length > 30 && (
              <p role="status" className="nickname-search-error">
                닉네임은 30자까지 검색할 수 있습니다.
              </p>
            )}
            {reportId && busy && pendingId && (
              <LoadingSkeleton variant="line" label="검토자 지정 중…" />
            )}
            {search && lookup.isFetching && (
              <LoadingSkeleton variant="line" label="검토자를 찾는 중입니다." />
            )}
            {search &&
              lookup.error &&
              (lookup.error instanceof ApiError && lookup.error.status === 404 ? (
                <p className="nickname-search-error" role="status">
                  이 닉네임으로 지정할 수 있는 검토자가 없습니다.
                </p>
              ) : (
                <ErrorState error={lookup.error} />
              ))}
            {matches?.length === 0 && (
              <p className="nickname-search-error" role="status">
                일치하는 검토자가 없습니다. 회사 미소속이라면 닉네임 전체를 입력하시기 바랍니다.
              </p>
            )}
          </div>
          {onCancelChange && (
            <button
              type="button"
              className="text-button reviewer-cancel"
              disabled={busy}
              onClick={onCancelChange}
            >
              변경 취소
            </button>
          )}
        </div>
      )}
      {matches?.map((match) => (
        <p className="row reviewer-choice" key={match.user_id}>
          <strong>{match.nickname}</strong>{' '}
          <button
            type="button"
            disabled={busy || selectedId === match.user_id}
            onClick={() => {
              setPendingId(match.user_id);
              onSelect(match.user_id, match.nickname);
            }}
          >
            {reportId && busy && pendingId === match.user_id
              ? '지정 중…'
              : reportId
                ? selectedId === match.user_id
                  ? '지정됨'
                  : '검토자로 지정'
                : selectedId === match.user_id
                  ? '선택됨'
                  : '이 검토자 선택'}
          </button>
        </p>
      ))}
    </fieldset>
  );
}
