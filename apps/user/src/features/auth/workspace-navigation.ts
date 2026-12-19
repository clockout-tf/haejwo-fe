export type WorkspaceDestination =
  | 'desk'
  | 'active'
  | 'checklist'
  | 'review'
  | 'history'
  | 'library'
  | 'absences'
  | 'mypage'
  | 'admin';

type WorkspaceLink = {
  id: WorkspaceDestination;
  label: string;
  icon: string;
  href: string;
};

export type WorkspaceNavigationEntry =
  | { kind: 'group'; title: string; links: WorkspaceLink[] }
  | { kind: 'link'; link: WorkspaceLink };

const destinations = {
  desk: { id: 'desk', label: '업무 데스크', icon: 'PanelsTopLeft', href: '/' },
  active: { id: 'active', label: '진행 중인 업무', icon: 'Clock3', href: '/?view=active' },
  checklist: {
    id: 'checklist',
    label: '내 체크리스트',
    icon: 'ListChecks',
    href: '/?view=checklist',
  },
  review: {
    id: 'review',
    label: '검토 대기함',
    icon: 'ClipboardCheck',
    href: '/review',
  },
  history: { id: 'history', label: '업무 이력', icon: 'History', href: '/?view=history' },
  library: {
    id: 'library',
    label: '받은 보고서·증빙',
    icon: 'MailOpen',
    href: '/?view=library',
  },
  absences: { id: 'absences', label: '휴가 관리', icon: 'CalendarClock', href: '/?view=absences' },
  mypage: {
    id: 'mypage',
    label: '마이페이지',
    icon: 'UserRound',
    href: '/mypage?section=profile',
  },
  admin: { id: 'admin', label: '팀 관리자', icon: 'Settings2', href: '/admin' },
} satisfies Record<WorkspaceDestination, WorkspaceLink>;

export function getWorkspaceNavigation(
  includeAdmin: boolean,
  hasActiveRun = false,
): WorkspaceNavigationEntry[] {
  const entries: WorkspaceNavigationEntry[] = [
    {
      kind: 'group',
      title: '업무',
      links: [
        destinations.desk,
        ...(hasActiveRun ? [destinations.active] : []),
        destinations.checklist,
        destinations.review,
        destinations.history,
        destinations.library,
        destinations.absences,
      ],
    },
    { kind: 'link', link: destinations.mypage },
  ];

  return includeAdmin ? [...entries, { kind: 'link', link: destinations.admin }] : entries;
}
