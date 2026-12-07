import { createAdapt } from "../../src/index.js";
import { translateServiceFromPage } from "../translate-service.js";
import { COLLECTIONS, POPULAR } from "./content.js";
import { icon } from "./icons.js";

const adapt = createAdapt({ check: true, statementUrl: "../#principles", translateService: translateServiceFromPage() });
window.adapt = adapt;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.hasAttribute("data-adapt-motion");
const COLORS = { start: "blue", visitors: "green", features: "purple", customize: "orange", language: "teal", developers: "indigo", faq: "pink" };

for (const el of $$("[data-icon]")) el.innerHTML = icon(el.dataset.icon, 18, 2);

const ARTICLES = COLLECTIONS.flatMap((col) => col.articles.map((a) => ({ ...a, col })));
const BY_SLUG = new Map(ARTICLES.map((a) => [a.slug, a]));
const plain = (html) => {
  const d = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  return d.body.textContent.replace(/\s+/g, " ").trim();
};
const INDEX = ARTICLES.map((a) => ({ a, title: a.title.toLowerCase(), summary: a.summary.toLowerCase(), text: plain(a.body), lower: plain(a.body).toLowerCase() }));

function renderNav(current) {
  const html = `
    <a class="nav-home${current ? "" : " is-current"}" href="#/"${current ? "" : ' aria-current="page"'}>${icon("book-open", 16, 2)}<span>Overview</span></a>
    ${COLLECTIONS.map(
      (col) => `<details class="nav-group" data-color="${COLORS[col.id]}"${current?.col === col ? " open" : ""}>
        <summary><span class="nav-dot">${icon(col.icon, 14, 2.25)}</span><span>${esc(col.title)}</span>${icon("chevron-down", 14, 2.5)}</summary>
        <ul>${col.articles
          .map((a) => `<li><a href="#/${a.slug}"${current === a ? ' aria-current="page" class="is-current"' : ""}>${esc(a.title)}</a></li>`)
          .join("")}</ul>
      </details>`,
    ).join("")}`;
  for (const box of $$("[data-nav]")) box.innerHTML = html;
}

function home() {
  const popular = POPULAR.map((s) => BY_SLUG.get(s)).filter(Boolean);
  return `
  <div class="home">
    <section class="hello" aria-labelledby="page-title">
      <p class="kicker">Adapt Docs</p>
      <h1 id="page-title" tabindex="-1">How can we help?</h1>
      <p class="lede">Install Adapt, use every feature, make it yours, and get straight answers about what it can and can't do.</p>
      <div class="search search--big" data-search="hero">
        ${icon("search", 20, 2.25)}
        <input type="search" class="search-input" placeholder="Search ${ARTICLES.length} articles" aria-label="Search the docs" role="combobox" aria-expanded="false" aria-autocomplete="list" aria-controls="results-hero" autocomplete="off" spellcheck="false" />
        <ul class="results" id="results-hero" role="listbox" aria-label="Results" hidden></ul>
      </div>
      <ul class="chips" aria-label="Popular">
        ${popular.map((a) => `<li><a class="chip" href="#/${a.slug}">${esc(a.title)}</a></li>`).join("")}
      </ul>
    </section>

    <section aria-labelledby="collections-title">
      <h2 class="section-title" id="collections-title">Browse by topic</h2>
      <ul class="cards">
        ${COLLECTIONS.map(
          (col) => `<li><a class="card" href="#/${col.articles[0].slug}" data-color="${COLORS[col.id]}">
            <span class="card-icon">${icon(col.icon, 22, 2)}</span>
            <span class="card-title">${esc(col.title)}</span>
            <span class="card-blurb">${esc(col.blurb)}</span>
            <span class="card-foot">${col.articles.length} ${col.articles.length === 1 ? "article" : "articles"} ${icon("arrow-right", 15, 2.25)}</span>
          </a></li>`,
        ).join("")}
      </ul>
    </section>

    <section class="try-panel" aria-labelledby="try-title">
      <div>
        <h2 id="try-title">The panel is on this page</h2>
        <p>Everything these docs describe works here. Open it and try a profile, translate this page, or run Page Check on the docs themselves.</p>
      </div>
      <div class="try-actions">
        <button type="button" class="try" data-open="adjust">Open Adapt</button>
        <button type="button" class="try try--ghost" data-open="check">Run Page Check</button>
      </div>
    </section>
  </div>`;
}

function article(a, section) {
  const i = ARTICLES.indexOf(a);
  const prev = ARTICLES[i - 1];
  const next = ARTICLES[i + 1];
  return `
  <article class="doc" data-color="${COLORS[a.col.id]}">
    <nav class="crumbs" aria-label="Breadcrumb"><ol>
      <li><a href="#/">Docs</a></li>
      <li><a href="#/${a.col.articles[0].slug}">${esc(a.col.title)}</a></li>
    </ol></nav>
    <h1 id="page-title" tabindex="-1">${esc(a.title)}</h1>
    <p class="lede">${esc(a.summary)}</p>
    <div class="prose">${a.body}</div>
    <nav class="pager" aria-label="More articles">
      ${prev ? `<a class="pager-link" href="#/${prev.slug}" rel="prev"><span class="pager-dir">${icon("arrow-left", 15, 2.25)}Previous</span><span class="pager-title">${esc(prev.title)}</span></a>` : "<span></span>"}
      ${next ? `<a class="pager-link pager-link--next" href="#/${next.slug}" rel="next"><span class="pager-dir">Next${icon("arrow-right", 15, 2.25)}</span><span class="pager-title">${esc(next.title)}</span></a>` : ""}
    </nav>
  </article>`;
}

function notFound() {
  return `<div class="doc"><h1 id="page-title" tabindex="-1">Page not found</h1><p class="lede">That article doesn't exist, or it moved.</p><p><a class="try" href="#/">Back to the docs</a></p></div>`;
}

let current = undefined;
function route() {
  const [, slug = "", section = ""] = location.hash.match(/^#\/([^/]*)\/?(.*)$/) || [];
  const a = slug ? BY_SLUG.get(slug) : null;
  const main = $("#main");
  const same = current === a && main.firstElementChild;
  if (!same) {
    current = a;
    main.innerHTML = slug && !a ? notFound() : a ? article(a, section) : home();
    document.title = a ? `${a.title} · Adapt Docs` : slug ? "Page not found · Adapt Docs" : "Adapt Docs";
    renderNav(a);
    enhance(main);
    buildToc(a);
    closeMenu();
    if (!reduced()) {
      main.classList.remove("is-entering");
      void main.offsetWidth;
      main.classList.add("is-entering");
    }
  }
  if (section) {
    const target = document.getElementById(section);
    if (target) {
      target.scrollIntoView({ behavior: same && !reduced() ? "smooth" : "auto", block: "start" });
      target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
      return;
    }
  }
  if (!same) {
    window.scrollTo({ top: 0, behavior: "auto" });
    $("#page-title")?.focus({ preventScroll: true });
    announce(a ? a.title : "Adapt Docs");
  }
}
window.addEventListener("hashchange", route);

function announce(text) {
  const live = $("[data-live]");
  live.textContent = "";
  setTimeout(() => (live.textContent = text), 80);
}

function enhance(root) {
  if (current) {
    for (const h of $$(".prose h2[id]", root)) {
      h.insertAdjacentHTML("beforeend", ` <a class="anchor" href="#/${current.slug}/${h.id}" aria-label="Link to this section">#</a>`);
    }
  }
  for (const pre of $$("pre", root)) {
    const wrap = document.createElement("div");
    wrap.className = "code";
    pre.replaceWith(wrap);
    wrap.append(pre);
    const lang = pre.dataset.lang;
    wrap.insertAdjacentHTML(
      "afterbegin",
      `<div class="code-bar"><span class="code-lang">${esc(lang || "")}</span><button type="button" class="copy" aria-label="Copy code">${icon("copy", 14, 2.25)}<span>Copy</span></button></div>`,
    );
  }
  for (const link of $$('.prose a[target="_blank"]', root)) {
    if (!link.querySelector(".sr-only")) link.insertAdjacentHTML("beforeend", `${icon("arrow-up-right", 12, 2.5)}<span class="sr-only"> (opens in a new tab)</span>`);
  }
  bindSearch(root);
}

document.addEventListener("click", async (e) => {
  const copy = e.target.closest(".copy");
  if (copy) {
    const text = copy.closest(".code").querySelector("code").textContent;
    const label = copy.querySelector("span");
    try {
      await navigator.clipboard.writeText(text);
      copy.classList.add("is-done");
      copy.querySelector("svg").outerHTML = icon("check", 14, 2.5);
      label.textContent = "Copied";
      announce("Copied to the clipboard");
    } catch {
      label.textContent = "Select and copy";
    }
    setTimeout(() => {
      copy.classList.remove("is-done");
      copy.querySelector("svg").outerHTML = icon("copy", 14, 2.25);
      label.textContent = "Copy";
    }, 1800);
    return;
  }
  const open = e.target.closest("[data-open]");
  if (open) adapt.open(open.dataset.open);
});

let spy = null;
function buildToc(a) {
  const toc = $(".toc");
  spy?.disconnect();
  const heads = a ? $$(".prose h2[id]") : [];
  toc.hidden = heads.length < 2;
  if (toc.hidden) return;
  $(".toc-list").innerHTML = heads.map((h) => `<li><a href="#/${a.slug}/${h.id}" data-to="${h.id}">${esc(h.firstChild.textContent.trim())}</a></li>`).join("");
  const links = new Map($$(".toc-list a").map((l) => [l.dataset.to, l]));
  const visible = new Set();
  spy = new IntersectionObserver(
    (entries) => {
      for (const en of entries) en.isIntersecting ? visible.add(en.target.id) : visible.delete(en.target.id);
      const first = heads.find((h) => visible.has(h.id)) || heads.filter((h) => h.getBoundingClientRect().top < 120).pop() || heads[0];
      for (const [id, l] of links) l.classList.toggle("is-current", id === first.id);
    },
    { rootMargin: "-64px 0px -55% 0px" },
  );
  heads.forEach((h) => spy.observe(h));
}

function find(q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return INDEX.map((e) => {
    let score = 0;
    for (const w of words) {
      if (e.title.includes(w)) score += 10;
      else if (e.summary.includes(w)) score += 4;
      else if (e.lower.includes(w)) score += 1;
      else return null;
    }
    return { e, score };
  })
    .filter(Boolean)
    .sort((x, y) => y.score - x.score)
    .slice(0, 8)
    .map(({ e }) => {
      const w = words[0];
      const at = e.lower.indexOf(w);
      let snippet = e.a.summary;
      if (at > -1 && !e.title.includes(w) && !e.summary.includes(w)) {
        const start = Math.max(0, at - 40);
        snippet = `${start ? "…" : ""}${e.text.slice(start, at + 80)}…`;
      }
      return { a: e.a, snippet, words };
    });
}
const mark = (text, words) => {
  let out = esc(text);
  for (const w of words) out = out.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig"), "<mark>$1</mark>");
  return out;
};

function bindSearch(root = document) {
  for (const box of $$("[data-search]", root)) {
    if (box.dataset.bound) continue;
    box.dataset.bound = "1";
    const input = $("input", box);
    const list = $(".results", box);
    let items = [];
    let active = -1;
    const close = () => {
      list.hidden = true;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
      active = -1;
    };
    const setActive = (i) => {
      active = i;
      $$("[role=option]", list).forEach((o, j) => o.setAttribute("aria-selected", String(j === i)));
      const opt = list.children[i];
      if (opt) {
        input.setAttribute("aria-activedescendant", opt.id);
        opt.scrollIntoView({ block: "nearest" });
      }
    };
    const render = () => {
      const q = input.value.trim();
      items = find(q);
      if (!q) return close();
      list.innerHTML = items.length
        ? items
            .map(
              (r, i) => `<li role="option" id="${list.id}-${i}" aria-selected="false" data-slug="${r.a.slug}">
              <span class="r-col" data-color="${COLORS[r.a.col.id]}">${icon(r.a.col.icon, 14, 2.25)}</span>
              <span class="r-text"><span class="r-title">${mark(r.a.title, r.words)}</span><span class="r-snippet">${mark(r.snippet, r.words)}</span></span>
              ${icon("corner-down-left", 14, 2.25)}
            </li>`,
            )
            .join("")
        : `<li class="r-empty" role="option" aria-disabled="true" id="${list.id}-none">Nothing matches “${esc(q)}”. Try “install”, “translate” or “privacy”.</li>`;
      list.hidden = false;
      input.setAttribute("aria-expanded", "true");
      if (items.length) setActive(0);
    };
    const go = (slug) => {
      input.value = "";
      close();
      location.hash = `#/${slug}`;
    };
    input.addEventListener("input", render);
    input.addEventListener("focus", () => input.value.trim() && render());
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" && items.length) {
        e.preventDefault();
        if (list.hidden) render();
        setActive((active + 1) % items.length);
      } else if (e.key === "ArrowUp" && items.length) {
        e.preventDefault();
        setActive((active - 1 + items.length) % items.length);
      } else if (e.key === "Enter" && items[active]) {
        e.preventDefault();
        go(items[active].a.slug);
      } else if (e.key === "Escape") {
        if (!list.hidden) {
          e.preventDefault();
          close();
        } else if (input.value) input.value = "";
        else input.blur();
      }
    });
    list.addEventListener("pointerdown", (e) => {
      const opt = e.target.closest("[data-slug]");
      if (!opt) return;
      e.preventDefault();
      go(opt.dataset.slug);
    });
    input.addEventListener("blur", () => setTimeout(close, 120));
  }
}

document.addEventListener("keydown", (e) => {
  const typing = e.target.closest?.("input, textarea, select, [contenteditable]");
  if ((e.key === "/" && !typing) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) {
    e.preventDefault();
    ($('[data-search="hero"] input') || $('[data-search="top"] input')).focus();
  }
});

const menu = $("#menu");
$("[data-menu-open]").addEventListener("click", () => menu.showModal());
$("[data-menu-close]").addEventListener("click", () => closeMenu());
menu.addEventListener("click", (e) => {
  if (e.target === menu) closeMenu();
});
function closeMenu() {
  if (menu.open) menu.close();
}

bindSearch();
route();
