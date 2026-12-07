import { ours } from "./pageStyles.js";
import { accNameWithSource, textAlternative } from "./a11y.js";
import { trusted } from "./trusted.js";

const SKIP_TYPES = new Set(["hidden", "submit", "button", "reset", "image", "checkbox", "radio", "range", "color", "file"]);
const INVALID = '[aria-invalid="true"], :is(input, select, textarea):is(.error, .invalid, .is-invalid, .has-error), :is(.has-error, .is-invalid, .field-error) :is(input, select, textarea)';
const PAYMENT = /card|cvv|cvc|csc|expir|iban|account|routing|sort.?code|security.?code/;
const FILL = [
  [(t, el) => el.type === "email" || /e-?mail/.test(t), "email"],
  [(t, el) => el.type === "tel" || /phone|mobile|\btel\b|cell/.test(t), "tel"],
  [(t) => /one.?time|\botp\b|verification.?code|2fa|sms.?code|security code/.test(t), "one-time-code"],
  [(t) => /user.?name|login|user.?id/.test(t), "username"],
  [(t, el) => el.type === "password" && /new|confirm|repeat|create|choose|again/.test(t), "new-password"],
  [(t, el) => el.type === "password", "current-password"],
  [(t) => /company|organi[sz]ation|employer|business name/.test(t), "organization"],
  [(t) => /first.?name|given.?name|\bfname\b|forename/.test(t), "given-name"],
  [(t) => /last.?name|family.?name|surname|\blname\b/.test(t), "family-name"],
  [(t) => /(address|street).{0,12}(2|line.?2|two)|apartment|suite|\bapt\b|unit/.test(t), "address-line2"],
  [(t, el) => /address|street/.test(t) && el.localName === "textarea", "street-address"],
  [(t) => /address|street/.test(t), "address-line1"],
  [(t) => /\bcity\b|\btown\b|locality/.test(t), "address-level2"],
  [(t) => /\bstate\b|province|region|county/.test(t), "address-level1"],
  [(t) => /\bzip\b|postal|post.?code|zip.?code/.test(t), "postal-code"],
  [(t, el) => /country/.test(t) && el.localName === "select", "country"],
  [(t) => /country/.test(t), "country-name"],
  [(t) => /birth.?day|birth.?date|date of birth|\bdob\b/.test(t), "bday"],
  [(t) => /full.?name|your.?name|^\s*name\b|\bname\s*$/.test(t), "name"],
];

const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const clean = (s) => (s || "").replace(/\s+/g, " ").trim();

export function createForms(doc, layer, { S, icon }) {
  const F = S.forms;
  const keys = isMac ? "⌥⇧P" : "Alt+Shift+P";
  layer.insertAdjacentHTML(
    "beforeend",
    trusted(`<div class="form-note" aria-hidden="true" hidden>
      <p class="form-note-head"><span class="form-note-name"></span><span class="form-note-tag" data-form="required">${F.required}</span><span class="form-note-count"></span></p>
      <p class="form-note-hint"></p>
      <p class="form-note-error">${icon("triangle-alert", { size: 14 })}<span></span></p>
      <button type="button" class="small-button form-note-reveal" tabindex="-1">${icon("eye", { size: 14 })}${icon("eye-off", { size: 14 })}<span class="form-note-reveal-text"></span><kbd>${keys}</kbd></button>
    </div>
    <div class="sr-only" aria-live="polite" data-form-live></div>`),
  );
  const note = layer.querySelector(".form-note");
  const live = layer.querySelector("[data-form-live]");
  const $ = (s) => note.querySelector(s);
  const reveal = $(".form-note-reveal");

  let on = false;
  let field = null;
  let frame = 0;
  let checks = [];
  const revealed = new Set();
  const filled = new Map();

  const isField = (el) =>
    el instanceof Element &&
    !ours(el) &&
    ((el.localName === "input" && !SKIP_TYPES.has(el.type)) || el.localName === "textarea" || el.localName === "select") &&
    !el.disabled &&
    !el.readOnly;
  const isPassword = (el) => el.localName === "input" && (el.type === "password" || revealed.has(el));

  function say(text) {
    live.textContent = "";
    setTimeout(() => (live.textContent = text), 60);
  }

  const ERRORISH = /err|invalid|alert|warn|danger/i;
  const errorish = (n) => n.getAttribute("role") === "alert" || ERRORISH.test(`${n.id} ${n.getAttribute("class") || ""}`);
  const refs = (el, attr) =>
    (el.getAttribute(attr) || "")
      .split(/\s+/)
      .map((id) => id && doc.getElementById(id))
      .filter(Boolean);
  const textOf = (nodes) => clean(nodes.map((n) => textAlternative(n)).join(" "));

  function invalid(el) {
    if (el.matches(INVALID)) return true;
    try {
      return el.matches(":user-invalid");
    } catch {
      return false;
    }
  }

  function errorText(el) {
    const described = refs(el, "aria-describedby");
    return textOf(refs(el, "aria-errormessage")) || textOf(described.filter(errorish)) || clean(el.validationMessage) || textOf(described) || F.invalid;
  }

  function nameOf(el) {
    const { name, from } = accNameWithSource(el);
    if (name && from !== "placeholder") return name;
    return clean(el.getAttribute("placeholder")) || name || "";
  }

  function render() {
    if (!field) return;
    const name = nameOf(field);
    const bad = invalid(field);
    const described = refs(field, "aria-describedby");
    const error = bad ? errorText(field) : "";
    const hint = textOf(described.filter((n) => !errorish(n) && !error.includes(clean(n.textContent))));
    $(".form-note-name").textContent = name;
    $(".form-note-name").hidden = !name;
    $('[data-form="required"]').hidden = !(field.required || field.getAttribute("aria-required") === "true");
    const max = field.maxLength > 0 ? field.maxLength : 0;
    $(".form-note-count").textContent = max ? F.count.replace("{n}", field.value.length).replace("{max}", max) : "";
    $(".form-note-count").hidden = !max;
    $(".form-note-hint").textContent = hint;
    $(".form-note-hint").hidden = !hint || hint === name;
    $(".form-note-error span").textContent = error;
    $(".form-note-error").hidden = !bad;
    const pw = isPassword(field);
    reveal.hidden = !pw;
    if (pw) {
      const shown = revealed.has(field);
      reveal.querySelector(".form-note-reveal-text").textContent = shown ? F.hide : F.show;
      const [eye, eyeOff] = reveal.querySelectorAll(".icon");
      eye.toggleAttribute("hidden", shown);
      eyeOff.toggleAttribute("hidden", !shown);
    }
    const required = !$('[data-form="required"]').hidden;
    $(".form-note-head").hidden = !name && !required && !max;
    const empty = !name && !required && !max && !hint && !bad && !pw;
    note.hidden = empty;
    if (!empty) place();
  }

  function place() {
    if (frame || note.hidden || !field) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      layout();
    });
  }

  function layout() {
    if (note.hidden || !field) return;
    if (!field.isConnected) return hide();
    const r = field.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) {
      note.style.visibility = "hidden";
      return;
    }
    note.style.visibility = "";
    const n = note.getBoundingClientRect();
    const gap = 8;
    const rtl = getComputedStyle(field).direction === "rtl";
    const side = rtl ? r.left - gap - n.width : r.right + gap;
    let x;
    let y;
    if (side >= 8 && side + n.width <= innerWidth - 8 && n.height <= r.height + 48) {
      x = side;
      y = r.top + r.height / 2 - n.height / 2;
      note.dataset.side = "end";
    } else if (r.top - gap - n.height >= 8) {
      x = rtl ? r.right - n.width : r.left;
      y = r.top - gap - n.height;
      note.dataset.side = "above";
    } else {
      x = rtl ? r.right - n.width : r.left;
      y = r.bottom + gap;
      note.dataset.side = "below";
    }
    x = Math.max(8, Math.min(x, innerWidth - n.width - 8));
    y = Math.max(8, Math.min(y, innerHeight - n.height - 8));
    note.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  function show(el) {
    const fresh = field !== el;
    field = el;
    if (fresh) {
      note.classList.remove("is-in");
      void note.offsetWidth;
      note.classList.add("is-in");
    }
    render();
    if (fresh) layout();
  }

  function hide() {
    field = null;
    note.hidden = true;
  }

  function toggleReveal(el) {
    if (!el || el.localName !== "input") return;
    if (revealed.has(el)) {
      el.type = "password";
      revealed.delete(el);
      say(F.hidden);
    } else if (el.type === "password") {
      el.type = "text";
      revealed.add(el);
      say(F.shown);
    }
    if (el === field) render();
  }

  function conceal(scope) {
    for (const el of [...revealed]) {
      if (scope && !scope.contains(el)) continue;
      if (el.isConnected) el.type = "password";
      revealed.delete(el);
    }
  }

  function onFocusIn(e) {
    const el = e.composedPath()[0];
    if (isField(el)) show(el);
    else if (!(el instanceof Element && ours(el))) hide();
  }

  function onFocusOut(e) {
    if (!field || e.target !== field) return;
    setTimeout(() => {
      if (field && doc.activeElement !== field) hide();
    }, 0);
  }

  function onInput(e) {
    if (e.target === field) render();
  }

  function onKey(e) {
    if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey || e.code !== "KeyP") return;
    const el = e.composedPath()[0];
    if (!isField(el) || !isPassword(el)) return;
    e.preventDefault();
    toggleReveal(el);
  }

  function firstInvalid(form) {
    return [...form.querySelectorAll("input, select, textarea")].find((el) => isField(el) && invalid(el) && el.getClientRects().length);
  }

  function onSubmit(e) {
    const form = e.target instanceof HTMLFormElement ? e.target : null;
    if (!form) return;
    conceal(form);
    armed(form);
  }

  function onClick(e) {
    const el = e.composedPath()[0];
    const btn = el instanceof Element ? el.closest('button:not([type="button"]):not([type="reset"]), input[type="submit"], input[type="image"]') : null;
    if (btn?.form) armed(btn.form);
  }

  function armed(form) {
    for (const t of checks) clearTimeout(t);
    const look = () => {
      const active = doc.activeElement;
      if (active && form.contains(active) && isField(active)) {
        if (active === field) render();
        return;
      }
      const bad = firstInvalid(form);
      if (!bad) return;
      for (const t of checks) clearTimeout(t);
      checks = [];
      bad.focus({ preventScroll: true });
      bad.scrollIntoView({ block: "center", behavior: "instant" });
      show(bad);
    };
    checks = [200, 700, 1500, 3000].map((ms) => setTimeout(look, ms));
  }

  function onInvalid(e) {
    if (e.target === field) setTimeout(render, 0);
  }

  function purpose(el) {
    if (el.hasAttribute("autocomplete") && !/^\s*(on)?\s*$/i.test(el.getAttribute("autocomplete"))) return "";
    if (el.type === "search" || el.getAttribute("role") === "searchbox" || el.getAttribute("role") === "combobox") return "";
    const label = el.labels ? [...el.labels].map((l) => l.textContent).join(" ") : "";
    const text = `${el.name || ""} ${el.id || ""} ${el.getAttribute("aria-label") || ""} ${label} ${el.getAttribute("placeholder") || ""}`
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/[_-]+/g, " ")
      .toLowerCase();
    if (PAYMENT.test(text) || /search|query|\bq\b|message|comment|subject/.test(text)) return "";
    return FILL.find(([test]) => test(text, el))?.[1] || "";
  }

  function fillHints(root = doc) {
    for (const el of root.querySelectorAll("input, select, textarea")) {
      if (filled.has(el) || !isField(el) || el.type === "number") continue;
      const token = purpose(el);
      if (!token) continue;
      filled.set(el, el.getAttribute("autocomplete"));
      el.setAttribute("autocomplete", token);
    }
  }

  let observer = null;
  let sizes = null;
  let scanTimer = 0;
  const onMove = () => place();
  const onHide = () => conceal();

  reveal.addEventListener("pointerdown", (e) => e.preventDefault());
  reveal.addEventListener("click", () => {
    if (!field) return;
    toggleReveal(field);
    field.focus({ preventScroll: true });
  });

  function start() {
    doc.addEventListener("focusin", onFocusIn, true);
    doc.addEventListener("focusout", onFocusOut, true);
    doc.addEventListener("input", onInput, true);
    doc.addEventListener("keydown", onKey, true);
    doc.addEventListener("submit", onSubmit, true);
    doc.addEventListener("click", onClick, true);
    doc.addEventListener("invalid", onInvalid, true);
    addEventListener("scroll", onMove, { passive: true, capture: true });
    addEventListener("resize", onMove, { passive: true });
    addEventListener("pagehide", onHide);
    sizes = new ResizeObserver(onMove);
    sizes.observe(doc.body);
    fillHints();
    observer = new MutationObserver((records) => {
      if (field && records.some((r) => r.type === "attributes")) render();
      if (!scanTimer && records.some((r) => r.type === "childList" && r.addedNodes.length)) scanTimer = setTimeout(() => ((scanTimer = 0), fillHints()), 400);
    });
    observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-invalid", "aria-describedby", "aria-errormessage", "required", "aria-required"] });
    const active = doc.activeElement;
    if (isField(active)) show(active);
  }

  function stop() {
    for (const [type, fn] of [["focusin", onFocusIn], ["focusout", onFocusOut], ["input", onInput], ["keydown", onKey], ["submit", onSubmit], ["click", onClick], ["invalid", onInvalid]]) doc.removeEventListener(type, fn, true);
    removeEventListener("scroll", onMove, { capture: true });
    removeEventListener("resize", onMove);
    removeEventListener("pagehide", onHide);
    observer?.disconnect();
    sizes?.disconnect();
    observer = sizes = null;
    clearTimeout(scanTimer);
    scanTimer = 0;
    for (const t of checks) clearTimeout(t);
    checks = [];
    conceal();
    for (const [el, before] of filled) before === null ? el.removeAttribute("autocomplete") : el.setAttribute("autocomplete", before);
    filled.clear();
    hide();
  }

  return {
    configure({ formHelper }) {
      const want = !!formHelper;
      if (want === on || !doc.body) return;
      on = want;
      on ? start() : stop();
    },
    destroy() {
      this.configure({});
      note.remove();
      live.remove();
    },
  };
}
