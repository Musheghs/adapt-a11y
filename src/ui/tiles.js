import { icon } from "./icons.js";
import { esc, uid, segmented, chips, pictures, slider, swatches, select, pill } from "./controls.js";
import { PROFILES, BY_KEY, profileIsOn } from "../settings.js";
import { fill } from "../strings.js";
import { PACK_LANGS, DEVICE_ONLY, nativeName, deviceTranslates } from "../locales.js";
import { CONTRAST_THEMES, FOCUS_COLORS, HIGHLIGHT_COLORS, CURSOR_COLORS, CAPTION_STYLES } from "../engine/pageStyles.js";
import { HOVER_THEMES } from "../engine/hoverText.js";

const pct = (v) => `${Math.round(v * 100)}%`;
const SATURATION_STEPS = [1, 0.5, 0, 1.5];

const dotFor = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  const lum = 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  return lum > 150 ? "#000000" : "#ffffff";
};

export function createTiles(ctx) {
  const { S, config, engine, dir } = ctx;
  const T = S.tiles;
  const V = S.values;
  const R = S.trays;
  const onOff = (v) => (v ? S.on : S.off);

  const formatters = {
    "v:textScale": (s) => pct(s.textScale),
    "v:font": (s) => V.font[s.font],
    "v:lineHeight": (s) => V.lineHeight[s.lineHeight],
    "v:spacing": (s) => V.spacing[s.spacing],
    "v:textAlign": (s) => V.textAlign[s.textAlign],
    "v:links": (s) => V.links[s.links],
    "v:contrast": (s) => V.contrast[s.contrast],
    "v:invert": (s) => V.invert[s.invert],
    "v:filters": (s) => (s.colorFilters ? `${V.colorFilter[s.colorFilter]} · ${pct(s.filterIntensity)}` : S.off),
    "v:saturation": (s) => (s.saturation === 1 ? V.font.original : s.saturation === 0 ? V.saturation.none : pct(s.saturation)),
    "v:whitePoint": (s) => (s.whitePoint ? pct(s.whitePointIntensity) : S.off),
    "v:readingAid": (s) => V.readingAid[s.readingAid],
    "v:paperTint": (s) => V.paperTint[s.paperTint],
    "v:hover": (s) => (s.hoverText ? `${s.hoverTextSize} px` : S.off),
    "v:cursor": (s) => (s.cursorMode === "large" ? `${V.cursorMode.large} · ${pct(s.cursorSize / 2)}` : V.cursorMode[s.cursorMode]),
    "v:captions": (s) => (s.captions ? `${V.captionStyles[s.captionStyle]} · ${pct(s.captionSize)}` : S.off),
    "v:videoSpeed": (s) => (s.videoSpeed === 1 ? V.videoSpeed.normal : fill(V.videoSpeed.rate, { n: s.videoSpeed })),
    "v:dwell": (s) => (s.dwellClick ? `${s.dwellTime.toFixed(1)} s` : S.off),
    "v:focus": (s) => (s.focusRing ? S.colors[s.focusColor] : S.off),
    "v:autoplay": (s) => onOff(!s.autoplayVideo),
    "v:highlight": (s) => (s.highlightSpeech ? V.highlightMode[s.highlightMode] : S.off),
    "v:voice": (s) => `${formatters.voiceName(s)} · ${Math.round(s.speechRate * 100) / 100}×`,
    voiceName(s) {
      if (!s.speechVoice) return V.automatic;
      const v = engine.reader?.voices().find((x) => x.voiceURI === s.speechVoice);
      return v ? v.name.replace(/\s*\(.*\)$/, "") : V.automatic;
    },
    listenTitle: () => (engine.reader?.speaking && engine.reader.what === "page" ? T.listen.playing : T.listen.title),
    colorFilterHelp: (s) => V.colorFilterHelp[s.colorFilter],
    profileSummary(s) {
      const on = PROFILES.filter((p) => profileIsOn(p, s)).map((p) => S.profiles.items[p.key].name);
      return on.length ? on.join(", ") : "";
    },
    filterIntensity: (s) => pct(s.filterIntensity),
    tintHue: (s) => `${s.tintHue}°`,
    saturation: (s) => pct(s.saturation),
    whitePointIntensity: (s) => pct(s.whitePointIntensity),
    maskHeight: (s) => `${s.maskHeight} px`,
    maskOpacity: (s) => pct(s.maskOpacity),
    hoverTextSize: (s) => `${s.hoverTextSize} px`,
    speechRate: (s) => `${Math.round(s.speechRate * 100) / 100}×`,
    captionSize: (s) => pct(s.captionSize),
    cursorSize: (s) => pct(s.cursorSize / 2),
    dwellTime: (s) => `${s.dwellTime.toFixed(1)} s`,
    percent: (v) => pct(v),
    rate: (v) => `${Math.round(v * 100) / 100}×`,
    px: (v) => `${v} px`,
    hue: (v) => `${v}°`,
    seconds: (v) => `${Number(v).toFixed(1)} s`,
    cursorPct: (v) => pct(v / 2),
  };
  for (const key of ["highlightColor", "readingAidColor", "focusColor", "cursorColor"]) formatters[`color:${key}`] = (s) => S.colors[s[key]];
  const ON_OFF = new Set(["v:autoplay"]);
  for (const s of ["boldText", "headings", "measure", "calm", "iconLabels", "bigTargets", "keyboardFix", "formHelper", "imageText", "audioDescriptions", "voiceControl", "colorNames", "hideImages", "reduceMotion", "muteSound", "clearDialogue", "monoAudio", "flashGuard", "dictionary", "hoverText", "speakClick", "speakSelection", "speakFocus"]) {
    formatters[`v:${s}`] = (st) => onOff(st[s]);
    ON_OFF.add(`v:${s}`);
  }

  const search = (id, extra = "") => `${T[id]?.title || ""} ${T[id]?.desc || ""} ${T[id]?.keywords || ""} ${extra}`.toLowerCase();
  const more = (id, title, showIf) =>
    `<button ${attrs({ type: "button", class: "tile-action", "data-tray": id, "aria-label": fill(S.options, { name: title }), "data-if": showIf, "aria-haspopup": "dialog" })}>${icon("sliders-horizontal", { size: 16 })}</button>`;
  const helpText = (id) => (id === "dictionary" ? [fill(R.dictionaryHow, { keys: ctx.dictionaryKeys }), R.dictionaryPrivacy] : S.help[id].map((t) => fill(t, { keys: ctx.passwordKeys }))).join(" ");
  const about = (id, title) => {
    const hid = uid("th");
    return `<button ${attrs({ type: "button", class: "tile-action tile-info", "data-tip": helpText(id), "aria-label": fill(S.about, { name: title }), "aria-describedby": hid })}>${icon("info", { size: 16 })}</button><span class="sr-only" id="${hid}">${esc(helpText(id))}</span>`;
  };
  const pips = (n) => `<span class="step-dots" data-style="--option-count:${n}" aria-hidden="true">${"<i></i>".repeat(n)}</span>`;

  function toggleTile({ id, key = id, iconName, on, off, invert, activeIf, value = `v:${key}`, tray, info, keys = key, title = T[id].title, desc = T[id].desc }) {
    const tt = uid("tt");
    const td = uid("td");
    return `<div ${attrs({ class: "tile", "data-tile": id, "data-keys": keys, "data-active-if": activeIf ?? key, "data-search": search(id) })}>
      <button ${attrs({ type: "button", class: "tile-main", role: "switch", "aria-checked": "false", "data-key": key, "data-on": on, "data-off": off, "data-invert": invert ? "" : undefined, "aria-labelledby": tt, "aria-describedby": td, "data-tip": desc })}>
        <span class="tile-icon" aria-hidden="true">${icon(iconName, { size: 16 })}</span>
        <span class="tile-text"><span class="tile-title" id="${tt}">${esc(title)}</span> <span class="tile-value" data-text="${value}"></span></span>
      </button>
      ${tray ? more(tray, title) : info ? about(id, title) : ""}
      <span class="sr-only" id="${td}">${ON_OFF.has(value) ? "" : `<span data-text="${value}"></span>. `}${esc(desc)}</span>
    </div>`;
  }

  function stepTile({ id, key = id, iconName, steps, labels, activeIf, value = `v:${key}`, tray, trayIf }) {
    const tt = uid("tt");
    const tv = uid("tv");
    const tn = uid("tn");
    const td = uid("td");
    return `<div ${attrs({ class: "tile tile--steps", "data-tile": id, "data-keys": key, "data-active-if": activeIf, "data-search": search(id, labels.join(" ")) })}>
      <button ${attrs({ type: "button", class: "tile-main", "data-cycle": key, "data-steps": steps.join("|"), "aria-labelledby": `${tt} ${tv}`, "aria-describedby": `${tn} ${td}`, "data-tip": T[id].desc })}>
        <span class="tile-icon" aria-hidden="true">${icon(iconName, { size: 16 })}</span>
        <span class="tile-text"><span class="tile-title" id="${tt}">${esc(T[id].title)}</span> <span class="tile-value" id="${tv}" data-text="${value}"></span></span>
        ${pips(steps.length)}
      </button>
      ${tray ? more(tray, T[id].title, trayIf) : ""}
      <span class="sr-only" id="${tn}" data-next="${key}"></span>
      <span class="sr-only" id="${td}">${esc(T[id].desc)}</span>
    </div>`;
  }

  function actionTile({ id, iconName, action, info }) {
    const tt = uid("tt");
    const td = uid("td");
    const tv = uid("tv");
    return `<div ${attrs({ class: "tile tile--action", "data-tile": id, "data-search": search(id) })}>
      <button ${attrs({ type: "button", class: "tile-main", "data-action": action, "aria-labelledby": `${tt} ${tv}`, "aria-describedby": td, "data-tip": T[id].desc })}>
        <span class="tile-icon" aria-hidden="true">${icon(iconName, { size: 16 })}</span>
        <span class="tile-text"><span class="tile-title" id="${tt}">${esc(T[id].title)}</span> <span class="tile-value" id="${tv}">${esc(V.open)} ${icon("arrow-up-right", { size: 12 })}</span></span>
      </button>
      ${info ? about(id, T[id].title) : ""}
      <span class="sr-only" id="${td}">${esc(T[id].desc)}</span>
    </div>`;
  }

  const fold = (id, content) => `<section class="group group--fold" id="g-${id}" data-group="${id}">
      <h3 class="fold-heading"><button type="button" class="group-toggle" id="gh-${id}" aria-expanded="false" aria-controls="gb-${id}">
        <span class="group-toggle-text"><span class="group-name" id="gn-${id}">${esc(S.groups[id])}</span><span class="sr-only">, </span><span class="group-summary" data-sum="${id}"></span></span>
        <span class="group-chevron" aria-hidden="true">${icon("chevron-down", { size: 16 })}</span>
      </button></h3>
      <div class="fold" id="gb-${id}" role="region" aria-labelledby="gn-${id}" inert>
        <div class="fold-content">${content}</div>
      </div>
    </section>`;
  const group = (id, body, extra = "") => fold(id, `${extra}<div class="tiles">${body}</div>`);

  const TOP_PROFILES = 6;
  const profileDesc = (p) => S.profiles.items[p.key].desc + (p.key === "autism" && ctx.quietLabel ? `. ${fill(S.profiles.quiet, { shortcut: ctx.quietLabel })}` : "");
  const profileButton = (p) => `<button type="button" class="profile" data-profile="${p.key}" aria-pressed="false" aria-describedby="pd-${p.key}" data-tip="${esc(profileDesc(p))}"${p.key === "autism" && ctx.quietAria ? ` aria-keyshortcuts="${ctx.quietAria}"` : ""} data-style="--profile-color: ${p.color}; --profile-background: ${p.bg}; --profile-foreground: ${p.fg}"${p.ring ? " data-ring" : ""}>
            <span class="profile-icon" aria-hidden="true">${icon(p.icon, { size: 20 })}</span>
            <span class="profile-name">${esc(S.profiles.items[p.key].name)}</span>
          </button><span class="sr-only" id="pd-${p.key}">${esc(profileDesc(p))}</span>`;
  const profiles = `<section class="group group--profiles" id="g-profiles" data-group="profiles" aria-labelledby="gh-profiles">
      <header class="group-header">
        <h3 class="group-title" id="gh-profiles" tabindex="-1">${esc(S.groups.profiles)}</h3>
        <p class="group-description">${esc(S.profiles.hint)}</p>
      </header>
      <div class="profiles">${PROFILES.slice(0, TOP_PROFILES).map(profileButton).join("")}</div>
      <div class="profiles-more">
        <div class="fold" id="gb-profiles-more" inert><div class="fold-content"><div class="profiles">${PROFILES.slice(TOP_PROFILES).map(profileButton).join("")}</div></div></div>
        <button type="button" class="profiles-toggle" id="gh-profiles-more" aria-expanded="false" aria-controls="gb-profiles-more">
          <span class="profiles-toggle-text" data-more>${esc(fill(S.profiles.more, { n: PROFILES.length - TOP_PROFILES }))}</span>
          <span class="profiles-toggle-text" data-fewer>${esc(S.profiles.fewer)}</span>
          <span class="profiles-chevron" aria-hidden="true">${icon("chevron-down", { size: 16 })}</span>
        </button>
      </div>
    </section>`;

  const sizeIds = { tt: uid("tt"), td: uid("td") };
  const textSize = `<div class="tile tile--wide tile--size" data-tile="textScale" data-keys="textScale" data-active-if="textScale!=1" data-search="${esc(search("textScale"))}">
      <span class="tile-icon" aria-hidden="true">${icon("a-large-small", { size: 16 })}</span>
      <span class="tile-text"><span class="tile-title" id="${sizeIds.tt}">${esc(T.textScale.title)}</span><output class="tile-value" data-text="v:textScale" aria-live="polite"></output></span>
      <div class="stepper" role="group" aria-labelledby="${sizeIds.tt}" aria-describedby="${sizeIds.td}" data-tip="${esc(T.textScale.desc)}">
        <button type="button" class="stepper-button" data-step="textScale" data-dir="-1" aria-label="${esc(V.textScaleSmaller)}">${icon("a-arrow-down", { size: 16 })}</button>
        ${pips(BY_KEY.textScale.steps.length)}
        <button type="button" class="stepper-button" data-step="textScale" data-dir="1" aria-label="${esc(V.textScaleLarger)}">${icon("a-arrow-up", { size: 16 })}</button>
      </div>
      <span class="sr-only" id="${sizeIds.td}">${esc(T.textScale.desc)}</span>
    </div>`;

  const contrastIds = { tt: uid("tt"), td: uid("td"), name: uid("ct") };
  const contrast = `<div class="tile tile--wide tile--choice" data-tile="contrast" data-keys="contrast" data-active-if="contrast!=off" data-search="${esc(search("contrast"))}">
      <div class="tile-row">
        <span class="tile-icon" aria-hidden="true">${icon("contrast", { size: 16 })}</span>
        <span class="tile-text"><span class="tile-title" id="${contrastIds.tt}">${esc(T.contrast.title)}</span> <span class="tile-value" data-text="v:contrast"></span></span>
      </div>
      <div class="themes" role="radiogroup" aria-labelledby="${contrastIds.tt}" aria-describedby="${contrastIds.td}">
        ${BY_KEY.contrast.options
          .map((o) => {
            const t = CONTRAST_THEMES[o];
            return `<label class="theme" data-tip="${esc(V.contrast[o])}" data-style="${t ? `--theme-background:${t.bg};--theme-text:${t.fg};--theme-link:${t.link}` : ""}"><input type="radio" name="${contrastIds.name}" value="${o}" data-key="contrast" aria-label="${esc(V.contrast[o])}"><span class="theme-face" aria-hidden="true">${t ? "Aa<i></i>" : `<span class="theme-off">${esc(V.contrast.off)}</span>`}</span></label>`;
          })
          .join("")}
      </div>
      <span class="sr-only" id="${contrastIds.td}">${esc(T.contrast.desc)}</span>
    </div>`;

  const cursorIds = { tt: uid("tt"), td: uid("td") };
  const cursor = `<div class="tile tile--wide tile--choice" data-tile="cursorMode" data-keys="cursorMode cursorSize cursorColor" data-active-if="cursorMode!=site" data-search="${esc(search("cursorMode"))}">
      <div class="tile-row">
        <span class="tile-icon" aria-hidden="true">${icon("mouse-pointer-2", { size: 16 })}</span>
        <span class="tile-text"><span class="tile-title" id="${cursorIds.tt}">${esc(T.cursorMode.title)}</span> <span class="tile-value" data-text="v:cursor"></span></span>
      </div>
      ${more("cursor", T.cursorMode.title, "cursorMode=large")}
      <div class="tile-segmented" data-tip="${esc(T.cursorMode.desc)}">${segmented({ key: "cursorMode", labelledBy: cursorIds.tt, options: BY_KEY.cursorMode.options.map((o) => ({ value: o, label: V.cursorMode[o] })) })}</div>
      <span class="sr-only" id="${cursorIds.td}">${esc(T.cursorMode.desc)}</span>
    </div>`;

  const side = (v) => (dir === "rtl" ? (v === "start" ? "right" : "left") : v === "start" ? "left" : "right");
  const langOption = (code) => `<option value="${code}" lang="${code}">${esc(nativeName(code))}</option>`;
  const byName = (list) => [...list].sort((a, b) => nativeName(a).localeCompare(nativeName(b)));
  const languageSelect = `<span class="select-wrap">
      <select class="select" data-key="language" aria-labelledby="pl-lang">
        <option value="">${esc(fill(S.language.auto, { lang: nativeName(config.autoLanguage || "en") }))}</option>
        ${byName(["en", ...PACK_LANGS]).map(langOption).join("")}
        ${deviceTranslates() ? `<optgroup label="${esc(S.language.more)}">${byName(DEVICE_ONLY).map(langOption).join("")}</optgroup>` : ""}
      </select>${icon("chevron-down", { size: 16, cls: "icon select-chevron" })}
    </span>`;
  const buttonGroup = fold(
    "button",
    `<div class="settings-card">
        <div class="settings-row" data-search="${esc(search("language"))}">
          <span class="settings-label" id="pl-lang">${esc(S.language.title)}</span>
          ${languageSelect}
        </div>
        <div class="settings-row" data-search="${esc(search("appearance"))}">
          <span class="settings-label" id="pl-look">${esc(S.appearance.title)}</span>
          ${segmented({ key: "appearance", labelledBy: "pl-look", options: ["auto", "light", "dark"].map((o) => ({ value: o, label: S.appearance[o] })) })}
        </div>
        <div class="settings-row" data-search="${esc(search("buttonSide"))}">
          <span class="settings-label" id="pl-side">${esc(T.buttonSide.title)}</span>
          ${segmented({ key: "buttonSide", labelledBy: "pl-side", options: (dir === "rtl" ? ["end", "start"] : ["start", "end"]).map((o) => ({ value: o, label: V.side[side(o)] })) })}
        </div>
        <div class="settings-row" data-search="${esc(search("paused"))}">
          <span class="settings-label" id="pl-pause" data-tip="${esc(T.paused.desc)}">${esc(T.paused.title)}</span>
          <button type="button" class="switch" role="switch" aria-checked="false" data-key="paused" aria-labelledby="pl-pause"><span class="switch-thumb"></span></button>
        </div>
        <div class="settings-row" data-search="${esc(search("panelMatches"))}">
          <span class="settings-label" id="pl-match" data-tip="${esc(T.panelMatches.desc)}">${esc(T.panelMatches.title)}</span>
          <button type="button" class="switch" role="switch" aria-checked="false" data-key="panelMatches" aria-labelledby="pl-match"><span class="switch-thumb"></span></button>
        </div>
        ${ctx.shortcutLabel ? `<div class="settings-row"><span class="settings-note">${esc(fill(S.button.shortcut, { shortcut: "" }))}</span><kbd>${esc(ctx.shortcutLabel)}</kbd></div>` : ""}
      </div>
      <p class="footnote">${esc(S.button.privacy)}${config.statementUrl ? ` <a href="${esc(config.statementUrl)}">${esc(S.button.statement)}</a>` : ""}</p>`,
  );

  const speech = engine.readerSupported;
  const listenIds = { tt: uid("tt"), td: uid("td") };
  const listen = speech
    ? `<div class="feature feature--listen" data-tile="listen" data-keys="speechRate speechVoice" data-search="${esc(search("listen"))}">
        <button type="button" class="feature-play" data-action="read-page" aria-labelledby="${listenIds.tt}" aria-describedby="${listenIds.td}">
          <span class="feature-play-icon" aria-hidden="true">${icon("play", { size: 14 })}</span>
          <span class="feature-stop-icon" aria-hidden="true">${icon("square", { size: 12 })}</span>
        </button>
        <span class="feature-text">
          <span class="feature-title" id="${listenIds.tt}" data-text="listenTitle"></span>
          <span class="feature-subtitle" data-text="v:voice"></span>
        </span>
        <span class="feature-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        ${more("voice", T.listen.title)}
        <span class="sr-only" id="${listenIds.td}">${esc(T.listen.desc)}</span>
      </div>`
    : "";

  const translateIds = { tt: uid("tt"), tv: uid("tv"), td: uid("td") };
  const translate =
    config.translate !== false
      ? `<div ${attrs({ class: "tile", "data-tile": "translate", "data-keys": "translateTo", "data-active-if": "translateTo", "data-search": search("translate") })}>
        <button ${attrs({ type: "button", class: "tile-main", "data-tray": "translate", "aria-haspopup": "dialog", "aria-labelledby": `${translateIds.tt} ${translateIds.tv}`, "aria-describedby": translateIds.td, "data-tip": T.translate.desc })}>
          <span class="tile-icon" aria-hidden="true">${icon("languages", { size: 16 })}</span>
          <span class="tile-text"><span class="tile-title" id="${translateIds.tt}">${esc(T.translate.title)}</span> <span class="tile-value" id="${translateIds.tv}" data-translate-label>${esc(S.off)}</span></span>
        </button>
        ${more("translate", T.translate.title).replace("<button ", '<button tabindex="-1" aria-hidden="true" ')}
        <span class="sr-only" id="${translateIds.td}">${esc(T.translate.desc)}</span>
      </div>`
      : "";

  const reading = group(
    "reading",
    [
      translate,
      actionTile({ id: "reader", iconName: "newspaper", action: "open-reader", info: true }),
      engine.summarySupported ? actionTile({ id: "summary", iconName: "sparkles", action: "open-summary", info: true }) : "",
      engine.dictionaryAllowed ? toggleTile({ id: "dictionary", iconName: "book-a", info: true }) : "",
      stepTile({ id: "readingAid", iconName: "scan-line", steps: BY_KEY.readingAid.options, labels: Object.values(V.readingAid), activeIf: "readingAid!=off", tray: "readingAid", trayIf: "readingAid!=off" }),
      toggleTile({ id: "hoverText", iconName: "scan-text", value: "v:hover", tray: "hoverText", keys: "hoverText hoverTextSize hoverTextTheme hoverTextActivation" }),
      speech ? toggleTile({ id: "speakClick", iconName: "pointer", keys: "speakClick", info: true }) : "",
      speech ? toggleTile({ id: "speakSelection", iconName: "text-select", info: true }) : "",
      speech ? toggleTile({ id: "speakFocus", iconName: "keyboard", info: true }) : "",
      speech ? toggleTile({ id: "highlight", key: "highlightSpeech", iconName: "highlighter", value: "v:highlight", tray: "highlight", activeIf: "highlightSpeech", keys: "highlightSpeech highlightMode highlightStyle highlightColor" }) : "",
    ].join(""),
    listen ? `<div class="features">${listen}</div>` : "",
  );

  const adjust = [
    profiles,
    `<p class="note" data-forced hidden>${icon("info", { size: 16 })}<span>${esc(S.forced)}</span></p>`,
    `<div class="group-list">`,
    group(
      "text",
      [
        textSize,
        stepTile({ id: "font", iconName: "type", steps: BY_KEY.font.options, labels: Object.values(V.font), activeIf: "font!=original" }),
        toggleTile({ id: "boldText", iconName: "bold" }),
        stepTile({ id: "lineHeight", iconName: "move-vertical", steps: BY_KEY.lineHeight.options, labels: Object.values(V.lineHeight), activeIf: "lineHeight!=original" }),
        stepTile({ id: "spacing", iconName: "move-horizontal", steps: BY_KEY.spacing.options, labels: Object.values(V.spacing), activeIf: "spacing!=original" }),
        stepTile({ id: "textAlign", iconName: "text-align-start", steps: BY_KEY.textAlign.options, labels: Object.values(V.textAlign), activeIf: "textAlign!=original" }),
        stepTile({ id: "links", iconName: "link", steps: BY_KEY.links.options, labels: Object.values(V.links), activeIf: "links!=off" }),
        toggleTile({ id: "measure", iconName: "book-text" }),
      ].join(""),
    ),
    group(
      "color",
      [
        contrast,
        stepTile({ id: "paperTint", iconName: "droplet", steps: BY_KEY.paperTint.options, labels: Object.values(V.paperTint), activeIf: "paperTint!=off" }),
        stepTile({ id: "invert", iconName: "sun-moon", steps: BY_KEY.invert.options, labels: Object.values(V.invert), activeIf: "invert!=off" }),
        toggleTile({ id: "colorFilters", iconName: "palette", value: "v:filters", tray: "colorFilters", keys: "colorFilters colorFilter filterIntensity tintHue" }),
        stepTile({ id: "saturation", iconName: "droplets", steps: SATURATION_STEPS, labels: Object.values(V.saturation), activeIf: "saturation!=1", tray: "saturation" }),
        toggleTile({ id: "whitePoint", iconName: "sun-dim", value: "v:whitePoint", tray: "whitePoint", keys: "whitePoint whitePointIntensity" }),
        toggleTile({ id: "colorNames", iconName: "pipette", info: true }),
      ].join(""),
    ),
    reading,
    group(
      "content",
      [
        toggleTile({ id: "reduceMotion", iconName: "circle-pause" }),
        toggleTile({ id: "calm", iconName: "waves", info: true }),
        toggleTile({ id: "hideImages", iconName: "image-off" }),
        toggleTile({ id: "imageText", iconName: "image", info: true }),
        toggleTile({ id: "iconLabels", iconName: "message-square-text", info: true }),
        engine.formsSupported ? toggleTile({ id: "formHelper", iconName: "rectangle-ellipsis", info: true }) : "",
        toggleTile({ id: "headings", iconName: "heading", info: true }),
      ].join(""),
    ),
    group(
      "media",
      [
        toggleTile({ id: "captions", iconName: "captions", value: "v:captions", tray: "captions", keys: "captions captionSize captionStyle liveCaptions" }),
        stepTile({ id: "videoSpeed", iconName: "gauge", steps: BY_KEY.videoSpeed.steps, labels: BY_KEY.videoSpeed.steps.map((n) => (n === 1 ? V.videoSpeed.normal : fill(V.videoSpeed.rate, { n }))), activeIf: "videoSpeed!=1" }),
        toggleTile({ id: "clearDialogue", iconName: "audio-lines" }),
        toggleTile({ id: "monoAudio", iconName: "headphones" }),
        toggleTile({ id: "audioDescriptions", iconName: "volume-2", info: true }),
        toggleTile({ id: "flashGuard", iconName: "zap-off" }),
        toggleTile({ id: "autoplay", key: "autoplayVideo", iconName: "film", invert: true, activeIf: "!autoplayVideo", value: "v:autoplay", keys: "autoplayVideo" }),
        toggleTile({ id: "muteSound", iconName: "volume-x" }),
      ].join(""),
    ),
    group(
      "pointer",
      [
        cursor,
        toggleTile({ id: "bigTargets", iconName: "circle-dashed" }),
        toggleTile({ id: "dwellClick", iconName: "mouse-pointer-click", value: "v:dwell", tray: "dwellClick", keys: "dwellClick dwellTime" }),
        toggleTile({ id: "focusRing", iconName: "focus", value: "v:focus", tray: "focusRing", keys: "focusRing focusColor" }),
        toggleTile({ id: "keyboardFix", iconName: "keyboard", info: true }),
        engine.voiceSupported ? toggleTile({ id: "voiceControl", iconName: "mic", info: true }) : "",
      ].join(""),
    ),
    buttonGroup,
    `</div>`,
  ].join("");

  const field = ({ label, valueText, showIf, control }) => {
    const lid = uid("fl");
    return `<div ${attrs({ class: "field", "data-if": showIf })}>
      <div class="field-head"><span class="field-label" id="${lid}">${esc(label)}</span>${valueText ? `<span class="field-value" data-text="${valueText}" aria-hidden="true"></span>` : ""}</div>
      ${control(lid)}
    </div>`;
  };
  const sliderField = (o) => field({ label: o.label, valueText: o.key, showIf: o.showIf, control: (lid) => slider({ ...o, labelledBy: lid }) });
  const dots = (keys, map, mk) =>
    keys.map((k) => {
      const extra = mk(map[k], k);
      return { value: k, label: S.colors[k] || k, dot: dotFor(extra.color), ...extra };
    });
  const smallA = `<span class="glyph-letter">A</span>`;
  const bigA = `<span class="glyph-letter glyph-letter--big">A</span>`;

  const trays = {
    summary: {
      icon: "sparkles",
      title: T.summary.title,
      desc: S.summary.label,
      body: () => `<div class="summary">
          <p class="summary-status" role="status" aria-live="polite"></p>
          <ul class="summary-points"></ul>
          <div class="summary-actions" hidden>
            ${engine.readerSupported ? `<button type="button" class="button" data-action="summary-listen">${icon("volume-2", { size: 14 })}${esc(S.summary.listen)}</button>` : ""}
            <button type="button" class="button" data-action="summary-again">${icon("rotate-ccw", { size: 14 })}${esc(S.summary.again)}</button>
          </div>
        </div>`,
    },
    colorFilters: {
      icon: "palette",
      title: T.colorFilters.title,
      desc: T.colorFilters.desc,
      switchKey: "colorFilters",
      body: () => `
        <div class="filter-preview" aria-hidden="true"><div class="pencils">${["#ff3b30", "#ff9500", "#ffcc00", "#34c759", "#00c7be", "#007aff", "#5856d6", "#af52de", "#ff2d55"].map((c) => `<i data-style="--pencil-color:${c}"></i>`).join("")}</div></div>
        ${field({ label: R.colorFilter, control: (lid) => chips({ key: "colorFilter", labelledBy: lid, options: BY_KEY.colorFilter.options.map((o) => ({ value: o, label: V.colorFilter[o] })) }) })}
        <p class="field-hint" data-text="colorFilterHelp"></p>
        ${sliderField({ key: "filterIntensity", label: R.intensity, min: 0.1, max: 1, step: 0.05, format: "percent", minIcon: icon("droplet", { size: 12 }), maxIcon: icon("droplet", { size: 20 }) })}
        ${sliderField({ key: "tintHue", label: R.hue, showIf: "colorFilter=tint", min: 0, max: 355, step: 5, format: "hue", hue: true })}`,
    },
    saturation: {
      icon: "droplets",
      title: T.saturation.title,
      desc: T.saturation.desc,
      body: () =>
        sliderField({
          key: "saturation",
          label: R.saturation,
          min: 0,
          max: 2,
          step: 0.1,
          format: "percent",
          minIcon: `<span class="slider-label">${esc(V.saturation.low)}</span>`,
          maxIcon: `<span class="slider-label">${esc(V.saturation.high)}</span>`,
        }),
    },
    whitePoint: {
      icon: "sun-dim",
      title: T.whitePoint.title,
      desc: T.whitePoint.desc,
      switchKey: "whitePoint",
      body: () => sliderField({ key: "whitePointIntensity", label: R.whitePoint, min: 0.25, max: 1, step: 0.05, format: "percent", minIcon: icon("sun", { size: 16 }), maxIcon: icon("sun-dim", { size: 16 }) }),
    },
    captions: {
      icon: "captions",
      title: T.captions.title,
      desc: T.captions.desc,
      switchKey: "captions",
      body: () => `
        <div class="cue-preview" aria-hidden="true"><span class="cue-sample" data-preview="cue">${esc(R.sampleText.split(".")[0])}.</span></div>
        ${sliderField({ key: "captionSize", label: R.captionSize, min: 1, max: 2.5, step: 0.25, format: "percent", minIcon: smallA, maxIcon: bigA })}
        ${field({
          label: R.captionStyle,
          control: (lid) =>
            pictures({
              key: "captionStyle",
              labelledBy: lid,
              options: BY_KEY.captionStyle.options.map((o) => {
                const c = CAPTION_STYLES[o];
                return { value: o, label: V.captionStyles[o], thumb: `<span class="caption-chip" data-style="color:${c.fg};background:${c.bg};text-shadow:${c.shadow}">Aa</span>`, thumbStyle: "background:#5a6b7a" };
              }),
            }),
        })}
        ${
          engine.liveCaptionsSupported
            ? `<div class="settings-card">
          <div class="settings-row">
            <span class="settings-label" id="pl-live">${esc(R.liveCaptions)}</span>
            <button type="button" class="switch" role="switch" aria-checked="false" data-key="liveCaptions" aria-labelledby="pl-live" aria-describedby="pd-live"><span class="switch-thumb"></span></button>
          </div>
        </div>
        <p class="tray-note" id="pd-live">${esc(R.liveCaptionsDesc)}</p>
        <p class="tray-note tray-note--warn" data-live-status role="status" hidden>${icon("info", { size: 14 })}<span></span></p>`
            : ""
        }`,
    },
    cursor: {
      icon: "mouse-pointer-2",
      title: T.cursorMode.title,
      desc: T.cursorMode.desc,
      body: () => `
        <div class="pointer-preview" aria-hidden="true"><img data-preview="pointer" alt="" width="64" height="64"></div>
        ${sliderField({ key: "cursorSize", label: R.cursorSize, min: 1.5, max: 4, step: 0.25, format: "cursorPct", minIcon: icon("mouse-pointer-2", { size: 12 }), maxIcon: icon("mouse-pointer-2", { size: 20 }) })}
        ${field({
          label: R.cursorColor,
          valueText: "color:cursorColor",
          control: (lid) =>
            swatches({
              key: "cursorColor",
              labelledBy: lid,
              options: BY_KEY.cursorColor.options.map((k) => ({ value: k, label: S.colors[k], color: CURSOR_COLORS[k][0], ring: CURSOR_COLORS[k][1], dot: CURSOR_COLORS[k][1] })),
            }),
        })}`,
    },
    dwellClick: {
      icon: "mouse-pointer-click",
      title: T.dwellClick.title,
      desc: T.dwellClick.desc,
      switchKey: "dwellClick",
      body: () => sliderField({ key: "dwellTime", label: R.dwellTime, min: 0.8, max: 3, step: 0.1, format: "seconds", minIcon: icon("rabbit", { size: 16 }), maxIcon: icon("turtle", { size: 16 }) }),
    },
    focusRing: {
      icon: "focus",
      title: T.focusRing.title,
      desc: T.focusRing.desc,
      switchKey: "focusRing",
      body: () =>
        field({
          label: R.focusColor,
          valueText: "color:focusColor",
          control: (lid) => swatches({ key: "focusColor", labelledBy: lid, options: dots(BY_KEY.focusColor.options, FOCUS_COLORS, ([a, b]) => ({ color: a, ring: b })) }),
        }),
    },
    voice: {
      icon: "audio-lines",
      title: T.listen.title,
      desc: T.listen.desc,
      body: () => `
        ${field({
          label: R.voice,
          control: (lid) =>
            `<div class="voice-row">${select({ key: "speechVoice", labelledBy: lid, options: [{ value: "", label: V.automatic }] })}<button type="button" class="button sample-button" data-action="sample"><span class="sample-icon sample-icon--play" aria-hidden="true">${icon("play", { size: 14 })}</span><span class="sample-icon sample-icon--stop" aria-hidden="true">${icon("square", { size: 12 })}</span><span data-sample-label>${esc(R.sample)}</span></button></div>`,
        })}
        <p class="tray-note tray-note--warn" data-voice-note role="status" hidden>${icon("info", { size: 14 })}<span></span></p>
        ${sliderField({ key: "speechRate", label: R.rate, min: 0.5, max: 2, step: 0.05, format: "rate", minIcon: icon("turtle", { size: 16 }), maxIcon: icon("rabbit", { size: 16 }) })}`,
    },
    highlight: {
      icon: "highlighter",
      title: T.highlight.title,
      desc: T.highlight.desc,
      switchKey: "highlightSpeech",
      body: () => `
        <div class="highlight-preview" data-preview="highlight" aria-hidden="true"><p><span class="highlight-sentence">${esc(R.followDemo)
          .split(" ")
          .map((w, i) => `<span class="hl-w${i === 0 ? " highlight-word" : ""}">${w}</span>`)
          .join(" ")}</span></p></div>
        <button type="button" class="button sample-button try-button" data-action="read-page" data-for="page" data-idle="${esc(R.tryPage)}"><span class="sample-icon sample-icon--play" aria-hidden="true">${icon("play", { size: 14 })}</span><span class="sample-icon sample-icon--stop" aria-hidden="true">${icon("square", { size: 12 })}</span><span data-sample-label>${esc(R.tryPage)}</span></button>
        ${field({ label: R.highlightMode, control: (lid) => segmented({ key: "highlightMode", labelledBy: lid, options: BY_KEY.highlightMode.options.map((o) => ({ value: o, label: V.highlightMode[o] })) }) })}
        ${field({ label: R.highlightStyle, control: (lid) => segmented({ key: "highlightStyle", labelledBy: lid, options: BY_KEY.highlightStyle.options.map((o) => ({ value: o, label: V.highlightStyle[o] })) }) })}
        ${field({ label: R.color, valueText: "color:highlightColor", control: (lid) => swatches({ key: "highlightColor", labelledBy: lid, options: dots(BY_KEY.highlightColor.options, HIGHLIGHT_COLORS, (c) => ({ color: c })) }) })}`,
    },
    readingAid: {
      icon: "scan-line",
      title: T.readingAid.title,
      desc: T.readingAid.desc,
      body: () => `
        ${field({ label: R.readingAid, control: (lid) => segmented({ key: "readingAid", labelledBy: lid, options: BY_KEY.readingAid.options.map((o) => ({ value: o, label: V.readingAid[o] })) }) })}
        ${field({ label: R.color, valueText: "color:readingAidColor", showIf: "readingAid!=off", control: (lid) => swatches({ key: "readingAidColor", labelledBy: lid, options: dots(BY_KEY.readingAidColor.options, HIGHLIGHT_COLORS, (c) => ({ color: c })) }) })}
        ${sliderField({ key: "maskHeight", label: R.maskHeight, showIf: "readingAid=mask", min: 60, max: 280, step: 20, format: "px", minIcon: icon("move-vertical", { size: 12 }), maxIcon: icon("move-vertical", { size: 20 }) })}
        ${sliderField({ key: "maskOpacity", label: R.maskOpacity, showIf: "readingAid=mask", min: 0.3, max: 0.9, step: 0.05, format: "percent", minIcon: icon("sun", { size: 16 }), maxIcon: icon("sun-dim", { size: 16 }) })}`,
    },
    hoverText: {
      icon: "scan-text",
      title: T.hoverText.title,
      desc: T.hoverText.desc,
      switchKey: "hoverText",
      body: () => `
        <div class="hover-preview" aria-hidden="true"><span class="hover-sample" data-preview="hover">${esc(R.hoverSample)}</span></div>
        ${sliderField({ key: "hoverTextSize", label: R.hoverSize, min: 24, max: 72, step: 4, format: "px", minIcon: smallA, maxIcon: bigA })}
        ${field({
          label: R.hoverTheme,
          control: (lid) =>
            pictures({
              key: "hoverTextTheme",
              labelledBy: lid,
              options: BY_KEY.hoverTextTheme.options.map((o) => ({ value: o, label: V.hoverThemes[o], thumb: "<b>Aa</b>", thumbStyle: `background:${HOVER_THEMES[o].bg};color:${HOVER_THEMES[o].fg}` })),
            }),
        })}
        ${field({
          label: R.hoverActivation,
          control: (lid) =>
            segmented({ key: "hoverTextActivation", labelledBy: lid, options: BY_KEY.hoverTextActivation.options.map((o) => ({ value: o, label: fill(V.activations[o], { modifier: ctx.modifierLabel }) })) }),
        })}`,
    },
  };

  return { adjust, trays, formatters };
}

function attrs(o) {
  return Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => (v === true ? k : `${k}="${esc(v)}"`))
    .join(" ");
}

export { SATURATION_STEPS };
