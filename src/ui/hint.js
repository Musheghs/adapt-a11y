const EASE_IN = "cubic-bezier(0.22, 1, 0.36, 1)";
const EASE_OUT = "cubic-bezier(0.55, 0, 0.45, 1)";

export function slideHint(el, { reduced, every = 3200 }) {
  const doc = el.ownerDocument;
  const lead = doc.createElement("span");
  const words = doc.createElement("span");
  words.className = "slide-hint-words";
  el.append(lead, words);
  let terms = [];
  let i = 0;
  let current = null;
  let timer = 0;

  function show(text, animate) {
    const next = doc.createElement("span");
    next.className = "slide-hint-word";
    next.textContent = text;
    words.append(next);
    const old = current;
    current = next;
    if (!old) return;
    if (!animate) return old.remove();
    const move = !reduced();
    const out = move ? [{ translate: "0 0", opacity: 1 }, { translate: "0 -55%", opacity: 0 }] : [{ opacity: 1 }, { opacity: 0 }];
    const inn = move ? [{ translate: "0 55%", opacity: 0 }, { translate: "0 0", opacity: 1 }] : [{ opacity: 0 }, { opacity: 1 }];
    old.animate(out, { duration: 460, easing: EASE_OUT, fill: "forwards" }).onfinish = () => old.remove();
    next.animate(inn, { duration: 760, delay: 120, easing: EASE_IN, fill: "backwards" });
  }

  function tick() {
    if (terms.length < 2 || !el.offsetParent) return;
    i = (i + 1) % terms.length;
    show(`“${terms[i]}”`, true);
  }

  return {
    set(prefix, list = []) {
      terms = [...new Set(list.map((t) => t.trim()).filter(Boolean))];
      i = 0;
      lead.textContent = prefix;
      words.hidden = !terms.length;
      show(terms.length ? `“${terms[0]}”` : "", false);
      clearInterval(timer);
      if (terms.length > 1) timer = setInterval(tick, every);
    },
    stop() {
      clearInterval(timer);
    },
  };
}
