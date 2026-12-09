export const EASE = "cubic-bezier(0.2, 0, 0, 1)";
export const EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)";
export const EASE_IN = "cubic-bezier(0.3, 0, 0.8, 0.15)";
export const FADE_IN = "cubic-bezier(0, 0, 0.2, 1)";
export const FAST = 120;
export const BASE = 200;
export const SLOW = 280;

function bezier(curve) {
  const [x1, y1, x2, y2] = curve.match(/[\d.]+/g).map(Number);
  const at = (t, a, b) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x) => {
    let lo = 0;
    let hi = 1;
    let t = x;
    for (let i = 0; i < 24; i++) {
      const v = at(t, x1, x2);
      if (Math.abs(v - x) < 1e-4) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return at(t, y1, y2);
  };
}

export function tween(ms, curve, step) {
  const ease = bezier(curve);
  const start = performance.now();
  let stopped = false;
  const frame = (now) => {
    if (stopped) return;
    const p = Math.min(1, (now - start) / ms);
    step(ease(p));
    if (p < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return () => (stopped = true);
}
