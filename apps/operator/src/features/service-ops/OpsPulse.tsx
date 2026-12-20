'use client';

/**
 * 시안 12 · Pulse 글래스 운영 콘솔.
 * 위 흰 막대(로고 · 안내 · 운영자 · 로그아웃) + 왼쪽 흰 메뉴(운영/지원 묶음 · 기준 · 운영자 카드)
 * + 화면마다 시안 12 보드 배치(유리 카드 · 그라데이션 카드 · 점 그림).
 * 숫자는 모두 서버 값이고, 점 그림은 그 값(개수·기간)으로 그리거나 장식(aria-hidden)이다.
 */

import { type QueryKey, useQueryClient } from '@tanstack/react-query';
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
import { OpsAsOf } from './OpsAsOf';
import { OpsCat, OpsHeroCat } from './OpsBrand';
import { OpsDateInput } from './OpsDateInput';
import { GradLight } from './OpsGradLight';
import { deliveryLabels } from './OpsSupport';
import { type OpsTheme, useOpsThemeValue } from './OpsTheme';
import p from './ops-pulse.module.css';
import type { OpsMenuTab, OpsTab } from './ServiceOps';
import {
  filterTickets,
  isTeamCreationTicket,
  TEAM_CREATION_TYPE,
  TeamCreationRequest,
  type TicketKind,
} from './TeamCreationRequest';
import { usdMicros } from './UsageSummary';

/* ───────── 작은 부품 ───────── */

const ICONS: Record<string, ReactNode> = {
  companies: (
    <>
      <path d="M4 21V5l8-2v18M12 8h8v13M2.5 21h19" />
      <path d="M7 8h2M7 12h2M7 16h2M15 12h2M15 16h2" />
    </>
  ),
  overview: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
    </>
  ),
  teams: (
    <>
      <circle cx="9" cy="8.5" r="3.2" />
      <path d="M3.5 19c.7-3.2 3-5 5.5-5s4.8 1.8 5.5 5M15.5 5.5a3 3 0 0 1 0 6M17.5 14.3c1.8.6 2.8 2.2 3 4.7" />
    </>
  ),
  ai: (
    <path d="M12 3c.5 4.6 3.9 8 8.5 8.5-4.6.5-8 3.9-8.5 8.5-.5-4.6-3.9-8-8.5-8.5C8.1 11 11.5 7.6 12 3z" />
  ),
  storage: (
    <>
      <ellipse cx="12" cy="6.5" rx="7" ry="2.8" />
      <path d="M5 6.5v11c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-11M5 12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8" />
    </>
  ),
  support: (
    <>
      <path d="M4.5 5.5h15v10.5H10l-4.5 3.5z" />
      <path d="M8.5 9.5h7M8.5 12.5h4.5" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M4 12h16M12 4c2.4 2.4 2.4 13.6 0 16M12 4c-2.4 2.4-2.4 13.6 0 16" />
    </>
  ),
  refresh: (
    <>
      <path d="M19 12a7 7 0 1 1-2.1-5" />
      <path d="M19 4.5V8h-3.5" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.5 19 6v5.5c0 4.2-3 7.6-7 9-4-1.4-7-4.8-7-9V6z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="m20 20-4.2-4.2" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.2-1-1.6-1-2.6 0-1 .8-1.7 1.8-1.7h2.2c2 0 3.7-1.6 3.7-3.7C20.5 6.6 16.7 3.5 12 3.5z" />
      <circle cx="7.5" cy="11" r="1.1" />
      <circle cx="10" cy="7.3" r="1.1" />
      <circle cx="14.5" cy="7.3" r="1.1" />
    </>
  ),
  chevron: <path d="m7 10 5 5 5-5" />,
  signOut: (
    <>
      <path d="M14 4h4.5a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1-1.5 1.5H14" />
      <path d="M10 8 6 12l4 4M6 12h10" />
    </>
  ),
  alert: (
    <>
      <path d="M12 4 21 19.5H3z" />
      <path d="M12 10v4M12 16.8v.2" />
    </>
  ),
  trash: (
    <>
      <path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" />
    </>
  ),
  mail: (
    <>
      <rect x="4" y="6" width="16" height="12" rx="2" />
      <path d="m4.5 7 7.5 6 7.5-6" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  question: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M9.8 9.6a2.3 2.3 0 1 1 3.3 2.1c-.7.4-1.1.9-1.1 1.7M12 16.3v.2" />
    </>
  ),
  theme: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.2-1.6-1.2-2.8 0-1 .8-1.6 1.8-1.6H17a4 4 0 0 0 4-4C21 6.5 17 3 12 3z" />
      <circle cx="7.5" cy="11" r="1" />
      <circle cx="10" cy="7" r="1" />
      <circle cx="15" cy="7.5" r="1" />
    </>
  ),
};

function Icon({ name, size = 18 }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}

/** 크기 글자(1.82 MB)를 숫자와 단위로 나눠 단위를 작게 */
function SplitValue({ text, className }: { text: string; className?: string }) {
  const match = text.match(/^([\d.,]+)\s*(\S+)$/);
  return (
    <span className={className ?? p.big}>
      {match ? (
        <>
          {match[1]}
          <small>{match[2]}</small>
        </>
      ) : (
        text
      )}
    </span>
  );
}

function mmdd(value: string | null | undefined) {
  if (!value) return '';
  const date = new Date(value);
  return `${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

/** 지금 화면에서 다시 불러올 운영 조회들 */
const OPS_QUERY_KEYS = [
  'listOpsTeams',
  'listOpsTeamMembers',
  'getOpsUsage',
  'getOpsUserAiUsage',
  'listOpsSupportTickets',
  'getOpsSupportTicket',
];
export function isOpsKey(key: QueryKey) {
  return OPS_QUERY_KEYS.includes(String(key[0]));
}

/* ───────── 틀: 위 막대 · 왼쪽 메뉴 · 제목 줄 ───────── */

export const PAGE_TEXT: Record<Exclude<OpsMenuTab, 'overview'>, [string, string]> = {
  theme: ['테마', '운영 화면의 모양을 선택합니다. 고른 테마와 배치는 이 브라우저에만 저장됩니다.'],
  teams: [
    '팀 관리',
    '팀을 등록하고, 팀 상태와 소속을 바꿉니다. 모든 변경은 서버가 확인한 뒤에 성공으로 표시됩니다.',
  ],
  companies: [
    '회사',
    '회사 기록을 조회하고 정리합니다. 모든 변경은 서버가 확인한 뒤에 성공으로 표시됩니다.',
  ],
  ai: [
    '개인 AI 사용량',
    '한 사람씩, UTC 기간으로 조회합니다. 대상이나 기간을 바꿔도 자동으로 조회하지 않습니다.',
  ],
  storage: [
    '저장량',
    '서비스 전체 · 개인 · 활성 팀 범위로 봅니다. 기준이 다른 값은 더하지 않습니다.',
  ],
  support: [
    '고객 문의',
    '접수된 문의를 보고 답변을 등록합니다. 이메일 발송 상태는 문의 상세에서 확인합니다.',
  ],
};

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 기준 날짜(UTC): 오늘을 가운데쯤 두고 앞 3일 · 뒤 2일. 오늘만 흰 칸, 양 끝은 흐리게 */
function DateStrip() {
  const [today, setToday] = useState<Date | null>(null);
  useEffect(() => setToday(new Date()), []);
  if (!today) return <div className={p.dateStrip} aria-hidden="true" />;
  const days = [-3, -2, -1, 0, 1, 2].map((offset) => {
    const day = new Date(today);
    day.setUTCDate(day.getUTCDate() + offset);
    return { offset, day };
  });
  return (
    <>
      <span className={p.pill}>{today.getUTCFullYear()}</span>
      <span className={p.pill}>{today.getUTCMonth() + 1}월</span>
      {/* biome-ignore lint/a11y/useSemanticElements: 날짜 칸 묶음이라 fieldset이 아니라 role=group으로 묶는다 */}
      <div className={p.dateStrip} role="group" aria-label="기준 날짜 (UTC)">
        {days.map(({ offset, day }) => (
          <span
            key={offset}
            className={p.dateCell}
            data-today={offset === 0 ? '' : undefined}
            data-edge={offset === -3 || offset === 2 ? '' : undefined}
            aria-current={offset === 0 ? 'date' : undefined}
          >
            <small>{WEEKDAYS[day.getUTCDay()]}</small>
            {day.getUTCDate()}
          </span>
        ))}
      </div>
    </>
  );
}

export function OpsPulseShell({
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
      ? [
          `안녕합니다, ${accountName}님`,
          '오늘의 서비스 운영 현황입니다. [새로고침]을 눌러야 다시 불러옵니다.',
        ]
      : PAGE_TEXT[tab];

  // 시안 11: 위 막대가 없고, 제목 아래는 모든 화면 같은 안내 문장(개요는 제목을 화면에서 숨김)
  const eleven = theme === '11';

  // '테마'(12-16)는 업무가 아닌 설정이라 메뉴 끝에서 가는 선 아래 연한 줄로 둔다(시안 1)
  const menu = (value: OpsMenuTab, name: string) => (
    <button
      key={value}
      type="button"
      role="tab"
      aria-selected={tab === value}
      aria-controls={`ops-panel-${value}`}
      aria-label={value === 'support' && openLabel ? `${name}, 접수됨 ${openLabel}건` : name}
      className={p.nav}
      data-setting={value === 'theme' ? '' : undefined}
      onClick={() => onTab(value)}
    >
      <span className={p.navIcon}>
        <Icon name={value} />
      </span>
      {name}
      {value === 'support' && openLabel && (
        <span className={eleven || theme === '3' ? p.navChip : p.navBadge} aria-hidden="true">
          {openLabel}
        </span>
      )}
    </button>
  );

  // 시안 3(웜 대시보드): 갈색 왼쪽 메뉴(운영 · 지원 묶음) + 흰 위 막대(위치 · 기준 시각 · 새로고침)
  // + 본문(제목 · 안내) + 오른쪽 안내 칸(고객 문의 화면은 없음)
  if (theme === '3') {
    const tabName = tabs.find(([value]) => value === tab)?.[1] ?? '';
    return (
      <div className={p.root} data-layout="three">
        <div className={p.body}>
          <aside className={p.side}>
            <a className={p.sideLogo} href="/" aria-label="해줘 서비스 운영 홈">
              <span className={p.thLogo}>
                <OpsCat size={32} />
              </span>
              <span>
                <strong>해줘</strong>
                <small>서비스 운영 관리</small>
              </span>
            </a>
            <div
              role="tablist"
              aria-label="서비스 운영 메뉴"
              aria-orientation="vertical"
              className={p.navList}
            >
              {/* 시안 3 수정(12-14): "운영"·"지원" 묶음 이름 삭제, 메뉴 간격 모두 같게 */}
              {tabs.map(([value, name]) => menu(value, name))}
            </div>
            <div className={p.sideFoot}>
              <span className={p.thSigned}>{accountName} · 서비스 관리자로 로그인됨</span>
              <button
                className={p.softPill}
                type="button"
                disabled={signingOut}
                onClick={onSignOut}
              >
                <Icon name="signOut" size={16} />
                {signingOut ? '로그아웃 중…' : '로그아웃'}
              </button>
            </div>
          </aside>

          <div className={p.thCol}>
            <header className={p.thBar}>
              <nav aria-label="현재 위치" className={p.thCrumb}>
                <span>서비스 운영</span>
                <i aria-hidden="true">/</i>
                <b>{tabName}</b>
              </nav>
              <span className={p.thAsOf}>
                <OpsAsOf time={asOf ? formatOpsDateTime(asOf) : null} look="three" />
              </span>
              <button
                type="button"
                className={p.thLine}
                disabled={refreshing}
                onClick={() => void refresh()}
              >
                <Icon name="refresh" size={16} />
                {refreshing ? '새로고침 중…' : '새로고침'}
              </button>
            </header>
            <div
              className={p.thWrap}
              data-rail={tab === 'support' || tab === 'theme' ? undefined : ''}
            >
              <main className={p.main}>
                <div className={p.head}>
                  <div className={p.headText}>
                    <h1>{tab === 'overview' ? '개요' : PAGE_TEXT[tab][0]}</h1>
                    {tab === 'theme' && <p>{PAGE_TEXT.theme[1]}</p>}
                  </div>
                </div>
                <div
                  key={tab}
                  id={`ops-panel-${tab}`}
                  role="tabpanel"
                  aria-label={`${tabName} 화면`}
                  className={p.panel}
                >
                  {children}
                </div>
              </main>
              {tab !== 'support' && tab !== 'theme' && <ThreeRail tab={tab} />}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={p.root}
      data-tone={theme === '13' ? 'black' : undefined}
      data-layout={eleven ? 'eleven' : undefined}
    >
      {!eleven && (
        <header className={p.top}>
          <a className={p.logo} href="/" aria-label="해줘 서비스 운영 홈">
            <OpsCat size={40} />
            <strong>해줘</strong>
            <small>운영 콘솔</small>
          </a>
          {/* 안내 문장 삭제: 시안 13(블랙) 12-16, 시안 12(글래스) 12-17. 자리는 남겨 오른쪽 계정 칸 위치를 유지 */}
          <span className={p.topNote} />
          <span className={p.who}>
            <span className={p.avatar} aria-hidden="true">
              {accountName.slice(0, 1)}
            </span>
            <span>{accountName}</span>
          </span>
          <button className={p.darkPill} type="button" disabled={signingOut} onClick={onSignOut}>
            {signingOut ? '로그아웃 중…' : '로그아웃'}
            <Icon name="signOut" size={16} />
          </button>
        </header>
      )}

      <div className={p.body}>
        <aside className={p.side}>
          {eleven && (
            <a className={p.sideLogo} href="/" aria-label="해줘 서비스 운영 홈">
              <OpsCat size={40} />
              <span>
                <strong>해줘</strong>
                <small>운영 콘솔</small>
              </span>
            </a>
          )}
          <div
            role="tablist"
            aria-label="서비스 운영 메뉴"
            aria-orientation="vertical"
            className={p.navList}
          >
            {tabs
              .filter(([value]) => eleven || value !== 'theme')
              .map(([value, name]) => menu(value, name))}
          </div>
          {/* 시안 11·12·13 모두 왼쪽 메뉴의 "기준" 묶음(점선 · 제목 · 세 줄)은 넣지 않는다(12-16) */}
          {eleven ? (
            <div className={p.sideFoot}>
              <div className={p.sideWho}>
                <span className={p.avatar} aria-hidden="true">
                  {accountName.slice(0, 1)}
                </span>
                <span>
                  <strong>{accountName}</strong>
                  <small>서비스 운영자</small>
                </span>
              </div>
              <button
                className={p.softPill}
                type="button"
                disabled={signingOut}
                onClick={onSignOut}
              >
                <Icon name="signOut" size={16} />
                {signingOut ? '로그아웃 중…' : '로그아웃'}
              </button>
            </div>
          ) : (
            <>
              {/* 시안 12·13: 테마 버튼은 메뉴 목록이 아니라 관리자 칸 오른쪽 작은 동그라미(12-16) */}
              <div className={p.sideWho}>
                <OpsCat size={40} />
                <span>
                  <strong>{accountName}</strong>
                  <small>서비스 운영자</small>
                </span>
                {tabs.some(([value]) => value === 'theme') && (
                  <button
                    type="button"
                    className={p.whoTheme}
                    aria-label="테마"
                    aria-current={tab === 'theme' ? 'page' : undefined}
                    onClick={() => onTab('theme')}
                  >
                    <Icon name="theme" size={16} />
                    <span className={p.whoThemeTip} aria-hidden="true">
                      테마
                    </span>
                  </button>
                )}
              </div>
            </>
          )}
        </aside>

        <main className={p.main}>
          <div className={p.head}>
            <div className={p.headText}>
              <h1 className={theme === '13' && tab === 'overview' ? p.srOnly : undefined}>
                {eleven ? (tab === 'overview' ? '개요' : PAGE_TEXT[tab][0]) : title}
              </h1>
              {/* 시안 11은 '테마' 외 메뉴의 안내 문장을 지웠다(12-17). 제목만 보인다 */}
              {!(eleven && tab !== 'theme') && <p>{sub}</p>}
            </div>
            {eleven ? (
              <div className={p.headTools}>
                <OpsAsOf time={asOf ? formatOpsDateTime(asOf) : null} look="soft" />
                <button
                  type="button"
                  className={p.darkPill}
                  disabled={refreshing}
                  onClick={() => void refresh()}
                >
                  <Icon name="refresh" size={16} />
                  {refreshing ? '새로고침 중…' : '새로고침'}
                </button>
              </div>
            ) : (
              <div className={p.headTools}>
                <DateStrip />
                <OpsAsOf time={asOf ? formatOpsDateTime(asOf) : null} look="glass" />
                <button
                  type="button"
                  className={p.circle}
                  aria-label={refreshing ? '새로고침 중…' : '새로고침'}
                  title="새로고침"
                  disabled={refreshing}
                  onClick={() => void refresh()}
                >
                  <Icon name="refresh" size={20} />
                </button>
              </div>
            )}
          </div>
          <div
            key={tab}
            id={`ops-panel-${tab}`}
            role="tabpanel"
            aria-label={`${tabs.find(([value]) => value === tab)?.[1] ?? ''} 화면`}
            className={p.panel}
          >
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

/* ───────── 점 그림 ───────── */

/** 물리 저장량 카드의 점 고리(장식). 측정했으면 고리 일부가 남보라→분홍으로 물든다 */
function DotRing({ measured }: { measured: boolean }) {
  const dots: ReactNode[] = [];
  for (let ring = 0; ring < 6; ring += 1) {
    const radius = 46 + ring * 9;
    const count = Math.round((2 * Math.PI * radius) / 7);
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
      const lit = measured && ring === 1 && index / count > 0.02 && index / count < 0.62;
      dots.push(
        <circle
          key={`${ring}-${index}`}
          cx={110 + Math.cos(angle) * radius}
          cy={110 + Math.sin(angle) * radius}
          r={lit ? 2.2 : 1.1}
          style={{
            fill: lit
              ? index / count < 0.32
                ? 'var(--pz-ring-a)'
                : 'var(--pz-ring-b)'
              : 'var(--pz-dot-off)',
          }}
        />,
      );
    }
  }
  return (
    <svg className={p.ring} viewBox="0 0 220 220" aria-hidden="true">
      {dots}
      <circle cx="110" cy="18" r="3.4" style={{ fill: 'var(--pz-ink-dot)' }} />
    </svg>
  );
}

/** 저장량 구성 카드의 오각형(장식) */
function Pentagon() {
  const point = (scale: number, index: number) => {
    const angle = (index / 5) * Math.PI * 2 - Math.PI / 2;
    return `${100 + Math.cos(angle) * 80 * scale},${100 + Math.sin(angle) * 80 * scale}`;
  };
  const shape = (scale: number) => [0, 1, 2, 3, 4].map((index) => point(scale, index)).join(' ');
  return (
    <svg className={p.pentagon} viewBox="0 0 200 200" aria-hidden="true">
      {[1, 0.72, 0.44].map((scale) => (
        <polygon key={scale} points={shape(scale)} fill="none" stroke="rgb(255 255 255 / 0.35)" />
      ))}
      <polygon
        points={[0.6, 0.85, 0.5, 0.7, 0.4].map((scale, index) => point(scale, index)).join(' ')}
        fill="rgb(255 255 255 / 0.12)"
        stroke="#fff"
        strokeWidth="1.4"
      />
    </svg>
  );
}

/** 팀 현황 점 막대: 왼쪽 삭제 대기 · 가운데 활성 · 오른쪽 관리자 0명. 높이는 불러온 개수에 비례 */
function TeamDots({
  retired,
  active,
  noAdmin,
}: {
  retired: number;
  active: number;
  noAdmin: number;
}) {
  const columns = 52;
  const max = Math.max(1, retired, active, noAdmin);
  const height = (value: number) => (value ? Math.max(1, Math.round((value / max) * 10)) : 0);
  const groups: Array<[number, number, number, string]> = [
    [5, 3, height(retired), 'var(--pz-team-retired)'],
    [27, 6, height(active), 'url(#pulse-team-grad)'],
    [45, 3, height(noAdmin), 'var(--pz-team-b)'],
  ];
  const dots: ReactNode[] = [];
  for (let column = 0; column < columns; column += 1) {
    dots.push(
      <circle
        key={`b${column}`}
        cx={8 + column * 12}
        cy={150}
        r={1.8}
        style={{ fill: 'var(--pz-team-off)' }}
      />,
    );
  }
  for (const [center, half, rows, fill] of groups) {
    for (let column = center - half; column <= center + half; column += 1) {
      const distance = Math.abs(column - center) / (half + 1);
      const columnRows = Math.max(0, Math.round(rows * (1 - distance * 0.7)));
      for (let row = 1; row <= columnRows; row += 1) {
        dots.push(
          <circle
            key={`${column}-${row}`}
            cx={8 + column * 12}
            cy={150 - row * 12}
            r={2.2}
            style={{ fill }}
          />,
        );
      }
    }
  }
  return (
    <svg
      className={p.teamDots}
      viewBox="0 0 632 160"
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="pulse-team-grad" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" style={{ stopColor: 'var(--pz-team-a)' }} />
          <stop offset="1" style={{ stopColor: 'var(--pz-team-b)' }} />
        </linearGradient>
      </defs>
      {dots}
    </svg>
  );
}

/** 기간 점판: 31칸 × 5줄, 고른 기간(일 수)만큼 오른쪽 칸이 물든다 */
function PeriodDots({ days }: { days: number }) {
  const lit = Math.max(0, Math.min(31, days));
  const colors = [1, 2, 3, 4, 5].map((row) => `var(--pz-period-${row})`);
  const dots: ReactNode[] = [];
  for (let row = 0; row < 5; row += 1) {
    for (let column = 0; column < 31; column += 1) {
      const on = column >= 31 - lit;
      dots.push(
        <circle
          key={`${row}-${column}`}
          cx={6 + column * 21}
          cy={6 + row * 18}
          r={on ? 2.6 : 1.6}
          style={{ fill: on ? colors[row] : 'var(--pz-period-off)' }}
        />,
      );
    }
  }
  return (
    <svg className={p.periodDots} viewBox="0 0 650 84" aria-hidden="true">
      {dots}
    </svg>
  );
}

/** 토큰 카드 점 띠(장식): 회색 4줄 + 맨 아래 색 줄 */
function TokenDots({ color }: { color: string }) {
  const dots: ReactNode[] = [];
  for (let row = 0; row < 5; row += 1) {
    for (let column = 0; column < 18; column += 1) {
      dots.push(
        <circle
          key={`${row}-${column}`}
          cx={5 + column * 12}
          cy={5 + row * 9}
          r={row === 4 ? 2 : 1.3}
          style={{ fill: row === 4 ? color : 'var(--pz-token-off)' }}
        />,
      );
    }
  }
  return (
    <svg className={p.tokenDots} viewBox="0 0 214 46" aria-hidden="true">
      {dots}
    </svg>
  );
}

/** 그라데이션 카드 오른쪽 아래 육각 선(장식) */
function HexLines() {
  const hex = (radius: number) =>
    [0, 1, 2, 3, 4, 5]
      .map((index) => {
        const angle = (index / 6) * Math.PI * 2 + Math.PI / 6;
        return `${100 + Math.cos(angle) * radius},${100 + Math.sin(angle) * radius}`;
      })
      .join(' ');
  return (
    <svg className={p.hex} viewBox="0 0 200 200" aria-hidden="true">
      {[90, 66, 42].map((radius) => (
        <polygon key={radius} points={hex(radius)} fill="none" stroke="rgb(255 255 255 / 0.3)" />
      ))}
      <path d="M100 10v180M22 55l156 90M22 145l156-90" stroke="rgb(255 255 255 / 0.18)" />
    </svg>
  );
}

function Chip({
  title,
  sub,
  dot,
  dashed,
}: {
  title: string;
  sub: string;
  dot: string;
  dashed?: boolean;
}) {
  return (
    <span className={p.chip}>
      <span
        className={p.chipDot}
        style={{ background: dot }}
        data-dashed={dashed ? '' : undefined}
      />
      <span>
        <b>{title}</b>
        <s>{sub}</s>
      </span>
    </span>
  );
}

/* ───────── 개요 ───────── */

const PRINCIPLES: Array<[string, string, string, string]> = [
  ['자동 갱신 없음', '처음 들어올 때와 [새로고침]을 누를 때만', '조회', 'var(--pz-ico-r1)'],
  ['시각은 모두 UTC', '값마다 기준 시각(as of)을 함께', 'UTC', 'var(--pz-ico-r2)'],
  ['모르는 값은 “미확인”', '0으로 채우지 않습니다', '표시', 'var(--pz-ico-r3)'],
  ['기준이 다른 값은 따로', '물리↔논리, 확인↔예약 비용', '합산 안 함', 'var(--pz-ico-r4)'],
  ['서버 확인 후 성공 표시', '오류는 코드와 요청 ID로', '409', 'var(--pz-ico-r1)'],
  ['모두 감사 기록', '조회 · 변경 · 거부', '기록', 'var(--pz-ico-r2)'],
];

type OverviewFilter = 'all' | 'noAdmin' | 'retired' | 'rules';

/** 시안 11 팀 현황 점 막대(장식). 무리마다 개수에 비례한 높이의 점 기둥을 세운다 */
const ELEVEN_BARS: Array<[string, number[]]> = [
  ['active', [0.45, 0.7, 1, 0.7, 0.45]],
  ['retired', [0.35, 0.5, 0.35]],
  ['noAdmin', [0.25, 0.4, 0.25]],
];
const ELEVEN_COLORS: Record<string, string[]> = {
  active: ['#2507e5', '#5a5fe0', '#6a6ce6', '#7f86ee', '#9aa3f2'],
  retired: ['#8c8c99', '#9a9aa6', '#b0b0ba'],
  noAdmin: ['#ff19c2', '#ff2a9c', '#ff3575'],
};

/** 막대 하나에 쌓는 장식 점 12개의 고정 이름(React key) */
const BAR_DOTS = Array.from({ length: 12 }, (_, n) => `dot-${n}`);

function ElevenTeamBars({
  active,
  retired,
  noAdmin,
}: {
  active: number;
  retired: number;
  noAdmin: number;
}) {
  const counts: Record<string, number> = { active, retired, noAdmin };
  const max = Math.max(active, retired, noAdmin, 1);
  const columns: Array<{ key: string; color: string; on: number }> = [];
  const pad = (key: string, n: number) => {
    for (let i = 0; i < n; i += 1) columns.push({ key: `${key}${i}`, color: '', on: 0 });
  };
  pad('a', 2);
  ELEVEN_BARS.forEach(([group, shape], index) => {
    const count = counts[group] ?? 0;
    shape.forEach((ratio, column) => {
      const on = count > 0 ? Math.max(1, Math.round((count / max) * 12 * ratio)) : 0;
      columns.push({
        key: `${group}${column}`,
        color: ELEVEN_COLORS[group]?.[column] ?? '#dcdce3',
        on,
      });
    });
    pad(`g${index}`, index < ELEVEN_BARS.length - 1 ? 3 : 2);
  });
  return (
    <div className={p.elBars} aria-hidden="true">
      {columns.map(({ key, color, on }) => (
        <span key={key}>
          {BAR_DOTS.slice(0, on > 0 ? 12 : 1).map((id, dot) => (
            <i
              key={id}
              style={dot < on ? { background: color, opacity: 1 - dot * 0.05 } : undefined}
            />
          ))}
        </span>
      ))}
    </div>
  );
}

/** 시안 11 원칙 줄의 둥근 아이콘 색(보드 그대로) */
const ELEVEN_RULE_BG = [
  'linear-gradient(150deg, #FF2EB9, #FFED4D)',
  'linear-gradient(150deg, #10626F, #B6FF68)',
  'linear-gradient(150deg, #3114F1, #50F5F8)',
  'linear-gradient(150deg, #521E8A, #BCA4F5)',
  'linear-gradient(150deg, #FF2EB9, #FFED4D)',
  'linear-gradient(150deg, #10626F, #B6FF68)',
];
/** 시안 11 원칙 줄 아이콘(보드 그대로: 새로고침 · 지구 · 물음표 · 저장 · 방패 · 물음표) */
const ELEVEN_RULE_ICON: Array<keyof typeof ICONS> = [
  'refresh',
  'globe',
  'question',
  'storage',
  'shield',
  'question',
];

/** 시안 11 개요: 큰 저장량 카드 + 팀 현황 → 확인할 팀/운영 원칙 + 팀 등록 3단계 + 작은 카드 2장 */
function ElevenOverview({ onNavigate }: { onNavigate: (tab: OpsTab) => void }) {
  const teams = useAllOpsTeams();
  const usage = useOpsServiceUsage();
  const { items } = teamListData(teams);
  const { activeCount, retiredCount, activeWithoutAdminCount, earliestPurgeAt } =
    summarizeTeams(items);
  const service = usage.data?.scope === 'service' ? usage.data : undefined;
  const physical = service?.physical;
  const [filter, setFilter] = useState<OverviewFilter>('all');
  const noAdminTeams = items.filter(
    (team) => team.status === 'active' && team.active_admin_count === 0,
  );
  const retiredTeams = items.filter((team) => team.status === 'retired');

  const filters: Array<[OverviewFilter, string]> = [
    ['all', '전체'],
    ['noAdmin', '관리자 0명'],
    ['retired', '삭제 대기'],
    ['rules', '운영 원칙'],
  ];

  return (
    <section className={`${p.page} ${p.elPage}`} aria-label="서비스 운영 개요">
      <div className={p.elTop}>
        <div className={p.elHeroWrap}>
          {/* 시안 2 개요의 큰 고양이처럼 반짝이가 돌고 눈이 깜박이는 고양이 */}
          <span className={p.elCat} aria-hidden="true">
            <OpsHeroCat size={130} label="" />
          </span>
          <article className={`${p.grad} ${p.gradIndigo} ${p.elHero}`}>
            <GradLight />
            <span className={p.elDotLabel}>서비스 저장량 · 물리</span>
            <OpsQueryState query={usage}>
              {physical?.status === 'available' ? (
                <SplitValue className={p.elHeroValue} text={formatOpsBytes(physical.bytes)} />
              ) : (
                <strong className={`${p.elHeroValue} ${p.unknownValue}`}>미확인</strong>
              )}
              <span className={p.elHeroSub}>
                물리 측정 시각{' '}
                {physical?.status === 'available' ? formatOpsDateTime(physical.as_of) : '없음'}
              </span>
            </OpsQueryState>
            <div className={p.elGlassRow}>
              <div className={p.elGlass}>
                <span>논리 사용량</span>
                <SplitValue
                  className={p.elGlassValue}
                  text={service ? formatOpsBytes(service.storage.used_bytes) : '—'}
                />
              </div>
              <div className={p.elGlass} data-dash="">
                <span>
                  예약 사용량 <em className={p.elGchip}>미확정</em>
                </span>
                <SplitValue
                  className={p.elGlassValue}
                  text={service ? formatOpsBytes(service.storage.reserved_bytes) : '—'}
                />
              </div>
            </div>
            <span className={p.elNote}>
              <Icon name="question" size={13} />
              물리·논리·예약은 기준이 달라 합산하지 않음
            </span>
            <div className={p.elHeroFoot}>
              <span>기준 시각 {service ? formatOpsDateTime(service.as_of) : '—'}</span>
              <button
                type="button"
                className={p.elGlassButton}
                onClick={() => onNavigate('storage')}
              >
                저장량 화면
                <i aria-hidden="true">
                  <Icon name="arrow" size={13} />
                </i>
              </button>
            </div>
          </article>
        </div>

        <article className={`${p.card} ${p.elTeamCard}`}>
          <div className={p.cardHead}>
            <div>
              <span className={p.t}>팀 현황</span>
              <div className={p.teamBig}>
                <span className={p.elNum}>{activeCount.toLocaleString('ko-KR')}</span>
                <span className={p.elNumLabel}>활성 팀</span>
              </div>
            </div>
            <span className={p.elSeg}>
              <b>{items.length.toLocaleString('ko-KR')}개 기준</b>
              {teams.hasNextPage && (
                <button
                  type="button"
                  disabled={teams.isFetchingNextPage}
                  onClick={() => void teams.fetchNextPage()}
                >
                  {teams.isFetchingNextPage ? '불러오는 중…' : '다음'}
                </button>
              )}
            </span>
          </div>
          <OpsQueryState query={teams}>
            <ElevenTeamBars
              active={activeCount}
              retired={retiredCount}
              noAdmin={activeWithoutAdminCount}
            />
            <div className={p.elLegend}>
              <span>
                <small>
                  <i style={{ background: '#2507e5' }} />
                  활성
                </small>
                <b>{activeCount}</b>
              </span>
              <span>
                <small>
                  <i style={{ background: '#8c8c99' }} />
                  삭제 대기
                </small>
                <b>
                  {retiredCount}
                  {earliestPurgeAt && <em> · 빠른 삭제 {mmdd(earliestPurgeAt)}</em>}
                </b>
              </span>
              <span>
                <small>
                  <i style={{ background: '#ff19c2' }} />
                  관리자 0명
                </small>
                <b data-pink="">
                  {activeWithoutAdminCount}{' '}
                  {activeWithoutAdminCount > 0 && <em className={p.elChipWarn}>확인</em>}
                </b>
              </span>
            </div>
            {activeWithoutAdminCount > 0 && (
              <button type="button" className={p.elAlert} onClick={() => onNavigate('teams')}>
                <span className={p.elAlertIco} aria-hidden="true">
                  <Icon name="alert" size={16} />
                </span>
                <span className={p.rowText}>
                  <b>관리자 0명인 활성 팀 {activeWithoutAdminCount}개</b>
                  <small>팀 관리에서 첫 관리자를 지정합니다</small>
                </span>
                <i aria-hidden="true">
                  <Icon name="arrow" size={14} />
                </i>
              </button>
            )}
          </OpsQueryState>
        </article>
      </div>

      <div className={p.elBottom}>
        <div className={p.stack}>
          <div className={p.tabs} role="tablist" aria-label="확인할 팀 보기">
            {filters.map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={filter === value}
                className={p.tab}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <article
            className={`${p.card} ${p.elWatch}`}
            data-rules-only={filter === 'rules' ? '' : undefined}
          >
            {filter !== 'rules' && (
              <div>
                <div className={p.elWatchHead}>
                  <h2>확인할 팀</h2>
                  <span>불러온 {items.length.toLocaleString('ko-KR')}개 안에서</span>
                </div>
                {(filter === 'all' || filter === 'noAdmin') && (
                  <>
                    <span className={p.elGroup}>
                      <i style={{ background: '#ff19c2' }} />
                      관리자 0명<sup>{noAdminTeams.length}</sup>
                    </span>
                    {noAdminTeams.length === 0 && (
                      <p className={p.emptyRow}>관리자 0명인 활성 팀이 없습니다.</p>
                    )}
                    {noAdminTeams.map((team) => (
                      <button
                        key={team.id}
                        type="button"
                        className={p.elRow}
                        onClick={() => onNavigate('teams')}
                      >
                        <span
                          className={p.elIco}
                          style={{
                            background: 'linear-gradient(150deg, #FF00CC 29%, #FFD596 100%)',
                          }}
                        >
                          <Icon name="alert" size={16} />
                        </span>
                        <span className={p.rowText}>
                          <b>{team.name}</b>
                          <small>
                            활성 · {team.active_member_count}명 · ID {team.id.slice(0, 8)}
                          </small>
                        </span>
                        <span className={`${p.elChip} ${p.elChipWarn}`}>관리자 지정</span>
                      </button>
                    ))}
                  </>
                )}
                {(filter === 'all' || filter === 'retired') && (
                  <>
                    <span className={p.elGroup}>
                      <i style={{ background: '#8c8c99' }} />
                      삭제 대기<sup>{retiredTeams.length}</sup>
                    </span>
                    {retiredTeams.length === 0 && (
                      <p className={p.emptyRow}>삭제 대기 팀이 없습니다.</p>
                    )}
                    {retiredTeams.map((team) => {
                      const dday = team.purge_due_at
                        ? Math.max(
                            0,
                            Math.ceil((Date.parse(team.purge_due_at) - Date.now()) / 86_400_000),
                          )
                        : null;
                      return (
                        <button
                          key={team.id}
                          type="button"
                          className={p.elRow}
                          onClick={() => onNavigate('teams')}
                        >
                          <span
                            className={p.elIco}
                            style={{ background: 'linear-gradient(150deg, #51515F, #b3b3bb)' }}
                          >
                            <Icon name="trash" size={16} />
                          </span>
                          <span className={p.rowText}>
                            <b>{team.name}</b>
                            <small>
                              {team.purge_due_at
                                ? `삭제 예정 ${formatOpsDateTime(team.purge_due_at)}`
                                : '삭제 예정 시각 없음'}
                            </small>
                          </span>
                          {dday !== null && (
                            <span className={`${p.elChip} ${p.elChipWait}`}>D-{dday}</span>
                          )}
                        </button>
                      );
                    })}
                  </>
                )}
                {filter === 'all' && (
                  <>
                    <span className={p.elGroup}>
                      <i style={{ background: '#2507e5' }} />
                      정상
                    </span>
                    <button type="button" className={p.elRow} onClick={() => onNavigate('teams')}>
                      <span
                        className={p.elIco}
                        style={{ background: 'linear-gradient(150deg, #0106C3, #9a86ee)' }}
                      >
                        <Icon name="teams" size={16} />
                      </span>
                      <span className={p.rowText}>
                        <b>활성 팀 {activeCount - activeWithoutAdminCount}개</b>
                        <small>관리자 1명 이상</small>
                      </span>
                      <span className={`${p.elChip} ${p.elChipOk}`}>문제 없음</span>
                    </button>
                  </>
                )}
              </div>
            )}
            {(filter === 'all' || filter === 'rules') && (
              <div className={p.elRules}>
                <div className={p.elWatchHead}>
                  <h2>운영 원칙</h2>
                  <span>모든 화면 공통</span>
                </div>
                {PRINCIPLES.map(([title, sub, tag], index) => (
                  <div key={title} className={p.elRuleRow}>
                    <span
                      className={p.elIco}
                      style={{ background: ELEVEN_RULE_BG[index % ELEVEN_RULE_BG.length] }}
                    >
                      <Icon
                        name={ELEVEN_RULE_ICON[index % ELEVEN_RULE_ICON.length] ?? 'shield'}
                        size={15}
                      />
                    </span>
                    <span className={p.rowText}>
                      <b>{title}</b>
                      <small>{sub}</small>
                    </span>
                    <span className={p.tiny}>{tag}</span>
                  </div>
                ))}
              </div>
            )}
          </article>
        </div>

        <div className={p.elSideCol}>
          <article className={`${p.grad} ${p.gradPink} ${p.elPink}`}>
            <GradLight second />
            <span className={p.elPinkHead}>
              <span className={p.elPlus} aria-hidden="true">
                +
              </span>
              <span>
                <b>팀 등록</b>
                <small>바로 가기</small>
              </span>
              <button
                type="button"
                className={p.gbtn}
                aria-label="팀 관리로 이동"
                onClick={() => onNavigate('teams')}
              >
                <Icon name="arrow" size={15} />
              </button>
            </span>
            <strong className={p.elPinkTitle}>
              새 팀을 등록합니다.
              <span>첫 관리자는 정확히 조회합니다.</span>
            </strong>
            <ol className={p.elSteps}>
              <li>
                <i>1</i>팀 이름 입력<small>최대 100자</small>
              </li>
              <li>
                <i>2</i>첫 관리자 이메일<small>정확히 조회</small>
              </li>
              <li data-dash="">
                <i>3</i>서버 확인 후 등록 완료<small>본인 지정 시 409</small>
              </li>
            </ol>
            <button type="button" className={p.elFakeInput} onClick={() => onNavigate('teams')}>
              <span>팀 이름 (최대 100자)</span>
              <i aria-hidden="true">
                <Icon name="arrow" size={16} />
              </i>
            </button>
          </article>
          <div className={p.elTiles}>
            <button
              type="button"
              className={p.elTile}
              data-tone="blue"
              onClick={() => onNavigate('ai')}
            >
              <span className={p.elTileHead}>
                <span>
                  <Icon name="ai" size={14} />
                  AI
                </span>
                <i aria-hidden="true">
                  <Icon name="arrow" size={13} />
                </i>
              </span>
              <strong>
                개인 AI
                <br />
                사용량
              </strong>
              <small>1명 · 최대 31일</small>
            </button>
            <button
              type="button"
              className={p.elTile}
              data-tone="coral"
              onClick={() => onNavigate('storage')}
            >
              <span className={p.elTileHead}>
                <span>
                  <Icon name="teams" size={14} />팀
                </span>
                <i aria-hidden="true">
                  <Icon name="arrow" size={13} />
                </i>
              </span>
              <strong>
                팀 필터
                <br />
                저장량
              </strong>
              <small>팀 합계 없음</small>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────── 시안 3 · 웜 대시보드 ───────── */

type ThreeTone = 'coral' | 'orange' | 'green' | 'teal' | 'dashed';

/** 시안 3 색 숫자 카드(산호 · 주황 · 초록 · 청록, 미확정 값은 흰 점선 카드) */
function ThreeK({
  tone,
  label,
  value,
  sub,
}: {
  tone: ThreeTone;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <article className={p.thK} data-tone={tone}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{sub}</small>
    </article>
  );
}

type NoteTone = 'coral' | 'teal' | 'orange' | 'grey';

/** 오른쪽 안내 칸의 한 줄: 작은 색 네모 표시 + 제목 + 설명 */
function ThreeNote({
  mark,
  tone,
  title,
  sub,
}: {
  mark: string;
  tone: NoteTone;
  title: string;
  sub: string;
}) {
  return (
    <div className={p.thNote}>
      <span className={p.thMark} data-tone={tone} aria-hidden="true">
        {mark}
      </span>
      <span>
        <span>{title}</span>
        <small>{sub}</small>
      </span>
    </div>
  );
}

/** 시안 3 오른쪽 안내 칸. 숫자는 불러온 팀 목록 · 서비스 저장량(서버 값) 그대로 쓴다 */
function ThreeRail({ tab }: { tab: OpsTab }) {
  const teams = useAllOpsTeams();
  const usage = useOpsServiceUsage();
  const { retiredCount, activeWithoutAdminCount, earliestPurgeAt } = summarizeTeams(
    teamListData(teams).items,
  );
  const more = teams.hasNextPage ? '+' : '';
  const physical = usage.data?.scope === 'service' ? usage.data.physical : undefined;

  const hero: Record<Exclude<OpsTab, 'support'>, [string, string]> = {
    overview: ['오늘도 차분하게 점검합니다', '숫자는 새로고침할 때만 바뀝니다.'],
    teams: ['변경은 서버가 확인한 뒤에', '성공 표시는 서버 응답을 받은 다음에만 표시됩니다.'],
    companies: ['회사 기록은 신중하게', '정리 결과는 서버 응답을 받은 다음에만 표시됩니다.'],
    ai: ['한 사람씩 조회합니다', '[AI 사용량 새로고침]을 눌러야 숫자가 바뀝니다.'],
    storage: ['기준이 다른 값은 따로', '물리 용량과 논리 합계를 더하지 않습니다.'],
  };
  if (tab === 'support') return null;
  const [headline, sub] = hero[tab];

  return (
    <aside className={p.thRail} aria-label="운영 안내">
      <div className={p.thHero}>
        <OpsHeroCat size={120} label="" />
        <strong>{headline}</strong>
        <small>{sub}</small>
      </div>

      {tab === 'overview' && (
        <>
          <div className={p.thGroup}>
            <h2>확인 필요</h2>
            <ThreeNote
              mark="!"
              tone="coral"
              title={`팀 관리자 0명인 팀 ${activeWithoutAdminCount}${more}개`}
              sub="관리자를 지정해야 합니다"
            />
            <ThreeNote
              mark="↻"
              tone="teal"
              title={`삭제 예정 팀 ${retiredCount}${more}개`}
              sub={
                earliestPurgeAt
                  ? `가장 빠른 삭제 ${earliestPurgeAt.slice(0, 10)}`
                  : '삭제 예정 없음'
              }
            />
            <ThreeNote
              mark="?"
              tone="orange"
              title="S3 물리 용량"
              sub={
                physical?.status === 'available'
                  ? `측정 ${formatOpsDateTime(physical.as_of)}`
                  : '미확인 · 0으로 보여 주지 않습니다'
              }
            />
          </div>
          <div className={p.thGroup} data-line="">
            <h2>권한이 없을 때 (403)</h2>
            <small>
              이 화면 대신 &quot;서비스 관리자 권한이 없습니다&quot;와 [내 업무 화면으로] 버튼을
              표시합니다.
            </small>
          </div>
        </>
      )}

      {tab === 'teams' && (
        <>
          <div className={p.thGroup}>
            <h2>확인 필요</h2>
            <ThreeNote
              mark="!"
              tone="coral"
              title={`팀 관리자 0명인 팀 ${activeWithoutAdminCount}${more}개`}
              sub="목록에서 강조됩니다"
            />
            <ThreeNote
              mark="↻"
              tone="teal"
              title={`삭제 대기 팀 ${retiredCount}${more}개`}
              sub="소속 변경은 막혀 있습니다"
            />
          </div>
          <div className={p.thGroup} data-line="">
            <h2>성공했을 때</h2>
            <p className={p.thOk}>
              <Icon name="shield" size={14} />팀 등록 결과를 서버에서 확인했습니다.
            </p>
            <small>
              오류는 코드와 요청 ID를 함께 표시합니다. 모든 조회·변경·거부는 감사 기록됩니다.
            </small>
          </div>
        </>
      )}

      {tab === 'ai' && (
        <>
          <div className={p.thGroup}>
            <h2>참고 사항</h2>
            <ThreeNote
              mark="✕"
              tone="grey"
              title="팀별 AI 비용은 제공하지 않습니다"
              sub="전체·팀별 합계도 없습니다"
            />
            <ThreeNote
              mark="="
              tone="orange"
              title="확인 비용 ≠ 예약 비용"
              sub="기준이 달라 더하지 않습니다"
            />
            <ThreeNote
              mark="?"
              tone="teal"
              title={'모르는 값은 "미확인"'}
              sub="0으로 채우지 않습니다"
            />
          </div>
          <div className={p.thGroup} data-line="">
            <h2>찾을 수 없을 때</h2>
            <p className={p.thErr}>
              <Icon name="alert" size={14} />
              활성 가입 계정이 없습니다.
            </p>
            <small>같은 이메일로 계정이 여러 개면 422로 알려 줍니다.</small>
          </div>
        </>
      )}

      {tab === 'storage' && (
        <div className={p.thGroup}>
          <h2>읽는 법</h2>
          <ThreeNote mark="P" tone="coral" title="물리 = S3 실측" sub="측정 시각과 함께 봅니다" />
          <ThreeNote
            mark="L"
            tone="orange"
            title="논리 = 개인별 합계"
            sub="서비스·개인·팀 범위로 조회"
          />
          <ThreeNote
            mark="R"
            tone="teal"
            title="예약 = 업로드 예약"
            sub="점선 칸 · 따로 표시됩니다"
          />
        </div>
      )}
    </aside>
  );
}

/** 시안 3 개요: 색 숫자 4장 · 저장량 구성 막대 · 팀 상태 막대 · 바로 가기 */
function ThreeOverview({ onNavigate }: { onNavigate: (tab: OpsTab) => void }) {
  const teams = useAllOpsTeams();
  const usage = useOpsServiceUsage();
  const { items } = teamListData(teams);
  const { activeCount, retiredCount, activeWithoutAdminCount, earliestPurgeAt } =
    summarizeTeams(items);
  const more = teams.hasNextPage ? '+' : '';
  const service = usage.data?.scope === 'service' ? usage.data : undefined;
  const physical = service?.physical;
  const measured = physical?.status === 'available';
  const physicalBytes = measured ? physical.bytes : 0;
  const used = service?.storage.used_bytes ?? 0;
  const reserved = service?.storage.reserved_bytes ?? 0;
  const maxBytes = Math.max(physicalBytes, used, reserved);
  const width = (value: number) => (maxBytes > 0 ? `${(value / maxBytes) * 100}%` : '0%');
  const maxTeams = Math.max(activeCount, retiredCount, activeWithoutAdminCount);
  const height = (value: number) =>
    maxTeams > 0 ? Math.max(6, Math.round((value / maxTeams) * 130)) : 6;
  const bytes = (value: number | undefined) =>
    service && value !== undefined ? formatOpsBytes(value) : '—';

  return (
    <section className={p.page} aria-label="서비스 운영 개요">
      <OpsQueryState query={usage}>
        <span />
      </OpsQueryState>
      <div className={p.thKRow}>
        <ThreeK
          tone="coral"
          label="S3 물리 용량"
          value={measured ? formatOpsBytes(physical.bytes) : service ? '미확인' : '—'}
          sub={
            measured
              ? `측정 ${mmdd(physical.as_of)} ${physical.as_of.slice(11, 16)} · 예약 미포함`
              : '측정 시각 없음 · 예약 미포함'
          }
        />
        <ThreeK
          tone="orange"
          label="개인별 사용량 합계"
          value={bytes(service?.storage.used_bytes)}
          sub={`업로드 예약 ${bytes(service?.storage.reserved_bytes)} 별도`}
        />
        <ThreeK
          tone="green"
          label="활성 팀"
          value={`${activeCount}${more}`}
          sub={`불러온 ${items.length}개 기준`}
        />
        <ThreeK
          tone="teal"
          label="삭제 대기 팀"
          value={`${retiredCount}${more}`}
          sub={
            earliestPurgeAt ? `가장 빠른 삭제 ${earliestPurgeAt.slice(0, 10)}` : '삭제 예정 없음'
          }
        />
      </div>

      <div className={p.thMid}>
        <article className={p.thPanel}>
          <div className={p.thPanelHead}>
            <h2>저장량 구성</h2>
            <small>물리 용량과 논리 합계는 기준이 달라 더하지 않습니다</small>
            <button type="button" className={p.thLink} onClick={() => onNavigate('storage')}>
              저장량 화면 →
            </button>
          </div>
          <div className={p.thBars}>
            <div>
              <span>S3 물리 (실측)</span>
              <i>{measured && <b style={{ width: width(physicalBytes) }} data-tone="ink" />}</i>
              <strong>
                {measured ? formatOpsBytes(physical.bytes) : service ? '미확인' : '—'}
              </strong>
            </div>
            <div>
              <span>개인별 합계 (논리)</span>
              <i>
                <b style={{ width: width(used) }} data-tone="blue" />
              </i>
              <strong>{bytes(service?.storage.used_bytes)}</strong>
            </div>
            <div>
              <span>업로드 예약</span>
              <i>
                <b style={{ width: width(reserved) }} data-tone="mint" />
              </i>
              <strong>{bytes(service?.storage.reserved_bytes)}</strong>
            </div>
          </div>
          <div className={p.thTip}>
            <OpsCat size={44} />
            <span>
              <b>S3 물리 용량이 확인되지 않을 때</b>
              <small>막대 대신 &quot;미확인&quot;으로 표시하고 0으로 그리지 않습니다.</small>
            </span>
          </div>
        </article>

        <article className={p.thPanel}>
          <h2>팀 상태</h2>
          <div
            className={p.thCols}
            role="img"
            aria-label={`활성 ${activeCount}개, 삭제 대기 ${retiredCount}개, 관리자 0명 ${activeWithoutAdminCount}개`}
          >
            {(
              [
                [activeCount, 'green'],
                [retiredCount, 'blue'],
                [activeWithoutAdminCount, 'ink'],
              ] as const
            ).map(([count, tone]) => (
              <div key={tone}>
                <span>
                  {count}
                  {more}
                </span>
                <b data-tone={tone} style={{ height: height(count) }} />
              </div>
            ))}
          </div>
          <div className={p.thColLabels} aria-hidden="true">
            <small>활성</small>
            <small>삭제 대기</small>
            <small>관리자 0명</small>
          </div>
          <button type="button" className={p.thLink} onClick={() => onNavigate('teams')}>
            팀 관리 →
          </button>
        </article>
      </div>

      <article className={p.thPanel}>
        <h2>바로 가기</h2>
        <div className={p.thQuick}>
          {(
            [
              ['teams', '팀 등록 →', '정확한 이메일로 첫 팀 관리자 확인'],
              ['ai', '개인 AI 사용량 →', '사용자 1명 · UTC 최대 31일'],
              ['storage', '팀 필터 저장량 →', '단일·다중 소속 구분'],
            ] as const
          ).map(([target, title, sub]) => (
            <button key={target} type="button" onClick={() => onNavigate(target)}>
              <strong>{title}</strong>
              <small>{sub}</small>
            </button>
          ))}
        </div>
      </article>
    </section>
  );
}

export function PulseOverview({ onNavigate }: { onNavigate: (tab: OpsTab) => void }) {
  const theme = useOpsThemeValue();
  if (theme === '3') return <ThreeOverview onNavigate={onNavigate} />;
  if (theme === '11') return <ElevenOverview onNavigate={onNavigate} />;
  return <PulseOverviewBoard onNavigate={onNavigate} />;
}

function PulseOverviewBoard({ onNavigate }: { onNavigate: (tab: OpsTab) => void }) {
  const teams = useAllOpsTeams();
  const usage = useOpsServiceUsage();
  const tickets = usePagedApi('listOpsSupportTickets');
  const { items, totalCount } = teamListData(teams);
  const { activeCount, retiredCount, activeWithoutAdminCount, earliestPurgeAt } =
    summarizeTeams(items);
  const service = usage.data?.scope === 'service' ? usage.data : undefined;
  const [filter, setFilter] = useState<OverviewFilter>('all');
  const noAdminTeams = items.filter(
    (team) => team.status === 'active' && team.active_admin_count === 0,
  );
  const retiredTeams = items.filter((team) => team.status === 'retired');
  const openCount = tickets.data?.items.filter((ticket) => ticket.status === 'open').length;
  const physical = service?.physical;

  const filters: Array<[OverviewFilter, string]> = [
    ['all', '전체'],
    ['noAdmin', '관리자 0명'],
    ['retired', '삭제 대기'],
    ['rules', '운영 원칙'],
  ];

  return (
    <section className={p.page} aria-label="서비스 운영 개요">
      <div className={p.overTop}>
        <article className={p.card}>
          <div className={p.cardHead}>
            <h2 className={p.h2}>물리 저장량</h2>
            <button
              type="button"
              className={p.mini}
              aria-label="저장량 화면 열기"
              onClick={() => onNavigate('storage')}
            >
              <Icon name="arrow" size={14} />
            </button>
          </div>
          <div className={p.ringWrap}>
            <DotRing measured={physical?.status === 'available'} />
            <span className={p.ringTag}>측정</span>
            {physical?.status === 'available' && (
              <span className={p.ringDate}>{mmdd(physical.as_of)}</span>
            )}
          </div>
          <OpsQueryState query={usage}>
            <div className={p.cardFoot}>
              {physical?.status === 'available' ? (
                <SplitValue text={formatOpsBytes(physical.bytes)} />
              ) : (
                <span className={`${p.big} ${p.unknownValue}`}>미확인</span>
              )}
              <span className={p.lab}>
                S3 물리 용량 <i className={p.sep} /> 없으면 “미확인”
              </span>
            </div>
          </OpsQueryState>
        </article>

        <article className={`${p.grad} ${p.gradIndigo}`}>
          <GradLight />
          <span className={p.gradEyebrow}>저장량 구성</span>
          <strong className={p.gradValue}>
            {service ? formatOpsBytes(service.storage.used_bytes) : '—'}
            <small>논리</small>
          </strong>
          <div className={p.pentaWrap}>
            <Pentagon />
            <span className={p.at} style={{ left: '14%', top: '4%' }}>
              <Chip
                title="논리"
                sub={service ? formatOpsBytes(service.storage.used_bytes) : '—'}
                dot="var(--pz-chip-logical)"
              />
            </span>
            <span className={p.at} style={{ right: 0, top: '24%' }}>
              <Chip
                title="예약"
                sub={`${service ? formatOpsBytes(service.storage.reserved_bytes) : '—'} · 별도`}
                dot="var(--pz-chip-reserved)"
                dashed
              />
            </span>
            <span className={p.at} style={{ left: 0, top: '50%' }}>
              <Chip title="물리" sub="왼쪽 카드" dot="var(--pz-chip-physical)" />
            </span>
            <span className={p.at} style={{ left: '22%', bottom: '2%' }}>
              <Chip title="합산 안 함" sub="기준이 다릅니다" dot="#fff" />
            </span>
          </div>
          <button
            type="button"
            className={p.gradArrow}
            aria-label="저장량 화면 열기"
            onClick={() => onNavigate('storage')}
          >
            <Icon name="arrow" size={16} />
          </button>
        </article>

        <article className={p.card}>
          <div className={p.cardHead}>
            <div>
              <span className={p.t}>팀 현황</span>
              <div className={p.teamBig}>
                <span className={p.big}>{activeCount.toLocaleString('ko-KR')}</span>
                <span className={p.teamBigLabel}>활성 팀</span>
              </div>
            </div>
            <span className={p.seg}>
              <b>{items.length.toLocaleString('ko-KR')}개 기준</b>
              {teams.hasNextPage && (
                <>
                  <i />
                  <button
                    type="button"
                    className={p.segButton}
                    disabled={teams.isFetchingNextPage}
                    onClick={() => void teams.fetchNextPage()}
                  >
                    {teams.isFetchingNextPage ? '불러오는 중…' : '다음'}
                  </button>
                </>
              )}
            </span>
          </div>
          <OpsQueryState query={teams}>
            <TeamDots
              retired={retiredCount}
              active={activeCount}
              noAdmin={activeWithoutAdminCount}
            />
            <div className={p.teamFoot}>
              <span>
                삭제 대기 <b>{retiredCount}</b>
                {earliestPurgeAt && <small> · {mmdd(earliestPurgeAt)}</small>}
              </span>
              <span>
                활성 <b>{activeCount}</b>
              </span>
              <span className={p.pinkText}>관리자 0명 {activeWithoutAdminCount}</span>
            </div>
          </OpsQueryState>
        </article>
      </div>

      <div className={p.overBottom}>
        <div className={p.stack}>
          <div className={p.tabs} role="tablist" aria-label="확인할 팀 보기">
            {filters.map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={filter === value}
                className={p.tab}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <article
            className={`${p.card} ${p.watchCard}`}
            data-rules-only={filter === 'rules' ? '' : undefined}
          >
            {filter !== 'rules' && (
              <div>
                <div className={p.cardHead}>
                  <h2 className={p.h2}>확인할 팀</h2>
                  <button type="button" className={p.softPill} onClick={() => onNavigate('teams')}>
                    <Icon name="teams" size={15} />
                    전체 {totalCount?.toLocaleString('ko-KR') ?? '—'}개 팀 보기
                  </button>
                </div>
                {(filter === 'all' || filter === 'noAdmin') && (
                  <>
                    <span className={p.group}>
                      <i style={{ background: 'var(--pz-team-b)' }} />
                      관리자 0명<sup>{noAdminTeams.length}</sup>
                    </span>
                    {noAdminTeams.length === 0 && (
                      <p className={p.emptyRow}>관리자 0명인 활성 팀이 없습니다.</p>
                    )}
                    {noAdminTeams.map((team) => (
                      <button
                        key={team.id}
                        type="button"
                        className={p.row}
                        onClick={() => onNavigate('teams')}
                      >
                        <span className={p.ico} style={{ background: 'var(--pz-ico-warn)' }}>
                          <Icon name="alert" size={16} />
                        </span>
                        <span className={p.rowText}>
                          <b>{team.name}</b>
                          <small>
                            활성 · 구성원 {team.active_member_count}명 · 팀 관리자가 없습니다
                          </small>
                        </span>
                        <span className={`${p.tag} ${p.tagPink}`}>관리자 지정 필요</span>
                      </button>
                    ))}
                  </>
                )}
                {(filter === 'all' || filter === 'retired') && (
                  <>
                    <span className={p.group}>
                      <i style={{ background: 'var(--pz-team-retired)' }} />
                      삭제 대기<sup>{retiredTeams.length}</sup>
                    </span>
                    {retiredTeams.length === 0 && (
                      <p className={p.emptyRow}>삭제 대기 팀이 없습니다.</p>
                    )}
                    {retiredTeams.map((team) => {
                      const dday = team.purge_due_at
                        ? Math.max(
                            0,
                            Math.ceil((Date.parse(team.purge_due_at) - Date.now()) / 86_400_000),
                          )
                        : null;
                      return (
                        <button
                          key={team.id}
                          type="button"
                          className={p.row}
                          onClick={() => onNavigate('teams')}
                        >
                          <span className={p.ico} style={{ background: 'var(--pz-ico-retired)' }}>
                            <Icon name="trash" size={16} />
                          </span>
                          <span className={p.rowText}>
                            <b>{team.name}</b>
                            <small>
                              {team.purge_due_at
                                ? `${formatOpsDateTime(team.purge_due_at)}에 삭제 예정`
                                : '삭제 예정 시각 없음'}
                            </small>
                          </span>
                          {dday !== null && (
                            <span className={`${p.tag} ${p.tagGrey}`}>D-{dday}</span>
                          )}
                        </button>
                      );
                    })}
                  </>
                )}
                {filter === 'all' && (
                  <>
                    <span className={p.group}>
                      <i style={{ background: 'var(--pz-team-a)' }} />
                      정상<sup>{activeCount - activeWithoutAdminCount}</sup>
                    </span>
                    <button type="button" className={p.row} onClick={() => onNavigate('teams')}>
                      <span className={p.ico} style={{ background: 'var(--pz-ico-ok)' }}>
                        <Icon name="teams" size={16} />
                      </span>
                      <span className={p.rowText}>
                        <b>활성 팀 {activeCount - activeWithoutAdminCount}개</b>
                        <small>관리자 1명 이상 · {items.length}개 기준</small>
                      </span>
                      <span className={`${p.tag} ${p.tagIndigo}`}>문제 없음</span>
                    </button>
                  </>
                )}
              </div>
            )}
            {(filter === 'all' || filter === 'rules') && (
              <div className={p.rulesCol}>
                <div className={p.cardHead}>
                  <h2 className={p.h3}>운영 원칙</h2>
                  <span className={p.tiny}>모든 화면 공통</span>
                </div>
                <div className={p.ruleBox}>
                  {PRINCIPLES.map(([title, sub, tag, bg]) => (
                    <div key={title} className={p.ruleRow}>
                      <span className={p.ico} style={{ background: bg }}>
                        <Icon name="shield" size={15} />
                      </span>
                      <span className={p.rowText}>
                        <b>{title}</b>
                        <small>{sub}</small>
                      </span>
                      <span className={p.tiny}>{tag}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </article>
        </div>

        <div className={p.stack}>
          <article className={`${p.grad} ${p.gradPink}`}>
            <GradLight second />
            <span className={p.gradHead}>
              <OpsCat size={32} />
              <span>
                <b>팀 등록</b>
                <small>바로 가기</small>
              </span>
              <button
                type="button"
                className={p.gbtn}
                aria-label="팀 관리로 이동"
                onClick={() => onNavigate('teams')}
              >
                <Icon name="arrow" size={15} />
              </button>
            </span>
            <strong className={p.pinkTitle}>
              새 팀을 등록합니다.
              <span>첫 관리자는 이메일로 정확히 조회합니다.</span>
            </strong>
            <button type="button" className={p.fakeInput} onClick={() => onNavigate('teams')}>
              <span>팀 이름 (최대 100자)</span>
              <i aria-hidden="true">
                <Icon name="search" size={16} />
              </i>
              <i aria-hidden="true" data-dark="">
                <Icon name="arrow" size={16} />
              </i>
            </button>
          </article>

          <button
            type="button"
            className={`${p.card} ${p.aiCard}`}
            onClick={() => onNavigate('ai')}
          >
            <span className={p.cardHead}>
              <span className={p.t}>개인 AI 사용량</span>
              <span className={p.seg}>
                <span>입력</span>
                <i />
                <span>출력</span>
                <i />
                <b>비용</b>
              </span>
            </span>
            <span className={p.aiBig}>
              <span className={p.big}>7일</span>
              <span className={p.lab}>기본 기간 · 최대 31일</span>
            </span>
            <PeriodDots days={7} />
            <span className={p.aiFoot}>
              <span>최근 90일 안</span>
              <span>1명씩 · 이메일 정확 조회 · 오늘 이전</span>
            </span>
          </button>

          <div className={p.tiles}>
            <button type="button" className={p.glowTile} onClick={() => onNavigate('storage')}>
              <span className={p.tileHead}>
                <Icon name="storage" size={16} />팀 저장량
                <i aria-hidden="true">
                  <Icon name="arrow" size={13} />
                </i>
              </span>
              <strong>팀 필터</strong>
              <small>팀만 · 여러 팀 따로</small>
            </button>
            <button type="button" className={p.glowTile} onClick={() => onNavigate('support')}>
              <span className={p.tileHead}>
                <Icon name="support" size={16} />
                고객 문의
                <i aria-hidden="true">
                  <Icon name="arrow" size={13} />
                </i>
              </span>
              <strong>
                {openCount === undefined ? '—' : `${openCount}${tickets.hasNextPage ? '+' : ''}`}
                <small>건</small>
              </strong>
              <small>접수됨 · 답변 대기</small>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────── 개인 AI 사용량 ───────── */

type AiRequest = { userId: string; periodStart: string; periodEnd: string };

export function PulseAi() {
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
  // 시안 3: 기간 카드에 큰 일수·점 그림 없이 날짜 칸 2개 + 안내 + 새로고침, 숫자는 색 카드 4장, 분홍 안내 카드는 오른쪽 안내 칸으로
  const three = useOpsThemeValue() === '3';
  const periodNote =
    '기본 기간은 오늘−6일 ~ 오늘입니다. 대상이나 기간을 바꿔도 [AI 사용량 새로고침]을 눌러야 불러옵니다.';

  return (
    <section className={p.page} aria-label="개인 AI 사용량 조회">
      <div className={p.aiTop}>
        <article className={p.card}>
          <h2 className={p.h2}>조회 대상</h2>
          <div className={p.tabs} role="tablist" aria-label="조회 대상 고르는 방법">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'email'}
              className={p.tab}
              onClick={() => {
                if (mode === 'email') return;
                setMode('email');
                setLookup(null);
                setPicked(null);
                setRequest(null);
                setValidationError('');
              }}
            >
              이메일로 정확히 조회
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'team'}
              className={p.tab}
              onClick={() => {
                if (mode === 'team') return;
                setMode('team');
                setLookup(null);
                setPicked(null);
                setRequest(null);
                setValidationError('');
              }}
            >
              팀에서 구성원 선택
            </button>
          </div>
          <div className={p.formArea}>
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
          </div>
          <p className={p.okChip} data-empty={targetId ? undefined : ''} role="status">
            <Icon name="shield" size={14} />
            {targetId
              ? `조회 대상 ${targetId}`
              : mode === 'email' && lookup && !lookup.user_id
                ? '활성 가입 계정이 없습니다.'
                : '조회 대상 없음'}
          </p>
        </article>

        <article className={p.card}>
          <div className={p.cardHead}>
            <h2 className={p.h2}>
              기간 <small>UTC</small>
            </h2>
            <span className={p.seg}>
              <span>1~31일</span>
              <i />
              <span>최근 90일 안</span>
              <i />
              <b>오늘 이전</b>
            </span>
          </div>
          {!three && (
            <>
              <div className={p.aiBig}>
                <span className={`${p.big} ${p.periodValue}`}>{days > 0 ? `${days}일` : '—'}</span>
                <span className={p.lab}>
                  {period.start} → {period.end} (그날 미포함)
                </span>
              </div>
              <PeriodDots days={days} />
            </>
          )}
          <div className={p.dateRow}>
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
            {three && (
              <p className={p.thInfo}>
                <Icon name="question" size={14} />
                {periodNote}
              </p>
            )}
            <button type="button" className={p.darkPill} disabled={!targetId} onClick={refresh}>
              <Icon name="refresh" size={16} />
              AI 사용량 새로고침
            </button>
          </div>
        </article>
      </div>
      {!three && <p className={p.note}>{periodNote}</p>}
      {validationError && (
        <p className={p.error} role="alert">
          {validationError}
        </p>
      )}
      {request && (
        <OpsQueryState query={query}>
          <span />
        </OpsQueryState>
      )}

      {three ? (
        <div className={p.thKRow}>
          <ThreeK
            tone="coral"
            label="입력 토큰"
            value={value((data) => data.ai.confirmed_input_tokens.toLocaleString('ko-KR'))}
            sub="집계 범위 안"
          />
          <ThreeK
            tone="orange"
            label="출력 토큰"
            value={value((data) => data.ai.confirmed_output_tokens.toLocaleString('ko-KR'))}
            sub="집계 범위 안"
          />
          <ThreeK
            tone="green"
            label="확인 비용"
            value={`$ ${value((data) => usdMicros(data.ai.confirmed_cost_microusd).replace('USD ', ''))}`}
            sub="확정된 비용만"
          />
          <ThreeK
            tone="dashed"
            label="미확정 예약 비용"
            value={`$ ${value((data) => usdMicros(data.ai.reserved_cost_microusd).replace('USD ', ''))}`}
            sub="확인 비용과 더하지 않습니다"
          />
        </div>
      ) : (
        <div className={p.aiCards}>
          <article className={p.card}>
            <span className={p.iconTitle}>
              <span className={p.ico} style={{ background: 'var(--pz-ico-in)' }}>
                <Icon name="ai" size={15} />
              </span>
              입력 토큰
            </span>
            <TokenDots color="var(--pz-token-a)" />
            <SplitValue
              text={value(
                (data) => `${data.ai.confirmed_input_tokens.toLocaleString('ko-KR')} tok`,
              )}
            />
          </article>
          <article className={p.card}>
            <span className={p.iconTitle}>
              <span className={p.ico} style={{ background: 'var(--pz-ico-out)' }}>
                <Icon name="ai" size={15} />
              </span>
              출력 토큰
            </span>
            <TokenDots color="var(--pz-token-b)" />
            <SplitValue
              text={value(
                (data) => `${data.ai.confirmed_output_tokens.toLocaleString('ko-KR')} tok`,
              )}
            />
          </article>
          <article className={`${p.grad} ${p.gradIndigo} ${p.costCard}`}>
            <GradLight />
            <span className={p.gradEyebrow}>확인 비용</span>
            <Chip title="확정된 비용" sub="집계 범위 안" dot="var(--pz-chip-ok)" />
            <HexLines />
            <strong className={p.money}>
              <small>$</small>
              {value((data) => usdMicros(data.ai.confirmed_cost_microusd).replace('USD ', ''))}
            </strong>
          </article>
          <article className={`${p.card} ${p.dashedCard}`}>
            <span className={p.iconTitle}>
              <span className={p.ico} style={{ background: 'var(--pz-ico-r4)' }}>
                <Icon name="clock" size={15} />
              </span>
              미확정 예약 비용
              <span className={`${p.tag} ${p.tagPink}`}>더하지 않음</span>
            </span>
            <p className={p.tinyText}>아직 확정되지 않은 예약이라 확인 비용과 합산하지 않습니다.</p>
            <strong className={`${p.money} ${p.moneyIndigo}`}>
              <small>$</small>
              {value((data) => usdMicros(data.ai.reserved_cost_microusd).replace('USD ', ''))}
            </strong>
          </article>
        </div>
      )}

      <div className={p.aiBottom}>
        <article className={p.card}>
          <h2 className={p.h2}>집계 정보</h2>
          <dl className={p.facts}>
            <div>
              <dt>사용자 ID</dt>
              <dd>
                <code>{result?.user_id ?? '—'}</code>
              </dd>
            </div>
            <div>
              <dt>집계 범위</dt>
              <dd>
                {result
                  ? `${formatOpsDateTime(result.period_start)} ~ ${formatOpsDateTime(result.period_end)}`
                  : '—'}
              </dd>
            </div>
            <div>
              <dt>기준 시각</dt>
              <dd>{result ? formatOpsDateTime(result.as_of) : '—'}</dd>
            </div>
            <div>
              <dt>미확인 시도</dt>
              <dd>
                {result ? `${result.ai.unknown_attempt_count.toLocaleString('ko-KR')}건` : '—'}
                <span className={`${p.tag} ${p.tagPink}`}>비용 확인 전</span>
              </dd>
            </div>
            <div>
              <dt>자료 범위</dt>
              <dd>
                {result
                  ? result.coverage === 'complete'
                    ? '완전 집계'
                    : '일부 시도 소유자를 확인할 수 없음'
                  : '—'}
              </dd>
            </div>
          </dl>
        </article>
        {!three && (
          <article className={`${p.grad} ${p.gradPink} ${p.knowCard}`}>
            <GradLight second />
            <span className={p.gradHead}>
              <OpsCat size={32} />
              <b>참고 사항</b>
            </span>
            <strong className={p.pinkTitle}>
              팀별 AI 비용은
              <span>제공하지 않습니다.</span>
            </strong>
            <p>
              조회는 한 사람씩만 할 수 있습니다. 확인 비용과 미확정 예약 비용은 기준이 달라 더하지
              않습니다.
            </p>
          </article>
        )}
      </div>
    </section>
  );
}

/* ───────── 저장량 ───────── */

type StorageScope = 'service' | 'user' | 'team';

export function PulseStorage() {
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
  const canRefresh =
    scope === 'service' || (scope === 'user' ? Boolean(lookup?.user_id) : Boolean(orgDraft));
  // 시안 3: 큰 그라데이션 카드 대신 "서비스 전체" 제목 + 색 카드 3장(논리 · 예약 · S3 물리) + 물리 측정 안내 띠
  const three = useOpsThemeValue() === '3';
  const measured = physical?.status === 'available';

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

  const scopes: Array<[StorageScope, string]> = [
    ['service', '서비스 전체'],
    ['user', '개인'],
    ['team', '활성 팀'],
  ];

  return (
    <section className={p.page} aria-label="저장량 조회">
      <div className={p.storageBar}>
        <div className={`${p.tabs} ${p.tabsNarrow}`} role="tablist" aria-label="저장량 범위">
          {scopes.map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={scope === value}
              className={p.tab}
              onClick={() => setScope(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <span className={p.tinyText}>
          조건을 바꾸면 [저장량 새로고침]을 눌러 주시기 바랍니다 · 단위는 B~TB 자동 변환
        </span>
        <button type="button" className={p.darkPill} disabled={!canRefresh} onClick={refresh}>
          <Icon name="refresh" size={16} />
          저장량 새로고침
        </button>
      </div>

      {three ? (
        <div className={p.thService}>
          <h2 className={p.thH2}>
            서비스 전체 <small>물리 용량과 논리·예약은 기준이 달라 더하지 않습니다</small>
          </h2>
          <OpsQueryState query={service}>
            <span />
          </OpsQueryState>
          <div className={p.thKRow3}>
            <ThreeK
              tone="orange"
              label="논리 사용량"
              value={serviceData ? formatOpsBytes(serviceData.storage.used_bytes) : '—'}
              sub="개인별 사용량 합계"
            />
            <ThreeK
              tone="teal"
              label="예약 사용량"
              value={serviceData ? formatOpsBytes(serviceData.storage.reserved_bytes) : '—'}
              sub="업로드 예약 · 별도"
            />
            <ThreeK
              tone="coral"
              label="S3 물리 용량"
              value={measured ? formatOpsBytes(physical.bytes) : serviceData ? '미확인' : '—'}
              sub={measured ? `측정 ${formatOpsDateTime(physical.as_of)}` : '측정 시각 없음'}
            />
          </div>
          <div className={p.thStrip}>
            <OpsCat size={44} />
            <span>
              <b>{measured ? '물리 측정 결과' : '물리 측정이 안 될 때'}</b>
              <small>
                {measured
                  ? `측정 ${formatOpsDateTime(physical.as_of)} · 예약량 미포함`
                  : 'S3 물리 용량 카드에 0 대신 "미확인"을 보여 주고, 측정 시각도 비워 둡니다.'}
              </small>
            </span>
            <span className={p.thUnknown} data-ok={measured ? '' : undefined}>
              <small>S3 물리 용량</small>
              <strong>{measured ? formatOpsBytes(physical.bytes) : '미확인'}</strong>
            </span>
          </div>
        </div>
      ) : (
        <div className={p.storageTop}>
          <article className={`${p.grad} ${p.gradIndigo} ${p.storageHero}`}>
            <GradLight />
            <span className={p.gradEyebrow}>서비스 전체 · 물리 저장량</span>
            <OpsQueryState query={service}>
              <SplitValue
                className={
                  physical?.status === 'available'
                    ? p.heroValue
                    : `${p.heroValue} ${p.unknownValue}`
                }
                text={physical?.status === 'available' ? formatOpsBytes(physical.bytes) : '미확인'}
              />
              <span className={p.gradSub}>
                물리 측정 시각{' '}
                {physical?.status === 'available' ? formatOpsDateTime(physical.as_of) : '없음'}
              </span>
            </OpsQueryState>
            <div className={p.barChips}>
              <Chip
                title="논리 사용량"
                sub={serviceData ? formatOpsBytes(serviceData.storage.used_bytes) : '—'}
                dot="#5b5fe0"
              />
              <Chip
                title="예약 사용량"
                sub={`${serviceData ? formatOpsBytes(serviceData.storage.reserved_bytes) : '—'} · 별도`}
                dot="#a98be8"
                dashed
              />
              <Chip title="합산 안 함" sub="물리 · 논리 · 예약은 기준이 다릅니다" dot="#fff" />
            </div>
            <HexLines />
            <span className={p.gradNote}>
              <Icon name="question" size={14} />
              측정할 수 없으면 0 대신 “미확인”으로 표시됩니다 · 기준{' '}
              {serviceData ? formatOpsDateTime(serviceData.as_of) : '—'}
            </span>
          </article>
          <article className={`${p.card} ${p.centerCard}`}>
            <h2 className={p.h2}>
              {physical?.status === 'available' ? '물리 측정 결과' : '물리 측정이 안 될 때'}
            </h2>
            <div className={p.centerBody}>
              <strong>
                {physical?.status === 'available' ? formatOpsBytes(physical.bytes) : '미확인'}
              </strong>
              <span>
                {physical?.status === 'available'
                  ? `측정 ${formatOpsDateTime(physical.as_of)} · 예약량 미포함`
                  : '측정값을 가져오지 못했습니다. 0으로 보여 주지 않습니다.'}
              </span>
            </div>
          </article>
        </div>
      )}

      <div className={p.storageBottom}>
        <article className={p.card} data-active={scope === 'user' ? '' : undefined}>
          <span className={p.eyebrow}>범위 · 개인</span>
          <h2 className={p.h2}>개인 저장량</h2>
          <div className={p.formArea}>
            <ExactEmailLookup
              label="이메일 전체 주소"
              onResolved={(found) => {
                setLookup(found);
                setScope('user');
              }}
              onInputChanged={() => setLookup(null)}
            />
          </div>
          <dl className={p.facts}>
            <div>
              <dt>사용자 ID</dt>
              <dd>
                <code>{lookup ? (lookup.user_id ?? '활성 가입 계정이 없습니다.') : '—'}</code>
              </dd>
            </div>
          </dl>
          {userRequest && (
            <OpsQueryState query={user}>
              <span />
            </OpsQueryState>
          )}
          <div className={p.pair}>
            <div className={p.valueBox}>
              <span>논리</span>
              <SplitValue
                className={p.mid}
                text={userData ? formatOpsBytes(userData.storage.used_bytes) : '—'}
              />
            </div>
            <div className={`${p.valueBox} ${p.valueDashed}`}>
              <span>예약</span>
              <SplitValue
                className={p.mid}
                text={userData ? formatOpsBytes(userData.storage.reserved_bytes) : '—'}
              />
              <small>별도 · 합산 안 함</small>
            </div>
          </div>
        </article>

        <article className={p.card} data-active={scope === 'team' ? '' : undefined}>
          <div className={p.cardHead}>
            <div>
              <span className={p.eyebrow}>범위 · 활성 팀</span>
              <h2 className={p.h2}>팀 필터 저장량</h2>
            </div>
            <label className={p.selectLabel}>
              팀
              <select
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
          </div>
          {orgRequest && (
            <OpsQueryState query={team}>
              <span />
            </OpsQueryState>
          )}
          <div className={p.pair}>
            {(
              [
                ['이 팀에만 속한 사람', teamData?.single_team, 'var(--pz-ico-ok2)', p.groupIndigo],
                ['여러 팀에 속한 사람', teamData?.multi_team, 'var(--pz-ico-r1)', p.groupPink],
              ] as const
            ).map(([label, data, bg, tone]) => (
              <div key={label} className={`${p.teamGroup} ${tone}`}>
                <span className={p.iconTitle}>
                  <span className={p.ico} style={{ background: bg }}>
                    <Icon name="teams" size={15} />
                  </span>
                  {label}
                </span>
                <div className={p.pair}>
                  <div className={p.valueBox}>
                    <span>논리</span>
                    <SplitValue
                      className={p.mid}
                      text={data ? formatOpsBytes(data.used_bytes) : '—'}
                    />
                  </div>
                  <div className={`${p.valueBox} ${p.valueDashed}`}>
                    <span>예약</span>
                    <SplitValue
                      className={p.mid}
                      text={data ? formatOpsBytes(data.reserved_bytes) : '—'}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <p className={p.tinyText}>
            <Icon name="question" size={13} /> 두 묶음을 더한 팀 합계는 보여 주지 않습니다. 팀
            필터는 현재 팀 소속으로 분류한 개인 사용량이며 파일 소유권·업무 귀속을 뜻하지 않습니다.
            {teamData && ` · 기준 ${formatOpsDateTime(teamData.as_of)}`}
          </p>
          {teams.hasNextPage && (
            <button
              type="button"
              className={p.softPill}
              disabled={teams.isFetchingNextPage}
              onClick={() => void teams.fetchNextPage()}
            >
              {teams.isFetchingNextPage ? '팀 목록 불러오는 중…' : '팀 목록 더 불러오기'}
            </button>
          )}
        </article>
      </div>
    </section>
  );
}

/* ───────── 고객 문의 ───────── */

function PulseTicketDetail({ ticketId }: { ticketId: string }) {
  const detail = useApi('getOpsSupportTicket', { path: { ticket_id: ticketId } });
  const [body, setBody] = useState('');
  const requestKey = useRef<string | null>(null);
  const reply = useAction();
  const ticket = detail.data;
  return (
    <OpsQueryState query={detail}>
      {ticket && (
        <>
          <article className={p.card}>
            <span className={p.badges}>
              <span className={`${p.tag} ${ticket.status === 'open' ? p.tagIndigo : p.tagGreen}`}>
                {ticket.status === 'open' ? '접수됨' : '답변 완료'}
              </span>
              <span className={p.tinyText}>{ticket.type}</span>
            </span>
            <h2 className={p.h2Big}>문의 상세</h2>
            <p className={p.ticketBody}>{ticket.body}</p>
            {isTeamCreationTicket(ticket) && ticket.status === 'open' && (
              <TeamCreationRequest
                ticketId={ticketId}
                onDraft={(text) => {
                  requestKey.current = null;
                  setBody(text);
                }}
              />
            )}
          </article>

          {ticket.status === 'open' && (
            <form
              className={`${p.grad} ${p.gradIndigo} ${p.replyCard}`}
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
              <GradLight />
              <span className={p.gradHead}>
                <span className={p.gbtn}>
                  <Icon name="mail" size={15} />
                </span>
                <b>운영팀 답변 등록</b>
                <span className={p.onlyTag}>“접수됨” 문의에만</span>
              </span>
              <label className={p.replyLabel}>
                답변 내용
                <textarea
                  required
                  rows={5}
                  placeholder="답변 입력"
                  disabled={reply.busy}
                  value={body}
                  onChange={(event) => {
                    requestKey.current = null;
                    setBody(event.target.value);
                  }}
                />
              </label>
              <div className={p.replyFoot}>
                {reply.notice ? (
                  <Chip
                    title="답변을 저장했습니다"
                    sub="이메일 상태는 문의 상세에서 확인합니다"
                    dot="var(--pz-chip-ok)"
                  />
                ) : (
                  <span />
                )}
                <button type="submit" className={p.darkPill} disabled={reply.busy || !body.trim()}>
                  {reply.busy ? '저장 중…' : '답변 등록'}
                  <Icon name="arrow" size={16} />
                </button>
              </div>
              {Boolean(reply.error) && (
                <p className={p.errorOnGrad} role="alert">
                  {reply.error instanceof Error
                    ? reply.error.message
                    : '답변을 저장하지 못했습니다.'}
                </p>
              )}
              <span className={p.gradSub}>중복 저장을 막기 위해 등록 중에는 버튼이 잠깁니다.</span>
            </form>
          )}

          <article className={p.card}>
            <div className={p.cardHead}>
              <h2 className={p.h2}>이메일 발송 상태</h2>
              <span className={p.tiny}>답변마다 하나씩 표시</span>
            </div>
            <div className={p.legend}>
              {(Object.keys(deliveryLabels) as Array<keyof typeof deliveryLabels>).map((status) => (
                <span key={status} className={p.status} data-status={status}>
                  {deliveryLabels[status].replace('이메일 ', '')}
                </span>
              ))}
            </div>
            {ticket.replies.length ? (
              <div className={p.replyList}>
                {ticket.replies.map((item) => (
                  <div key={item.id} className={p.replyRow}>
                    <p>{item.body}</p>
                    <span className={p.status} data-status={item.delivery_status}>
                      {deliveryLabels[item.delivery_status]}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className={p.tinyText}>아직 등록된 답변이 없습니다.</p>
            )}
          </article>
        </>
      )}
    </OpsQueryState>
  );
}

export function PulseSupport() {
  const theme = useOpsThemeValue();
  // 시안 12·13: "문의가 없을 때" 캐릭터 칸은 반 크기(12-16)
  const catSize = theme === '12' || theme === '13' ? 24 : 48;
  const tickets = usePagedApi('listOpsSupportTickets');
  const [selected, setSelected] = useState('');
  const [kind, setKind] = useState<TicketKind>('all');
  const items = filterTickets(tickets.data?.items ?? [], kind);
  useEffect(() => {
    if (!selected && items.length) setSelected(items[0].id);
  }, [items, selected]);
  return (
    <section className={`${p.page} ${p.supportGrid}`} aria-label="고객 문의 처리">
      <article className={p.card}>
        <div className={p.cardHead}>
          <h2 className={p.h2}>
            문의 목록{' '}
            <span className={`${p.tag} ${p.tagGrey}`}>
              {items.length}
              {tickets.hasNextPage ? '+' : ''}건
            </span>
          </h2>
        </div>
        <div className={p.tabs} role="tablist" aria-label="문의 종류">
          <button
            type="button"
            role="tab"
            aria-selected={kind === 'all'}
            className={p.tab}
            onClick={() => {
              setKind('all');
              setSelected('');
            }}
          >
            고객 문의
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={kind === 'team_creation'}
            className={p.tab}
            onClick={() => {
              setKind('team_creation');
              setSelected('');
            }}
          >
            {TEAM_CREATION_TYPE}
          </button>
        </div>
        <OpsQueryState query={tickets}>
          <div className={p.ticketList}>
            {items.map((ticket) => (
              <button
                key={ticket.id}
                type="button"
                className={p.ticketRow}
                aria-pressed={selected === ticket.id}
                onClick={() => setSelected(ticket.id)}
              >
                <span
                  className={p.ico}
                  style={{
                    background: ticket.status === 'open' ? 'var(--pz-ico-in)' : 'var(--pz-ico-r2)',
                  }}
                >
                  <Icon name={ticket.status === 'open' ? 'support' : 'mail'} size={15} />
                </span>
                <span className={p.rowText}>
                  <span className={p.badges}>
                    <span
                      className={`${p.tag} ${ticket.status === 'open' ? p.tagIndigo : p.tagGreen}`}
                    >
                      {ticket.status === 'open' ? '접수됨' : '답변 완료'}
                    </span>
                    <span className={p.tinyText}>{ticket.type}</span>
                  </span>
                  <span className={p.excerpt}>{ticket.body}</span>
                </span>
              </button>
            ))}
          </div>
          {tickets.hasNextPage && (
            <button
              type="button"
              className={p.softPill}
              disabled={tickets.isFetchingNextPage}
              onClick={() => void tickets.fetchNextPage()}
            >
              {tickets.isFetchingNextPage ? '불러오는 중…' : '더 보기'}
            </button>
          )}
          {items.length === 0 && (
            <div className={p.emptyBox}>
              <OpsCat size={catSize} />
              <span>
                <b>문의가 없을 때</b>
                <small>
                  {kind === 'all'
                    ? '접수된 문의가 없습니다.'
                    : '불러온 문의 중 팀 생성 신청이 없습니다.'}
                </small>
              </span>
            </div>
          )}
        </OpsQueryState>
      </article>
      <div className={p.stack}>
        {selected ? (
          <PulseTicketDetail key={selected} ticketId={selected} />
        ) : (
          <article className={p.card}>
            <h2 className={p.h2Big}>문의 상세</h2>
            <p className={p.tinyText}>
              왼쪽 목록에서 문의를 고르면 내용과 답변이 여기에 표시됩니다.
            </p>
          </article>
        )}
      </div>
    </section>
  );
}
