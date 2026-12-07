import { HOST_TAG, HIGHLIGHT_COLORS } from "./pageStyles.js";
import { accName, isVisible } from "./a11y.js";

const BLOCKS =
  "p, li, h1, h2, h3, h4, h5, h6, td, th, dt, dd, blockquote, figcaption, caption, label, legend, summary, pre";
const INTERACTIVE =
  'a[href], button, input, select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="switch"], [role="checkbox"], [contenteditable=""], [contenteditable="true"]';
const SKIP_IN_PAGE = 'nav, header, footer, aside, [role="navigation"], [role="banner"], [role="contentinfo"], [aria-hidden="true"], script, style, noscript, template';
const CHUNK = 220;

export function createReader(doc, { onChange }) {
  const synth = window.speechSynthesis;
  const supported = !!synth && typeof window.SpeechSynthesisUtterance === "function";
  const canHighlight = typeof window.Highlight === "function" && !!window.CSS?.highlights;

  let opts = { speakClick: false, speakSelection: false, speakFocus: false, rate: 1, voice: "", highlight: true, mode: "both" };
  let session = 0;
  let speaking = false;
  let what = "";
  let current = null;
  let keyboard = false;
  let listening = false;
  const voiceListeners = new Set();

  if (supported) {
    synth.addEventListener?.("voiceschanged", () => voiceListeners.forEach((fn) => fn()));
  }

  const pageLang = () => doc.documentElement.lang || navigator.language || "en";

  function voices(lang = pageLang()) {
    if (!supported) return [];
    const want = lang.toLowerCase();
    const base = want.split("-")[0];
    const score = (v) => {
      const l = v.lang.toLowerCase().replace("_", "-");
      return (l === want ? 4 : l.split("-")[0] === base ? 2 : 0) + (v.localService ? 1 : 0) + (v.default ? 0.5 : 0);
    };
    return synth
      .getVoices()
      .filter((v) => score(v) >= 2)
      .sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
  }

  function voiceFor(lang) {
    if (opts.voice) {
      const chosen = synth.getVoices().find((v) => v.voiceURI === opts.voice);
      if (chosen && chosen.lang.toLowerCase().split(/[-_]/)[0] === lang.toLowerCase().split("-")[0]) return chosen;
    }
    return voices(lang)[0];
  }

  function textMap(el, skip = '[aria-hidden="true"], script, style') {
    const parts = [];
    let text = "";
    const walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const p = n.parentElement;
      if (!n.data.trim() || !p || p.closest(skip) || p.closest(`${HOST_TAG}, [data-adapt-ignore]`) || !isVisible(p)) continue;
      if (text && !/\s$/.test(text)) text += " ";
      parts.push({ node: n, start: text.length });
      text += n.data;
    }
    return { text, parts };
  }

  function chunks(text) {
    const out = [];
    const re = /[^.!?\n]+(?:[.!?]+|\n+|$)\s*/g;
    let buf = "";
    let start = 0;
    let m;
    while ((m = re.exec(text)) && m[0]) {
      if (buf && buf.length + m[0].length > CHUNK) {
        out.push({ text: buf, start });
        buf = "";
      }
      if (!buf) start = m.index;
      buf += m[0];
    }
    if (buf.trim()) out.push({ text: buf, start });
    return out.length ? out : [{ text, start: 0 }];
  }

  function point(parts, index) {
    let part = null;
    for (const p of parts) {
      if (p.start <= index) part = p;
      else break;
    }
    if (!part) return null;
    return { node: part.node, offset: Math.max(0, Math.min(part.node.data.length, index - part.start)) };
  }

  function range(parts, from, to) {
    const a = point(parts, from);
    const b = point(parts, to);
    if (!a || !b) return null;
    const r = doc.createRange();
    r.setStart(a.node, a.offset);
    r.setEnd(b.node, b.offset);
    return r;
  }

  function mark(name, r) {
    if (!canHighlight || !opts.highlight || !r) return;
    CSS.highlights.set(name, new Highlight(r));
  }

  function clearMarks() {
    if (canHighlight) {
      CSS.highlights.delete("adapt-word");
      CSS.highlights.delete("adapt-sentence");
    }
    current?.removeAttribute("data-adapt-reading");
    current = null;
  }

  let told = "";
  function setSpeaking(v, { stalled = false } = {}) {
    if (!v) what = "";
    if (speaking === v && told === what && !stalled) return;
    speaking = v;
    told = what;
    onChange({ speaking, stalled, what });
    syncListeners();
  }

  const GAP = 80;
  const STALL = 3000;
  let watchdog = 0;
  let pendingStart = 0;

  function speak(text, { parts = null, el = null, follow = false, voice = null, kind = "other" } = {}) {
    if (!supported || !text.trim()) return;
    const busy = synth.speaking || synth.pending;
    stop(false);
    const id = session;
    what = kind;
    current = el;
    setSpeaking(true);
    clearTimeout(pendingStart);
    if (busy) pendingStart = setTimeout(() => id === session && queue(text, { parts, el, follow, voice, id }), GAP);
    else queue(text, { parts, el, follow, voice, id });
  }

  function queue(text, { parts, el, follow, voice, id }) {
    if (el && !follow) el.setAttribute("data-adapt-reading", "");
    const lang = el?.closest("[lang]")?.getAttribute("lang") || pageLang();
    const v = voice || voiceFor(lang);
    const words = opts.mode !== "sentences";
    const sentences = opts.mode !== "words";
    const pieces = chunks(text);
    let started = false;
    pieces.forEach((c, i) => {
      const u = new SpeechSynthesisUtterance(c.text);
      u.lang = v?.lang || lang;
      if (v) u.voice = v;
      u.rate = opts.rate;
      u.onstart = () => {
        if (id !== session) return;
        if (!started) {
          started = true;
          clearTimeout(watchdog);
        }
        if (!parts) return;
        const r = range(parts, c.start, c.start + c.text.trimEnd().length);
        if (sentences) mark("adapt-sentence", r);
        if (follow && r) {
          const box = r.getBoundingClientRect();
          if (box.top < 0 || box.bottom > window.innerHeight) {
            const reduce = doc.documentElement.hasAttribute("data-adapt-motion") || matchMedia("(prefers-reduced-motion: reduce)").matches;
            r.startContainer.parentElement?.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
          }
        }
      };
      u.onboundary = (e) => {
        if (id !== session || !parts || !words || (e.name && e.name !== "word")) return;
        const at = c.start + e.charIndex;
        const len = e.charLength || (text.slice(at).match(/^\S+/)?.[0].length ?? 0);
        if (len) mark("adapt-word", range(parts, at, at + len));
      };
      u.onerror = (e) => {
        if (id !== session || e.error === "interrupted" || e.error === "canceled") return;
        if (!started) {
          stop(false);
          setSpeaking(false, { stalled: true });
        } else finish();
      };
      if (i === pieces.length - 1) u.onend = () => id === session && finish();
      synth.speak(u);
    });
    synth.resume?.();
    clearTimeout(watchdog);
    watchdog = setTimeout(() => {
      if (id !== session || started) return;
      stop(false);
      setSpeaking(false, { stalled: true });
    }, STALL);
  }

  function finish() {
    clearTimeout(watchdog);
    clearMarks();
    setSpeaking(false);
  }

  function stop(notify = true) {
    session++;
    clearTimeout(watchdog);
    clearTimeout(pendingStart);
    if (supported) synth.cancel();
    clearMarks();
    if (notify) setSpeaking(false);
  }

  function selectionText() {
    const sel = doc.getSelection();
    const text = sel && !sel.isCollapsed ? sel.toString() : "";
    return text.trim().length > 1 ? text : "";
  }

  const inside = (t) => !(t instanceof Element) || !!t.closest(HOST_TAG);

  function onPointerUp(e) {
    if (!opts.speakSelection || e.button !== 0 || inside(e.target)) return;
    setTimeout(() => {
      const text = selectionText();
      if (text) speak(text);
    });
  }

  function onClick(e) {
    keyboard = false;
    if (!opts.speakClick || e.button !== 0 || inside(e.target) || selectionText()) return;
    const t = e.target;
    const control = t.closest(INTERACTIVE);
    if (control) return speak(accName(control), { el: control });
    const block = t.closest(BLOCKS) || (t !== doc.body && t !== doc.documentElement ? t : null);
    if (!block) return;
    const { text, parts } = textMap(block);
    speak(text, { parts, el: block });
  }

  function onKeyDown(e) {
    keyboard = true;
    if (e.key === "Escape" && speaking) stop();
  }

  function onFocus(e) {
    if (!opts.speakFocus || !keyboard || inside(e.target) || !(e.target instanceof Element)) return;
    const name = accName(e.target);
    if (name) speak(name, { el: e.target });
  }

  function syncListeners() {
    const want = supported && (opts.speakClick || opts.speakSelection || opts.speakFocus || speaking);
    if (want === listening) return;
    listening = want;
    const m = want ? "addEventListener" : "removeEventListener";
    doc[m]("click", onClick, true);
    doc[m]("pointerup", onPointerUp, true);
    doc[m]("focusin", onFocus, true);
    doc[m]("keydown", onKeyDown, true);
  }

  return {
    supported,
    get speaking() {
      return speaking;
    },
    get what() {
      return what;
    },
    voices,
    onVoices(fn) {
      voiceListeners.add(fn);
      return () => voiceListeners.delete(fn);
    },
    configure(s) {
      opts = {
        speakClick: s.speakClick,
        speakSelection: s.speakSelection,
        speakFocus: s.speakFocus,
        rate: s.speechRate,
        voice: s.speechVoice,
        highlight: s.highlightSpeech,
        mode: s.highlightMode,
      };
      const hl = HIGHLIGHT_COLORS[s.highlightColor];
      if (hl && s.highlightColor !== "yellow") doc.documentElement.style.setProperty("--adapt-hl", hl);
      else doc.documentElement.style.removeProperty("--adapt-hl");
      syncListeners();
    },
    readPage() {
      const main = doc.querySelector('main, [role="main"]') || doc.body;
      const { text, parts } = textMap(main, SKIP_IN_PAGE);
      speak(text, { parts, el: main, follow: true, kind: "page" });
    },
    readElement(el) {
      const { text, parts } = textMap(el, SKIP_IN_PAGE);
      speak(text, { parts, el, follow: true, kind: "page" });
    },
    sample(voiceURI, text) {
      const v = synth.getVoices().find((x) => x.voiceURI === voiceURI);
      speak(text, { voice: v || null, kind: "sample" });
    },
    say(text, lang) {
      speak(text, { voice: voiceFor(lang || pageLang()) || null });
    },
    stop,
    destroy() {
      stop(false);
      opts = { ...opts, speakClick: false, speakSelection: false, speakFocus: false };
      speaking = false;
      syncListeners();
      doc.documentElement.style.removeProperty("--adapt-hl");
    },
  };
}
