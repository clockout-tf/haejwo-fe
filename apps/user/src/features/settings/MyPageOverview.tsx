'use client';

import type { ReactNode } from 'react';
import { useSession } from '@/features/auth';
import { useApi } from '@/shared/api/hooks';
import type { MyPageSection } from './my-page-sections';

const modeLabels = { recording: '녹음', automatic: '자동 수집', direct: '직접 입력' } as const;

type Go = (section: MyPageSection, task?: string) => void;

function Icon({ d }: { d: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}
const icons = {
  sliders: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14zM6.5 17A2.5 2.5 0 0 0 4 19.5',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  swap: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  user: 'M20 21a8 8 0 0 0-16 0M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  doc: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M9 15l2 2 4-4',
  inbox: 'M22 12h-6l-2 3h-4l-2-3H2M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z',
};

function Item({
  icon,
  children,
  onClick,
  href,
  danger,
}: {
  icon: keyof typeof icons;
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
}) {
  const body = (
    <>
      <Icon d={icons[icon]} />
      <span>{children}</span>
      <i aria-hidden="true">›</i>
    </>
  );
  const className = danger ? 'hz-my-item is-danger' : 'hz-my-item';
  return href ? (
    <a className={className} href={href}>
      {body}
    </a>
  ) : (
    <button type="button" className={className} onClick={onClick}>
      {body}
    </button>
  );
}

/**
 * 요약의 '기본 양식' 값. 양식 목록(대시보드)을 받은 뒤에만 '사용할 수 없는 양식'으로 판단한다.
 * listedTitle: 목록을 받았으면 찾은 제목(없으면 null), 아직 못 받았으면 undefined.
 */
export function defaultTemplateLabel(
  templateId: string | null | undefined,
  listedTitle: string | null | undefined,
  listFailed: boolean,
) {
  if (!templateId) return '미지정';
  if (listedTitle !== undefined) return listedTitle ?? '사용할 수 없는 양식';
  return listFailed ? '확인 못 함' : '불러오는 중';
}

/**
 * 시안 1(바이올렛) 마이페이지 첫 화면: 프로필 · 세 묶음 바로 가기 · 내 기본 설정 요약.
 * 요약은 서버 설정(getSettings)과 대시보드 양식 목록으로만 만든다. 검토자 이름은 서버가 주지 않아 지정 여부만 보여 준다.
 */
export function MyPageOverview({ onOpen }: { onOpen: Go }) {
  const user = useSession();
  const settings = useApi('getSettings');
  const dashboard = useApi('getDashboard');
  const timezone = settings.data?.timezone || user?.timezone || 'Asia/Seoul';
  const zoneLabel = timezone === 'Asia/Seoul' ? '서울' : timezone;
  const defaults = settings.data?.defaults;
  const template = dashboard.data?.templates.find((item) => item.id === defaults?.template_id);
  const templateLabel = defaultTemplateLabel(
    defaults?.template_id,
    dashboard.data ? (template?.title ?? null) : undefined,
    !!dashboard.error,
  );
  const chips: [string, string][] = defaults
    ? [
        ['기본 양식', templateLabel],
        ['자료 수집', defaults.input_modes.map((mode) => modeLabels[mode]).join('·') || '미지정'],
        [
          '자료 출처',
          defaults.input_source_ids.length ? `${defaults.input_source_ids.length}곳` : '미등록',
        ],
        ['검토자', defaults.reviewer_id ? '지정됨' : '미지정'],
        ['수신자', `${defaults.recipients.length}명`],
        ['시간대', zoneLabel],
      ]
    : [];
  return (
    <div className="hz-my">
      <section className="hz-my-profile" aria-label="내 정보">
        <span className="hz-my-avatar" aria-hidden="true">
          {user?.display_name.slice(0, 1) || '해'}
        </span>
        <div>
          <strong>{user?.display_name}</strong>
          <small>{zoneLabel} 시간대</small>
        </div>
      </section>
      <div className="hz-my-grid">
        <section className="hz-my-card" aria-labelledby="hz-my-space">
          <h2 id="hz-my-space">내 공간</h2>
          <Item icon="sliders" onClick={() => onOpen('profile')}>
            내 기본 설정
          </Item>
          <Item icon="book" href="/?guide=1">
            업무 가이드 다시 보기
          </Item>
          <Item icon="link" onClick={() => onOpen('connections')}>
            연결과 자료
          </Item>
        </section>
        <section className="hz-my-card" aria-labelledby="hz-my-data">
          <h2 id="hz-my-data">자료 및 계정 관리</h2>
          <Item icon="sliders" onClick={() => onOpen('retention', 'deletion-default')}>
            기본 삭제 범위 설정
          </Item>
          <Item icon="swap" onClick={() => onOpen('retention', 'backup')}>
            백업 복원
          </Item>
          <Item icon="folder" onClick={() => onOpen('retention', 'delete')}>
            자료 삭제
          </Item>
          <Item icon="user" danger onClick={() => onOpen('retention', 'withdraw')}>
            회원 탈퇴
          </Item>
        </section>
        <section className="hz-my-card" aria-labelledby="hz-my-policy">
          <h2 id="hz-my-policy">정책 및 문의</h2>
          <Item icon="book" href="/terms">
            서비스 이용약관
          </Item>
          <Item icon="doc" href="/privacy">
            개인정보처리방침
          </Item>
          <Item icon="inbox" href="/support">
            고객 문의
          </Item>
        </section>
      </div>
      <section className="hz-my-defaults" aria-labelledby="hz-my-defaults">
        <div className="hz-my-dh">
          <h2 id="hz-my-defaults">내 기본 설정</h2>
          <button type="button" className="hz-my-change" onClick={() => onOpen('report')}>
            바꾸기
          </button>
        </div>
        {settings.error ? (
          <p className="hz-my-muted" role="alert">
            설정을 불러오지 못했어요.
          </p>
        ) : chips.length ? (
          <>
            <ul className="hz-my-chips">
              {chips.map(([name, value]) => (
                <li key={name}>
                  {name} <b>{value}</b>
                </li>
              ))}
            </ul>
            {defaults?.template_id && !dashboard.data && dashboard.error && (
              <p className="hz-my-muted hz-my-retry" role="alert">
                양식 목록을 불러오지 못해 기본 양식을 확인하지 못했어요.{' '}
                <button
                  type="button"
                  className="hz-my-change"
                  onClick={() => void dashboard.refetch()}
                  disabled={dashboard.isFetching}
                >
                  {dashboard.isFetching ? '불러오는 중…' : '다시 불러오기'}
                </button>
              </p>
            )}
          </>
        ) : (
          <p className="hz-my-muted" role="status">
            설정을 불러오고 있어요.
          </p>
        )}
      </section>
    </div>
  );
}
