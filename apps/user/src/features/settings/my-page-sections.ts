export const myPageSections = [
  { id: 'profile', label: '개인 설정', description: '프로필·시간대·알림' },
  { id: 'report', label: '보고서 기본값', description: '양식·검토자·수신자·일정' },
  { id: 'appearance', label: '화면과 마스코트', description: '테마와 화면 표시 설정' },
  { id: 'connections', label: '연결과 자료', description: 'Google·자료 입력·보존 관리' },
] as const;

export type MyPageSection = (typeof myPageSections)[number]['id'];

const sectionAliases: Record<string, MyPageSection> = {
  account: 'profile',
  sources: 'connections',
  channels: 'connections',
  notifications: 'profile',
  environment: 'profile',
  retention: 'connections',
};

export function resolveMyPageSection(value: string | null): MyPageSection {
  const section = myPageSections.find((item) => item.id === value);
  if (section) return section.id;
  if (value !== null && Object.hasOwn(sectionAliases, value)) return sectionAliases[value];
  return 'profile';
}
