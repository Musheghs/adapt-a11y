import { icon } from "./icons.js";
import { esc, uid } from "./controls.js";
import { fill } from "../strings.js";
import { isVisible } from "../engine/a11y.js";
import { trusted } from "../engine/trusted.js";
import { articleToEpub } from "../engine/epub.js";

const SEND_TO_KINDLE = "https://www.amazon.com/sendtokindle";

const READER_THEMES = {
  light: { bg: "#ffffff", fg: "#1d1d1f", muted: "#6e6e73", link: "#0066cc", rule: "#d2d2d7", bar: "rgb(255 255 255 / 0.92)" },
  sepia: { bg: "#f8f1e3", fg: "#4f321c", muted: "#795a40", link: "#8a4511", rule: "#e2d4b8", bar: "rgb(248 241 227 / 0.94)" },
  gray: { bg: "#4a4a4d", fg: "#ececec", muted: "#cdcdd0", link: "#a6d4ff", rule: "#5f5f63", bar: "rgb(74 74 77 / 0.94)" },
  dark: { bg: "#121212", fg: "#d6d6d6", muted: "#9d9d9d", link: "#6cb4ff", rule: "#2c2c2e", bar: "rgb(18 18 18 / 0.94)" },
};

const KEEP = new Set([
  "H1", "H2", "H3", "H4", "H5", "H6", "P", "UL", "OL", "LI", "BLOCKQUOTE", "PRE", "CODE", "FIGURE", "FIGCAPTION", "IMG",
  "TABLE", "THEAD", "TBODY", "TFOOT", "TR", "TH", "TD", "CAPTION", "A", "STRONG", "EM", "B", "I", "MARK", "BR", "HR",
  "DL", "DT", "DD", "SUB", "SUP", "Q", "CITE", "ABBR", "TIME", "KBD",
]);
const DROP =
  'script, style, noscript, template, svg, canvas, iframe, video, audio, object, embed, form, button, input, select, textarea, nav, aside, footer, dialog, [role="navigation"], [role="banner"], [role="contentinfo"], [role="complementary"], [role="dialog"], [aria-hidden="true"], [hidden], adapt-widget';

export function createReaderView({ doc, mount, store, engine, S, stacks, onClose }) {
  const R = S.reader;
  const fonts = {
    system: '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "Segoe UI", Roboto, sans-serif',
    serif: '"New York", ui-serif, "Iowan Old Style", "Charter", Georgia, serif',
    legible: stacks.legible,
    dyslexia: stacks.dyslexia,
  };
  const fontSelect = uid("rf");
  const themeName = uid("rt");

  const dialog = doc.createElement("dialog");
  dialog.className = "reader";
  dialog.setAttribute("aria-labelledby", "adapt-reader-title");
  dialog.innerHTML = trusted(`
    <div class="reader-bar" role="toolbar" aria-label="${esc(R.title)}">
      <button type="button" class="reader-button" data-r="close" aria-label="${esc(R.close)}">${icon("x", { size: 16 })}</button>
      <span class="reader-spacer"></span>
      <span class="reader-group">
        <button type="button" class="reader-button" data-r="smaller" aria-label="${esc(R.smaller)}"><span class="reader-smaller" aria-hidden="true">A</span></button>
        <button type="button" class="reader-button" data-r="larger" aria-label="${esc(R.larger)}"><span class="reader-larger" aria-hidden="true">A</span></button>
      </span>
      <span class="reader-themes" role="radiogroup" aria-label="${esc(R.theme)}">
        ${Object.keys(READER_THEMES)
          .map(
            (k) =>
              `<label class="reader-theme" data-style="--theme-background:${READER_THEMES[k].bg};--theme-text:${READER_THEMES[k].fg}"><input type="radio" name="${themeName}" value="${k}" aria-label="${esc(R.themes[k])}"><span aria-hidden="true">Aa</span></label>`,
          )
          .join("")}
      </span>
      <label class="sr-only" for="${fontSelect}">${esc(R.font)}</label>
      <span class="reader-select-wrap">
        <select class="reader-select" id="${fontSelect}">
          ${Object.keys(fonts).map((k) => `<option value="${k}">${esc(R.fonts[k])}</option>`).join("")}
        </select>${icon("chevron-down", { size: 14, cls: "icon reader-chevron" })}
      </span>
      <button type="button" class="reader-listen reader-kindle" data-r="kindle" aria-label="${esc(R.kindleLabel)}">${icon("send", { size: 14 })}<span>${esc(R.kindle)}</span></button>
      ${engine.readerSupported ? `<button type="button" class="reader-listen" data-r="listen">${icon("play", { size: 14 })}<span>${esc(R.listen)}</span></button>` : ""}
    </div>
    <div class="reader-scroll">
      <article class="reader-doc"></article>
    </div>`);
  mount.append(dialog);

  const article = dialog.querySelector(".reader-doc");
  const listenBtn = dialog.querySelector('[data-r="listen"]');
  let reading = false;

  function copyContent(node, into) {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        into.append(child.data);
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const el = child;
      if (el.matches(DROP) || (el.tagName !== "BR" && !isVisible(el))) continue;
      if (!KEEP.has(el.tagName)) {
        copyContent(el, into);
        continue;
      }
      if (el.tagName === "IMG") {
        const src = el.currentSrc || el.src;
        if (!src || !el.alt) continue;
        const img = doc.createElement("img");
        img.src = src;
        img.alt = el.alt;
        into.append(img);
        continue;
      }
      const copy = doc.createElement(el.tagName.toLowerCase());
      if (el.tagName === "A") {
        const href = el.getAttribute("href");
        if (href && !/^\s*javascript:/i.test(href)) copy.setAttribute("href", el.href);
      }
      if ((el.tagName === "TD" || el.tagName === "TH") && el.colSpan > 1) copy.colSpan = el.colSpan;
      if (el.tagName === "TH" && el.getAttribute("scope")) copy.setAttribute("scope", el.getAttribute("scope"));
      copyContent(el, copy);
      if (copy.textContent.trim() || copy.querySelector("img") || el.tagName === "BR" || el.tagName === "HR") into.append(copy);
    }
  }

  function build() {
    const src =
      doc.querySelector('main article, [role="main"] article') || doc.querySelector("article") || doc.querySelector('main, [role="main"]') || doc.body;
    const body = doc.createElement("div");
    copyContent(src, body);
    const words = (body.textContent.match(/\S+/g) || []).length;
    let h1 = body.querySelector("h1");
    const first = body.querySelector("h2, h3, h4, h5, h6");
    if (!h1 && first && body.firstElementChild === first) {
      h1 = doc.createElement("h1");
      h1.append(...first.childNodes);
      first.replaceWith(h1);
    }
    if (!h1) {
      h1 = doc.createElement("h1");
      h1.textContent = doc.title;
      body.prepend(h1);
    }
    h1.id = "adapt-reader-title";
    h1.tabIndex = -1;
    const meta = doc.createElement("p");
    meta.className = "reader-meta";
    meta.textContent = `${location.hostname || doc.title} · ${fill(R.minutes, { n: Math.max(1, Math.round(words / 230)) })}`;
    article.replaceChildren(meta, ...body.childNodes);
    if (words < 5) {
      const p = doc.createElement("p");
      p.textContent = R.empty;
      article.append(p);
    }
    article.lang = doc.documentElement.lang || "";
  }

  function sendToKindle() {
    const copy = article.cloneNode(true);
    copy.querySelector(".reader-meta")?.remove();
    for (const img of copy.querySelectorAll("img")) {
      const p = doc.createElement("p");
      const em = doc.createElement("em");
      em.textContent = img.alt;
      p.append(em);
      img.replaceWith(p);
    }
    for (const el of copy.querySelectorAll("*")) {
      for (const a of [...el.attributes]) if (!["href", "colspan", "scope"].includes(a.name)) el.removeAttribute(a.name);
    }
    const title = copy.querySelector("h1")?.textContent.trim() || doc.title || location.hostname;
    const source = doc.createElement("p");
    const link = doc.createElement("a");
    link.href = location.href;
    link.textContent = location.hostname || location.href;
    source.append(link);
    copy.prepend(source);
    copy.querySelector("h1") && copy.prepend(copy.querySelector("h1"));
    const serializer = new XMLSerializer();
    const body = [...copy.childNodes].map((n) => serializer.serializeToString(n)).join("");
    const file = articleToEpub({ title, lang: article.lang, source: location.href, body });
    const url = URL.createObjectURL(file);
    const a = doc.createElement("a");
    a.href = url;
    a.download = `${title.replace(/[\\/:*?"<>|]+/g, "").replace(/\s+/g, " ").trim().slice(0, 80) || "article"}.epub`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    window.open(SEND_TO_KINDLE, "_blank", "noopener");
  }

  function sync(s) {
    const t = READER_THEMES[s.readerTheme] || READER_THEMES.light;
    dialog.style.setProperty("--reader-background", t.bg);
    dialog.style.setProperty("--reader-text", t.fg);
    dialog.style.setProperty("--reader-text-secondary", t.muted);
    dialog.style.setProperty("--reader-link", t.link);
    dialog.style.setProperty("--reader-border", t.rule);
    dialog.style.setProperty("--reader-toolbar", t.bar);
    dialog.style.setProperty("--reader-font-size", String(s.readerSize));
    dialog.style.setProperty("--reader-font", fonts[s.readerFont]);
    dialog.dataset.theme = s.readerTheme;
    dialog.querySelectorAll(`input[name="${themeName}"]`).forEach((r) => (r.checked = r.value === s.readerTheme));
    dialog.querySelector(`#${fontSelect}`).value = s.readerFont;
    const step = 0.125;
    dialog.querySelector('[data-r="smaller"]').setAttribute("aria-disabled", String(s.readerSize <= 0.875));
    dialog.querySelector('[data-r="larger"]').setAttribute("aria-disabled", String(s.readerSize >= 2));
    dialog.dataset.step = String(step);
  }

  function setReading(on) {
    reading = on && dialog.open;
    if (!listenBtn) return;
    listenBtn.querySelector("span").textContent = reading ? R.stop : R.listen;
    listenBtn.querySelector("svg").outerHTML = trusted(icon(reading ? "square" : "play", { size: 14 }));
  }

  dialog.addEventListener("click", (e) => {
    const b = e.target.closest("[data-r]");
    if (b) {
      const s = store.get();
      const action = b.dataset.r;
      if (action === "close") dialog.close();
      if (action === "smaller" && s.readerSize > 0.875) store.set({ readerSize: Math.round((s.readerSize - 0.125) * 1000) / 1000 });
      if (action === "larger" && s.readerSize < 2) store.set({ readerSize: Math.round((s.readerSize + 0.125) * 1000) / 1000 });
      if (action === "kindle") sendToKindle();
      if (action === "listen") reading ? engine.stopReading() : engine.reader?.readElement(article);
      return;
    }
    const a = e.target.closest("a[href]");
    if (a && a.hash && a.pathname === location.pathname && a.host === location.host) {
      e.preventDefault();
      dialog.close();
      location.hash = a.hash;
    }
  });
  dialog.addEventListener("change", (e) => {
    if (e.target.name === themeName) store.set({ readerTheme: e.target.value });
    if (e.target.id === fontSelect) store.set({ readerFont: e.target.value });
  });
  dialog.addEventListener("close", () => {
    if (reading) engine.stopReading();
    onClose?.();
  });

  return {
    open() {
      build();
      sync(store.get());
      dialog.showModal();
      dialog.querySelector(".reader-scroll").scrollTop = 0;
      article.querySelector("#adapt-reader-title")?.focus();
    },
    sync,
    setReading,
    get isOpen() {
      return dialog.open;
    },
  };
}
