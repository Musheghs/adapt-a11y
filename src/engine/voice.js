import { HOST_TAG } from "./pageStyles.js";
import { accName } from "./a11y.js";
import { trusted } from "./trusted.js";

const SR = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : undefined;
const chromium = typeof navigator !== "undefined" && /Chrome|Chromium|Edg\//.test(navigator.userAgent);
export const voiceSupported = !!SR && (!chromium || "processLocally" in SR.prototype);

const TARGETS =
  'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="checkbox"], [role="switch"], [role="tab"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="radio"], [role="combobox"], [role="treeitem"], [contenteditable=""], [contenteditable="true"], [tabindex]:not([tabindex="-1"])';
const FOCUSABLE = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, iframe, [contenteditable=""], [contenteditable="true"], [tabindex]:not([tabindex="-1"])';
const TEXTY = /^(text|search|email|url|tel|password|number)$/;

const norm = (s) =>
  (s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

function numberFrom(words, units) {
  const parts = words.split(" ").filter(Boolean);
  if (!parts.length) return null;
  if (parts.length === 1 && /^\d+$/.test(parts[0])) return Number(parts[0]);
  let total = 0;
  let current = 0;
  for (const w of parts) {
    if (w === "and") continue;
    if (/^\d+$/.test(w)) {
      current += Number(w);
      continue;
    }
    if (w === units.hundred) {
      current = (current || 1) * 100;
      continue;
    }
    if (!(w in units.words)) return null;
    current += units.words[w];
  }
  total += current;
  return total || null;
}

export function createVoice(doc, layer, { S, onState = () => {} }) {
  const V = S.voice;
  const C = V.commands;
  layer.insertAdjacentHTML("beforeend", trusted('<div class="voice-marks" aria-hidden="true" hidden></div>'));
  const marks = layer.querySelector(".voice-marks");
  let on = false;
  let rec = null;
  let lang = "";
  let restartTimer = 0;
  let quickEnds = 0;
  let startedAt = 0;
  let numbered = [];
  let numbersOn = false;
  let markTimer = 0;
  let state = { status: "off", heard: "", message: "", interim: false, help: false };

  const set = (patch) => {
    state = { ...state, ...patch };
    onState({ ...state });
  };
  const pageLang = () => doc.documentElement.lang || navigator.language || "en";
  const regional = (l) => (l.includes("-") ? l : (navigator.languages || []).find((x) => x.toLowerCase().startsWith(`${l.toLowerCase()}-`)) || l);

  const visible = (el) => {
    if (el.closest(HOST_TAG) || el.closest("[inert]") || el.matches(":disabled") || el.getAttribute("aria-disabled") === "true" || el.getAttribute("aria-hidden") === "true") return null;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) return null;
    const x = Math.min(Math.max(r.left + Math.min(r.width / 2, 12), 1), innerWidth - 1);
    const y = Math.min(Math.max(r.top + r.height / 2, 1), innerHeight - 1);
    const top = doc.elementFromPoint(x, y);
    if (top && top !== el && !el.contains(top) && !top.contains(el) && !(top.localName === "label" && top.control === el) && !top.closest(HOST_TAG)) return null;
    return r;
  };

  function targets() {
    const out = [];
    for (const el of doc.querySelectorAll(TARGETS)) {
      if (el.parentElement?.closest('a[href], button, [role="button"], [role="link"]') && !el.matches("input, select, textarea")) continue;
      const r = visible(el);
      if (r) out.push({ el, r });
    }
    return out;
  }

  function nameOf(el) {
    let name = accName(el);
    if (!name && el.matches("input, textarea, select")) name = el.getAttribute("placeholder") || el.getAttribute("name") || "";
    return norm(name);
  }

  function showNumbers(list = targets()) {
    numbered = list.map((t) => t.el);
    numbersOn = true;
    marks.replaceChildren(
      ...list.map(({ r }, i) => {
        const m = doc.createElement("span");
        m.className = "voice-mark";
        m.textContent = String(i + 1);
        m.style.transform = `translate(${Math.round(Math.max(2, Math.min(r.left - 8, innerWidth - 28)))}px, ${Math.round(Math.max(2, Math.min(r.top - 11, innerHeight - 22)))}px)`;
        return m;
      }),
    );
    marks.hidden = false;
  }

  function hideNumbers() {
    numbersOn = false;
    numbered = [];
    marks.replaceChildren();
    marks.hidden = true;
  }

  function refreshNumbers() {
    clearTimeout(markTimer);
    if (!numbersOn) return;
    marks.hidden = true;
    markTimer = setTimeout(() => numbersOn && showNumbers(), 220);
  }

  function activate(el) {
    if (el.matches("input, textarea, select, [contenteditable]") && !el.matches('input[type="checkbox"], input[type="radio"], input[type="button"], input[type="submit"], input[type="reset"], input[type="image"], input[type="file"], input[type="color"], input[type="range"]')) {
      el.focus();
      if (el.localName === "select") {
        try {
          el.showPicker();
        } catch {}
      }
      return;
    }
    el.focus({ preventScroll: true });
    el.click();
  }

  function pickName(name) {
    const list = targets();
    let best = [];
    let score = 0;
    for (const t of list) {
      const n = nameOf(t.el);
      if (!n) continue;
      const s = n === name ? 3 : n.startsWith(`${name} `) || n.endsWith(` ${name}`) ? 2 : ` ${n} `.includes(` ${name} `) ? 1.5 : n.includes(name) ? 1 : 0;
      if (s > score) {
        score = s;
        best = [t];
      } else if (s && s === score) best.push(t);
    }
    return best;
  }

  function editable() {
    const a = doc.activeElement;
    if (!a || a === doc.body) return null;
    if (a.isContentEditable || a.localName === "textarea" || (a.localName === "input" && TEXTY.test(a.type || "text"))) return a;
    return null;
  }

  function typeText(text) {
    const el = editable();
    if (!el) return false;
    if (!doc.execCommand?.("insertText", false, text)) {
      if ("value" in el) {
        const start = el.selectionStart ?? el.value.length;
        const end = el.selectionEnd ?? el.value.length;
        el.setRangeText?.(text, start, end, "end");
        el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: text }));
      }
    }
    return true;
  }

  function step(dir) {
    const list = [...doc.querySelectorAll(FOCUSABLE)].filter((el) => !el.closest(HOST_TAG) && !el.matches(":disabled") && el.getClientRects().length);
    if (!list.length) return;
    const i = list.indexOf(doc.activeElement);
    const next = list[(i + dir + list.length) % list.length] || list[0];
    next.focus();
  }

  function enter() {
    const a = doc.activeElement;
    if (!a || a === doc.body) return false;
    if (a.localName === "textarea" || a.isContentEditable) return typeText("\n");
    if (a.localName === "input" && a.form && !a.matches('[type="checkbox"], [type="radio"]')) {
      if (a.form.requestSubmit) a.form.requestSubmit();
      else a.form.submit();
      return true;
    }
    a.click();
    return true;
  }

  const starts = (text, list) => list.map(norm).find((p) => text === p || text.startsWith(`${p} `));

  function run(raw) {
    const text = norm(raw);
    if (!text) return;
    set({ heard: raw.trim(), message: "", interim: false, help: false });
    const say = (message) => set({ message });
    const exact = (key) => C[key].map(norm).includes(text);
    const num = numberFrom(text, V.numbers);

    if (numbersOn && num && num <= numbered.length) {
      const el = numbered[num - 1];
      hideNumbers();
      if (el?.isConnected) activate(el);
      return;
    }
    if (exact("stop")) return off();
    if (exact("help")) return set({ help: true });
    if (exact("showNumbers")) return showNumbers();
    if (exact("hideNumbers")) return hideNumbers();
    if (exact("scrollDown")) return scrollBy({ top: innerHeight * 0.8, behavior: "smooth" });
    if (exact("scrollUp")) return scrollBy({ top: -innerHeight * 0.8, behavior: "smooth" });
    if (exact("top")) return scrollTo({ top: 0, behavior: "smooth" });
    if (exact("bottom")) return scrollTo({ top: doc.documentElement.scrollHeight, behavior: "smooth" });
    if (exact("back")) return history.back();
    if (exact("forward")) return history.forward();
    if (exact("enter")) return enter() || say(V.nothingFocused);
    if (exact("next")) return step(1);
    if (exact("previous")) return step(-1);
    if (exact("clear")) {
      const el = editable();
      if (!el) return say(V.nothingFocused);
      if ("value" in el) {
        el.select?.();
        if (!doc.execCommand?.("delete")) {
          el.value = "";
          el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContent" }));
        }
      } else el.textContent = "";
      return;
    }
    const typed = starts(text, C.type);
    if (typed) {
      const words = raw.trim().split(/\s+/).slice(typed.split(" ").length).join(" ");
      if (!words) return;
      return typeText(words) || say(V.nothingFocused);
    }
    const verb = starts(text, C.click);
    const rest = verb ? text.slice(verb.length).trim() : text;
    const n = numberFrom(rest, V.numbers);
    if (verb && n) {
      if (!numbersOn) {
        showNumbers();
        return say(V.numbersShown);
      }
      const el = numbered[n - 1];
      if (!el?.isConnected) return say(V.noNumber.replace("{n}", n));
      hideNumbers();
      return activate(el);
    }
    if (numbersOn && num) return say(V.noNumber.replace("{n}", num));
    if (!verb) return say(V.unknown.replace("{text}", raw.trim()));
    if (!rest) return;
    const found = pickName(rest);
    if (!found.length) return say(V.notFound.replace("{name}", rest));
    if (found.length === 1) {
      hideNumbers();
      return activate(found[0].el);
    }
    showNumbers(found);
    say(V.which);
  }

  function listen() {
    if (!on) return;
    const r = new SR();
    r.lang = lang;
    r.continuous = true;
    r.interimResults = true;
    r.maxAlternatives = 1;
    if ("processLocally" in r) r.processLocally = true;
    rec = r;
    startedAt = performance.now();
    r.onstart = () => rec === r && set({ status: "listening" });
    r.onresult = (e) => {
      if (rec !== r) return;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i];
        const said = result[0]?.transcript || "";
        if (result.isFinal) run(said);
        else set({ heard: said.trim(), message: "", interim: true });
      }
    };
    r.onerror = (e) => {
      if (rec !== r) return;
      if (e.error === "not-allowed" || e.error === "service-not-allowed" || e.error === "audio-capture") {
        set({ status: "blocked" });
        rec = null;
        return;
      }
      if (e.error === "language-not-supported" || e.error === "network") {
        set({ status: "unavailable" });
        rec = null;
      }
    };
    r.onend = () => {
      if (rec !== r || !on) return;
      quickEnds = performance.now() - startedAt < 1500 ? quickEnds + 1 : 0;
      if (quickEnds > 5) {
        set({ status: "unavailable" });
        rec = null;
        return;
      }
      restartTimer = setTimeout(listen, Math.min(250 * 2 ** quickEnds, 4000));
    };
    try {
      r.start();
    } catch {
      restartTimer = setTimeout(listen, 800);
    }
  }

  async function start() {
    lang = regional(pageLang());
    set({ status: "starting", heard: "", message: "", interim: false, help: false });
    if ("processLocally" in SR.prototype && typeof SR.available === "function") {
      let status = "unavailable";
      try {
        status = await SR.available({ langs: [lang], processLocally: true });
        if (status === "downloadable" || status === "downloading") {
          set({ status: "downloading" });
          status = (await SR.install({ langs: [lang], processLocally: true })) ? "available" : "unavailable";
        }
      } catch {
        status = "unavailable";
      }
      if (!on) return;
      if (status !== "available") return set({ status: "unavailable" });
    }
    listen();
  }

  function onVisible() {
    if (on && doc.visibilityState === "visible" && !rec && state.status === "listening") listen();
  }

  function off() {
    onState({ ...state, status: "off", turnOff: true });
  }

  function stop() {
    clearTimeout(restartTimer);
    const r = rec;
    rec = null;
    try {
      r?.abort();
    } catch {}
    hideNumbers();
    set({ status: "off", heard: "", message: "", interim: false, help: false });
  }

  function listenPage(want) {
    const m = want ? "addEventListener" : "removeEventListener";
    window[m]("scroll", refreshNumbers, { passive: true, capture: true });
    window[m]("resize", refreshNumbers);
    doc[m]("visibilitychange", onVisible);
  }

  return {
    configure({ voiceControl }) {
      const want = !!voiceControl && voiceSupported;
      if (want === on) return;
      on = want;
      listenPage(on);
      on ? start() : stop();
    },
    run,
    destroy() {
      this.configure({});
      marks.remove();
    },
  };
}
