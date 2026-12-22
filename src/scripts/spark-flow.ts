// Sparkle stream that flies along a curve inside one host element (same look as the hero's step flow).
// Coordinates are the host's own layout px (offsetLeft/Top), so it works inside zoomed [data-fit] visuals.
import { gsap } from "gsap";

type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; c: string };
export type Flight = { p: number; on: boolean; curve: number[]; prev: number[] | null };

const COLORS = ["#ffffff", "#ffffff", "#ffe2c2", "#ffb020", "#ff5a1f"];

/** Position of el's centre-ish point inside host, in host layout px (ignores CSS zoom and transforms). */
export const anchor = (el: HTMLElement, host: HTMLElement, fx = 0.5, fy = 0.5) => {
  let x = 0, y = 0, n: HTMLElement | null = el;
  while (n && n !== host) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent as HTMLElement | null; }
  return [x + el.offsetWidth * fx, y + el.offsetHeight * fy];
};

export function createSparkFlow(canvas: HTMLCanvasElement, host: HTMLElement) {
  const ctx = canvas.getContext("2d")!;
  let sparks: Spark[] = [];
  const flights = new Set<Flight>();
  let ticking = false;
  const W = host.offsetWidth, H = host.offsetHeight, dpr = Math.min(2, devicePixelRatio || 1) * 1.25;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);

  const at = (f: Flight, t: number) => {
    const u = 1 - t, [x0, y0, cx, cy, x1, y1] = f.curve;
    return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1];
  };
  const emit = (x: number, y: number, count: number, spread: number, speed: number, life = 0.45) => {
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.25 + Math.random() * 0.75);
      sparks.push({
        x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * spread,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v - 5, life: 0, max: life + Math.random() * 0.4,
        r: 0.6 + Math.random() * 1.5, c: COLORS[(Math.random() * COLORS.length) | 0],
      });
    }
  };
  const draw = (_t: number, dtMs: number) => {
    const dt = Math.min(0.05, dtMs / 1000);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (const f of flights) {
      if (!f.on) continue;
      const [hx, hy] = at(f, f.p);
      if (f.prev) {
        const n = Math.max(1, Math.ceil(Math.hypot(hx - f.prev[0], hy - f.prev[1]) / 3));
        for (let k = 1; k <= n; k++) emit(f.prev[0] + ((hx - f.prev[0]) * k) / n, f.prev[1] + ((hy - f.prev[1]) * k) / n, 2, 6, 18);
      }
      f.prev = [hx, hy];
      for (let k = 0; k < 14; k++) {
        const t = f.p - k * 0.012;
        if (t < 0) break;
        const [x, y] = at(f, t), s = 1 - k / 14;
        ctx.globalAlpha = s * 0.75;
        ctx.fillStyle = k < 3 ? "#ffffff" : "#ffc58a";
        ctx.beginPath(); ctx.arc(x, y, 0.5 + 2.2 * s, 0, 7); ctx.fill();
      }
      const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, 15);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.3, "rgba(255,200,140,.75)");
      g.addColorStop(1, "rgba(255,90,31,0)");
      ctx.globalAlpha = 1; ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(hx, hy, 15, 0, 7); ctx.fill();
    }
    sparks = sparks.filter((s) => (s.life += dt) < s.max);
    for (const s of sparks) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.95; s.vy *= 0.95;
      const k = 1 - s.life / s.max;
      ctx.globalAlpha = k; ctx.fillStyle = s.c;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (0.5 + 0.5 * k), 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (![...flights].some((f) => f.on) && !sparks.length) { gsap.ticker.remove(draw); ticking = false; }
  };
  const wake = () => { if (!ticking) { ticking = true; gsap.ticker.add(draw); } };

  return {
    /** A flight from a to b with an arc; animate its p from 0 to 1 between start() and land(). */
    flight(a: number[], b: number[], lift = 36): Flight {
      const curve = [a[0], a[1], (a[0] + b[0]) / 2, Math.min(a[1], b[1]) - lift, b[0], b[1]];
      const f: Flight = { p: 0, on: false, curve, prev: null };
      flights.add(f);
      return f;
    },
    start(f: Flight) { f.prev = null; f.on = true; emit(f.curve[0], f.curve[1], 10, 4, 50); wake(); },
    land(f: Flight) { if (!f.on) return; f.on = false; emit(f.curve[4], f.curve[5], 22, 5, 100, 0.35); },
    clear() { flights.forEach((f) => (f.on = false)); sparks = []; ctx.clearRect(0, 0, canvas.width, canvas.height); },
  };
}
