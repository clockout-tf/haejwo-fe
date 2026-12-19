'use client';
import './connections.css';
import { useEffect, useState } from 'react';
import { GoogleOAuthCancellationNotice, useSession } from '@/features/auth';
import { Documents, PcAgent } from '@/features/document';
import { Lifecycle } from '@/features/lifecycle';
import { Preferences, ThemePicker } from '@/features/personalization';

import {
  AccountSettings,
  Integrations,
  type MyPageSection,
  myPageSections,
  resolveMyPageSection,
} from '@/features/settings';
import { NicknameSettings } from '@/features/settings/NicknameSettings';
import { PersonalTemplates } from '@/features/settings/PersonalTemplates';
import { Schedules } from '@/features/workflow';
import { useApi } from '@/shared/api/hooks';
import { Panel, QueryState } from '@/shared/ui';
import { MemberSessionGate } from '../member-session-gate';

function MyPage() {
  const user = useSession();
  const settings = useApi('getSettings');
  const [active, setActive] = useState<MyPageSection>('profile');
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.has('code') && q.has('state')) setActive('connections');
    else setActive(resolveMyPageSection(q.get('section')));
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
  function select(section: MyPageSection) {
    setActive(section);
    const url = new URL(window.location.href);
    url.searchParams.set('section', section);
    window.history.replaceState(null, '', url);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
  const current = myPageSections.find((s) => s.id === active);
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
          {myPageSections.map((s) => (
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
              <AccountSettings section="account" />
              <AccountSettings section="notifications" />
              <a href="/?guide=1">업무 가이드 다시 보기</a>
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
          {active === 'appearance' && user && (
            <Panel title="화면 설정">
              <div className="row">
                <ThemePicker userId={user.id} />
                <Preferences userId={user.id} />
              </div>
            </Panel>
          )}
          {active === 'connections' && (
            <>
              <div className="connection-settings">
                <Integrations />
              </div>
              <Documents
                onReport={(id) =>
                  window.location.assign(`/?panel=report&id=${encodeURIComponent(id)}&stage=draft`)
                }
              />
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
