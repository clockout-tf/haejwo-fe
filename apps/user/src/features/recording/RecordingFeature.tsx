'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useDevice, useSession } from '@/features/auth';
import { ApiError, call } from '@/shared/api/client';
import type { RecordingInput } from '@/shared/api/generated/types';
import { useAction } from '@/shared/api/hooks';
import { records, remove, save, sha256 } from '@/shared/browser/storage';
import { Result } from '@/shared/ui';
import { RecorderControls } from './RecorderControls';
import { RecordingOptions } from './RecordingOptions';

const CHUNK_MS = 5000;
const MAX_DURATION = 120 * 60 * 1000;
const MAX_BYTES = 256 * 1024 * 1024;
interface Chunk {
  recordingId: string;
  runId: string;
  seq: number;
  offset: number;
  duration: number;
  blob: Blob;
  hash: string;
  key: string;
}
interface Meta {
  recordingId: string;
  runId: string;
  count: number;
  duration: number;
  stopped: boolean;
}
interface StartAttempt {
  cancelled: boolean;
  media: MediaStream | null;
  recordingId?: string;
  interruptPromise?: Promise<void>;
  recordingStarted: boolean;
}
// IndexedDB is untrusted persisted input, so validate restored metadata before upload.
function isChunk(value: unknown): value is Chunk {
  if (!value || typeof value !== 'object') return false;
  return (
    'recordingId' in value &&
    typeof value.recordingId === 'string' &&
    'runId' in value &&
    typeof value.runId === 'string' &&
    'seq' in value &&
    typeof value.seq === 'number' &&
    'offset' in value &&
    typeof value.offset === 'number' &&
    'duration' in value &&
    typeof value.duration === 'number' &&
    'blob' in value &&
    value.blob instanceof Blob &&
    'hash' in value &&
    typeof value.hash === 'string' &&
    'key' in value &&
    typeof value.key === 'string'
  );
}
function isMeta(value: unknown): value is Meta {
  if (!value || typeof value !== 'object') return false;
  return (
    'recordingId' in value &&
    typeof value.recordingId === 'string' &&
    'runId' in value &&
    typeof value.runId === 'string' &&
    'count' in value &&
    typeof value.count === 'number' &&
    'duration' in value &&
    typeof value.duration === 'number' &&
    'stopped' in value &&
    typeof value.stopped === 'boolean'
  );
}
// The browser releases this lock when its tab closes, allowing crash recovery.
async function acquireRecordingLock(recordingId: string): Promise<() => void> {
  if (!navigator.locks) throw new ApiError('녹음 잠금을 지원하는 브라우저가 필요합니다.');
  return new Promise((resolve, reject) => {
    let release!: () => void;
    const held = new Promise<void>((done) => {
      release = done;
    });
    void navigator.locks
      .request(`recording:${recordingId}`, { ifAvailable: true }, async (lock) => {
        if (!lock) {
          reject(new ApiError('다른 탭에서 이 녹음을 사용 중입니다.'));
          return;
        }
        resolve(release);
        await held;
      })
      .catch(reject);
  });
}
async function send(userId: string, chunk: Chunk) {
  const form = new FormData();
  form.append('file', chunk.blob, `chunk-${chunk.seq}.webm`);
  form.append('seq', String(chunk.seq));
  form.append('chunk_key', chunk.key);
  form.append('offset_ms', String(chunk.offset));
  form.append('duration_ms', String(chunk.duration));
  form.append('sha256', chunk.hash);
  const state = await call('putAudioChunk', {
    path: { recording_id: chunk.recordingId, seq: chunk.seq },
    body: form,
    key: chunk.key,
  });
  if (!state.received_sequences.includes(chunk.seq))
    throw new ApiError('서버가 녹음 조각 수신을 확인하지 않았습니다.');
  await remove(`${userId}:audio:${chunk.recordingId}:${chunk.seq}`);
}
export function RecordingPanel({
  runId,
  onRecordingChange,
}: {
  runId: string;
  onRecordingChange: (active: boolean) => void;
}) {
  const user = useSession();
  const device = useDevice();
  const action = useAction();
  const recorder = useRef<MediaRecorder | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const uploads = useRef<Promise<void>>(Promise.resolve());
  const mounted = useRef(true);
  const stream = useRef<MediaStream | null>(null);
  const startAttempt = useRef<StartAttempt | null>(null);
  const active = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [mode, setMode] = useState<'personal' | 'meeting'>('personal');
  const [initialClassification, setInitialClassification] = useState<
    RecordingInput['initial_classification'] | ''
  >('');
  const [consent, setConsent] = useState(false);
  const [starting, setStarting] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const finishingRef = useRef(false);
  const [recording, setRecording] = useState(false);
  const [note, setNote] = useState('');
  const [recovery, setRecovery] = useState<Meta[]>([]);
  const userId = user?.id;
  const stopAttemptStream = useCallback((attempt: StartAttempt) => {
    const media = attempt.media;
    if (!media) return;
    attempt.media = null;
    if (stream.current === media) stream.current = null;
    media.getTracks().forEach((track) => {
      track.stop();
    });
  }, []);
  const interruptAttempt = useCallback((attempt: StartAttempt) => {
    if (!attempt.recordingId) return Promise.resolve();
    attempt.interruptPromise ??= call('interruptRecording', {
      path: { recording_id: attempt.recordingId },
      body: {},
    }).then(() => undefined);
    return attempt.interruptPromise;
  }, []);
  const cancelStartAttempt = useCallback(
    (attempt: StartAttempt) => {
      attempt.cancelled = true;
      stopAttemptStream(attempt);
      if (attempt.recordingId) {
        void interruptAttempt(attempt).catch(() => {
          if (mounted.current)
            setNote(
              '취소한 녹음의 서버 상태를 확인하지 못했습니다. 녹음 복구에서 상태를 확인합니다.',
            );
        });
      }
    },
    [interruptAttempt, stopAttemptStream],
  );
  const refresh = useCallback(async () => {
    if (userId) {
      const rows = await records(userId, 'recording');
      setRecovery(
        rows
          .map((r) => r.value)
          .filter(isMeta)
          .filter((m) => m.runId === runId),
      );
    }
  }, [userId, runId]);
  useEffect(() => {
    mounted.current = true;
    void refresh().catch(() => setNote('IndexedDB를 사용할 수 없습니다.'));
    return () => {
      mounted.current = false;
      active.current = false;
      clearTimeout(timer.current);
      if (startAttempt.current) cancelStartAttempt(startAttempt.current);
      if (recorder.current?.state === 'recording') recorder.current.stop();
      const currentStream = stream.current;
      stream.current = null;
      currentStream?.getTracks().forEach((track) => {
        track.stop();
      });
    };
  }, [cancelStartAttempt, refresh]);
  async function recover(meta: Meta) {
    if (!user) throw new ApiError('로그인 후 녹음을 복구합니다.');
    const remote = await call('getRecording', { path: { recording_id: meta.recordingId } });
    const rows = (await records(user.id, 'audio'))
      .map((r) => r.value)
      .filter(isChunk)
      .filter((c) => c.recordingId === meta.recordingId)
      .sort((a, b) => a.seq - b.seq);
    for (const chunk of rows) {
      if (remote.received_sequences.includes(chunk.seq))
        await remove(`${user.id}:audio:${chunk.recordingId}:${chunk.seq}`);
      else await send(user.id, chunk);
    }
    const current = await call('getRecording', { path: { recording_id: meta.recordingId } });
    if (!mounted.current) throw new ApiError('복구 화면이 변경되었습니다.');
    if (current.status === 'ready') {
      await remove(`${user.id}:recording:${meta.recordingId}`);
      await refresh();
      return;
    }
    const expected = Math.max(
      meta.count,
      0,
      ...current.received_sequences.map((seq) => seq + 1),
      ...rows.map((c) => c.seq + 1),
    );
    const duration = Math.max(
      meta.duration,
      current.duration_ms,
      0,
      ...rows.map((c) => c.offset + c.duration),
    );
    if (expected === 0 || duration === 0) {
      throw new ApiError(
        '복구 가능한 녹음 조각이 없습니다. 새 녹음을 시작하거나 업무를 종료합니다.',
      );
    }
    const finished = await call('finishRecording', {
      path: { recording_id: meta.recordingId },
      body: { expected_chunk_count: expected, duration_ms: duration },
    });
    if (finished.status !== 'ready') {
      await refresh();
      throw new ApiError('누락 조각이 있습니다. 복구 정보를 보존합니다.');
    }
    await remove(`${user.id}:recording:${meta.recordingId}`);
    await refresh();
  }
  async function start() {
    if (
      !user ||
      !device ||
      !consent ||
      !initialClassification ||
      finishingRef.current ||
      active.current ||
      startAttempt.current
    )
      throw new ApiError('녹음 시작 조건을 확인합니다.');
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined' ||
      !MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
    )
      throw new ApiError('Chrome의 WebM/Opus 녹음 기능과 마이크 권한이 필요합니다.');
    const attempt: StartAttempt = {
      cancelled: false,
      media: null,
      recordingStarted: false,
    };
    startAttempt.current = attempt;
    const uid = user.id;
    setStarting(true);
    let pendingRecorder: MediaRecorder | null = null;
    let releaseRecordingLock: (() => void) | undefined;
    try {
      let media: MediaStream;
      try {
        media = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (error) {
        if (error instanceof DOMException && error.name === 'NotAllowedError')
          throw new ApiError(
            '마이크 권한이 거부되었습니다. 브라우저 사이트 설정에서 마이크를 허용한 뒤 다시 시도합니다.',
          );
        throw error;
      }
      attempt.media = media;
      if (attempt.cancelled || !mounted.current || startAttempt.current !== attempt) {
        stopAttemptStream(attempt);
        throw new ApiError('마이크 권한 요청이 취소되었습니다.');
      }
      stream.current = media;
      await call('heartbeatDevice', { body: { device_id: device } });
      if (attempt.cancelled || !mounted.current || startAttempt.current !== attempt)
        throw new ApiError('마이크 권한 요청이 취소되었습니다.');
      const r = await call('startRecording', {
        path: { run_id: runId },
        body: {
          device_id: device,
          mode,
          codec: 'opus',
          container: 'webm',
          initial_classification: initialClassification,
        },
      });
      attempt.recordingId = r.id;
      if (attempt.cancelled || !mounted.current || startAttempt.current !== attempt) {
        await interruptAttempt(attempt);
        throw new ApiError('마이크 권한 요청이 취소되었습니다.');
      }
      releaseRecordingLock = await acquireRecordingLock(r.id);
      const mediaRecorder = new MediaRecorder(media, { mimeType: 'audio/webm;codecs=opus' });
      pendingRecorder = mediaRecorder;
      recorder.current = mediaRecorder;
      let seq = 0;
      let last = performance.now();
      let duration = 0;
      let bytes = 0;
      let storageFailed = false;
      const meta: Meta = { recordingId: r.id, runId, count: 0, duration: 0, stopped: false };
      const localExpiry = Date.now() + 90 * 86400000;
      const storeMeta = () =>
        save({
          key: `${uid}:recording:${r.id}`,
          userId: uid,
          kind: 'recording',
          value: { ...meta },
          expiresAt: localExpiry,
        });
      await storeMeta();
      if (attempt.cancelled || !mounted.current || startAttempt.current !== attempt) {
        await remove(`${uid}:recording:${r.id}`);
        await interruptAttempt(attempt);
        throw new ApiError('마이크 권한 요청이 취소되었습니다.');
      }
      queue.current = Promise.resolve();
      uploads.current = Promise.resolve();
      function queueChunk(e: BlobEvent) {
        if (!e.data.size || storageFailed) return;
        const current = performance.now();
        const delta = Math.min(MAX_DURATION - duration, Math.max(1, Math.round(current - last)));
        last = current;
        if (delta <= 0 || seq >= 1440) {
          if (mediaRecorder.state === 'recording') mediaRecorder.stop();
          return;
        }
        const offset = duration;
        duration += delta;
        const index = seq++;
        const blob = e.data;
        queue.current = queue.current.then(async () => {
          if (storageFailed) return;
          try {
            const estimate = await navigator.storage?.estimate();
            const available = (estimate?.quota ?? Infinity) - (estimate?.usage ?? 0);
            if (bytes + blob.size > MAX_BYTES || available < blob.size)
              throw new Error('녹음 저장 한도 도달');
            if (bytes + blob.size > MAX_BYTES * 0.8) setNote('녹음 로컬 저장량 80% 도달');
            const chunk: Chunk = {
              recordingId: r.id,
              runId,
              seq: index,
              offset,
              duration: delta,
              blob,
              hash: await sha256(blob),
              key: crypto.randomUUID(),
            };
            await save({
              key: `${uid}:audio:${r.id}:${index}`,
              userId: uid,
              kind: 'audio',
              value: chunk,
              expiresAt: localExpiry,
            });
            // Only durable pieces count toward the recoverable recording.
            bytes += blob.size;
            meta.count = index + 1;
            meta.duration = offset + delta;
            await storeMeta();
            uploads.current = uploads.current.then(async () => {
              if (!mounted.current) return;
              try {
                await send(uid, chunk);
                setNote(`서버 전송 확인 · ${index + 1} 조각`);
              } catch {
                setNote('미전송 조각을 로컬에 보존했습니다. 연결 복구 후 재전송합니다.');
              }
            });
          } catch {
            storageFailed = true;
            setNote('저장 공간/오류로 녹음을 중단합니다. 저장된 구간만 복구할 수 있습니다.');
            if (mediaRecorder.state === 'recording') mediaRecorder.stop();
          }
        });
      }
      function finishCapture() {
        if (finishingRef.current || meta.stopped) return;
        finishingRef.current = true;
        setFinishing(true);
        active.current = false;
        clearTimeout(timer.current);
        media.getTracks().forEach((t) => {
          t.stop();
        });
        setRecording(false);

        void queue.current
          .then(async () => {
            meta.stopped = true;
            await storeMeta();
            if (!mounted.current) return;
            await uploads.current;
            await refresh();
            if (storageFailed) {
              await call('interruptRecording', { path: { recording_id: r.id }, body: {} }).catch(
                () => undefined,
              );
              return;
            }
            await recover(meta);
            if (mounted.current) setNote('녹음 저장 완료 · 아래에서 전사 상태를 확인합니다.');
          })
          .catch(() => setNote('녹음 종료/전송 확인 필요. 복구 버튼에서 서버 상태를 확인합니다.'))
          .finally(() => {
            releaseRecordingLock?.();
            finishingRef.current = false;
            if (mounted.current) {
              setFinishing(false);
              onRecordingChange(false);
            }
          });
      }
      function captureError() {
        setNote('녹음 장치 오류');
        if (mediaRecorder.state === 'recording') mediaRecorder.stop();
      }
      mediaRecorder.ondataavailable = queueChunk;
      mediaRecorder.onstop = finishCapture;
      mediaRecorder.onerror = captureError;
      mediaRecorder.start(CHUNK_MS);
      attempt.recordingStarted = true;
      startAttempt.current = null;
      setStarting(false);
      active.current = true;
      setRecording(true);
      onRecordingChange(true);
      timer.current = setTimeout(() => {
        if (mediaRecorder.state === 'recording') mediaRecorder.stop();
      }, MAX_DURATION);
    } catch (e) {
      releaseRecordingLock?.();
      stopAttemptStream(attempt);
      if (recorder.current === pendingRecorder && !attempt.recordingStarted)
        recorder.current = null;
      if (attempt.recordingId && !attempt.recordingStarted)
        await interruptAttempt(attempt).catch(() => {
          if (mounted.current)
            setNote('녹음을 시작하지 못했고 서버 상태 확인도 실패했습니다. 복구에서 확인합니다.');
        });
      if (startAttempt.current === attempt) startAttempt.current = null;
      if (mounted.current) setStarting(false);
      throw e;
    }
  }
  return (
    <div className="stack">
      <RecordingOptions
        mode={mode}
        level={initialClassification}
        disabled={recording || finishing || starting}
        onMode={setMode}
        onLevel={setInitialClassification}
      />
      <label>
        <input
          type="checkbox"
          checked={consent}
          disabled={recording || finishing || starting}
          onChange={(e) => setConsent(e.target.checked)}
        />
        녹음·서버 전송 및 음성 처리에 동의
      </label>
      <RecorderControls
        stream={recording ? stream.current : null}
        disabled={
          finishing || starting || !consent || !initialClassification || !device || action.busy
        }
        onStart={() => void action.run(start, '')}
        onStop={() => {
          if (recorder.current?.state === 'recording') recorder.current.stop();
        }}
      />
      <p role="status">
        {finishing
          ? '녹음을 저장하고 전사를 요청하는 중입니다.'
          : recording
            ? '● 녹음 중 · 5초 단위 저장/전송'
            : starting
              ? '녹음 시작 대기 중 · 선택 해제나 홈 이동 시 취소됩니다.'
              : note || '창을 닫으면 녹음이 멈춥니다.'}
      </p>
      {recovery.map((m) => (
        <div className="item" key={m.recordingId}>
          저장 구간 {m.count}개 · {(m.duration / 1000).toFixed(1)}초{' '}
          <button
            type="submit"
            disabled={recording || finishing || starting || action.busy}
            onClick={() =>
              void action.run(async () => {
                if (finishingRef.current) throw new ApiError('이미 녹음을 저장하고 있습니다.');
                onRecordingChange(true);
                try {
                  const release = await acquireRecordingLock(m.recordingId);
                  try {
                    await recover(m);
                  } finally {
                    release();
                  }
                } finally {
                  onRecordingChange(false);
                }
              }, '저장된 녹음 전송 및 전사 등록 요청 완료. 전사 상태를 확인합니다.')
            }
          >
            저장 구간 복구
          </button>
        </div>
      ))}
      <Result error={action.error} notice={action.notice} />
    </div>
  );
}
