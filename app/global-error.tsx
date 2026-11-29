'use client';
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="ko">
      <body>
        <h1>서비스 화면 오류</h1>
        <button type="submit" onClick={reset}>
          다시 조회
        </button>
        <a href="/">메인</a>
      </body>
    </html>
  );
}
