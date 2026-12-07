import { trusted } from "./trusted.js";

const CLICKABLE =
  'a[href], button, input:not([type="hidden"]), select, textarea, summary, label, [role="button"], [role="link"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="menuitem"], [role="option"], [onclick], [tabindex]:not([tabindex="-1"])';
const SLOP = 10;

export function createDwell(doc, layer) {
  layer.insertAdjacentHTML(
    "beforeend",
    trusted(`<div class="dwell" hidden aria-hidden="true"><svg viewBox="0 0 40 40"><circle class="dwell-track" cx="20" cy="20" r="16"/><circle class="dwell-fill" cx="20" cy="20" r="16" pathLength="100"/></svg></div>`),
  );
  const ring = layer.querySelector(".dwell");
  const fillEl = ring.querySelector(".dwell-fill");

  let on = false;
  let delay = 1500;
  let target = null;
  let anchor = null;
  let start = 0;
  let frame = 0;
  let done = null;

  const far = (a, x, y, d) => Math.hypot(a.x - x, a.y - y) > d;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    target = null;
    ring.hidden = true;
  }

  function tick(now) {
    const p = Math.max(0, Math.min(1, (now - start) / delay));
    fillEl.style.strokeDashoffset = String(100 - p * 100);
    if (p < 1) {
      frame = requestAnimationFrame(tick);
      return;
    }
    const el = target;
    done = { el, x: anchor.x, y: anchor.y };
    stop();
    if (el.matches('input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]), textarea')) el.focus();
    else if (el.matches("select")) {
      el.focus();
      el.showPicker?.();
    } else el.click();
  }

  function onMove(e) {
    if (e.pointerType === "touch") return;
    const x = e.clientX;
    const y = e.clientY;
    if (done && far(done, x, y, SLOP * 2)) done = null;
    const hit = e.composedPath()[0];
    const el = hit instanceof Element ? hit.closest(CLICKABLE) : null;
    if (!el || (done && done.el === el)) return stop();
    if (el.matches(":disabled, [aria-disabled='true']")) return stop();
    if (el === target && !far(anchor, x, y, SLOP)) return;
    target = el;
    anchor = { x, y };
    start = performance.now();
    ring.style.transform = `translate(${x - 20}px, ${y - 20}px)`;
    ring.hidden = false;
    fillEl.style.strokeDashoffset = "100";
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  }

  function listen(want) {
    const m = want ? "addEventListener" : "removeEventListener";
    doc[m]("pointermove", onMove, { passive: true, capture: true });
    doc[m]("pointerdown", stop, true);
    doc[m]("pointerleave", stop);
    doc[m]("scroll", stop, { passive: true, capture: true });
  }

  return {
    configure({ dwellClick, dwellTime }) {
      delay = dwellTime * 1000;
      if (dwellClick === on) return;
      on = dwellClick;
      listen(on);
      if (!on) stop();
    },
    destroy() {
      if (on) listen(false);
      stop();
      ring.remove();
    },
  };
}
