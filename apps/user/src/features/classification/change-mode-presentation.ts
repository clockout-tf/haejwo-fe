export type ClassificationChangeMode = 'owner_confirmation' | 'independent_review' | 'unavailable';

export type ClassificationChangePresentation = {
  title?: string;
  description?: string;
  actionLabel: string;
  canSubmit: boolean;
};

export function classificationChangePresentation(
  mode: ClassificationChangeMode,
): ClassificationChangePresentation {
  switch (mode) {
    case 'owner_confirmation':
      return {
        actionLabel: '직접 변경',
        canSubmit: true,
      };
    case 'independent_review':
      return {
        actionLabel: '변경 요청',
        canSubmit: true,
      };
    case 'unavailable':
      return {
        title: '현재 등급 변경 불가',
        description: '서버가 변경 경로를 허용하지 않았습니다. 접근 경계를 유지합니다.',
        actionLabel: '등급 변경 불가',
        canSubmit: false,
      };
  }
}
