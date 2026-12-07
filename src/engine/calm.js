import { HOST_TAG } from "./pageStyles.js";

const ATTR = "data-adapt-calm";
const KEEP = 'dialog, [role="dialog"], [role="alertdialog"], [aria-modal="true"], [role="alert"], [role="status"], [aria-live="polite"], [aria-live="assertive"], [popover]';

export function createCalm(doc) {
  let on = false;
  let observer = null;
  let timer = 0;

  function clear() {
    doc.querySelectorAll(`[${ATTR}]`).forEach((el) => el.removeAttribute(ATTR));
  }

  function scan() {
    timer = 0;
    if (!on || !doc.body) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const marks = [];
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_ELEMENT);
    for (let el = walker.nextNode(); el; el = walker.nextNode()) {
      if (el.localName === HOST_TAG || el.localName === "dialog") continue;
      if (el.hasAttribute(ATTR)) continue;
      const pos = getComputedStyle(el).position;
      if (pos !== "fixed" && pos !== "sticky") continue;
      if (pos === "sticky") {
        marks.push([el, "still"]);
        continue;
      }
      if (el.matches(KEEP) || el.querySelector(KEEP) || el.contains(doc.activeElement)) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const wide = r.width > vw * 0.6;
      if (wide && r.top < 8 && r.height < vh * 0.3) marks.push([el, "scroll"]);
      else if (!wide && r.width * r.height < vw * vh * 0.35) marks.push([el, "hide"]);
    }
    for (const [el, mark] of marks) el.setAttribute(ATTR, mark);
  }

  const later = () => {
    if (!timer) timer = setTimeout(scan, 400);
  };

  return {
    configure({ calm }) {
      if (calm === on) return;
      on = calm;
      clearTimeout(timer);
      timer = 0;
      if (on) {
        scan();
        observer = new MutationObserver(later);
        observer.observe(doc.documentElement, { childList: true, subtree: true });
        window.addEventListener("resize", later);
      } else {
        observer?.disconnect();
        observer = null;
        window.removeEventListener("resize", later);
        clear();
      }
    },
    destroy() {
      on = true;
      this.configure({ calm: false });
    },
  };
}
