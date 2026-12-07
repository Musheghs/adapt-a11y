const EASE = "cubic-bezier(0.2, 0, 0, 1)";
const calm = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;

export function fade(el, on, { enter = 220, leave = 150, scale = 0 } = {}) {
  el.wanted = on;
  const frames = (from, to) => (scale ? [{ opacity: from, scale: from ? 1 : 1 - scale }, { opacity: to, scale: to ? 1 : 1 - scale }] : [{ opacity: from }, { opacity: to }]);
  if (on) {
    if (el.leaving) {
      el.leaving = false;
      el.getAnimations().forEach((a) => a.cancel());
    }
    if (!el.hidden) return;
    el.hidden = false;
    if (calm()) el.animate(frames(0, 1), { duration: enter, easing: EASE });
    return;
  }
  if (el.hidden || el.leaving) return;
  if (!calm()) {
    el.hidden = true;
    return;
  }
  el.leaving = true;
  el.animate(frames(1, 0), { duration: leave, easing: "cubic-bezier(0.4, 0, 0.2, 1)" }).onfinish = () => {
    if (!el.leaving) return;
    el.leaving = false;
    if (!el.wanted) el.hidden = true;
  };
}
