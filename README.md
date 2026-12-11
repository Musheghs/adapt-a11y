# Adapt

A free, open-source accessibility preferences panel for any website. Add one script tag and visitors can choose bigger text, calmer colors, reading aids, read aloud, translation into any language and a dictionary. Their choices stay on their own device, and nothing is tracked.

```html
<script src="/adapt.js" data-statement-url="/accessibility" defer></script>
```

About 120 KB gzipped, no dependencies. The panel speaks 41 languages and follows the page's language. No network requests of its own beyond its language file: Dictionary sends only a looked-up word, and only if the visitor turns it on; translation runs on the device where the browser can, and otherwise through Google Translate (or your service) only after the visitor picks a language.

Documentation: run the demo and open [`/docs/`](demo/docs/) (installation, every feature, the API, translation, privacy, and honest answers about what Adapt can't do).

## What it is, and what it isn't

Accessibility overlays have earned a bad name ([overlayfactsheet.com](https://overlayfactsheet.com)) by promising that a script can make a site compliant. It can't. Adapt is built on the opposite premise:

- **It's a preferences panel, not a fix.** It never claims to make a site accessible or compliant. A site has to be built accessibly; Adapt adds personal comfort on top.
- **It never rewrites meaning.** It doesn't add or change ARIA, roles, labels or alt text at runtime. Screen readers hear exactly what the authors wrote. It has no "screen reader mode" competing with the visitor's real one.
- **It tells developers the truth.** The optional Page Check runs 19 WCAG 2.2 checks against the live page and links every finding to its success criterion.
- **It's private.** No cookies or analytics. Preferences are stored in `localStorage` and sync across the site's open tabs. Translation runs on the visitor's device; the one request Adapt can make is Dictionary's, for a single word, with no cookies or referrer.

## Features

The panel is designed so nobody has to open anything just to read it. Every feature is a **tile** that shows what it is and what it's set to: switch tiles turn on and off, step tiles move to the next option (dots show where they are), and wide tiles hold their choices right on them (Text Size's − and +, the Contrast themes themselves, the three cursors). A tile's one-line explanation is its tooltip and its accessible description. Finer options (intensity, colors, sizes) wait in a **tray** that rises over the panel.

A floating tab bar at the bottom holds **Adjust** and **Navigate** (plus **Check** if you turn it on), with a round search button beside it that stretches into a field and finds any setting by the words people use ("subtitles", "zoom", "dark", "translate"). Adjust holds everything a visitor can change, in groups; Reading and Listening is one of them.

The design follows Benji Taylor's Family values, in order: simple first, then fluid, then delightful where it's rare. The button grows into the panel and folds back into it; tabs slide in from the side they're on; trays rise while the panel steps back; the "N adjustments on" count rolls, and the same line says what just happened ("Dyslexia on · 5 changes") instead of a toast covering anything. Turning on a profile lights up the tiles it changed, one after another; Reset turns them off as a wave. Flat throughout: no shadows inside the panel, every button the same height, one blue that always means "on". Under reduced motion nothing moves: fades stay, slides and growth go.

**Profiles** sit at the top, each with its own color. Six show first (Low Vision, ADHD, Eye Comfort, Second Language, Older Adults, Dyslexia) and "Show 8 more" reveals Deaf & HoH, Color Blind, Cognitive, Motor, Autism & Sensory, Read Aloud, Keyboard Only and Photosensitive. Each one only switches on ordinary settings, which the visitor can see and fine-tune, and turning it off puts back what they had before. Read Aloud is for people who would rather listen, not a screen reader: blind visitors bring their own, and an overlay pretending to be one gets in its way. Photosensitive stops animation, GIFs and autoplay, and says plainly that it can't change a video once it plays.

| Group | What's inside |
| --- | --- |
| Text | Text Size (to 200%) · Font (system, legible, dyslexia-friendly) · Bold Text · Line Height · Text Spacing · Alignment (left, center, right) · Links (underline, highlight, box) · Narrow Text (about 70 characters a line) |
| Color | Contrast themes (soft dark, dark, light, yellow on black, cream; all 7:1 or more, links underlined) · Paper Tint · Invert (smart, classic) · Color Filters (Red-Weak, Green-Weak, Blue-Weak, grayscale, tint, with intensity and hue) · Saturation · Dim Whites |
| Content and Motion | Reduce Motion (animated GIFs freeze too) · Stop Auto-Play · Calm Mode · Hide Images · Icon Labels · Outline Headings · Captions (size, four styles) · Mute Sound |
| Pointer and Keyboard | Cursor: Site's Own, Standard (restores the normal cursor on sites that hide it or draw their own) or Large (six colors) · Bigger Targets · Hover to Click · Focus Ring (five colors) |
| Reading and Listening | Listen to the page with the device's voices · Translate into any language (on the device where possible, else Google Translate or your service) · Reader View · Dictionary (double-click a word) · Reading Guide or Mask · Hover Text · Read on Click, Selection, Focus · Follow Along highlighting |
| Panel and Button | Appearance (auto, light, dark) · Left or Right · Pause Adapt · Apply to This Panel |
| Navigate | Jump to any heading, landmark or link, with a filter |
| Check (opt-in) | 19 automated checks against WCAG 2.2, ADA Title II, Section 508 or EN 301 549, each with an explanation, a link to how to meet it, the laws that require it, and "Show" for every offending element |

Color filters *correct* colors rather than simulate them, the way iOS does. Detail a color-blind visitor would lose is shifted into colors they can see, using the Machado et al. (2009) models, with an intensity slider.

## The panel is accessible itself

- Colors come from 12-step gray and blue scales, in light and dark. Every text is 4.5:1 or more in both themes, and the focus ring uses the darker text blue: 4.8:1 or more against every panel surface in both themes, drawn outside blue controls rather than on them. A turned-on profile shows more than color: its name turns semibold and its icon grows.
- It's a real modal `<dialog>` with focus on its title when it opens, and back where you were when it closes. The tab bar follows the ARIA tabs pattern: one Tab stop, arrow keys (and Home, End) move between tabs and show them. <kbd>/</kbd> opens search; <kbd>Esc</kbd> peels back one layer at a time (tooltip, tray, search, panel). The launcher comes last in the page's tab order, so the site's own skip link stays first; from the top of a page one <kbd>Shift</kbd>+<kbd>Tab</kbd> reaches it, and <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>A</kbd> opens the panel from anywhere.
- Tiles are native: `role="switch"` buttons for on/off, buttons that announce their value and what pressing does next for step tiles, a labelled group of − and + for text size, radio groups for contrast themes and every segmented control. Trays are modal dialogs that return focus to the button that opened them. Tooltips follow WCAG 1.4.13: they wait, stay while hovered, and Escape hides them.
- Controls are native: `role="switch"` buttons, radio groups behind every segmented control, chip, picture choice and color dot (arrow keys work), `aria-pressed` profile toggles, a real `<select>` for voices, and `<input type="range">` sliders with spoken values ("150%", "1.25×").
- Every target is at least 24 × 24 px, most 44 × 44. Focus is visible everywhere, and confirmations (Reset, Hide) are an `alertdialog` that keeps Escape to itself.
- Sizes are in `em` off `font-size: medium`, so the panel follows the visitor's browser font setting, even on sites that set their root to 62.5%. When the visitor enlarges text, picks a font or turns on Bold Text, the panel follows.
- It respects `prefers-reduced-motion` (no page transitions), `prefers-contrast` and `prefers-color-scheme`. In `forced-colors` (Windows contrast themes) it hands colors to the system.
- WCAG 2.4.11: if keyboard focus lands under the edge tab, the tab steps out of the way, and inside the panel, scrolling keeps focus clear of the floating tab bar.
- RTL pages get a mirrored panel, tab bar and arrow keys included. On phones the panel becomes a bottom sheet.

## How it works

- **Isolation.** The UI lives in a Shadow DOM, so host CSS can't break it and its CSS can't leak out. The launcher (a manual popover) and the panel (a modal `<dialog>`) both sit in the top layer, so no site z-index, `transform` or `overflow` can cover, move or clip them. If a framework swaps the whole `<body>` on navigation, the widget moves into the new one.
- **Page changes are one stylesheet.** Every rule is gated on a `data-adapt-*` attribute on `<html>`, so toggling a setting is one attribute flip. Content rendered later (SPAs, infinite scroll) is covered automatically, and nothing is written into the site's own elements except the text-size tags below. The sheet is adopted (`document.adoptedStyleSheets`), not a `<style>` tag, so a strict CSP doesn't block it, and it sits in a cascade layer named `adapt`: an `!important` rule in a layer beats a site's unlayered `!important` (cookie banners, utility classes), so contrast themes hold. When the site has cascade layers of its own (Tailwind v4), Adapt adds one `<style>@layer adapt;</style>` at the top of `<head>`, which puts its layer first, and the first layer's `!important` wins.
- **Text size without zoom.** Each text-bearing element is measured once at the site's own size and tagged (`data-adapt-fs="16-150"`). One generated rule per distinct size scales it by a single CSS variable. Line height is carried as a ratio, so px line heights don't make lines overlap. Body text grows by the full factor, while large display text grows by what 24px text would gain, so a 64px headline doesn't become 128px and break the layout. A `MutationObserver` measures new content in the next animation frame, before it's painted, and a resize retakes the snapshot for fluid type. Only the part of the page that changed is measured again, and the site's transitions are held off while it is, so `transition: all` can't feed a half-grown size into the snapshot.
- **Invert, color filters and white point** share one `filter` on `<html>`, the one element where a filter doesn't break `position: fixed`. Color correction is a 3×3 matrix in an SVG `feColorMatrix`. Smart Invert re-inverts media. The widget stays as it is: the top layer sits outside the root's filter in Chrome and Safari.
- **Hover Text** is an overlay in the widget's shadow root. It never resizes the page, so layouts can't break.
- **Reader View** copies only content (headings, paragraphs, lists, quotes, tables, named images, links) out of `<article>` or `<main>` into a full-screen sheet with Safari Reader's four themes. Navigation, forms and anything hidden stay behind.
- **Captions** turn on a subtitles or captions track on every `<video>`, in the page's language where there is one, including videos that load later; `::cue` rules style them. Turning the setting off restores each track's previous mode.
- **Hover to Click** watches the pointer; resting on anything clickable fills a ring, then clicks. The pointer must move away before the same target can be clicked again.
- **Standard cursor** forces `cursor: auto` (and `pointer`/`text` where they belong) over a site's own cursor rules, and hides script-driven fake cursors: elements named for a cursor that are positioned over the page and ignore pointer events.
- **Stop animations** sets durations to ~0 rather than pausing, so content that animates *in* still arrives and `transitionend` still fires. Playing video, SMIL and Web Animations are paused, then resumed only if Adapt paused them. Animated GIFs and APNGs, including ones that load later, are drawn once onto a canvas that takes their place and keeps their alt text; the image comes back when the setting is off.
- **Translate** uses the browser's built-in Translator API (Chrome 138+ on desktop): text nodes and the readable attributes (`alt`, `title`, `placeholder`, `aria-label`) are translated on the device, what's on screen first; `<html lang>` follows, so screen readers switch voice; originals are kept for an exact "Show Original"; content added later is translated too. `translate="no"`, `.notranslate` and `data-adapt-ignore` are respected. Languages the device can't do, and browsers without the API, go through Google Translate's page translator, in place (`translateFallback: false` turns it off).
- **Dictionary** listens for double-clicks (and Alt+Shift+D on a selection), asks Wiktionary's REST API for that one word (no cookies, no referrer), and shows a card beside the word with its senses, an example, the device's pronunciation, and an on-device translation when the word isn't in the visitor's language.
- **Read aloud** uses the browser's own speech engine, which works offline and sends nothing anywhere. It speaks in sentence chunks (Chrome cuts long utterances off) and highlights the current word with the CSS Custom Highlight API, which doesn't touch the DOM.
- **Font swaps** skip icon fonts (`i`, `[class*="icon"]`, Font Awesome, Material), code and anything `aria-hidden`.

## Install

Build it once, then host `dist/adapt.js` and the `dist/locales/` folder next to it with your other assets:

```bash
npm run build
```

Script tag, configured with data attributes:

```html
<script src="/adapt.js" data-position="start" data-statement-url="/accessibility" defer></script>
```

Or as a module:

```js
import { createAdapt } from "adapt-a11y";

const adapt = createAdapt({
  position: "start",
  check: import.meta.env.DEV, // Page Check, for your team only
});
```

Put the script in `<head>` without `defer` if you want a returning visitor's contrast and font applied before first paint. The panel itself mounts once the body exists.

### Options

| Option | Default | |
| --- | --- | --- |
| `position` | `"end"` | `"end"` or `"start"`, which follow text direction (`"right"` / `"left"` also work) |
| `offsetX`, `offsetY` | `20` | Distance from the corner in px |
| `theme` | `"auto"` | `"light"`, `"dark"`, or follow the system |
| `shortcut` | `"alt+shift+a"` | Any modifier combination plus one key, or `false` |
| `check` | `false` | Show Page Check, for developers (also `?adapt-check` in the URL) |
| `buttonSize` | `"regular"` | `"large"` makes the tab or button bigger |
| `dictionary` | `true` | `false` removes Dictionary, and with it the only network request |
| `translate` | `true` | `false` removes Translate |
| `translateService` | `null` | For browsers without on-device translation: `{ url, apiKey }` of a LibreTranslate server, or `{ name, translate(texts, from, to) }` for DeepL, Google Cloud or your own backend. Visitors are told which service it is before they choose a language |
| `translateFallback` | `true` | Google Translate for languages and browsers the device can't do |
| `autofix` | `false` | Repair common gaps in the page for every visitor, panel open or not (see Auto-fix) |
| `statementUrl` | `""` | Link to your accessibility statement |
| `storageKey` | `"adapt"` | `localStorage` key |
| `fonts` | `{}` | `{ legible, dyslexia }` font-family stacks, for example to use a self-hosted OpenDyslexic |
| `language` | `""` | Panel language, for example `"fr"`. Empty follows the page's `lang`; visitors can still pick another under Panel and button |
| `localesUrl` | `""` | Where the language files live. Empty means the `locales/` folder next to `adapt.js` |
| `locales` | `null` | Language packs passed in directly, `{ fr: {…} }`, so none is fetched |
| `strings` | `null` | Partial overrides of `STRINGS`, for translation or rewording. Always win over a language pack |

Every option also works as a data attribute (`data-offset-x`, `data-statement-url` and so on). `data-auto="false"` stops the script tag from mounting itself.

For every browser to translate, run a LibreTranslate server and set `data-translate-url` on the script tag. `translate-server/` has a ready Docker Compose setup and step-by-step instructions; the demo is already wired to it on `http://localhost:5055` (5055 because macOS's AirPlay Receiver holds port 5000). Add `?translate=service` to the demo's address to use the server even in Chrome.

### Languages

The panel is written in 41 languages: English, Arabic, Armenian, Bengali, Bulgarian, Chinese (Simplified and Traditional), Croatian, Czech, Danish, Dutch, Finnish, French, German, Greek, Hebrew, Hindi, Hungarian, Indonesian, Italian, Japanese, Kannada, Korean, Lithuanian, Marathi, Norwegian, Persian, Polish, Portuguese, Romanian, Russian, Slovak, Slovenian, Spanish, Swedish, Tamil, Telugu, Thai, Turkish, Ukrainian and Vietnamese. It opens in the page's `lang` (so `<html lang="es">` gets a Spanish panel, and Arabic, Hebrew and Persian turn it right to left), and a visitor can pick another under Language, in Panel and button, from a list they can search by name in any language. Their choice is saved with the rest of their settings; Reset goes back to the page's language.

Each language is one JSON file in `dist/locales/`, fetched only when it's needed and then kept in `localStorage`, so English pages fetch nothing. If the files aren't hosted, the panel stays in English.

Voice Control commands stay in English in every language, because speech recognition listens for the English words; the help list says so.

### Content Security Policy

Adapt runs under a strict CSP with no `'unsafe-inline'`: its styles are constructable stylesheets, and its markup never carries `style` attributes. Allow the script itself (`script-src` with your origin, a nonce or a hash), then:

- **Trusted Types.** Adapt makes one policy, named `adapt`, for its own markup. If your `trusted-types` directive lists names, add `adapt`.
- **Cascade layers.** On a site that uses `@layer`, the one-line `<style>@layer adapt;</style>` takes the nonce of the page's other styles or scripts. With hashes instead, add `'sha256-db7tF2OkSimuUZURSnoO3KRLDsXyOOnF16dgxaYMEqU='` to `style-src`. If it's blocked, everything still works, except that a layered `!important` (Tailwind's `!` utilities) can outrank a contrast theme.
- **Languages** are fetched from `localesUrl` (`connect-src`; usually your own origin, already allowed by `'self'`).
- **Dictionary** fetches from `https://en.wiktionary.org` (`connect-src`), and the Google Translate fallback needs Google's translate domains in `script-src`, `style-src` and `img-src`. Set `dictionary: false` or `translateFallback: false` instead if you'd rather not allow them.
- Browsers without constructable stylesheets (Safari before 16.4) get `<style>` elements, which also take the page's nonce.

### Opting content out

Put `data-adapt-ignore` on anything Adapt should leave alone: brand marks, charts, a map, a code editor. Contrast themes, fonts, spacing, text size, Translate, Dictionary and Read aloud skip it. The extra selector costs style work on every element, so it's only compiled in once the page has a `data-adapt-ignore` somewhere.

### Auto-fix

`data-autofix` on the script tag (or `autofix: true`) repairs what it safely can, for every visitor, before anyone opens the panel. It only fills gaps, never overwrites what the site already says, and it only uses the page's own words, so it works the same in any language and never puts English on a French page:

- Icon-only buttons and links get the name from their own tooltip attribute (`data-tooltip`, `data-bs-original-title` and similar) or `aria-describedby`
- Fields whose only label is a placeholder get it as `aria-label`
- Images without `alt`: a `title` becomes the `alt`; tracking pixels and pictures beside a link's own text are marked decorative (`alt=""`)
- Frames without a title are named after their site (`youtube.com`)
- Links and buttons inside `aria-hidden="true"` leave the Tab order
- Video and audio that autoplay with sound are muted
- A page with no `lang` gets one from the browser's on-device language detection (Chrome), when it's sure

Nothing is invented: a picture with no description anywhere, or an icon with no words anywhere, is left for you, and Page Check still lists it. Every element it touched carries `data-adapt-fixed="name"` (or `label`, `alt`, `decorative`, `title`, `unfocusable`, `muted`, `lang`), and `adapt.fixes()` lists them, so the real fix can go into your source. Content added later is fixed too, and `adapt.destroy()` puts every attribute back.

### API

```js
adapt.open("reading"); // optional: a tab ("adjust", "navigate", "check") or a group ("profiles", "text", "color", "reading", "content", "pointer", "button")
adapt.close();
adapt.toggle();
adapt.get(); // current settings
adapt.set({ textScale: 1.25, contrast: "dark" });
adapt.reset();
adapt.fixes(); // [{ el, fixes: ["name"] }] what Auto-fix repaired
const off = adapt.on((state, changedKeys, extra) => {}); // extra.translation: Translate's progress
adapt.destroy(); // removes everything Adapt added to the page
```

## Honest limitations

- Automated checks find roughly a third of problems. Page Check says so.
- Canvas, `requestAnimationFrame` animations and GIFs used as CSS backgrounds can't be stopped from outside.
- Text size and contrast themes don't reach into the host page's own shadow roots or iframes (web components, embeds).
- At 200% text, a site's fixed-width bars can scroll sideways instead of wrapping, and Icon Labels can crowd a tight navigation bar.
- Firefox applies Invert Colors to the top layer, so there the panel and launcher are inverted along with the page.
- High-contrast modes drop CSS background images (as Windows contrast themes do). Dark logos on transparent backgrounds can disappear in the dark theme.
- The dyslexia-friendly stack uses OpenDyslexic or Lexend when installed, and otherwise falls back to Comic Sans MS, a face the British Dyslexia Association lists as readable. Pass `fonts.dyslexia` to self-host a font.
- Read aloud depends on the voices the visitor's system provides.
- Captions and muting can't reach videos embedded from other sites (YouTube, Vimeo); their own caption buttons still work.
- Hiding fake cursors is a heuristic. A site whose custom cursor doesn't match it keeps it visible, but Standard still puts the real cursor back.
- Reader View works best on pages with an `<article>` or `<main>`; on others it falls back to the whole body.
- On-device translation needs Chrome or Edge on a computer. Other browsers need a `translateService`; without one they get instructions for their own Translate. Text is translated node by node, so a sentence split across links can read less naturally than a whole-page service.
- Dictionary definitions are Wiktionary's, in English, and Dictionary doesn't work inside Reader View.
- Voice Control's commands are English in every panel language.

## Develop

```bash
npm run dev
```

The demo runs on http://localhost:5699: a landing page and playground with a "broken on purpose" box for Page Check, and the documentation at `/docs/` (`demo/docs/content.js` holds every article).

```
src/
  index.js          createAdapt(), script-tag auto-init, public API
  settings.js       every setting + profile; the UI is generated from this
  strings.js        all visible text, in English
  locales.js        picking, loading and caching the panel's language
  locales/          one JSON file per language
  store.js          localStorage, cross-tab sync
  engine/           everything that touches the host page
    pageStyles.js     the one attribute-gated stylesheet
    textScale.js      measured, per-size text scaling
    motion.js         video / SMIL / Web Animations pause
    media.js          captions and mute
    dwell.js          hover to click
    readingAid.js     guide and mask
    hoverText.js      large text under the pointer
    colorFilters.js   color correction matrices
    speech.js         Read & Speak
    translate.js      page translation: on the device, a service, or Google
    dictionary.js     Wiktionary lookups and the word card
    a11y.js           accessible-name + structure helpers
    audit.js          Page Check's WCAG 2.2 checks
  ui/
    panel.js          the morphing panel, tabs, search, trays, status line, navigator, check
    tiles.js          every tile and tray, and what each value line says
    reader.js         Reader View
    controls.js       segmented, chips, pictures, slider, color dots, select, pills
    panel.css, icons.js (Lucide, ISC)
```

## License

MIT © 2026 Mushegh Sirekanyan. Icons from [Lucide](https://lucide.dev) (ISC).
