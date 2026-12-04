import type { ReactNode } from 'react';

export function OpsPanel({
  title,
  children,
  sub,
}: {
  title: string;
  children: ReactNode;
  sub?: string;
}) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>{title}</h2>
        {sub && <small>{sub}</small>}
      </div>
      {children}
    </section>
  );
}

export function OpsEmpty({ text = '항목이 없습니다.' }: { text?: string }) {
  return <p className="muted empty">{text}</p>;
}
