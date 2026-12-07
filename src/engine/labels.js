import { HOST_TAG } from "./pageStyles.js";
import { accName } from "./a11y.js";

const ATTR = "data-adapt-label";
const TARGETS = 'a[href], button, [role="button"], [role="link"], summary';

export function createIconLabels(doc) {
  let on = false;
  let observer = null;
  let timer = 0;

  function clear() {
    doc.querySelectorAll(`[${ATTR}]`).forEach((el) => el.removeAttribute(ATTR));
  }

  function scan() {
    timer = 0;
    if (!on || !doc.body) return;
    const marks = [];
    for (const el of doc.body.querySelectorAll(TARGETS)) {
      if (el.hasAttribute(ATTR) || el.closest(HOST_TAG)) continue;
      if (!el.querySelector("svg, img, i, [class*='icon' i]") && !el.matches("[class*='icon' i]")) continue;
      if ((el.innerText || "").trim()) continue;
      const name = accName(el) || el.getAttribute("title") || "";
      const label = name.replace(/\s+/g, " ").trim();
      if (label && label.length <= 40) marks.push([el, label]);
    }
    for (const [el, label] of marks) el.setAttribute(ATTR, label);
  }

  const later = () => {
    if (!timer) timer = setTimeout(scan, 400);
  };

  return {
    configure({ iconLabels }) {
      if (iconLabels === on) return;
      on = iconLabels;
      clearTimeout(timer);
      timer = 0;
      if (on) {
        scan();
        observer = new MutationObserver((records) => {
          if (records.some((r) => r.type === "childList" && [...r.addedNodes].some((n) => n.nodeType === 1 && !n.closest?.(HOST_TAG)))) later();
        });
        observer.observe(doc.documentElement, { childList: true, subtree: true });
      } else {
        observer?.disconnect();
        observer = null;
        clear();
      }
    },
    destroy() {
      this.configure({ iconLabels: false });
    },
  };
}
