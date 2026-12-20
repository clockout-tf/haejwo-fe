export const myPageSections = [
  { id: 'profile', label: '개인 설정', description: null },
  {
    id: 'report',
    label: '보고서 기본값',
    description: '새 업무에 적용되며 업무별로 변경할 수 있습니다.',
  },
  {
    id: 'connections',
    label: '연결과 자료',
    description: 'Google 연동, 자료 수집 위치와 알림 채널을 관리합니다.',
  },
  {
    id: 'retention',
    label: '백업·삭제·탈퇴',
    description: '백업을 복원하거나 자료 삭제와 회원 탈퇴의 영향을 확인합니다.',
  },
] as const;

export type MyPageSection = (typeof myPageSections)[number]['id'];

const sectionAliases: Record<string, MyPageSection> = {
  account: 'profile',
  appearance: 'profile',
  sources: 'connections',
  channels: 'connections',
  notifications: 'profile',
  environment: 'profile',
};

export function resolveMyPageSection(value: string | null): MyPageSection {
  const section = myPageSections.find((item) => item.id === value);
  if (section) return section.id;
  if (value !== null && Object.hasOwn(sectionAliases, value)) return sectionAliases[value];
  return 'profile';
}
