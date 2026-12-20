'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { call } from '@/shared/api/client';
import { useAction, useApi } from '@/shared/api/hooks';
import { Panel, QueryState, Result } from '@/shared/ui';

export function NicknameSettings() {
  const current = useApi('getMyNickname');
  const queryClient = useQueryClient();
  const save = useAction();
  const [draft, setDraft] = useState<string | null>(null);
  const requestKey = useRef<string | null>(null);
  const value = draft ?? current.data?.nickname ?? '';
  const nickname = value.trim().normalize('NFC');
  return (
    <Panel title="내 닉네임">
      <QueryState query={current}>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void save.run(async () => {
              requestKey.current ??= crypto.randomUUID();
              const saved = await call('updateMyNickname', {
                body: { nickname },
                key: requestKey.current,
              });
              requestKey.current = null;
              queryClient.setQueryData(['getMyNickname', {}, {}], saved);
              setDraft(null);
            }, '닉네임을 저장했습니다.');
          }}
        >
          <label>
            검토자로 검색될 닉네임
            <input
              value={value}
              onChange={(event) => {
                requestKey.current = null;
                setDraft(event.target.value);
              }}
              required
              disabled={save.busy}
            />
          </label>
          <p className="muted">
            한글, 영문, 숫자, 밑줄, 하이픈을 사용해 2~30자로 입력합니다.
            <br />
            닉네임을 바꿔도 기존 검토 배정은 유지됩니다.
          </p>
          <button
            type="submit"
            disabled={
              save.busy ||
              nickname.length < 2 ||
              nickname.length > 30 ||
              nickname === current.data?.nickname
            }
          >
            닉네임 저장
          </button>
        </form>
      </QueryState>
      <Result error={save.error} notice={save.notice} />
    </Panel>
  );
}
