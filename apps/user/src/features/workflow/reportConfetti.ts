const colors = ['#8553CE', '#F6B542', '#EF799B', '#36B6AC', '#AB8AF0'];

export function celebrateReportOpen(): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate)
    return;
  if (document.querySelector('.report-confetti')) return;

  // The source panel unmounts as soon as the editor opens.
  const layer = document.createElement('div');
  layer.className = 'report-confetti';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  const flights: Promise<Animation>[] = [];
  for (const side of [-1, 1]) {
    for (let index = 0; index < 32; index++) {
      const piece = document.createElement('i');
      piece.style.left = side === 1 ? '16%' : '84%';
      piece.style.backgroundColor = colors[index % colors.length];
      layer.append(piece);
      const speed = Math.min(window.innerWidth, 1100) * (Math.random() * 0.8 - 0.16) * side;
      const lift = Math.min(window.innerHeight, 900) * (0.45 + Math.random() * 0.95);
      const spin = side * (360 + Math.random() * 720);
      const frames = Array.from({ length: 21 }, (_, step) => {
        const t = step / 20;
        const x = speed * t * (1.5 - 0.5 * t);
        const y = t * (1.7 * lift * t - lift);
        return {
          transform: `translate(${x}px,${y}px) rotate(${spin * t}deg) rotateX(${spin * 1.4 * t}deg)`,
          opacity: Math.min(1, (1 - t) * 3),
        };
      });
      flights.push(
        piece.animate(frames, {
          duration: 1000 + Math.random() * 400,
          delay: Math.random() * 80,
          fill: 'both',
        }).finished,
      );
    }
  }
  void Promise.allSettled(flights).then(() => layer.remove());
}
