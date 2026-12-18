export type ClassificationChangeMode = 'owner_confirmation' | 'independent_review' | 'unavailable';

export type ClassificationChangePresentation = {
  title: string;
  description: string;
  actionLabel: string;
  canSubmit: boolean;
};

export function classificationChangePresentation(
  mode: ClassificationChangeMode,
): ClassificationChangePresentation {
  switch (mode) {
    case 'owner_confirmation':
      return {
        title: '본인 확인으로 등급 변경',
        description: '서버가 본인 확인 경로를 허용했습니다. 확인 후 등급이 즉시 적용됩니다.',
        actionLabel: '본인 확인 후 변경',
        canSubmit: true,
      };
    case 'independent_review':
      return {
        title: '독립 승인으로 등급 변경',
        description: '서버가 독립 검토를 요구합니다. 승인 전까지 현재 적용 등급이 유지됩니다.',
        actionLabel: '독립 등급 변경 요청',
        canSubmit: true,
      };
    case 'unavailable':
      return {
        title: '현재 등급 변경 불가',
        description: '서버가 변경 경로를 허용하지 않았습니다. 접근 경계를 유지하세요.',
        actionLabel: '등급 변경 불가',
        canSubmit: false,
      };
  }
}
