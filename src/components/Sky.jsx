import { useEffect, useRef } from 'react';

// 하늘 영역 뒤에 깔리는 캔버스. 배경색은 CSS 그라데이션이 맡고, 여기는 비·눈·구름·별 같은 움직임만
export default function Sky({ theme, day }) {
  const ref = useRef(null);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv.getContext('2d');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, raf = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    let parts = [];
    let flash = 0;

    const rand = (a, b) => a + Math.random() * (b - a);
    const resize = () => {
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };
    const seed = () => {
      const area = (w * h) / 10000;
      parts = [];
      if (theme === 'rainy' || theme === 'stormy') {
        const n = Math.round(area * (theme === 'stormy' ? 2.4 : 1.6));
        for (let i = 0; i < n; i++) parts.push({ x: rand(0, w), y: rand(0, h), l: rand(10, 22), v: rand(9, 15), a: rand(0.12, 0.32) });
      } else if (theme === 'snowy') {
        const n = Math.round(area * 1.1);
        for (let i = 0; i < n; i++) parts.push({ x: rand(0, w), y: rand(0, h), r: rand(0.8, 2.6), v: rand(0.3, 0.9), p: rand(0, 6.28), a: rand(0.4, 0.9) });
      } else if (theme === 'dusty') {
        const n = Math.round(area * 3);
        for (let i = 0; i < n; i++) parts.push({ x: rand(0, w), y: rand(0, h), r: rand(0.4, 1.2), v: rand(0.08, 0.3), a: rand(0.1, 0.35) });
      } else if (theme === 'cloudy' || theme === 'partly-cloudy') {
        const n = theme === 'cloudy' ? 7 : 4;
        for (let i = 0; i < n; i++) parts.push({ x: rand(-0.2, 1) * w, y: rand(0.05, theme === 'cloudy' ? 0.8 : 0.45) * h, s: rand(0.6, 1.4), v: rand(0.05, 0.16), a: rand(0.1, 0.22) });
      } else if (!day) {
        const n = Math.round(area * 0.8);
        for (let i = 0; i < n; i++) parts.push({ x: rand(0, w), y: rand(0, h * 0.7), r: rand(0.4, 1.3), p: rand(0, 6.28), a: rand(0.3, 0.9) });
      }
    };

    const cloudShape = (x, y, s, a) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, 180 * s);
      const c = day ? '255,255,255' : '190,200,220';
      g.addColorStop(0, `rgba(${c},${a})`);
      g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, 260 * s, 90 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    };

    const frame = (t) => {
      ctx.clearRect(0, 0, w, h);
      if (theme === 'rainy' || theme === 'stormy') {
        ctx.strokeStyle = day ? 'rgba(235,242,250,1)' : 'rgba(200,215,235,1)';
        ctx.lineWidth = 1;
        for (const p of parts) {
          ctx.globalAlpha = p.a;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.l * 0.18, p.y + p.l);
          ctx.stroke();
          if (!reduce) { p.y += p.v; p.x -= p.v * 0.18; if (p.y > h) { p.y = -p.l; p.x = rand(0, w + 40); } }
        }
        if (theme === 'stormy' && !reduce) {
          if (flash <= 0 && Math.random() < 0.0035) flash = 1;
          if (flash > 0) {
            ctx.globalAlpha = flash * 0.22;
            ctx.fillStyle = '#e8e6ff';
            ctx.fillRect(0, 0, w, h);
            flash -= 0.045;
          }
        }
      } else if (theme === 'snowy') {
        ctx.fillStyle = '#fff';
        for (const p of parts) {
          ctx.globalAlpha = p.a;
          ctx.beginPath();
          ctx.arc(p.x + Math.sin(t / 1400 + p.p) * 8, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          if (!reduce) { p.y += p.v; if (p.y > h + 4) { p.y = -4; p.x = rand(0, w); } }
        }
      } else if (theme === 'dusty') {
        ctx.fillStyle = day ? '#7a6a52' : '#c9b89a';
        for (const p of parts) {
          ctx.globalAlpha = p.a;
          ctx.fillRect(p.x, p.y, p.r, p.r);
          if (!reduce) { p.x += p.v; p.y += Math.sin(t / 2000 + p.x) * 0.05; if (p.x > w) p.x = 0; }
        }
      } else if (theme === 'cloudy' || theme === 'partly-cloudy') {
        for (const p of parts) {
          ctx.globalAlpha = 1;
          cloudShape(p.x, p.y, p.s, p.a);
          if (!reduce) { p.x += p.v; if (p.x - 300 * p.s > w) p.x = -300 * p.s; }
        }
      } else if (!day) {
        ctx.fillStyle = '#fff';
        for (const p of parts) {
          ctx.globalAlpha = p.a * (0.6 + 0.4 * Math.sin(t / 900 + p.p));
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      if (!reduce) raf = requestAnimationFrame(frame);
    };

    resize();
    window.addEventListener('resize', resize);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, [theme, day]);

  return <canvas ref={ref} className="sky-canvas" aria-hidden="true" />;
}
