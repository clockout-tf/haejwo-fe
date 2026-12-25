'use client';
import './connections.css';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useLayoutEffect, useState } from 'react';
import { GoogleOAuthCancellationNotice, useSession } from '@/features/auth';
import { Documents, PcAgent } from '@/features/document';
import { Lifecycle, PersonalBackup } from '@/features/lifecycle';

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
import { pageOptions, useApi } from '@/shared/api/hooks';
import { Panel, QueryState } from '@/shared/ui';
import { SubBanner } from '@/shared/ui/SubBanner';
import './connections.css';
import { MemberSessionGate } from '../member-session-gate';

const tasks = ['백업 복원', '자료 삭제', '회원 탈퇴'] as const;
function RetentionSettings() {
  const [task, setTask] = useState<(typeof tasks)[number]>('백업 복원');
  return (
    <div className="connection-settings retention-settings">
      <fieldset className="retention-options" aria-label="자료 및 계정 관리">
        {tasks.map((label) => (
          <button
            className="quiet"
            type="button"
            key={label}
            aria-pressed={task === label}
            onClick={() => setTask(label)}
          >
            {label}
          </button>
        ))}
      </fieldset>
      <div hidden={task !== '백업 복원'}>
        <PersonalBackup />
      </div>
      {task !== '백업 복원' && <Lifecycle key={task} withdrawalOnly={task === '회원 탈퇴'} />}
      {task === '자료 삭제' && (
        <details className="settings-disclosure">
          <summary>기본 삭제 범위 설정</summary>
          <AccountSettings section="retention" />
        </details>
      )}
    </div>
  );
}
function MyPage() {
  const user = useSession();
  const settings = useApi('getSettings');
  const [active, setActive] = useState<MyPageSection>(() => {
    if (typeof window === 'undefined') return 'profile';
    const q = new URLSearchParams(window.location.search);
    if ((q.has('code') || q.has('error')) && q.has('state')) return 'connections';
    return resolveMyPageSection(q.get('section'));
  });
  useEffect(() => {
    const restoreSection = () =>
      setActive(resolveMyPageSection(new URLSearchParams(window.location.search).get('section')));
    window.addEventListener('popstate', restoreSection);
    return () => window.removeEventListener('popstate', restoreSection);
  }, []);
  const client = useQueryClient();
  useLayoutEffect(() => {
    if (active === 'connections' && user?.id) {
      void client.prefetchInfiniteQuery(pageOptions('listIntegrations'));
    }
  }, [active, client, user?.id]);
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
    url.hash = '';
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
          <p className="hz-pdesc">내 정보와 다음 업무에 적용할 기본 설정을 관리해요.</p>
        </div>
      </div>
      <GoogleOAuthCancellationNotice screen="mypage" />
      <PcAgent />
      <SubBanner
        tone="sky"
        lead={user?.display_name.slice(0, 1) || '해'}
        title={user?.display_name || '내 정보'}
        text={`${user?.timezone || 'Asia/Seoul'} 시간대 · ${user?.email ?? ''}`}
        mascot="cat-hello"
      />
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
        <div className="settings-content" data-section={active}>
          <div className="settings-section-heading">
            <h2>{current?.label}</h2>
            {current?.description && <p className="muted">{current.description}</p>}
          </div>
          {active === 'profile' && (
            <>
              <NicknameSettings />
              <AccountSettings section="account" />
              <AccountSettings section="notifications" />
              <div className="row profile-theme-actions">
                <a href="/?guide=1">업무 가이드 다시 보기</a>
              </div>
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
          {active === 'report' && (
            <>
              <AccountSettings section="report" />
              <PersonalTemplates />
              <QueryState query={settings}>
                {settings.data && user && (
                  <div id="report-schedules" className="personal-templates-anchor">
                    <Schedules
                      defaults={settings.data.defaults}
                      timezone={settings.data.timezone}
                    />
                  </div>
                )}
              </QueryState>
            </>
          )}
          {active === 'retention' && <RetentionSettings />}
          {active === 'connections' && (
            <div className="connection-settings">
              <Integrations />
              <Documents
                onReport={(id) =>
                  window.location.assign(`/?panel=report&id=${encodeURIComponent(id)}&stage=draft`)
                }
              />
            </div>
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
