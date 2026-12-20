'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main>
      <section className="panel">
        <h1>화면을 불러올 수 없습니다.</h1>
        <p>다시 조회하거나 메인으로 돌아갑니다.</p>
        <button type="submit" onClick={reset}>
          다시 조회
        </button>{' '}
        <a href="/">메인</a>
      </section>
    </main>
  );
}
