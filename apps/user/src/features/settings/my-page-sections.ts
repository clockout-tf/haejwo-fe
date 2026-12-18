export const myPageSections = [
  { id: 'profile', label: '내 프로필', description: '표시 이름과 계정 정보' },
  { id: 'report', label: '보고서 기본값', description: '양식·검토자·수신자·일정' },
  { id: 'environment', label: '개인 환경', description: '시간대·알림·화면·부재' },
  { id: 'connections', label: '연결과 자료', description: 'Google·자료 입력·보존 관리' },
] as const;

export type MyPageSection = (typeof myPageSections)[number]['id'];

const sectionAliases: Record<string, MyPageSection> = {
  account: 'profile',
  sources: 'connections',
  channels: 'connections',
  notifications: 'environment',
  appearance: 'environment',
  retention: 'connections',
};

export function resolveMyPageSection(value: string | null): MyPageSection {
  const section = myPageSections.find((item) => item.id === value);
  if (section) return section.id;
  if (value !== null && Object.hasOwn(sectionAliases, value)) return sectionAliases[value];
  return 'profile';
}
