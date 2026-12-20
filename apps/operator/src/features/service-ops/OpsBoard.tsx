'use client';

/**
 * 시안 5 보드(네오 브루탈 · 12-16 다시 그리기). 5-2 크림 청록 · 5-3 블랙 딥그린이 같은 틀을 쓰고 색만 다르다.
 * 틀: 바깥 색 여백 + 둥근 판(왼쪽 흰 메뉴 · 새 팀 등록 · 관리자 칸(테마 · 로그아웃) | 본문 제목 줄 · 기준 칩 · 새로고침).
 * 화면: 개요 · 개인 AI 사용량 · 저장량 · 고객 문의는 이 파일의 시안 배치, 팀 관리는 공용 부품(OpsTeamManagement)에
 * 모양만 CSS(service-ops.module.css의 [data-ops-theme="nb"])로 입힌다.
 * 숫자는 모두 서버 값이고, 측정하지 못한 값은 0 대신 "미확인"으로 보여 준다.
 * 크기(글자 · 칸 · 간격)는 캔버스 시안(Concept5Overview3 · Concept5SO*) 값을 그대로 쓴다.
 */

import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { call } from '@/shared/api/client';
import type { OpsUserLookupResult } from '@/shared/api/generated/types';
import { useAction, useApi, usePagedApi } from '@/shared/api/hooks';
import {
  aiPeriodError,
  dateToIso,
  defaultPeriod,
  earliestAiDay,
  startOfUtcDay,
  TeamMemberPicker,
} from './AiUsagePanel';
import { teamListData, useAllOpsTeams, useOpsServiceUsage, useOpsTeams } from './api';
import { ExactEmailLookup } from './ExactEmailLookup';
import { formatOpsBytes, formatOpsDateTime, summarizeTeams } from './format';
import { OpsQueryState } from './OpsAccess';
import { OpsCat } from './OpsBrand';
import { OpsDateInput } from './OpsDateInput';
import { isOpsKey, PAGE_TEXT } from './OpsPulse';
import { deliveryLabels } from './OpsSupport';
import type { OpsTheme } from './OpsTheme';
import b from './ops-board.module.css';
import type { OpsMenuTab, OpsTab } from './ServiceOps';
import {
  filterTickets,
  isTeamCreationTicket,
  TEAM_CREATION_TYPE,
  TeamCreationRequest,
  type TicketKind,
} from './TeamCreationRequest';
import { usdMicros } from './UsageSummary';

/* ───────── 아이콘(시안 선 그림) ───────── */

const PATHS = {
  overview: (
    <>
      <path d="M4 10.5 12 4l8 6.5V20H4z" />
      <path d="M10 20v-5h4v5" />
    </>
  ),
  teams: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c2 .8 3.2 2.5 3.6 5.2" />
    </>
  ),
  companies: (
    <>
      <path d="M4 21V5l8-2v18M12 8h8v13M2.5 21h19" />
      <path d="M7 8h2M7 12h2M7 16h2M15 12h2M15 16h2" />
    </>
  ),
  person: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5" />
    </>
  ),
  ai: (
    <path d="M12 2.5c.6 5.2 4.3 8.9 9.5 9.5-5.2.6-8.9 4.3-9.5 9.5-.6-5.2-4.3-8.9-9.5-9.5 5.2-.6 8.9-4.3 9.5-9.5z" />
  ),
  storage: (
    <>
      <ellipse cx="12" cy="6" rx="8" ry="3" />
      <path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
    </>
  ),
  support: <path d="M4 5h16v11H9l-5 4z" />,
  theme: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.2-1.6-1.2-2.8 0-1 .8-1.6 1.8-1.6H17a4 4 0 0 0 4-4C21 6.5 17 3 12 3z" />
      <circle cx="7.5" cy="11" r="1" />
      <circle cx="10" cy="7" r="1" />
      <circle cx="15" cy="7.5" r="1" />
    </>
  ),
  signOut: <path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  refresh: <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  alert: <path d="M12 7v6M12 16.5v.5" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />,
  sort: <path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16z" />,
  out: <path d="M7 17 17 7M9 7h8v8" />,
  chevron: <path d="M9 6l6 6-6 6" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 8v.5" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  shield: <path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" />,
  coin: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M14.5 9.5c-.5-1-1.4-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.6 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1.2 0-2.1-.6-2.6-1.6M12 6.5V8M12 16v1.5" />
    </>
  ),
} satisfies Record<string, ReactNode>;

function Icon({
  name,
  size = 18,
  stroke = 2,
}: {
  name: keyof typeof PATHS;
  size?: number;
  stroke?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}

/** 새 팀 등록 단추의 반짝이(꽉 찬 별) */
function Star() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2.5l2.4 6.1 6.1 2.4-6.1 2.4-2.4 6.1-2.4-6.1L3.5 11l6.1-2.4z" />
    </svg>
  );
}

/** UTC 기준 "MM-DD HH:mm" */
function shortUtc(value: string | null | undefined) {
  if (!value) return '';
  const date = new Date(value);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(date.getUTCMonth() + 1)}-${two(date.getUTCDate())} ${two(date.getUTCHours())}:${two(date.getUTCMinutes())}`;
}

/** UTC 기준 "YYYY-MM-DD" */
function utcDay(value: string | null | undefined) {
  return value ? new Date(value).toISOString().slice(0, 10) : '';
}

/** 모든 카드 머리(색 띠)의 색 이름. 실제 색은 ops-board.module.css의 테마 변수 */
type Tone = 'acc' | 'sky' | 'pale' | 'card' | 'warm';

function Bar({ tone, title, children }: { tone: Tone; title: ReactNode; children?: ReactNode }) {
  return (
    <div className={b.bar} data-tone={tone}>
      <h2>{title}</h2>
      {children && <span className={b.barSide}>{children}</span>}
    </div>
  );
}

function Tag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={b.tag} data-tone={tone}>
      {children}
    </span>
  );
}

/* ───────── 틀 ───────── */

const MENU_ICON: Record<OpsTab, keyof typeof PATHS> = {
  overview: 'overview',
  teams: 'teams',
  companies: 'companies',
  ai: 'ai',
  storage: 'storage',
  support: 'support',
};

export function BoardShell({
  tabs,
  tab,
  onTab,
  theme,
  accountName,
  signingOut,
  onSignOut,
  children,
}: {
  tabs: readonly (readonly [OpsMenuTab, string])[];
  tab: OpsMenuTab;
  onTab: (tab: OpsMenuTab) => void;
  theme: OpsTheme;
  accountName: string;
  signingOut: boolean;
  onSignOut: () => void;
  children: ReactNode;
}) {
  const queryClient = useQueryClient();
  const usage = useOpsServiceUsage();
  const tickets = usePagedApi('listOpsSupportTickets');
  const openCount = tickets.data?.items.filter((ticket) => ticket.status === 'open').length;
  const openLabel = openCount === undefined ? '' : `${openCount}${tickets.hasNextPage ? '+' : ''}`;
  const [refreshing, setRefreshing] = useState(false);
  const asOf = usage.data?.scope === 'service' ? usage.data.as_of : null;

  async function refresh() {
    setRefreshing(true);
    try {
      await queryClient.refetchQueries({
        predicate: (query) => isOpsKey(query.queryKey),
        type: 'active',
      });
    } finally {
      setRefreshing(false);
    }
  }

  const [title, sub] =
    tab === 'overview'
      ? ['개요', '팀 상태와 저장량을 한눈에 봅니다. 새로고침을 눌러야 다시 불러옵니다.']
      : PAGE_TEXT[tab];
  const menuTabs = tabs.filter((entry): entry is readonly [OpsTab, string] => entry[0] !== 'theme');
  const hasTheme = tabs.some(([value]) => value === 'theme');

  return (
    <div className={b.root} data-color={theme}>
      <div className={b.frame}>
        <aside className={b.side}>
          <a className={b.brand} href="/" aria-label="해줘 서비스 운영 홈">
            <span className={b.logo}>
              <OpsCat size={40} />
            </span>
            <span className={b.brandText}>
              <strong>해줘</strong>
              <span>서비스 운영 관리</span>
            </span>
          </a>
          <div
            role="tablist"
            aria-label="서비스 운영 메뉴"
            aria-orientation="vertical"
            className={b.navList}
          >
            {menuTabs.map(([value, name]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={tab === value}
                aria-controls={`ops-panel-${value}`}
                aria-label={
                  value === 'support' && openLabel ? `${name}, 접수됨 ${openLabel}건` : name
                }
                className={b.nav}
                onClick={() => onTab(value)}
              >
                <Icon name={MENU_ICON[value]} size={22} stroke={1.8} />
                <span>{name}</span>
                {value === 'support' && openLabel && openLabel !== '0' && (
                  <span className={b.navBadge} aria-hidden="true">
                    {openLabel}
                  </span>
                )}
              </button>
            ))}
          </div>
          <div className={b.sideFoot}>
            <button type="button" className={b.newTeam} onClick={() => onTab('teams')}>
              <span className={b.ntStar} aria-hidden="true">
                <Star />
              </span>
              <span className={b.ntPlus} aria-hidden="true">
                <Icon name="plus" size={20} stroke={2.8} />
              </span>
              <span className={b.ntText}>
                <b>새 팀 등록</b>
                <small>팀 이름 · 첫 관리자 이메일</small>
              </span>
            </button>
            <div className={b.who}>
              <OpsCat size={38} />
              <span className={b.whoText}>
                <strong>{accountName}</strong>
                <small>서비스 운영자</small>
              </span>
              {hasTheme && (
                <button
                  type="button"
                  className={b.rb}
                  aria-label="테마"
                  title="테마"
                  aria-current={tab === 'theme' ? 'page' : undefined}
                  onClick={() => onTab('theme')}
                >
                  <Icon name="theme" size={18} stroke={1.9} />
                </button>
              )}
              <button
                type="button"
                className={b.rb}
                aria-label={signingOut ? '로그아웃 중…' : '로그아웃'}
                title="로그아웃"
                disabled={signingOut}
                onClick={onSignOut}
              >
                <Icon name="signOut" size={18} stroke={1.9} />
              </button>
            </div>
          </div>
        </aside>

        <main className={b.main}>
          <header className={b.head}>
            <div className={b.headText}>
              <h1>{title}</h1>
              <p>{sub}</p>
            </div>
            <div className={b.headTools}>
              <span className={b.asOf}>
                <Icon name="clock" />
                {asOf ? `기준 ${shortUtc(asOf)} UTC` : '기준 시각 없음'}
              </span>
              <button
                type="button"
                className={b.refresh}
                disabled={refreshing}
                onClick={() => void refresh()}
              >
                <Icon name="refresh" stroke={2.2} />
                {refreshing ? '새로고침 중…' : '새로고침'}
              </button>
            </div>
          </header>
          <div
            key={tab}
            id={`ops-panel-${tab}`}
            role="tabpanel"
            aria-label={`${tabs.find(([value]) => value === tab)?.[1] ?? ''} 화면`}
            className={b.panel}
          >
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

/* ───────── 개요 ───────── */

type Todo = {
  key: string;
  tag: string;
  tone: Tone;
  title: string;
  sub: string;
  cat?: boolean;
  to: OpsTab;
  icon: keyof typeof PATHS;
  label: string;
};

export function BoardOverview({ onNavigate }: { onNavigate: (tab: OpsTab) => void }) {
  const teams = useAllOpsTeams();
  const usage = useOpsServiceUsage();
  const tickets = usePagedApi('listOpsSupportTickets');
  const { items } = teamListData(teams);
  const { activeCount, retiredCount, activeWithoutAdminCount, earliestPurgeAt } =
    summarizeTeams(items);
  const service = usage.data?.scope === 'service' ? usage.data : undefined;
  const physical = service?.physical;
  const measured = physical?.status === 'available';
  const openCount = tickets.data?.items.filter((ticket) => ticket.status === 'open').length;
  const loaded = !teams.isPending && !teams.error;

  // 확인할 일: 관리자 0명인 활성 팀 → 물리 저장량 미확인 → 삭제 대기 팀(삭제 예정일 빠른 순)
  const todos: Todo[] = [
    ...items
      .filter((team) => team.status === 'active' && team.active_admin_count === 0)
      .map(
        (team): Todo => ({
          key: `admin-${team.id}`,
          tag: '관리자 지정',
          tone: 'acc',
          title: team.name,
          sub: `활성 구성원 ${team.active_member_count}명 · 팀 관리자 0명`,
          to: 'teams',
          icon: 'edit',
          label: `${team.name} 팀 관리 열기`,
        }),
      ),
    ...(service && !measured
      ? [
          {
            key: 'physical',
            tag: '측정 안 됨',
            tone: 'card' as Tone,
            title: '물리 저장량 미확인',
            sub: '실제 파일 크기를 아직 확인하지 못했습니다. 0이라는 뜻은 아닙니다.',
            cat: true,
            to: 'storage' as OpsTab,
            icon: 'out' as const,
            label: '저장량 화면 열기',
          },
        ]
      : []),
    ...items
      .filter((team) => team.status === 'retired')
      .sort(
        (first, second) =>
          Date.parse(first.purge_due_at ?? '9999') - Date.parse(second.purge_due_at ?? '9999'),
      )
      .map(
        (team, index): Todo => ({
          key: `retired-${team.id}`,
          tag: '삭제 예정',
          tone: 'pale',
          title: team.name,
          sub: team.purge_due_at
            ? `${utcDay(team.purge_due_at)} 삭제${index === 0 ? ' · 구성원의 개인 자료는 그대로입니다' : ''}`
            : '삭제 예정 시각 없음',
          to: 'teams',
          icon: 'chevron',
          label: `${team.name} 팀 상세 열기`,
        }),
      ),
  ];

  const stats: Array<[string, string, Tone, keyof typeof PATHS, ReactNode, string]> = [
    [
      '활성 팀',
      'sky',
      'sky',
      'person',
      loaded ? activeCount : '—',
      `불러온 ${items.length}개 팀 기준`,
    ],
    [
      '확인 필요',
      'acc',
      'acc',
      'alert',
      loaded ? activeWithoutAdminCount : '—',
      '관리자 0명인 활성 팀',
    ],
    [
      '삭제 대기',
      'pale',
      'pale',
      'trash',
      loaded ? retiredCount : '—',
      earliestPurgeAt ? `가장 빠른 삭제 ${utcDay(earliestPurgeAt).slice(5)}` : '삭제 예정 없음',
    ],
    [
      '고객 문의',
      'card',
      'card',
      'support',
      openCount === undefined ? (
        '—'
      ) : (
        <>
          {openCount}
          {tickets.hasNextPage ? '+' : ''}
          <small>건</small>
        </>
      ),
      '접수됨 · 답변 대기',
    ],
  ];

  return (
    <section className={b.page} aria-label="서비스 운영 개요">
      {/* biome-ignore lint/a11y/useSemanticElements: 숫자 카드 묶음이라 fieldset이 아니라 role=group으로 묶는다 */}
      <div className={b.stats} aria-label="팀 현황 숫자" role="group">
        {stats.map(([label, , tone, icon, value, foot]) => (
          <article key={label} className={`${b.nb} ${b.stat}`}>
            <div className={b.sl}>
              {label}
              <span className={b.sq} data-tone={tone}>
                <Icon name={icon} stroke={icon === 'alert' ? 2.2 : 2} />
              </span>
            </div>
            <strong className={b.sv}>{value}</strong>
            <span className={b.sf}>{foot}</span>
          </article>
        ))}
      </div>

      <div className={b.overGrid}>
        <article className={`${b.nb} ${b.col}`}>
          <Bar tone="acc" title={`확인할 일 ${loaded ? todos.length : ''}`.trim()}>
            <Icon name="sort" size={16} />
            삭제 예정일 순
          </Bar>
          <OpsQueryState query={teams}>
            {todos.length ? (
              todos.slice(0, 4).map((todo) => (
                <div key={todo.key} className={b.row}>
                  <Tag tone={todo.tone}>{todo.tag}</Tag>
                  <div className={b.rowMain}>
                    {todo.cat && <OpsCat size={32} />}
                    <div>
                      <p className={b.rt}>{todo.title}</p>
                      <p className={b.rs}>{todo.sub}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={b.ib}
                    aria-label={todo.label}
                    onClick={() => onNavigate(todo.to)}
                  >
                    <Icon name={todo.icon} />
                  </button>
                </div>
              ))
            ) : (
              <p className={b.emptyRow}>지금 확인할 일이 없습니다.</p>
            )}
          </OpsQueryState>
          <button type="button" className={b.foot} onClick={() => onNavigate('teams')}>
            팀 목록 전체 보기
            <Icon name="arrow" />
          </button>
        </article>

        <article className={`${b.nb} ${b.col}`}>
          <Bar tone="sky" title="저장량">
            서비스 전체
          </Bar>
          <OpsQueryState query={usage}>
            <div className={b.st}>
              <span>물리 저장량 (S3)</span>
              {measured ? (
                <strong className={b.stMid}>{formatOpsBytes(physical.bytes)}</strong>
              ) : (
                <strong className={b.stUnknown} data-unknown="">
                  미확인
                </strong>
              )}
              <small>
                {measured
                  ? `측정 ${shortUtc(physical.as_of)} UTC`
                  : '측정 데이터 없음 · 0이 아닙니다'}
              </small>
            </div>
            <div className={b.st}>
              <span>개인별 사용량 합계 (논리)</span>
              <strong className={b.stBig}>
                {service ? formatOpsBytes(service.storage.used_bytes) : '—'}
              </strong>
              <small>파일 원본 기준</small>
            </div>
            <div className={b.st}>
              <span>업로드 예약</span>
              <strong className={b.stMid}>
                {service ? formatOpsBytes(service.storage.reserved_bytes) : '—'}
              </strong>
              <small>아직 끝나지 않은 업로드 · 별도로 셈</small>
            </div>
          </OpsQueryState>
          <p className={b.note}>
            <Icon name="info" size={16} />세 값은 기준이 달라 더하지 않습니다.
          </p>
        </article>
      </div>

      <nav aria-label="바로 가기" className={b.shortcuts}>
        {(
          [
            ['개인 AI 사용량 조회', 'ai'],
            ['팀 필터 저장량', 'storage'],
            ['팀 관리', 'teams'],
            ['고객 문의', 'support'],
          ] as const
        ).map(([name, to]) => (
          <button
            key={name}
            type="button"
            className={`${b.nb} ${b.go}`}
            onClick={() => onNavigate(to)}
          >
            {name}
            <Icon name="arrow" />
          </button>
        ))}
      </nav>
    </section>
  );
}

/* ───────── 개인 AI 사용량 ───────── */

type AiRequest = { userId: string; periodStart: string; periodEnd: string };

export function BoardAi() {
  const [mode, setMode] = useState<'email' | 'team'>('email');
  const [lookup, setLookup] = useState<OpsUserLookupResult | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const targetId = mode === 'team' ? picked : (lookup?.user_id ?? null);
  const [period, setPeriod] = useState(defaultPeriod);
  const [request, setRequest] = useState<AiRequest | null>(null);
  const [validationError, setValidationError] = useState('');
  const query = useApi(
    'getOpsUserAiUsage',
    {
      path: { user_id: request?.userId ?? '' },
      query: { period_start: request?.periodStart ?? '', period_end: request?.periodEnd ?? '' },
    },
    Boolean(request),
  );
  const days = Math.round(
    (Date.parse(`${period.end}T00:00:00Z`) - Date.parse(`${period.start}T00:00:00Z`)) / 86_400_000,
  );
  const today = startOfUtcDay(new Date());
  const earliest = earliestAiDay();
  const result = request ? query.data : undefined;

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
    const next = {
      userId: targetId,
      periodStart: dateToIso(period.start),
      periodEnd: dateToIso(period.end),
    };
    if (JSON.stringify(next) === JSON.stringify(request)) void query.refetch();
    else setRequest(next);
  }

  const value = (render: (data: NonNullable<typeof result>) => string) =>
    result ? render(result) : '—';

  const cards: Array<[string, Tone, keyof typeof PATHS, string, string]> = [
    [
      '입력 토큰',
      'sky',
      'ai',
      value((data) => data.ai.confirmed_input_tokens.toLocaleString('ko-KR')),
      '집계 범위 안',
    ],
    [
      '출력 토큰',
      'sky',
      'ai',
      value((data) => data.ai.confirmed_output_tokens.toLocaleString('ko-KR')),
      '집계 범위 안',
    ],
    [
      '확인 비용',
      'acc',
      'coin',
      `$${value((data) => usdMicros(data.ai.confirmed_cost_microusd).replace('USD ', ''))}`,
      '확정된 비용',
    ],
    [
      '미확정 예약 비용',
      'card',
      'coin',
      `$${value((data) => usdMicros(data.ai.reserved_cost_microusd).replace('USD ', ''))}`,
      '확인 비용과 더하지 않습니다',
    ],
  ];

  return (
    <section className={b.page} aria-label="개인 AI 사용량 조회">
      <div className={b.two}>
        <article className={`${b.nb} ${b.col}`}>
          <Bar tone="acc" title="조회 대상" />
          <div className={b.pad}>
            {/* biome-ignore lint/a11y/useSemanticElements: 버튼 묶음이라 fieldset의 기본 테두리·여백 없이 role=group으로 묶는다 */}
            <div className={b.seg} role="group" aria-label="조회 방법">
              {(
                [
                  ['email', '이메일로 정확히 조회'],
                  ['team', '팀에서 구성원 선택'],
                ] as const
              ).map(([value, name]) => (
                <button
                  className={b.segBtn}
                  key={value}
                  type="button"
                  aria-pressed={mode === value}
                  onClick={() => {
                    if (value === mode) return;
                    setMode(value);
                    setLookup(null);
                    setPicked(null);
                    setRequest(null);
                    setValidationError('');
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            {mode === 'email' ? (
              <ExactEmailLookup
                label="이메일 전체 주소"
                onResolved={(found) => {
                  setLookup(found);
                  setRequest(null);
                  setValidationError('');
                }}
                onInputChanged={() => {
                  setLookup(null);
                  setRequest(null);
                }}
              />
            ) : (
              <TeamMemberPicker
                onPick={(userId) => {
                  setPicked(userId);
                  setRequest(null);
                  setValidationError('');
                }}
              />
            )}
            <p className={b.dash} data-ok={targetId ? '' : undefined} role="status">
              <Icon name="shield" size={16} />
              {targetId
                ? `조회 대상 ${targetId}`
                : mode === 'email' && lookup && !lookup.user_id
                  ? '활성 가입 계정이 없습니다.'
                  : '조회 대상 없음'}
            </p>
          </div>
        </article>

        <article className={`${b.nb} ${b.col}`}>
          <Bar
            tone="sky"
            title={
              <>
                기간 <small>UTC</small>
              </>
            }
          >
            1~31일 · 최근 90일 안 · 오늘 이전
          </Bar>
          <div className={b.pad}>
            <div className={b.days}>
              <strong>{days > 0 ? `${days}일` : '—'}</strong>
              <span>
                {period.start} → {period.end} (그날 미포함)
              </span>
            </div>
            <div className={b.dateRow}>
              <OpsDateInput
                label="시작일"
                min={earliest}
                max={today}
                value={period.start}
                rangeStart={period.start}
                rangeEnd={period.end}
                onChange={(start) => setPeriod((current) => ({ ...current, start }))}
              />
              <OpsDateInput
                label="종료 경계 · 그날 미포함"
                min={earliest}
                max={today}
                value={period.end}
                rangeStart={period.start}
                rangeEnd={period.end}
                onChange={(end) => setPeriod((current) => ({ ...current, end }))}
              />
              <button
                type="button"
                className={`${b.btn} ${b.btnO}`}
                disabled={!targetId}
                onClick={refresh}
              >
                <Icon name="refresh" size={16} stroke={2.2} />
                AI 사용량 새로고침
              </button>
            </div>
            <p className={b.hint}>
              기본 기간은 오늘-6일 ~ 오늘입니다. 대상이나 기간을 바꿔도 [AI 사용량 새로고침]을
              눌러야 불러옵니다.
            </p>
          </div>
        </article>
      </div>
      {validationError && (
        <p className={b.error} role="alert">
          {validationError}
        </p>
      )}
      {request && (
        <OpsQueryState query={query}>
          <span hidden />
        </OpsQueryState>
      )}

      <div className={b.stats}>
        {cards.map(([label, tone, icon, shown, foot]) => (
          <article key={label} className={`${b.nb} ${b.stat}`}>
            <div className={b.sl}>
              {label}
              <span className={b.sq} data-tone={tone}>
                <Icon name={icon} size={16} />
              </span>
            </div>
            <strong className={b.sv}>{shown}</strong>
            <span className={b.sf}>{foot}</span>
          </article>
        ))}
      </div>

      <div className={b.aiBottom}>
        <article className={`${b.nb} ${b.col}`}>
          <Bar tone="pale" title="집계 정보" />
          <dl className={b.kvList}>
            <div className={b.kv}>
              <dt>사용자 ID</dt>
              <dd className={b.mono}>{result?.user_id ?? '—'}</dd>
            </div>
            <div className={b.kv}>
              <dt>집계 범위</dt>
              <dd>
                {result
                  ? result.coverage === 'complete'
                    ? '완전 집계'
                    : '일부 시도 소유자를 확인할 수 없음'
                  : '—'}
              </dd>
            </div>
            <div className={b.kv}>
              <dt>기준 시각</dt>
              <dd>{result ? formatOpsDateTime(result.as_of) : '—'}</dd>
            </div>
            <div className={b.kv}>
              <dt>미확인 시도</dt>
              <dd>
                {result ? `${result.ai.unknown_attempt_count.toLocaleString('ko-KR')}건` : '—'}
                <Tag tone="acc">비용 확인 전</Tag>
              </dd>
            </div>
            <div className={b.kv}>
              <dt>자료 범위</dt>
              <dd>
                {result ? `${utcDay(result.period_start)} ~ ${utcDay(result.period_end)}` : '—'}
              </dd>
            </div>
          </dl>
        </article>
        <article className={`${b.nb} ${b.know}`}>
          <div className={b.knowHead}>
            <OpsCat size={44} />
            <b>참고 사항</b>
          </div>
          <strong>
            팀별 AI 비용은
            <br />
            제공하지 않습니다.
          </strong>
          <p>
            조회는 한 사람씩만 할 수 있습니다. 확인 비용과 미확정 예약 비용은 기준이 달라 더하지
            않습니다.
          </p>
        </article>
      </div>
    </section>
  );
}

/* ───────── 저장량 ───────── */

type StorageScope = 'service' | 'user' | 'team';

export function BoardStorage() {
  const [scope, setScope] = useState<StorageScope>('service');
  const [lookup, setLookup] = useState<OpsUserLookupResult | null>(null);
  const [userRequest, setUserRequest] = useState('');
  const [orgDraft, setOrgDraft] = useState('');
  const [orgRequest, setOrgRequest] = useState('');
  const teams = useOpsTeams(true);
  const activeTeams = teamListData(teams).items.filter((team) => team.status === 'active');
  const service = useApi('getOpsUsage', { query: { scope: 'service' } });
  const user = useApi(
    'getOpsUsage',
    { query: { scope: 'user', user_id: userRequest } },
    Boolean(userRequest),
  );
  const team = useApi(
    'getOpsUsage',
    { query: { scope: 'team', org_id: orgRequest } },
    Boolean(orgRequest),
  );
  const serviceData = service.data?.scope === 'service' ? service.data : undefined;
  const userData =
    user.data?.scope === 'user' && user.data.user_id === lookup?.user_id ? user.data : undefined;
  const teamData =
    team.data?.scope === 'team' && team.data.org_id === orgDraft ? team.data : undefined;
  const physical = serviceData?.physical;
  const measured = physical?.status === 'available';
  const canRefresh =
    scope === 'service' || (scope === 'user' ? Boolean(lookup?.user_id) : Boolean(orgDraft));

  function refresh() {
    if (scope === 'service') void service.refetch();
    if (scope === 'user' && lookup?.user_id) {
      if (lookup.user_id === userRequest) void user.refetch();
      else setUserRequest(lookup.user_id);
    }
    if (scope === 'team' && orgDraft) {
      if (orgDraft === orgRequest) void team.refetch();
      else setOrgRequest(orgDraft);
    }
  }

  const pair = (used: number | undefined, reserved: number | undefined, note?: string) => (
    <div className={b.pair}>
      <div className={b.mini}>
        <span>논리</span>
        <strong>{used === undefined ? '—' : formatOpsBytes(used)}</strong>
      </div>
      <div className={b.mini} data-dashed="">
        <span>예약</span>
        <strong>{reserved === undefined ? '—' : formatOpsBytes(reserved)}</strong>
        {note && <span className={b.miniNote}>{note}</span>}
      </div>
    </div>
  );

  return (
    <section className={b.page} aria-label="저장량 조회">
      <div className={b.toolbar}>
        {/* biome-ignore lint/a11y/useSemanticElements: 버튼 묶음이라 fieldset의 기본 테두리·여백 없이 role=group으로 묶는다 */}
        <div className={b.seg} role="group" aria-label="저장량 범위">
          {(
            [
              ['service', '서비스 전체'],
              ['user', '개인'],
              ['team', '활성 팀'],
            ] as const
          ).map(([value, name]) => (
            <button
              className={b.segBtn}
              key={value}
              type="button"
              aria-pressed={scope === value}
              onClick={() => setScope(value)}
            >
              {name}
            </button>
          ))}
        </div>
        <span className={b.toolNote}>
          조건을 바꾸면 저장량 새로고침을 눌러 주시기 바랍니다 · 단위는 B~TB 자동
        </span>
        <button
          type="button"
          className={`${b.btn} ${b.btnO} ${b.pushRight}`}
          disabled={!canRefresh}
          onClick={refresh}
        >
          <Icon name="refresh" size={16} stroke={2.2} />
          저장량 새로고침
        </button>
      </div>

      <div className={b.storageTop}>
        <article className={`${b.nb} ${b.col}`}>
          <Bar tone="acc" title="서비스 전체 · 물리 저장량">
            {serviceData ? `기준 ${shortUtc(serviceData.as_of)} UTC` : ''}
          </Bar>
          <div className={b.pad}>
            <OpsQueryState query={service}>
              <div className={b.physical}>
                {measured ? (
                  <strong>{formatOpsBytes(physical.bytes)}</strong>
                ) : (
                  <strong data-unknown="">미확인</strong>
                )}
                <span>
                  {measured ? `물리 측정 ${shortUtc(physical.as_of)} UTC` : '물리 측정 시각 없음'}
                </span>
              </div>
            </OpsQueryState>
            <div className={b.chipRow}>
              <span className={b.dot} data-tone="sky" />
              논리 사용량
              <b>{serviceData ? formatOpsBytes(serviceData.storage.used_bytes) : '—'}</b>
              <small>개인별 합계</small>
            </div>
            <div className={b.chipRow} data-dashed="">
              <span className={b.dot} data-tone="card" />
              예약 사용량
              <b>{serviceData ? formatOpsBytes(serviceData.storage.reserved_bytes) : '—'}</b>
              <small>별도</small>
            </div>
            <div className={b.chipRow}>
              <span className={b.dot} data-tone="acc" />
              합산 안 함<small>물리 · 논리 · 예약은 기준이 다릅니다</small>
            </div>
          </div>
        </article>
        <article className={`${b.nb} ${b.col}`}>
          <Bar tone="sky" title={measured ? '물리 측정 결과' : '물리 측정이 안 될 때'} />
          <div className={`${b.pad} ${b.center}`}>
            <OpsCat size={64} />
            <strong data-unknown={measured ? undefined : ''}>
              {measured ? formatOpsBytes(physical.bytes) : '미확인'}
            </strong>
            <p className={b.hint}>
              {measured ? (
                `측정 ${shortUtc(physical.as_of)} UTC · 예약량 미포함`
              ) : (
                <>
                  측정값을 가져오지 못했습니다.
                  <br />
                  0으로 보여 주지 않습니다.
                </>
              )}
            </p>
          </div>
        </article>
      </div>

      <div className={b.storageBottom}>
        <article className={`${b.nb} ${b.col}`} data-active={scope === 'user' ? '' : undefined}>
          <Bar tone="pale" title="개인 저장량">
            범위 · 개인
          </Bar>
          <div className={b.pad}>
            <ExactEmailLookup
              label="이메일 전체 주소"
              onResolved={(found) => {
                setLookup(found);
                setScope('user');
              }}
              onInputChanged={() => setLookup(null)}
            />
            <div className={b.kvTight}>
              <span>사용자 ID</span>
              <code>{lookup ? (lookup.user_id ?? '활성 가입 계정이 없습니다.') : '—'}</code>
            </div>
            {userRequest && (
              <OpsQueryState query={user}>
                <span hidden />
              </OpsQueryState>
            )}
            {pair(
              userData?.storage.used_bytes,
              userData?.storage.reserved_bytes,
              '별도 · 합산 안 함',
            )}
          </div>
        </article>

        <article className={`${b.nb} ${b.col}`} data-active={scope === 'team' ? '' : undefined}>
          <Bar tone="sky" title="팀 필터 저장량">
            범위 · 활성 팀
          </Bar>
          <div className={b.pad}>
            <label className={`${b.fl} ${b.teamSelect}`}>
              팀
              <select
                className={b.sel}
                value={orgDraft}
                onChange={(event) => {
                  setOrgDraft(event.target.value);
                  setScope('team');
                }}
              >
                <option value="">팀 선택</option>
                {activeTeams.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            {orgRequest && (
              <OpsQueryState query={team}>
                <span hidden />
              </OpsQueryState>
            )}
            <div className={b.groups}>
              <div className={b.group} data-tone="pale">
                <b>이 팀에만 속한 사람</b>
                {pair(teamData?.single_team.used_bytes, teamData?.single_team.reserved_bytes)}
              </div>
              <div className={b.group} data-tone="warm">
                <b>여러 팀에 속한 사람</b>
                {pair(teamData?.multi_team.used_bytes, teamData?.multi_team.reserved_bytes)}
              </div>
            </div>
            <p className={b.hint}>
              두 묶음을 더한 팀 합계는 보여 주지 않습니다. 팀 필터는 현재 팀 소속으로 나눈 개인
              사용량입니다.
              {teamData && ` · 기준 ${shortUtc(teamData.as_of)} UTC`}
            </p>
            {teams.hasNextPage && (
              <button
                type="button"
                className={`${b.btn} ${b.btn2}`}
                disabled={teams.isFetchingNextPage}
                onClick={() => void teams.fetchNextPage()}
              >
                {teams.isFetchingNextPage ? '팀 목록 불러오는 중…' : '팀 목록 더 불러오기'}
              </button>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}

/* ───────── 고객 문의 ───────── */

const DELIVERY_TONE: Record<keyof typeof deliveryLabels, Tone> = {
  pending: 'card',
  sending: 'pale',
  accepted: 'sky',
  failed: 'acc',
  unknown: 'warm',
};

function StatusTag({ status }: { status: 'open' | 'answered' }) {
  return (
    <Tag tone={status === 'open' ? 'acc' : 'sky'}>{status === 'open' ? '접수됨' : '답변 완료'}</Tag>
  );
}

function BoardTicketDetail({ ticketId }: { ticketId: string }) {
  const detail = useApi('getOpsSupportTicket', { path: { ticket_id: ticketId } });
  const [body, setBody] = useState('');
  const requestKey = useRef<string | null>(null);
  const reply = useAction();
  const ticket = detail.data;
  return (
    <OpsQueryState query={detail}>
      {ticket && (
        <>
          <article className={`${b.nb} ${b.col}`}>
            <Bar tone="sky" title="문의 상세">
              <StatusTag status={ticket.status} />
            </Bar>
            <div className={b.pad}>
              <div className={b.ticketHead}>
                <strong>{ticket.type}</strong>
                <span>문의 종류</span>
              </div>
              <p className={b.ticketBody}>{ticket.body}</p>
              {isTeamCreationTicket(ticket) && ticket.status === 'open' && (
                <TeamCreationRequest
                  ticketId={ticketId}
                  classes={{ input: b.in, primary: b.btn, secondary: `${b.btn} ${b.btn2}` }}
                  onDraft={(text) => {
                    requestKey.current = null;
                    setBody(text);
                  }}
                />
              )}
            </div>
          </article>

          {ticket.status === 'open' && (
            <form
              className={`${b.nb} ${b.replyCard}`}
              onSubmit={(event) => {
                event.preventDefault();
                void reply.run(async () => {
                  requestKey.current ??= crypto.randomUUID();
                  await call('createOpsSupportReply', {
                    key: requestKey.current,
                    path: { ticket_id: ticketId },
                    body: { body: body.trim() },
                  });
                  requestKey.current = null;
                  setBody('');
                }, '답변을 저장했습니다. 이메일 상태는 문의 상세에서 확인합니다.');
              }}
            >
              <div className={b.replyHead}>
                <b>운영팀 답변 등록</b>
                <Tag tone="card">“접수됨” 문의에만</Tag>
              </div>
              <label className={b.fl}>
                답변 내용
                <textarea
                  className={b.in}
                  required
                  rows={3}
                  placeholder="고객에게 보낼 답변"
                  disabled={reply.busy}
                  value={body}
                  onChange={(event) => {
                    requestKey.current = null;
                    setBody(event.target.value);
                  }}
                />
              </label>
              {reply.notice && (
                <p className={b.success} role="status">
                  {reply.notice}
                </p>
              )}
              {Boolean(reply.error) && (
                <p className={b.error} role="alert">
                  {reply.error instanceof Error
                    ? reply.error.message
                    : '답변을 저장하지 못했습니다.'}
                </p>
              )}
              <div className={b.replyFoot}>
                <span>중복 저장을 막기 위해 등록 중에는 버튼이 잠깁니다.</span>
                <button type="submit" className={b.btn} disabled={reply.busy || !body.trim()}>
                  {reply.busy ? '저장 중…' : '답변 등록'}
                </button>
              </div>
            </form>
          )}

          <article className={`${b.nb} ${b.col}`}>
            <Bar tone="pale" title="이메일 발송 상태">
              답변마다 하나씩 표시
            </Bar>
            <div className={b.pad}>
              <div className={b.legend}>
                {(Object.keys(deliveryLabels) as Array<keyof typeof deliveryLabels>).map(
                  (status) => (
                    <Tag key={status} tone={DELIVERY_TONE[status]}>
                      {deliveryLabels[status].replace('이메일 ', '')}
                    </Tag>
                  ),
                )}
              </div>
              {ticket.replies.length ? (
                ticket.replies.map((item) => (
                  <div key={item.id} className={b.replyRow}>
                    <p>{item.body}</p>
                    <Tag tone={DELIVERY_TONE[item.delivery_status]}>
                      {deliveryLabels[item.delivery_status]}
                    </Tag>
                  </div>
                ))
              ) : (
                <p className={b.hint}>아직 등록된 답변이 없습니다.</p>
              )}
            </div>
          </article>
        </>
      )}
    </OpsQueryState>
  );
}

export function BoardSupport() {
  const tickets = usePagedApi('listOpsSupportTickets');
  const [selected, setSelected] = useState('');
  const [kind, setKind] = useState<TicketKind>('all');
  const items = filterTickets(tickets.data?.items ?? [], kind);
  useEffect(() => {
    if (!selected && items.length) setSelected(items[0].id);
  }, [items, selected]);
  return (
    <section className={`${b.page} ${b.supportGrid}`} aria-label="고객 문의 처리">
      <article className={`${b.nb} ${b.col}`}>
        <Bar tone="acc" title="문의 목록">
          {items.length}
          {tickets.hasNextPage ? '+' : ''}건
        </Bar>
        <div className={b.segWrap}>
          {/* biome-ignore lint/a11y/useSemanticElements: 버튼 묶음이라 fieldset의 기본 테두리·여백 없이 role=group으로 묶는다 */}
          <div className={b.seg} role="group" aria-label="문의 종류">
            <button
              className={b.segBtn}
              type="button"
              aria-pressed={kind === 'all'}
              onClick={() => {
                setKind('all');
                setSelected('');
              }}
            >
              고객 문의
            </button>
            <button
              className={b.segBtn}
              type="button"
              aria-pressed={kind === 'team_creation'}
              onClick={() => {
                setKind('team_creation');
                setSelected('');
              }}
            >
              {TEAM_CREATION_TYPE}
            </button>
          </div>
        </div>
        <OpsQueryState query={tickets}>
          {items.map((ticket) => (
            <button
              key={ticket.id}
              type="button"
              className={b.lrow}
              aria-pressed={selected === ticket.id}
              onClick={() => setSelected(ticket.id)}
            >
              <span className={b.lrowText}>
                <span className={b.rt}>{ticket.type}</span>
                <span className={b.excerpt}>{ticket.body}</span>
              </span>
              <StatusTag status={ticket.status} />
            </button>
          ))}
          <div className={b.listFoot}>
            {tickets.hasNextPage && (
              <button
                type="button"
                className={`${b.btn} ${b.btn2} ${b.wide}`}
                disabled={tickets.isFetchingNextPage}
                onClick={() => void tickets.fetchNextPage()}
              >
                {tickets.isFetchingNextPage ? '불러오는 중…' : '더 보기'}
              </button>
            )}
            {items.length === 0 && (
              <div className={b.dash}>
                <OpsCat size={32} />
                <span className={b.emptyText}>
                  <b>문의가 없을 때</b>
                  <small>
                    {kind === 'all'
                      ? '접수된 문의가 없습니다.'
                      : '불러온 문의 중 팀 생성 신청이 없습니다.'}
                  </small>
                </span>
              </div>
            )}
          </div>
        </OpsQueryState>
      </article>
      <div className={b.stack}>
        {selected ? (
          <BoardTicketDetail key={selected} ticketId={selected} />
        ) : (
          <article className={`${b.nb} ${b.col}`}>
            <Bar tone="sky" title="문의 상세" />
            <div className={b.pad}>
              <p className={b.hint}>왼쪽 목록에서 문의를 고르면 내용과 답변이 여기에 표시됩니다.</p>
            </div>
          </article>
        )}
      </div>
    </section>
  );
}
