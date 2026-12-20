import { useEffect, useRef, useState } from 'react';

function Waveform({ stream }: { stream: MediaStream | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    const brush = canvas.current?.getContext('2d');
    if (!brush || !stream) return;
    let audio: AudioContext | undefined;
    let frame = 0;
    try {
      audio = new AudioContext();
      const analyser = audio.createAnalyser();
      audio.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      const levels = new Float32Array(80);
      let previous = 0;
      function update(now: number) {
        frame = requestAnimationFrame(update);
        if (!brush || now - previous < 60) return;
        previous = now;
        analyser.getFloatTimeDomainData(samples);
        let peak = 0;
        for (const value of samples) peak = Math.max(peak, Math.abs(value));
        levels.copyWithin(0, 1);
        levels[levels.length - 1] = Math.min(1, Math.sqrt(peak) * 1.6);
        brush.clearRect(0, 0, 400, 48);
        brush.fillStyle = getComputedStyle(brush.canvas).color;
        levels.forEach((level, i) => {
          const height = Math.max(3, level * 46);
          brush.fillRect(i * 5 + 1, 24 - height / 2, 3, height);
        });
      }
      frame = requestAnimationFrame(update);
      void audio.resume().catch(() => setUnavailable(true));
    } catch {
      setUnavailable(true);
    }
    return () => {
      cancelAnimationFrame(frame);
      void audio?.close();
    };
  }, [stream]);
  if (unavailable && stream) return <small>음량 표시를 사용할 수 없습니다.</small>;
  return (
    <canvas
      ref={canvas}
      width="400"
      height="48"
      aria-label="마이크 음량"
      className={stream ? 'live-wave' : 'idle-wave'}
    />
  );
}

export function RecorderControls({
  stream,
  disabled,
  onStart,
  onStop,
}: {
  stream: MediaStream | null;
  disabled: boolean;
  onStart: () => void;
  onStop: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <div className="voice-controls">
      <Waveform key={stream?.id ?? 'idle'} stream={stream} />
      <button
        type="button"
        disabled={!stream && disabled}
        className={stream ? 'voice-stop' : ''}
        onClick={() => (stream ? dialog.current?.showModal() : onStart())}
      >
        <svg
          width="19"
          height="19"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <use href={stream ? '/desk-assets/icons.svg#Square' : '/desk-assets/icons.svg#Mic'} />
        </svg>
        {stream ? '녹음 종료' : '녹음 시작'}
      </button>
      {stream && (
        <dialog ref={dialog} aria-label="녹음 종료 확인">
          <strong>녹음을 종료합니다.</strong>
          <p>종료하면 지금까지 녹음한 내용을 저장하고 전사를 시작합니다.</p>
          <div className="row">
            <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
              계속 녹음
            </button>
            <button
              type="button"
              onClick={() => {
                dialog.current?.close();
                onStop();
              }}
            >
              종료하고 저장
            </button>
          </div>
        </dialog>
      )}
    </div>
  );
}
