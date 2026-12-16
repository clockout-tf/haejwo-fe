import Link from 'next/link';

type PolicySection = { title: string; paragraphs: string[] };

export function PolicyDocument({
  title,
  summary,
  sections,
  pending,
}: {
  title: string;
  summary: string;
  sections: PolicySection[];
  pending: string;
}) {
  return (
    <main className="wide policy-document">
      <nav aria-label="정책 문서 탐색">
        <Link href="/">해줘 홈</Link>
        <Link href="/privacy" aria-current={title === '개인정보처리방침' ? 'page' : undefined}>
          개인정보처리방침
        </Link>
        <Link href="/terms" aria-current={title === '서비스 이용약관' ? 'page' : undefined}>
          서비스 이용약관
        </Link>
        <Link href="/support">고객 문의</Link>
      </nav>
      <article className="panel">
        <h1>{title}</h1>
        <p>{summary}</p>
        <p className="notice">
          <strong>검토용 초안 · 2026년 12월 3일 작성</strong>
          <br />
          {pending}
        </p>
        {sections.map(({ title: heading, paragraphs }) => (
          <section key={heading}>
            <h2>{heading}</h2>
            {paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </section>
        ))}
      </article>
    </main>
  );
}
