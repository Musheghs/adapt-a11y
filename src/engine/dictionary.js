import { HOST_TAG } from "./pageStyles.js";
import { base } from "./translate.js";
import { trusted } from "./trusted.js";

const ENDPOINT = "https://en.wiktionary.org/api/rest_v1/page/definition/";
const MAX_WORDS = 4;
const MAX_CHARS = 48;
const EDGE = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu;

const cache = new Map();

function plain(html) {
  const d = new DOMParser().parseFromString(trusted(`<body>${html}</body>`), "text/html");
  d.querySelectorAll("style, script, link, sup.reference, .usage-label-sense:empty").forEach((n) => n.remove());
  return d.body.textContent.replace(/\s+/g, " ").trim();
}

export async function define(word, lang = "en") {
  const key = `${lang}|${word}`;
  if (cache.has(key)) return cache.get(key);
  const tries = [word, word.toLowerCase()].filter((w, i, a) => a.indexOf(w) === i);
  let data = null;
  let found = word;
  for (const w of tries) {
    const res = await fetch(ENDPOINT + encodeURIComponent(w.replace(/ /g, "_")), {
      headers: { accept: "application/json" },
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    if (res.ok) {
      data = await res.json();
      found = w;
      break;
    }
    if (res.status !== 404) throw new Error(`Wiktionary ${res.status}`);
  }
  if (!data) {
    cache.set(key, null);
    return null;
  }
  const want = base(lang);
  const groups = data[want] || data.en || Object.values(data)[0] || [];
  const entries = groups
    .map((g) => ({
      partOfSpeech: g.partOfSpeech,
      language: g.language,
      definitions: (g.definitions || [])
        .map((d) => ({
          text: plain(d.definition || ""),
          example: d.parsedExamples?.[0]?.example ? plain(d.parsedExamples[0].example) : d.examples?.[0] ? plain(d.examples[0]) : "",
        }))
        .filter((d) => d.text)
        .slice(0, 3),
    }))
    .filter((g) => g.definitions.length)
    .slice(0, 3);
  const language = entries[0]?.language || "";
  const result = entries.length
    ? { word: found, lang: data[want] ? want : base(Object.keys(data)[0]), language, entries, url: `https://en.wiktionary.org/wiki/${encodeURIComponent(found.replace(/ /g, "_"))}${language ? `#${encodeURIComponent(language)}` : ""}` }
    : null;
  cache.set(key, result);
  return result;
}

export function createDictionary(doc, layer, { S, icon, reader }) {
  const D = S.dictionary;
  layer.insertAdjacentHTML(
    "beforeend",
    trusted(`<div class="dictionary" role="dialog" aria-labelledby="dict-word" tabindex="-1" hidden>
      <div class="dictionary-header">
        <div class="dictionary-titles">
          <p class="dictionary-word" id="dict-word"></p>
          <p class="dictionary-meta"></p>
        </div>
        <button type="button" class="dictionary-button" data-dict="say" aria-label="${D.pronounce}">${icon("volume-2", { size: 16 })}</button>
        <button type="button" class="dictionary-button" data-dict="close" aria-label="${D.close}">${icon("x", { size: 14 })}</button>
      </div>
      <div class="dictionary-body"></div>
      <p class="dictionary-footer"><a class="dictionary-source" target="_blank" rel="noopener noreferrer">${D.source} ${icon("arrow-up-right", { size: 12 })}</a></p>
    </div>
    <div class="sr-only" aria-live="polite" data-dict-live></div>`),
  );
  const card = layer.querySelector(".dictionary");
  const body = card.querySelector(".dictionary-body");
  const live = layer.querySelector("[data-dict-live]");
  const sayBtn = card.querySelector('[data-dict="say"]');

  let enabled = false;
  let range = null;
  let current = null;
  let lookup = 0;
  let returnFocus = null;
  let frame = 0;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const langName = (code) => {
    try {
      return new Intl.DisplayNames([S.locale || navigator.language || "en"], { type: "language" }).of(code) || code;
    } catch {
      return code;
    }
  };

  function place() {
    if (frame || card.hidden || !range) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const r = range.getBoundingClientRect();
      if (!r.width && !r.height) return close();
      const c = card.getBoundingClientRect();
      const gap = 10;
      let x = r.left + r.width / 2 - c.width / 2;
      let y = r.bottom + gap;
      if (y + c.height > window.innerHeight - 8) y = r.top - c.height - gap;
      x = Math.max(8, Math.min(x, window.innerWidth - c.width - 8));
      y = Math.max(8, Math.min(y, window.innerHeight - c.height - 8));
      card.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      card.dataset.side = y < r.top ? "above" : "below";
    });
  }

  function render(result, word, lang, translation) {
    current = { word: result?.word || word, lang };
    card.querySelector(".dictionary-word").textContent = current.word;
    card.querySelector(".dictionary-meta").textContent = [result?.language || langName(lang), translation ? `${langName(translation.to)}: ${translation.text}` : ""].filter(Boolean).join(" · ");
    sayBtn.hidden = !reader?.supported;
    const source = card.querySelector(".dictionary-source");
    if (!result) {
      body.innerHTML = trusted(`<p class="dictionary-empty">${esc(D.notFound)}</p>`);
      source.href = `https://en.wiktionary.org/w/index.php?search=${encodeURIComponent(word)}`;
      return;
    }
    source.href = result.url;
    body.innerHTML = trusted(result.entries
      .map(
        (g) => `<section class="dictionary-sense">
          <h3 class="dictionary-part-of-speech">${esc(g.partOfSpeech)}</h3>
          <ol>${g.definitions.map((d) => `<li><span>${esc(d.text)}</span>${d.example ? `<q>${esc(d.example)}</q>` : ""}</li>`).join("")}</ol>
        </section>`,
      )
      .join(""));
  }

  async function translateWord(word, from) {
    const to = base(navigator.language || "en");
    if (!self.Translator?.create || !from || from === to) return null;
    try {
      const t = await self.Translator.create({ sourceLanguage: from, targetLanguage: to });
      const text = await t.translate(word);
      t.destroy?.();
      return text && text.toLowerCase() !== word.toLowerCase() ? { to, text } : null;
    } catch {
      return null;
    }
  }

  async function open(word, r, { viaKeyboard = false } = {}) {
    const id = ++lookup;
    range = r;
    const el = r.startContainer.nodeType === Node.ELEMENT_NODE ? r.startContainer : r.startContainer.parentElement;
    const lang = base(el?.closest("[lang]")?.getAttribute("lang") || doc.documentElement.lang || "en");
    exit?.cancel();
    exit = null;
    card.hidden = false;
    card.classList.remove("is-in");
    void card.offsetWidth;
    card.classList.add("is-in");
    card.querySelector(".dictionary-word").textContent = word;
    card.querySelector(".dictionary-meta").textContent = langName(lang);
    body.innerHTML = trusted(`<div class="dictionary-loading" aria-label="${esc(D.loading)}"><i></i><i></i><i></i></div>`);
    sayBtn.hidden = !reader?.supported;
    current = { word, lang };
    place();
    if (viaKeyboard) {
      returnFocus = doc.activeElement;
      card.focus({ preventScroll: true });
    }
    try {
      const [result, translation] = await Promise.all([define(word, lang), translateWord(word, lang)]);
      if (id !== lookup) return;
      render(result, word, lang, translation);
      const first = result?.entries[0]?.definitions[0]?.text;
      live.textContent = first ? `${current.word}: ${first}` : D.notFound;
    } catch {
      if (id !== lookup) return;
      body.innerHTML = trusted(`<p class="dictionary-empty">${esc(D.offline)}</p>`);
    }
    place();
  }

  let exit = null;
  function close() {
    if (card.hidden || exit) return;
    lookup++;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) card.hidden = true;
    else {
      const leaving = card.animate([{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 6px" }], { duration: 160, easing: "cubic-bezier(0.4, 0, 0.2, 1)" });
      exit = leaving;
      leaving.onfinish = () => {
        if (exit !== leaving) return;
        exit = null;
        card.hidden = true;
      };
    }
    range = null;
    live.textContent = "";
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
  }

  function selectedWord() {
    const sel = doc.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const text = sel.toString().replace(/\s+/g, " ").replace(EDGE, "");
    if (!text || text.length > MAX_CHARS || text.split(" ").length > MAX_WORDS) return null;
    const node = sel.anchorNode?.nodeType === Node.ELEMENT_NODE ? sel.anchorNode : sel.anchorNode?.parentElement;
    if (!node || node.closest(HOST_TAG) || node.closest("input, textarea, [contenteditable='true'], [contenteditable=''], [data-adapt-ignore]")) return null;
    return { word: text, range: sel.getRangeAt(0).cloneRange() };
  }

  function onDblClick(e) {
    if (!enabled || e.target?.closest?.(HOST_TAG)) return;
    const hit = selectedWord();
    if (hit) open(hit.word, hit.range);
  }
  function onKey(e) {
    if (e.key === "Escape" && !card.hidden) {
      e.stopPropagation();
      return close();
    }
    if (!enabled || !e.altKey || !e.shiftKey || e.code !== "KeyD") return;
    const hit = selectedWord();
    if (!hit) return;
    e.preventDefault();
    open(hit.word, hit.range, { viaKeyboard: true });
  }
  function onPointerDown(e) {
    if (card.hidden) return;
    if (e.composedPath().includes(card)) return;
    close();
  }
  const onMove = () => place();

  card.addEventListener("click", (e) => {
    const b = e.target.closest("[data-dict]");
    if (!b) return;
    if (b.dataset.dict === "close") close();
    if (b.dataset.dict === "say" && current) reader?.say?.(current.word, current.lang);
  });
  card.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
    }
  });

  function listen(on) {
    const m = on ? "addEventListener" : "removeEventListener";
    doc[m]("dblclick", onDblClick);
    doc[m]("keydown", onKey, true);
    doc[m]("pointerdown", onPointerDown, true);
    window[m]("scroll", onMove, { passive: true, capture: true });
    window[m]("resize", onMove);
  }

  return {
    configure(s) {
      const on = !!s.dictionary;
      if (on === enabled) return;
      enabled = on;
      listen(on);
      if (!on) close();
    },
    lookup: (word, r) => open(word, r),
    close,
    destroy() {
      if (enabled) listen(false);
      enabled = false;
      close();
      card.remove();
      live.remove();
    },
  };
}
