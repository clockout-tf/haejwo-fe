'use client';
import { useEffect, useState } from 'react';
import { SessionGate, useSession } from '@/features/auth';
import { Documents, PcAgent } from '@/features/document';
import { Lifecycle } from '@/features/lifecycle';
import { Absences, AccountSettings, Confirmations, Integrations } from '@/features/settings';
import { Schedules } from '@/features/workflow';
import { useApi } from '@/shared/api/hooks';
import { ThemeSwitcher } from '@/shared/theme/ThemeProvider';
import { Panel, QueryState } from '@/shared/ui';

const sections = [
  { id: 'account', label: '계정 및 연동', description: '프로필과 Google 연결' },
  { id: 'sources', label: '자료 입력', description: 'Drive 및 PC 폴더' },
  { id: 'report', label: '보고서 및 정기 일정', description: '양식·검토자·수신자' },
  { id: 'notifications', label: '음성 및 알림', description: '알림 설정과 확인 기록' },
  { id: 'channels', label: '외부 알림 연동', description: 'Slack · Discord' },
  { id: 'retention', label: '부재·데이터 관리', description: '보존·백업·탈퇴' },
  { id: 'appearance', label: '화면 및 도움말', description: '테마와 사용 가이드' },
] as const;
type Section = (typeof sections)[number]['id'];
function isSection(value: string | null): value is Section {
  return sections.some((s) => s.id === value);
}
function MyPage() {
  const user = useSession();
  const settings = useApi('getSettings');
  const [active, setActive] = useState<Section>('account');
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const section = q.get('section');
    if (q.has('code') && q.has('state')) setActive('channels');
    else if (isSection(section)) setActive(section);
  }, []);
  function select(section: Section) {
    setActive(section);
    const url = new URL(window.location.href);
    url.searchParams.set('section', section);
    window.history.replaceState(null, '', url);
  }
  const current = sections.find((s) => s.id === active);
  return (
    <main className="workspace">
      <div className="workspace-heading">
        <div>
          <p className="eyebrow">내 설정</p>
          <h1>마이페이지</h1>
          <p className="muted">다음 업무에 적용할 기본값과 연결을 관리합니다.</p>
        </div>
      </div>
      <PcAgent />
      <div className="settings-layout">
        <aside className="settings-nav" aria-label="마이페이지 메뉴">
          <div className="settings-profile">
            <span className="account-avatar" aria-hidden="true">
              {user?.display_name.slice(0, 1) || '해'}
            </span>
            <div>
              <strong>{user?.display_name}</strong>
              <small>{user?.email}</small>
            </div>
          </div>
          {sections.map((s) => (
            <button
              type="submit"
              key={s.id}
              className={active === s.id ? 'settings-link selected' : 'settings-link'}
              aria-current={active === s.id ? 'page' : undefined}
              onClick={() => select(s.id)}
            >
              {s.label}
            </button>
          ))}
        </aside>
        <div className="settings-content">
          <div className="settings-section-heading">
            <h2>{current?.label}</h2>
            <p className="muted">{current?.description}</p>
          </div>
          {active === 'account' && (
            <>
              <Panel title="내 계정">
                <p>
                  <strong>{user?.display_name}</strong>
                </p>
                <p className="muted">{user?.email}</p>
              </Panel>
              <AccountSettings section="account" />
              <Integrations section="account" />
            </>
          )}
          {active === 'sources' && (
            <>
              <Integrations section="sources" />
              <Documents />
            </>
          )}
          {active === 'report' && (
            <>
              <AccountSettings section="report" />
              <QueryState query={settings}>
                {settings.data && user && (
                  <Schedules defaults={settings.data.defaults} timezone={settings.data.timezone} />
                )}
              </QueryState>
            </>
          )}
          {active === 'notifications' && (
            <>
              <AccountSettings section="notifications" />
              <Confirmations />
            </>
          )}
          {active === 'channels' && <Integrations section="channels" />}
          {active === 'retention' && (
            <>
              <Absences />
              <AccountSettings section="retention" />
              <Lifecycle />
            </>
          )}
          {active === 'appearance' && (
            <Panel title="화면 테마 및 도움말">
              <ThemeSwitcher />
              <p className="muted">
                테마는 화면 표현만 바꾸며 업무 데이터에는 영향을 주지 않습니다.
              </p>
              <a className="button secondary" href="/guide">
                사용 가이드 다시 보기 →
              </a>
            </Panel>
          )}
        </div>
      </div>
    </main>
  );
}
export default function Page() {
  return (
    <SessionGate>
      <MyPage />
    </SessionGate>
  );
}
