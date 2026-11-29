'use client';
import { useState } from 'react';
import { SessionGate } from '@/features/auth';
import { ReviewDetail } from '@/features/review';
import { useApi } from '@/shared/api/hooks';
import { Empty, Panel, QueryState, Status } from '@/shared/ui';

function Reviews() {
  const q = useApi('getDashboard');
  const [id, setId] = useState('');
  return (
    <main>
      <h1>검토 대기 업무</h1>
      {id ? (
        <ReviewDetail
          id={id}
          onDone={() => {
            setId('');
            void q.refetch();
          }}
        />
      ) : (
        <Panel title="내게 배정된 검토">
          <QueryState query={q}>
            {q.data?.review_pending.map((r) => (
              <div className="item" key={r.id}>
                <button type="submit" className="secondary" onClick={() => setId(r.id)}>
                  {r.title}
                </button>
                <Status value={r.editing ? 'editing' : r.status} />
              </div>
            ))}
            {!q.data?.review_pending.length && <Empty />}
          </QueryState>
        </Panel>
      )}
    </main>
  );
}
export default function Page() {
  return (
    <SessionGate>
      <Reviews />
    </SessionGate>
  );
}
