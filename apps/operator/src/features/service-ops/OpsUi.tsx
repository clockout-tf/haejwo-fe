import type { ReactNode } from 'react';

export function OpsPanel({
  title,
  children,
  sub,
  no,
  action,
}: {
  title: string;
  children: ReactNode;
  sub?: string;
  /** 구역 번호(01, 02 …). 장식이라 화면 읽기에서는 건너뛴다. */
  no?: string;
  /** 제목 줄 오른쪽에 두는 이동 버튼 등 */
  action?: ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panel-head">
        {no && (
          <span className="panel-no" aria-hidden="true">
            {no}
          </span>
        )}
        <h2>{title}</h2>
        {sub && <small>{sub}</small>}
        {action}
      </div>
      {children}
    </section>
  );
}

export function OpsEmpty({ text = '항목이 없습니다.' }: { text?: string }) {
  return <p className="muted empty">{text}</p>;
}
