'use client';
import { useEffect, useState } from 'react';
import { GoogleOAuthCancellationNotice, useSession } from '@/features/auth';
import { Documents, PcAgent } from '@/features/document';
import { Lifecycle } from '@/features/lifecycle';
import { Preferences } from '@/features/personalization';
import { ReminderSoundSettings } from '@/features/reminder';
import { Absences, AccountSettings, Confirmations, Integrations } from '@/features/settings';
import { NicknameSettings } from '@/features/settings/NicknameSettings';
import { PersonalTemplates } from '@/features/settings/PersonalTemplates';
import { Schedules } from '@/features/workflow';
import { useApi } from '@/shared/api/hooks';
import { Panel, QueryState } from '@/shared/ui';
import { MemberSessionGate } from '../member-session-gate';

const sections = [
  { id: 'profile', label: '내 프로필', description: '표시 이름과 계정 정보' },
  { id: 'report', label: '보고서 기본값', description: '양식·검토자·수신자·일정' },
  { id: 'environment', label: '개인 환경', description: '시간대·알림·화면·부재' },
  { id: 'connections', label: '연결과 자료', description: 'Google·자료 입력·보존 관리' },
] as const;
type Section = (typeof sections)[number]['id'];
const sectionAliases: Record<string, Section> = {
  account: 'profile',
  sources: 'connections',
  channels: 'connections',
  notifications: 'environment',
  appearance: 'environment',
  retention: 'connections',
};
function resolveSection(value: string | null): Section {
  if (sections.some((section) => section.id === value)) return value as Section;
  return (value && sectionAliases[value]) || 'profile';
}
function MyPage() {
  const user = useSession();
  const settings = useApi('getSettings');
  const [active, setActive] = useState<Section>('profile');
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.has('code') && q.has('state')) setActive('connections');
    else setActive(resolveSection(q.get('section')));
  }, []);
  useEffect(() => {
    if (active !== 'report') return;
    const params = new URLSearchParams(window.location.search);
    if (window.location.hash !== '#personal-templates' && params.get('focus') !== 'templates')
      return;
    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById('personal-templates')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [active]);
  function select(section: Section) {
    setActive(section);
    const url = new URL(window.location.href);
    url.searchParams.set('section', section);
    window.history.replaceState(null, '', url);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
  const current = sections.find((s) => s.id === active);
  return (
    <main className="workspace mypage-workspace">
      <div className="workspace-heading">
        <div>
          <p className="eyebrow">내 공간</p>
          <h1>마이페이지</h1>
          <p className="muted">내 프로필과 다음 업무에 적용할 설정을 관리합니다.</p>
        </div>
      </div>
      <GoogleOAuthCancellationNotice screen="mypage" />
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
          {active === 'profile' && (
            <>
              <Panel title="내 프로필">
                <p>
                  <strong>{user?.display_name}</strong>
                </p>
                <p className="muted">{user?.email}</p>
              </Panel>
              <NicknameSettings />
            </>
          )}
          {active === 'report' && (
            <>
              <AccountSettings section="report" />
              <PersonalTemplates />
              <QueryState query={settings}>
                {settings.data && user && (
                  <Schedules defaults={settings.data.defaults} timezone={settings.data.timezone} />
                )}
              </QueryState>
            </>
          )}
          {active === 'environment' && (
            <>
              <AccountSettings section="account" />
              <Panel title="알림음 사용">
                <ReminderSoundSettings />
              </Panel>
              <AccountSettings section="notifications" />
              <Panel title="화면과 마스코트">{user && <Preferences userId={user.id} />}</Panel>
              <details className="settings-disclosure">
                <summary>확인 기록과 부재 기간</summary>
                <Confirmations />
                <Absences />
              </details>
            </>
          )}
          {active === 'connections' && (
            <>
              <Integrations />
              <Documents />
              <details className="settings-disclosure">
                <summary>보존·백업·데이터 삭제 및 탈퇴</summary>
                <AccountSettings section="retention" />
                <Lifecycle />
              </details>
              <Panel title="정책 및 문의">
                <nav aria-label="정책 및 문의">
                  <a href="/privacy">개인정보처리방침</a>
                  {' · '}
                  <a href="/terms">서비스 이용약관</a>
                  {' · '}
                  <a href="/support">고객 문의</a>
                </nav>
              </Panel>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
export default function Page() {
  return (
    <MemberSessionGate>
      <MyPage />
    </MemberSessionGate>
  );
}
