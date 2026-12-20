'use client';

/**
 * 시안 6 · Editorial Cream (메뉴별 화면 · 가운데 정렬 · 1920).
 * 크림 바탕 + 검정 1px 선 + 가운데 1160px 본문.
 * 위 막대(로고 · 메뉴 · 기준 시각 · 새로고침 · 운영자 · 로그아웃) → 제목 줄(제목 · 안내 · 바로 가기 + 말풍선 고양이)
 * → 구역마다 왼쪽 칸(선 그림 · 영어 제목 · 한글 이름 · 버튼) + 오른쪽 칸(한 줄 안내 · 내용).
 * 숫자는 모두 서버 값이고, 서버가 주지 않는 값(문의 접수 시각 · 팀 필터 인원수)은 만들지 않는다.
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
import { OpsError, OpsQueryState } from './OpsAccess';
import { OpsCat } from './OpsBrand';
import { OpsDateInput } from './OpsDateInput';
import { isOpsKey } from './OpsPulse';
import { deliveryLabels } from './OpsSupport';
import { OpsTeamManagement } from './OpsTeamManagement';
import c from './ops-cream.module.css';
import type { OpsMenuTab, OpsTab } from './ServiceOps';
import {
  filterTickets,
  isTeamCreationTicket,
  TEAM_CREATION_TYPE,
  TeamCreationRequest,
  type TicketKind,
} from './TeamCreationRequest';
import { usdMicros } from './UsageSummary';

/* ───────── 선 그림(보드의 76×62 선 아이콘) ───────── */

const ART: Record<string, ReactNode> = {
  storage: (
    <>
      <ellipse cx="34" cy="12" rx="30" ry="9" />
      <path d="M4 12v19c0 5 13.4 9 30 9s30-4 30-9V12" />
      <path d="M4 31v19c0 5 13.4 9 30 9s30-4 30-9V31" />
      <ellipse className={c.bob} cx="42" cy="20" rx="30" ry="9" opacity=".45" />
    </>
  ),
  teams: (
    <>
      <circle className={c.driftL} cx="24" cy="31" r="20" />
      <circle cx="38" cy="31" r="20" />
      <circle className={c.driftR} cx="52" cy="31" r="20" />
    </>
  ),
  register: (
    <>
      <rect x="10" y="8" width="44" height="46" />
      <path className={c.bob} d="M54 20h12M60 14v12" />
      <path d="M18 22h28M18 32h28M18 42h16" />
    </>
  ),
  list: (
    <>
      <path d="M8 12h60M8 26h60M8 40h60M8 54h60" />
      <circle className={c.driftL} cx="16" cy="19" r="3" />
    </>
  ),
  status: (
    <>
      <circle cx="38" cy="31" r="24" />
      <path className={c.bob} d="M38 13v18l12 8" />
    </>
  ),
  members: (
    <>
      <circle className={c.driftL} cx="26" cy="22" r="10" />
      <circle className={c.driftR} cx="50" cy="22" r="10" />
      <path d="M8 56c2-12 9-18 18-18s16 6 18 18M32 56c2-12 9-18 18-18s16 6 18 18" />
    </>
  ),
  target: (
    <>
      <circle cx="38" cy="31" r="24" />
      <circle className={c.bob} cx="38" cy="31" r="12" />
      <circle cx="38" cy="31" r="2" />
    </>
  ),
  period: (
    <>
      <rect x="10" y="10" width="56" height="46" />
      <path d="M10 22h56M24 4v12M52 4v12" />
      <path className={c.driftL} d="M20 36h12" />
    </>
  ),
  usage: (
    <>
      <path d="M8 56h60" />
      <rect x="14" y="30" width="10" height="26" />
      <rect className={c.bob} x="33" y="16" width="10" height="40" />
      <rect x="52" y="38" width="10" height="18" />
    </>
  ),
  person: (
    <>
      <circle className={c.bob} cx="38" cy="20" r="12" />
      <path d="M16 58c3-15 11-22 22-22s19 7 22 22" />
    </>
  ),
  inbox: (
    <>
      <path d="M8 34 18 8h40l10 26v22H8z" />
      <path className={c.bob} d="M8 34h18l4 8h16l4-8h18" />
    </>
  ),
  detail: (
    <>
      <path d="M8 10h60v36H30L16 56V46H8z" />
      <path className={c.driftL} d="M20 24h36M20 32h24" />
    </>
  ),
};

function Art({ name }: { name: keyof typeof ART }) {
  return (
    <svg
      width="40"
      height="33"
      viewBox="0 0 76 62"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.1"
      aria-hidden="true"
    >
      {ART[name]}
    </svg>
  );
}

function Glyph({
  name,
  size = 14,
}: {
  name: 'refresh' | 'search' | 'clock' | 'half';
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      {name === 'refresh' && <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />}
      {name === 'search' && (
        <>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </>
      )}
      {name === 'clock' && (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5V12l3 2" />
        </>
      )}
      {name === 'half' && (
        <>
          <circle cx="12" cy="12" r="8.5" strokeWidth="1.6" />
          <path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none" />
        </>
      )}
    </svg>
  );
}

/** 크기 글자(1.82 MB)를 숫자와 작은 단위로 나눈다 */
function Bytes({ value }: { value: number | undefined }) {
  if (value === undefined) return <>—</>;
  const text = formatOpsBytes(value);
  const match = text.match(/^([\d.,]+)\s*(\S+)$/);
  return match ? (
    <>
      {match[1]}
      <small>{match[2]}</small>
    </>
  ) : (
    <>{text}</>
  );
}

/* ───────── 공통 부품 ───────── */

type MetTone = 'inv' | 'dash';

/** 숫자 칸 하나: 영어 이름(작은 고정폭) · 큰 숫자 · 한글 설명 */
function Met({
  label,
  children,
  sub,
  tone,
  dot,
  size,
}: {
  label: ReactNode;
  children: ReactNode;
  sub?: ReactNode;
  tone?: MetTone;
  dot?: boolean;
  size?: 'm' | 's';
}) {
  return (
    <div className={c.met} data-tone={tone}>
      <span className={c.monoLabel}>
        {dot && <i className={c.dot} aria-hidden="true" />}
        {label}
      </span>
      <span className={c.val} data-size={size}>
        {children}
      </span>
      {sub !== undefined && <span className={c.sub}>{sub}</span>}
    </div>
  );
}

/** 마우스를 올리면 글자가 위로 굴러 같은 글자로 바뀐다(Phantom Labs 버튼 움직임). 두 번째 글자는 화면 낭독기가 읽지 않는다. */
function Roll({ children }: { children: string }) {
  return (
    <span className={c.roll}>
      <span>{children}</span>
      <span aria-hidden="true">{children}</span>
    </span>
  );
}

/** 같은 화면 안의 구역으로 부드럽게 이동한다(태그 버튼의 역할) */
function jumpTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/** 구역: 왼쪽 칸(선 그림 · 영어 제목 · 한글 이름 · 버튼) + 오른쪽 칸(한 줄 안내 · 내용) */
function Block({
  art,
  title,
  name,
  action,
  lead,
  label,
  id,
  children,
}: {
  art: keyof typeof ART;
  title: string;
  name: ReactNode;
  action?: ReactNode;
  lead?: ReactNode;
  label: string;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section className={c.blk} aria-label={label} id={id}>
      <div className={c.blkL}>
        <Art name={art} />
        <h2 className={c.ttl}>{title}</h2>
        <span className={c.blkName}>{name}</span>
        {action}
      </div>
      <div className={c.blkR}>
        {lead && <p className={c.lead}>{lead}</p>}
        {children}
      </div>
    </section>
  );
}

/** 제목 줄: (영어 작은 이름) · 제목 · 안내 · 바로 가기 + 말풍선 고양이 */
function Head({
  title,
  desc,
  bubble,
  eyebrow = true,
  children,
}: {
  title: string;
  desc: string;
  bubble: ReactNode;
  eyebrow?: boolean;
  children?: ReactNode;
}) {
  return (
    <section className={c.head} data-first={eyebrow ? undefined : ''}>
      <div className={c.headText}>
        <div>
          {eyebrow && <span className={c.monoLabel}>Haejwo Ops · Editorial Cream</span>}
          <h1>{title}</h1>
          <p>{desc}</p>
        </div>
        {children}
      </div>
      <div className={c.cat}>
        <span className={c.bubble}>{bubble}</span>
        <span className={c.catBg}>
          <OpsCat size={104} label="노트북 앞에서 체크리스트를 든 해줘 고양이" />
        </span>
      </div>
    </section>
  );
}

/** 팀 관리 화면 안 구역(공용 패널 n번째)으로 내려가는 바로 가기. 마지막 구역은 -1 */
function jump(index: number) {
  const panels = document.querySelectorAll(`.${c.teams} .panel`);
  panels[index < 0 ? panels.length + index : index]?.scrollIntoView({
    behavior: 'smooth',
    block: 'start',
  });
}

/* ───────── 틀 ───────── */

export function CreamShell({
  tabs,
  tab,
  onTab,
  accountName,
  signingOut,
  onSignOut,
  children,
}: {
  tabs: readonly (readonly [OpsTab, string])[];
  tab: OpsMenuTab;
  onTab: (tab: OpsMenuTab) => void;
  accountName: string;
  signingOut: boolean;
  onSignOut: () => void;
  children: ReactNode;
}) {
  const queryClient = useQueryClient();
  const usage = useOpsServiceUsage();
  const [refreshing, setRefreshing] = useState(false);
  const asOf = usage.data?.scope === 'service' ? formatOpsDateTime(usage.data.as_of) : '—';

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

  return (
    <div className={c.root}>
      <div className={c.frame}>
        <div className={c.wrap}>
          <header className={c.bar}>
            <a className={c.logo} href="/" aria-label="해줘 서비스 운영 홈">
              <span className={c.logoBox}>
                <OpsCat size={22} />
              </span>
              <span className={c.logoText}>Haejwo Ops</span>
            </a>
            <div role="tablist" aria-label="서비스 운영 메뉴" className={c.nav}>
              {tabs.map(([value, name]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={tab === value}
                  aria-controls={`ops-panel-${value}`}
                  onClick={() => onTab(value)}
                >
                  <Roll>{name}</Roll>
                </button>
              ))}
            </div>
            <div className={c.barRight}>
              <span
                className={c.asOf}
                role="img"
                aria-label={`기준 시각 ${asOf}`}
                data-tip={`기준 ${asOf}`}
              >
                <Glyph name="clock" size={18} />
              </span>
              <button
                type="button"
                className={c.btn}
                disabled={refreshing}
                onClick={() => void refresh()}
              >
                <Glyph name="refresh" />
                <Roll>{refreshing ? '새로고침 중…' : '새로고침'}</Roll>
              </button>
              {/* '테마'(12-16): 위 메뉴 줄에는 넣지 않고 기준 시각 옆 동그라미 아이콘(시안 5) */}
              <button
                type="button"
                className={c.themeBtn}
                aria-label="테마"
                aria-current={tab === 'theme' ? 'page' : undefined}
                data-tip="테마"
                onClick={() => onTab('theme')}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  aria-hidden="true"
                >
                  <path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.2-1.6-1.2-2.8 0-1 .8-1.6 1.8-1.6H17a4 4 0 0 0 4-4C21 6.5 17 3 12 3z" />
                  <circle cx="7.5" cy="11" r="1" />
                  <circle cx="10" cy="7" r="1" />
                  <circle cx="15" cy="7.5" r="1" />
                </svg>
              </button>
              <span className={c.vline} aria-hidden="true" />
              <span className={c.monoName}>{accountName}</span>
              <button type="button" className={c.linkBtn} disabled={signingOut} onClick={onSignOut}>
                <Roll>{signingOut ? '로그아웃 중…' : '로그아웃'}</Roll>
              </button>
            </div>
          </header>
          <main
            key={tab}
            id={`ops-panel-${tab}`}
            role="tabpanel"
            aria-label={`${tab === 'theme' ? '테마' : (tabs.find(([value]) => value === tab)?.[1] ?? '')} 화면`}
            className={c.main}
          >
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}

/* ───────── 개요 ───────── */

export function CreamOverview({ onNavigate }: { onNavigate: (tab: OpsTab) => void }) {
  const teams = useAllOpsTeams();
  const usage = useOpsServiceUsage();
  const { items } = teamListData(teams);
  const { activeCount, retiredCount, activeWithoutAdminCount, earliestPurgeAt } =
    summarizeTeams(items);
  const more = teams.hasNextPage ? '+' : '';
  const service = usage.data?.scope === 'service' ? usage.data : undefined;
  const physical = service?.physical;
  const measured = physical?.status === 'available';
  // 확인 필요: 관리자 0명인 활성 팀 먼저, 그다음 삭제 대기 팀(불러온 목록 기준)
  const checks = [
    ...items.filter((team) => team.status === 'active' && team.active_admin_count === 0),
    ...items.filter((team) => team.status === 'retired'),
  ];

  return (
    <>
      <Head
        eyebrow={false}
        title="서비스 운영 개요"
        desc="숫자는 들어올 때와 새로고침할 때만 바뀝니다."
        bubble={
          <>
            오늘도 차분하게 점검합니다. 숫자는 <strong>새로고침</strong>할 때만 바뀝니다.
          </>
        }
      >
        <nav aria-label="이 화면에서" className={c.tags}>
          {(
            [
              ['ops-cream-storage', '서비스 저장량 ↓'],
              ['ops-cream-teams', '팀 현황 ↓'],
              ['ops-cream-check', '확인 필요 ↓'],
            ] as const
          ).map(([id, text]) => (
            <button key={id} type="button" className={c.tag} onClick={() => jumpTo(id)}>
              <Roll>{text}</Roll>
            </button>
          ))}
        </nav>
      </Head>

      <div className={c.blocks} data-plain="">
        <Block
          art="storage"
          title="Storage"
          name="서비스 저장량"
          label="서비스 저장량"
          id="ops-cream-storage"
          action={
            <button type="button" className={c.btn} onClick={() => onNavigate('storage')}>
              <Roll>저장량 화면 →</Roll>
            </button>
          }
          lead="물리 용량과 논리 합계는 기준이 다릅니다. 세 값은 나란히 보되 더하지 않습니다."
        >
          <OpsQueryState query={usage}>
            <span />
          </OpsQueryState>
          <div className={c.mets}>
            <Met
              label="Physical · S3"
              sub={measured ? `측정 ${formatOpsDateTime(physical.as_of)}` : '측정 시각 없음'}
            >
              {measured ? <Bytes value={physical.bytes} /> : service ? '미확인' : '—'}
            </Met>
            <Met label="Logical" sub="개인별 사용량 합계">
              <Bytes value={service?.storage.used_bytes} />
            </Met>
            <Met label="Reserved" sub="업로드 예약 · 별도">
              <Bytes value={service?.storage.reserved_bytes} />
            </Met>
          </div>
        </Block>

        <Block
          art="teams"
          title="Teams"
          name="팀 현황"
          label="팀 현황"
          id="ops-cream-teams"
          action={
            <button type="button" className={c.btn} onClick={() => onNavigate('teams')}>
              <Roll>팀 관리 →</Roll>
            </button>
          }
          lead="팀은 100개씩 불러온 기준입니다. 관리자가 없는 팀부터 먼저 확인합니다."
        >
          <OpsQueryState query={teams}>
            <span />
          </OpsQueryState>
          <div className={c.mets}>
            <Met label="Active" sub="활성 팀">
              {activeCount}
              {more}
            </Met>
            <Met
              label="Pending delete"
              sub={
                earliestPurgeAt
                  ? `가장 빠른 삭제 ${earliestPurgeAt.slice(0, 10)}`
                  : '삭제 예정 없음'
              }
            >
              {retiredCount}
              {more}
            </Met>
            <Met label="No admin" sub="관리자 0명인 활성 팀" tone="inv" dot>
              {activeWithoutAdminCount}
              {more}
            </Met>
          </div>
        </Block>
      </div>

      <section className={c.check} aria-label="확인 필요" id="ops-cream-check">
        <div className={c.checkHead}>
          <h2>Check</h2>
          <span className={c.sub}>확인 필요 · 팀 관리에서 처리합니다</span>
          <button type="button" className={c.btnLine} onClick={() => onNavigate('teams')}>
            <Roll>팀 목록 전체</Roll>
          </button>
        </div>
        <div className={`${c.chk} ${c.chkHead}`} aria-hidden="true">
          <span>Type</span>
          <span>Team</span>
          <span>Detail</span>
          <span>Date (UTC)</span>
          <span>Action</span>
        </div>
        {checks.map((team) => {
          const noAdmin = team.status === 'active';
          return (
            <button
              key={team.id}
              type="button"
              className={c.chk}
              onClick={() => onNavigate('teams')}
            >
              <span className={c.monoText}>
                {noAdmin && <i className={c.dot} aria-hidden="true" />}
                {noAdmin ? 'No admin' : 'Pending delete'}
              </span>
              <span>{team.name}</span>
              <span className={c.mute}>
                {noAdmin
                  ? `${team.active_member_count}명 · 관리자 0명`
                  : '접근 차단됨 · 개인 자료는 남음'}
              </span>
              <span className={noAdmin ? `${c.monoText} ${c.mute}` : c.monoText}>
                {team.purge_due_at ? team.purge_due_at.slice(0, 10) : '—'}
              </span>
              <span className={c.monoText}>{noAdmin ? '지정 →' : '보기 →'}</span>
            </button>
          );
        })}
        {teams.isSuccess && checks.length === 0 && (
          <p className={c.okl}>
            <i className={c.mark} aria-hidden="true" />
            불러온 팀 중 확인이 필요한 팀이 없습니다.
          </p>
        )}
      </section>
    </>
  );
}

/* ───────── 팀 관리 ───────── */

/** 팀 관리는 공용 부품(OpsTeamManagement)을 그대로 쓰고, 구역 모양은 service-ops.module.css의
 *  [data-ops-color="6"] 묶음이 왼쪽 칸(선 그림 · 영어 제목) + 오른쪽 칸으로 바꾼다 */
/** 테마 페이지(12-16): 다른 화면과 같은 머리(제목 · 설명 · 고양이 말풍선) 아래에 테마 카드 목록 */
export function CreamTheme({ children }: { children: ReactNode }) {
  return (
    <>
      <Head
        title="테마"
        desc="운영 화면의 모양을 선택합니다. 고른 테마와 배치는 이 브라우저에만 저장됩니다."
        bubble={
          <>
            오른쪽 <strong>T</strong>로도 바로 바꿀 수 있습니다.
          </>
        }
      />
      <section className={c.themeBody}>{children}</section>
    </>
  );
}

export function CreamTeams() {
  return (
    <>
      <Head
        title="팀 관리"
        desc="팀을 등록하고, 상태를 확인하고, 소속을 바꿉니다. 모든 변경은 서버가 확인한 뒤에만 성공으로 표시됩니다."
        bubble={
          <>
            관리자가 <strong>0명</strong>인 팀이 있으면 먼저 지정하시기 바랍니다.
          </>
        }
      >
        <nav aria-label="이 화면에서" className={c.tags}>
          {(
            [
              [0, '팀 등록 ↓'],
              [1, '팀 목록 ↓'],
              [-1, '팀 소속 ↓'],
            ] as const
          ).map(([index, text]) => (
            <button key={text} type="button" className={c.tag} onClick={() => jump(index)}>
              <Roll>{text}</Roll>
            </button>
          ))}
        </nav>
      </Head>
      <div className={c.teams}>
        <OpsTeamManagement />
      </div>
    </>
  );
}

/* ───────── 개인 AI 사용량 ───────── */

type AiRequest = { userId: string; periodStart: string; periodEnd: string };

export function CreamAi() {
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
  const chooseMode = (next: 'email' | 'team') => {
    if (next === mode) return;
    setMode(next);
    setLookup(null);
    setPicked(null);
    setRequest(null);
    setValidationError('');
  };

  return (
    <>
      <Head
        title="개인 AI 사용량"
        desc="사용자 한 명을 정확히 골라, 기간(UTC) 안의 AI 사용량을 조회합니다. 팀별·전체 합계는 없습니다."
        bubble={
          <>
            대상이나 기간을 바꿔도 자동으로 조회하지 않습니다. <strong>새로고침</strong>을 눌러
            주시기 바랍니다.
          </>
        }
      />
      <div className={c.blocks}>
        <Block
          art="target"
          title="Target"
          name="조회 대상"
          label="조회 대상"
          lead="이메일로 정확히 찾거나, 팀에서 구성원을 선택합니다."
        >
          <div className={c.seg} role="tablist" aria-label="조회 대상 고르는 방법">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'email'}
              onClick={() => chooseMode('email')}
            >
              이메일로 정확히
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'team'}
              onClick={() => chooseMode('team')}
            >
              팀에서 구성원 선택
            </button>
          </div>
          <div className={c.form}>
            {mode === 'email' ? (
              <ExactEmailLookup
                label="이메일 · 전체 주소"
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
          <p className={c.okl} data-empty={targetId ? undefined : ''} role="status">
            <i className={c.mark} aria-hidden="true" />
            {targetId ? (
              <>
                조회 대상 · <code>{targetId}</code>
              </>
            ) : mode === 'email' && lookup && !lookup.user_id ? (
              '활성 가입 계정이 없습니다.'
            ) : (
              '조회 대상 없음'
            )}
            <span className={c.note}>같은 이메일 계정이 여럿이면 422</span>
          </p>
        </Block>

        <Block
          art="period"
          title="Period"
          name="기간 · UTC"
          label="기간 · UTC"
          action={
            <button type="button" className={c.btn} disabled={!targetId} onClick={refresh}>
              <Roll>새로고침</Roll>
            </button>
          }
          lead="1~31일, 최근 90일 안, 오늘 이전까지. 기본은 오늘−6일 ~ 오늘."
        >
          <div className={c.two}>
            <OpsDateInput
              label="Start · 시작일"
              min={earliest}
              max={today}
              value={period.start}
              rangeStart={period.start}
              rangeEnd={period.end}
              onChange={(start) => setPeriod((current) => ({ ...current, start }))}
            />
            <OpsDateInput
              label="End · 종료 경계 (그날 미포함)"
              min={earliest}
              max={today}
              value={period.end}
              rangeStart={period.start}
              rangeEnd={period.end}
              onChange={(end) => setPeriod((current) => ({ ...current, end }))}
            />
          </div>
          {validationError && (
            <p className={c.errl} role="alert">
              {validationError}
            </p>
          )}
        </Block>

        <Block
          art="usage"
          title="Usage"
          name="AI 사용량 결과"
          label="AI 사용량 결과"
          lead="확인 비용과 미확정 예약 비용은 기준이 달라 더하지 않습니다."
        >
          {request && (
            <OpsQueryState query={query}>
              <span />
            </OpsQueryState>
          )}
          <div className={c.mets} data-cols="4">
            <Met label="Input tokens" sub="입력 토큰">
              {value((data) => data.ai.confirmed_input_tokens.toLocaleString('ko-KR'))}
            </Met>
            <Met label="Output tokens" sub="출력 토큰">
              {value((data) => data.ai.confirmed_output_tokens.toLocaleString('ko-KR'))}
            </Met>
            <Met label="Confirmed" sub="확인 비용" tone="inv">
              $ {value((data) => usdMicros(data.ai.confirmed_cost_microusd).replace('USD ', ''))}
            </Met>
            <Met label="Reserved · 미확정" sub="더하지 않음" tone="dash">
              $ {value((data) => usdMicros(data.ai.reserved_cost_microusd).replace('USD ', ''))}
            </Met>
          </div>
          <dl className={c.facts}>
            <dt>User ID</dt>
            <dd>
              <code>{result?.user_id ?? '—'}</code>
            </dd>
            <dt>Range</dt>
            <dd>
              {result
                ? `${formatOpsDateTime(result.period_start)} ~ ${formatOpsDateTime(result.period_end)}`
                : '—'}
            </dd>
            <dt>As of</dt>
            <dd>{result ? formatOpsDateTime(result.as_of) : '—'}</dd>
            <dt>Unconfirmed</dt>
            <dd>
              {result
                ? `${result.ai.unknown_attempt_count.toLocaleString('ko-KR')}건 · 비용 확인 전`
                : '—'}
            </dd>
            <dt>Scope</dt>
            <dd>
              {result
                ? result.coverage === 'complete'
                  ? '완전 집계'
                  : '일부 시도 소유자를 확인할 수 없음'
                : '—'}
            </dd>
          </dl>
        </Block>
      </div>
    </>
  );
}

/* ───────── 저장량 ───────── */

type StorageScope = 'service' | 'user' | 'team';

export function CreamStorage() {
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

  const scopes: Array<[StorageScope, string]> = [
    ['service', '서비스 전체'],
    ['user', '개인'],
    ['team', '활성 팀'],
  ];

  return (
    <>
      <Head
        title="저장량"
        desc="서비스 전체, 정확히 조회한 개인, 활성 팀 기준으로 저장량을 봅니다. 단위는 B~TB로 자동 변환됩니다."
        bubble={
          <>
            물리 용량과 논리 합계는 <strong>더하지 않습니다</strong>. 기준이 다릅니다.
          </>
        }
      >
        <div className={c.tags}>
          <div className={c.seg} role="tablist" aria-label="저장량 범위">
            {scopes.map(([key, text]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={scope === key}
                onClick={() => setScope(key)}
              >
                {text}
              </button>
            ))}
          </div>
          <button type="button" className={c.btn} disabled={!canRefresh} onClick={refresh}>
            <Glyph name="refresh" />
            <Roll>저장량 새로고침</Roll>
          </button>
        </div>
      </Head>
      <div className={c.blocks}>
        <Block
          art="storage"
          title="Service"
          name="서비스 전체"
          label="서비스 전체"
          lead="세 값은 나란히 보되 서로 더하지 않습니다."
        >
          <OpsQueryState query={service}>
            <span />
          </OpsQueryState>
          <div className={c.mets}>
            <Met
              label="Physical · S3"
              sub={measured ? `측정 ${formatOpsDateTime(physical.as_of)}` : '측정 시각 없음'}
            >
              {measured ? <Bytes value={physical.bytes} /> : serviceData ? '미확인' : '—'}
            </Met>
            <Met label="Logical" sub="개인별 사용량 합계">
              <Bytes value={serviceData?.storage.used_bytes} />
            </Met>
            <Met label="Reserved" sub="업로드 예약 · 별도">
              <Bytes value={serviceData?.storage.reserved_bytes} />
            </Met>
          </div>
          <p className={c.okl}>
            <span className={c.pill} data-tone="dash">
              미확인
            </span>
            물리 측정이 안 되면 0 대신 이렇게 보여 주고, 측정 시각도 비워 둡니다.
          </p>
        </Block>

        <Block
          art="person"
          title="Person"
          name="정확 조회한 개인"
          label="정확 조회한 개인"
          lead="이메일 전체 주소로 한 사람을 찾습니다."
        >
          <div className={c.form}>
            <ExactEmailLookup
              label="이메일 · 전체 주소"
              onResolved={(found) => {
                setLookup(found);
                setScope('user');
              }}
              onInputChanged={() => setLookup(null)}
            />
          </div>
          {lookup && !lookup.user_id && (
            <p className={c.okl} role="status">
              활성 가입 계정이 없습니다.
            </p>
          )}
          {userRequest && (
            <OpsQueryState query={user}>
              <span />
            </OpsQueryState>
          )}
          <div className={c.mets} data-cols="2" data-low="">
            <Met
              label={
                <>
                  Logical
                  {lookup?.user_id && (
                    <>
                      {' '}
                      · <code>{lookup.user_id}</code>
                    </>
                  )}
                </>
              }
            >
              <Bytes value={userData?.storage.used_bytes} />
            </Met>
            <Met label="Reserved · 별도" tone="dash">
              <Bytes value={userData?.storage.reserved_bytes} />
            </Met>
          </div>
          {scope === 'user' && lookup?.user_id && lookup.user_id !== userRequest && (
            <p className={c.note}>[저장량 새로고침]을 누르면 이 사람의 저장량을 불러옵니다.</p>
          )}
        </Block>

        <Block art="teams" title="Team filter" name="팀 필터 저장량" label="팀 필터 저장량">
          <div className={c.leadRow}>
            <p className={c.lead}>두 묶음을 더한 팀 합계는 보여 주지 않습니다.</p>
            <label className={c.field}>
              <span className={c.monoLabel}>Team</span>
              <select
                className={c.fld}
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
          <div className={c.two}>
            {(
              [
                ['이 팀에만 속한 사람', '', teamData?.single_team],
                ['여러 팀에 속한 사람', '팀마다 겹쳐 셀 수 있음', teamData?.multi_team],
              ] as const
            ).map(([label, note, data]) => (
              <div key={label} className={c.group}>
                <div className={c.groupHead}>
                  <strong>{label}</strong>
                  {note && <span className={c.note}>{note}</span>}
                </div>
                <div className={c.mets} data-cols="2" data-low="">
                  <Met label="Logical" size="s">
                    <Bytes value={data?.used_bytes} />
                  </Met>
                  <Met label="Reserved" size="s" tone="dash">
                    <Bytes value={data?.reserved_bytes} />
                  </Met>
                </div>
              </div>
            ))}
          </div>
          <p className={c.note}>
            팀 필터는 현재 팀 소속으로 분류한 개인 사용량이며 파일 소유권·업무 귀속을 뜻하지
            않습니다.
            {teamData && ` · 기준 ${formatOpsDateTime(teamData.as_of)}`}
          </p>
          {teams.hasNextPage && (
            <button
              type="button"
              className={c.btnLine}
              disabled={teams.isFetchingNextPage}
              onClick={() => void teams.fetchNextPage()}
            >
              {teams.isFetchingNextPage ? '팀 목록 불러오는 중…' : '팀 목록 더 불러오기'}
            </button>
          )}
        </Block>
      </div>
    </>
  );
}

/* ───────── 고객 문의 ───────── */

const STATUS_EN = { open: 'Received', answered: 'Answered' } as const;

function CreamTicketDetail({ ticketId }: { ticketId: string }) {
  const detail = useApi('getOpsSupportTicket', { path: { ticket_id: ticketId } });
  const [body, setBody] = useState('');
  const requestKey = useRef<string | null>(null);
  const reply = useAction();
  const ticket = detail.data;
  return (
    <OpsQueryState query={detail}>
      {ticket && (
        <>
          <div className={c.detailHead}>
            <span className={c.pill} data-tone={ticket.status === 'open' ? 'inv' : undefined}>
              {STATUS_EN[ticket.status]}
            </span>
            <span>{ticket.type}</span>
            <span className={`${c.monoText} ${c.mute}`}>
              {ticket.status === 'open' ? '접수됨' : '답변 완료'}
            </span>
          </div>
          <div className={c.ticketBody}>{ticket.body}</div>
          {isTeamCreationTicket(ticket) && ticket.status === 'open' && (
            <TeamCreationRequest
              ticketId={ticketId}
              classes={{ primary: c.btn, secondary: c.btn }}
              onDraft={(text) => {
                requestKey.current = null;
                setBody(text);
              }}
            />
          )}

          {ticket.status === 'open' && (
            <form
              className={c.replyForm}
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
                }, '답변을 저장했습니다. 이메일 상태는 아래에서 확인합니다.');
              }}
            >
              <label className={c.field}>
                <span className={c.monoLabel}>Reply · 운영팀 답변</span>
                <textarea
                  className={c.fld}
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
              <div className={c.replyFoot}>
                <p className={c.okl} data-empty={reply.notice ? undefined : ''} role="status">
                  <i className={c.mark} aria-hidden="true" />
                  {reply.notice || '답변은 한 번만 저장됩니다. 등록 중에는 버튼이 잠깁니다.'}
                </p>
                <button type="submit" className={c.btn} disabled={reply.busy || !body.trim()}>
                  <Roll>{reply.busy ? '저장 중…' : '답변 등록'}</Roll>
                </button>
              </div>
              <OpsError error={reply.error} />
            </form>
          )}

          <div className={c.emailRow}>
            <span className={c.monoLabel}>Email</span>
            {ticket.replies.length ? (
              ticket.replies.map((item) => (
                <span key={item.id} className={c.pill} data-tone="inv" title={item.body}>
                  {deliveryLabels[item.delivery_status].replace('이메일 ', '')}
                </span>
              ))
            ) : (
              <span className={c.note}>아직 등록된 답변이 없습니다.</span>
            )}
          </div>
        </>
      )}
    </OpsQueryState>
  );
}

export function CreamSupport() {
  const tickets = usePagedApi('listOpsSupportTickets');
  const [selected, setSelected] = useState('');
  const [kind, setKind] = useState<TicketKind>('all');
  const items = filterTickets(tickets.data?.items ?? [], kind);
  useEffect(() => {
    if (!selected && items.length) setSelected(items[0].id);
  }, [items, selected]);
  const count = `${items.length}${tickets.hasNextPage ? '+' : ''}건`;

  return (
    <>
      <Head
        title="고객 문의"
        desc={
          '접수된 문의를 보고, "접수됨" 문의에 답변을 등록합니다. 팀 생성 신청은 작성자 확인 → 팀 등록 → 결과 답변 순서로 처리합니다.'
        }
        bubble={
          <>
            답변은 <strong>한 번만</strong> 저장됩니다. 등록 중에는 버튼이 잠깁니다.
          </>
        }
      />
      <div className={c.blocks}>
        <Block
          art="inbox"
          title="Inbox"
          name={`문의 목록 · ${count}`}
          label={`문의 목록 · ${count}`}
          action={
            tickets.hasNextPage ? (
              <button
                type="button"
                className={c.btn}
                disabled={tickets.isFetchingNextPage}
                onClick={() => void tickets.fetchNextPage()}
              >
                {tickets.isFetchingNextPage ? '불러오는 중…' : '더 보기'}
              </button>
            ) : undefined
          }
        >
          <div className={c.seg} role="tablist" aria-label="문의 종류">
            <button
              type="button"
              role="tab"
              aria-selected={kind === 'all'}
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
              onClick={() => {
                setKind('team_creation');
                setSelected('');
              }}
            >
              {TEAM_CREATION_TYPE}
            </button>
          </div>
          <OpsQueryState query={tickets}>
            <div>
              <div className={`${c.chk} ${c.chkHead}`} data-cols="ticket" aria-hidden="true">
                <span>Status</span>
                <span>Type</span>
                <span>Preview</span>
              </div>
              {items.map((ticket) => (
                <button
                  key={ticket.id}
                  type="button"
                  className={c.chk}
                  data-cols="ticket"
                  aria-pressed={selected === ticket.id}
                  onClick={() => setSelected(ticket.id)}
                >
                  <span>
                    <span
                      className={c.pill}
                      data-tone={ticket.status === 'open' ? 'inv' : undefined}
                    >
                      {STATUS_EN[ticket.status]}
                    </span>
                  </span>
                  <span>{ticket.type}</span>
                  <span className={`${c.mute} ${c.ellipsis}`}>{ticket.body}</span>
                </button>
              ))}
            </div>
            {items.length === 0 && (
              <p className={c.okl}>
                <OpsCat size={34} />
                <span>
                  <strong>문의가 없을 때</strong> · &quot;접수된 문의가 없습니다.&quot;
                </span>
              </p>
            )}
          </OpsQueryState>
        </Block>

        <Block art="detail" title="Detail" name="문의 상세 · 답변" label="문의 상세 · 답변">
          {selected ? (
            <CreamTicketDetail key={selected} ticketId={selected} />
          ) : (
            <p className={c.note}>목록에서 문의를 고르면 내용과 답변이 여기에 표시됩니다.</p>
          )}
        </Block>
      </div>
    </>
  );
}
