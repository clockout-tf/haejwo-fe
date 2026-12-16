import { describe, expect, it } from 'vitest';
import { cleanGoogleOAuthCancellationUrl } from '@/features/auth/google-oauth-cancellation';

describe('Google OAuth 취소 URL 정리', () => {
  it('취소 쿼리만 제거하고 경로, 다른 쿼리와 fragment를 보존한다', () => {
    expect(
      cleanGoogleOAuthCancellationUrl(
        'https://haejwo.test/mypage?section=account&oauth=cancelled&keep=1#google',
      ),
    ).toBe('/mypage?section=account&keep=1#google');
  });

  it('취소 표식이 없으면 URL을 바꾸지 않는다', () => {
    expect(cleanGoogleOAuthCancellationUrl('https://haejwo.test/mypage?section=account')).toBe(
      null,
    );
  });

  it('다른 OAuth 결과 값은 취소로 처리하지 않는다', () => {
    expect(cleanGoogleOAuthCancellationUrl('https://haejwo.test/?oauth=error')).toBe(null);
  });
});
