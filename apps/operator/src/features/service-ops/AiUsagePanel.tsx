'use client';

import { useState } from 'react';
import type { OpsUserLookupResult } from '@/shared/api/generated/types';
import { useApi } from '@/shared/api/hooks';
import { teamListData, teamMemberData, useOpsTeamMembers, useOpsTeams } from './api';
import { ExactEmailLookup } from './ExactEmailLookup';
import { OpsQueryState } from './OpsAccess';
import { OpsDateInput } from './OpsDateInput';
import { OpsPanel } from './OpsUi';
import styles from './service-ops.module.css';
import { AiSummary } from './UsageSummary';

type AiRequest = { userId: string; periodStart: string; periodEnd: string };

export function startOfUtcDay(date: Date): string {
  const value = new Date(date);
  value.setUTCHours(0, 0, 0, 0);
  return value.toISOString().slice(0, 10);
}

export function defaultPeriod() {
  const end = new Date();
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 6);
  return { start: startOfUtcDay(start), end: startOfUtcDay(end) };
}

export function dateToIso(value: string): string {
  return new Date(`${value}T00:00:00.000Z`).toISOString();
}

export function earliestAiDay(): string {
  const day = 86_400_000;
  return new Date(Math.ceil((Date.now() - 90 * day) / day) * day).toISOString().slice(0, 10);
}

/** 소속 상태를 화면 글자로 */
/** 기간 규칙(UTC 1~31일, 최근 90일 안, 오늘 이전)을 어기면 안내 글을, 지키면 빈 글을 돌려준다 */
export function aiPeriodError(start: string, end: string): string {
  const rangeStart = new Date(`${start}T00:00:00.000Z`);
  const rangeEnd = new Date(`${end}T00:00:00.000Z`);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const earliest = new Date(`${earliestAiDay()}T00:00:00.000Z`);
  const days = (rangeEnd.getTime() - rangeStart.getTime()) / 86_400_000;
  return !Number.isFinite(days) ||
    days < 1 ||
    days > 31 ||
    rangeEnd > today ||
    rangeStart < earliest
    ? '기간은 UTC 기준 1~31일이어야 하며 최근 90일 범위와 오늘 이전이어야 합니다.'
    : '';
}

function memberStateLabel(state: string) {
  if (state === 'admin') return '팀 관리자';
  if (state === 'member') return '구성원';
  return '비활성';
}

/**
 * 조회 대상을 이메일 대신 팀 구성원 목록에서 고른다(시안 10 "또는 팀에서 구성원 고르기").
 * 팀 관리 화면과 같은 목록 API만 쓰고, 고른 사람의 사용자 ID를 조회 대상으로 넘긴다.
 */
export function TeamMemberPicker({ onPick }: { onPick: (userId: string | null) => void }) {
  const teams = useOpsTeams(true);
  const { items: teamItems } = teamListData(teams);
  const [orgId, setOrgId] = useState('');
  const [userId, setUserId] = useState('');
  const members = useOpsTeamMembers(orgId, Boolean(orgId));
  const { items: memberItems } = teamMemberData(members);
  return (
    <fieldset className={styles.memberPicker}>
      <legend>또는 팀에서 구성원 고르기</legend>
      <OpsQueryState query={teams}>
        <select
          aria-label="구성원을 고를 팀"
          value={orgId}
          onChange={(event) => {
            setOrgId(event.target.value);
            setUserId('');
            onPick(null);
          }}
        >
          <option value="">팀 선택</option>
          {teamItems.map((team) => (
            <option key={team.id} value={team.id}>
              {team.name}
              {team.status === 'retired' ? ' (삭제 대기)' : ''}
            </option>
          ))}
        </select>
        {teams.hasNextPage && (
          <button
            type="button"
            disabled={teams.isFetchingNextPage}
            onClick={() => void teams.fetchNextPage()}
          >
            팀 목록 더 불러오기
          </button>
        )}
      </OpsQueryState>
      {orgId && (
        <OpsQueryState query={members}>
          <select
            aria-label="조회할 구성원"
            value={userId}
            disabled={!orgId || members.isPending}
            onChange={(event) => {
              setUserId(event.target.value);
              onPick(event.target.value || null);
            }}
          >
            <option value="">{orgId && members.isPending ? '불러오는 중…' : '구성원 선택'}</option>
            {memberItems.map((member) => (
              <option key={member.user_id} value={member.user_id}>
                {member.user_id.slice(0, 13)} · {memberStateLabel(member.state)}
              </option>
            ))}
          </select>
          {members.hasNextPage && (
            <button
              type="button"
              disabled={members.isFetchingNextPage}
              onClick={() => void members.fetchNextPage()}
            >
              구성원 목록 더 불러오기
            </button>
          )}
        </OpsQueryState>
      )}
    </fieldset>
  );
}

export function AiUsagePanel() {
  // 조회 대상: 이메일 정확 조회 결과 또는 팀 구성원 고르기 결과(나중에 한 쪽이 이긴다)
  const [lookup, setLookup] = useState<OpsUserLookupResult | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [pickerKey, setPickerKey] = useState(0);
  const targetId = picked ?? lookup?.user_id ?? null;
  const [period, setPeriod] = useState(defaultPeriod);
  const [request, setRequest] = useState<AiRequest | null>(null);
  const [validationError, setValidationError] = useState('');
  const query = useApi(
    'getOpsUserAiUsage',
    {
      path: { user_id: request?.userId ?? '' },
      query: {
        period_start: request?.periodStart ?? '',
        period_end: request?.periodEnd ?? '',
      },
    },
    Boolean(request),
  );

  function refresh() {
    if (!targetId) {
      setValidationError('먼저 정확한 이메일로 조회하거나 팀에서 구성원을 선택합니다.');
      return;
    }
    const periodError = aiPeriodError(period.start, period.end);
    if (periodError) {
      setValidationError(periodError);
      return;
    }
    setValidationError('');
    const nextRequest = {
      userId: targetId,
      periodStart: dateToIso(period.start),
      periodEnd: dateToIso(period.end),
    };
    if (
      request?.userId === nextRequest.userId &&
      request.periodStart === nextRequest.periodStart &&
      request.periodEnd === nextRequest.periodEnd
    ) {
      void query.refetch();
    } else {
      setRequest(nextRequest);
    }
  }

  const today = startOfUtcDay(new Date());
  const earliest = new Date(`${earliestAiDay()}T00:00:00.000Z`);

  return (
    <>
      <OpsPanel
        title="조회 대상 및 기간 (UTC)"
        sub="정확히 조회한 한 명의 기간별 집계만 요청합니다. 대상·기간을 바꿔도 자동 조회하지 않습니다."
      >
        <div className={styles.aiTarget}>
          <div>
            <ExactEmailLookup
              label="조회할 가입 사용자 이메일"
              onResolved={(result) => {
                setLookup(result);
                setPicked(null);
                setPickerKey((key) => key + 1);
                setRequest(null);
                setValidationError('');
              }}
              onInputChanged={() => {
                setLookup(null);
                setPicked(null);
                setPickerKey((key) => key + 1);
                setRequest(null);
                setValidationError('');
              }}
            />
            <p className={styles.aiTargetNote} role="status">
              {picked
                ? `조회 대상 ${picked}`
                : lookup
                  ? lookup.user_id
                    ? `조회 대상 ${lookup.user_id}`
                    : '활성 가입 계정이 없습니다.'
                  : '조회 대상 없음'}
            </p>
          </div>
          <div>
            <TeamMemberPicker
              key={pickerKey}
              onPick={(userId) => {
                setPicked(userId);
                setRequest(null);
                setValidationError('');
              }}
            />
            <p className={styles.muted}>사용자 확인 전에는 새로고침 버튼이 잠깁니다.</p>
          </div>
        </div>
        <div className={styles.usageControls}>
          <div>
            <OpsDateInput
              label="시작일 (UTC)"
              min={startOfUtcDay(earliest)}
              max={today}
              value={period.start}
              rangeStart={period.start}
              rangeEnd={period.end}
              onChange={(start) => setPeriod((current) => ({ ...current, start }))}
            />
            <small className={styles.aiDateHint}>기본: 오늘 - 6일</small>
          </div>
          <div>
            <OpsDateInput
              label="종료 경계 (UTC, 미포함)"
              min={startOfUtcDay(earliest)}
              max={today}
              value={period.end}
              rangeStart={period.start}
              rangeEnd={period.end}
              onChange={(end) => setPeriod((current) => ({ ...current, end }))}
            />
            <small className={styles.aiDateHint}>그날은 포함하지 않음 · 기본: 오늘</small>
          </div>
          <button
            className={styles.primaryButton}
            type="button"
            disabled={!targetId}
            onClick={refresh}
          >
            AI 사용량 새로고침
          </button>
        </div>
        <p className={styles.muted}>
          기간 규칙: 기간은 UTC 기준 1~31일이어야 하며 최근 90일 범위와 오늘 이전이어야 합니다.
        </p>
        {validationError && (
          <p className={styles.error} role="alert">
            {validationError}
          </p>
        )}
      </OpsPanel>
      <OpsPanel title="조회 결과">
        {request ? (
          <OpsQueryState query={query}>
            {query.data && <AiSummary value={query.data} />}
          </OpsQueryState>
        ) : (
          <p className={styles.muted}>
            조회 대상과 기간을 정한 뒤 [AI 사용량 새로고침]을 누르면 결과가 여기에 표시됩니다.
          </p>
        )}
      </OpsPanel>
    </>
  );
}
