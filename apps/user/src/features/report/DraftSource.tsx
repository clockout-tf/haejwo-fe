'use client';
import { useEffect, useState } from 'react';
import { call } from '@/shared/api/client';
import type { FileRef } from '@/shared/api/generated/types';
import { LoadingSkeleton } from '@/shared/ui/LoadingSkeleton';

export function sourceLocation(locator: string): string {
  const page = /^page:(\d+)$/.exec(locator);
  return page ? `${page[1]}페이지` : locator;
}

export function DraftSource({ file, locator }: { file: FileRef; locator: string }) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<{ url?: string; text?: string; error?: string }>({});
  const pdf = file.media_type === 'application/pdf';
  useEffect(() => {
    if (!open) return;
    const abort = new AbortController();
    let url: string | undefined;
    async function show() {
      try {
        const blob = await call('downloadFile', {
          path: { file_ref_id: file.id },
          signal: abort.signal,
        });
        if (abort.signal.aborted) return;
        if (pdf) {
          url = URL.createObjectURL(blob.slice(0, blob.size, 'application/pdf'));
          setPreview({ url });
        } else {
          const text = await blob.text();
          if (!abort.signal.aborted) setPreview({ text });
        }
      } catch {
        if (!abort.signal.aborted)
          setPreview({ error: '원본을 열 수 없습니다. 접근 권한과 보존 기간을 확인하세요.' });
      }
    }
    void show();
    return () => {
      abort.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [open, file.id, pdf]);
  if (!pdf && file.media_type !== 'text/plain') return null;
  const page = /^page:(\d+)$/.exec(locator)?.[1] || '1';
  return (
    <>
      <button
        type="button"
        className="secondary"
        onClick={() => {
          setPreview({});
          setOpen(true);
        }}
      >
        원본 미리보기
      </button>
      {open && (
        <dialog
          className="flow-dialog draft-source"
          aria-label="원본 미리보기"
          ref={(node) => {
            if (node && !node.open) node.showModal();
          }}
          onClose={() => setOpen(false)}
        >
          <div className="dialog-heading">
            <h2>{file.filename}</h2>
            <button
              type="button"
              className="secondary"
              onClick={(e) => e.currentTarget.closest('dialog')?.close()}
            >
              닫기
            </button>
          </div>
          {preview.url ? (
            <>
              <a href={`${preview.url}#page=${page}`} target="_blank" rel="noopener noreferrer">
                PDF를 새 탭에서 열기
              </a>
              <iframe src={`${preview.url}#page=${page}`} title={file.filename} />
            </>
          ) : preview.text !== undefined ? (
            <pre>{preview.text}</pre>
          ) : preview.error ? (
            <p role="status">{preview.error}</p>
          ) : (
            <LoadingSkeleton label="원본을 불러오고 있습니다." />
          )}
        </dialog>
      )}
    </>
  );
}
