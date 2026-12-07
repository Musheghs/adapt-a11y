const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const code = (lang, text) => `<pre data-lang="${lang}"><code>${esc(text.replace(/^\n/, "").replace(/\n\s*$/, ""))}</code></pre>`;
const note = (html) => `<div class="callout callout--note"><p>${html}</p></div>`;
const tip = (html) => `<div class="callout callout--tip"><p>${html}</p></div>`;
const warn = (html) => `<div class="callout callout--warn"><p>${html}</p></div>`;
const tryIt = (target, label) => `<p><button type="button" class="try" data-open="${target}">${label}</button></p>`;
const steps = (items) => `<ol class="steps">${items.map((i) => `<li>${i}</li>`).join("")}</ol>`;
const table = (head, rows) =>
  `<div class="table"><table><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${c}</th>` : `<td>${c}</td>`)).join("")}</tr>`)
    .join("")}</tbody></table></div>`;
const c = (s) => `<code>${esc(s)}</code>`;

export const COLLECTIONS = [
  {
    id: "start",
    title: "Get started",
    icon: "rocket",
    blurb: "Add Adapt to a site in a minute, on any platform.",
    articles: [
      {
        slug: "install",
        title: "Install Adapt",
        summary: "One script tag. No account, no key, no build step.",
        body: `
<h2 id="script">Add the script</h2>
<p>Copy <code>adapt.js</code> from the package's <code>dist</code> folder to your site, then add one line before <code>&lt;/body&gt;</code>, or in <code>&lt;head&gt;</code> with <code>defer</code>:</p>
${code("html", `<script src="/js/adapt.js" defer></script>`)}
<p>That's the whole installation. The accessibility button appears in the bottom corner, and visitors' choices are saved on their own device.</p>
${tip(`Put the script in <code>&lt;head&gt;</code> with <code>defer</code>. Returning visitors then get their contrast theme, font and spacing before the page first paints, with no flash of the original.`)}

<h2 id="options">Set options on the tag</h2>
<p>Every option can be written as a <code>data-</code> attribute on the same tag:</p>
${code("html", `<script
  src="/js/adapt.js"
  data-position="start"
  data-statement-url="/accessibility"
  defer
></script>`)}
<p>See <a href="#/script-attributes">Script attributes</a> for the full list.</p>

<h2 id="module">Or import it</h2>
<p>In a bundled app, import <code>createAdapt</code> and call it once, as early as you can:</p>
${code("js", `import { createAdapt } from "adapt-a11y";

const adapt = createAdapt({
  statementUrl: "/accessibility",
});`)}
${note(`Adapt isn't on npm yet. Until it is, copy the <code>src</code> folder into your project and import from there: <code>import { createAdapt } from "./adapt/src/index.js"</code>.`)}

<h2 id="check">Check it worked</h2>
${steps([
  "Reload the page. A round blue button with the accessibility symbol appears in the bottom-right corner.",
  "Press it, or press <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>A</kbd> (<kbd>⌥</kbd> <kbd>⇧</kbd> <kbd>A</kbd> on a Mac).",
  "Turn on Bold Text. The page changes, and the button shows a 1.",
])}
${tryIt("adjust", "Open the panel on this page")}`,
      },
      {
        slug: "platforms",
        title: "Install on your platform",
        summary: "WordPress, Shopify, Wix, Squarespace, Webflow, Google Tag Manager, React, Next.js and Vue.",
        body: `
<p>Adapt is one script, so it works anywhere you can add a <code>&lt;script&gt;</code> tag. Host <code>adapt.js</code> on your own site (or a CDN you trust) and use its address below.</p>

<h2 id="wordpress">WordPress</h2>
<p>In <strong>Appearance › Theme File Editor</strong>, or better in a child theme or a "header and footer code" plugin, add before <code>&lt;/body&gt;</code>:</p>
${code("html", `<script src="https://example.com/wp-content/uploads/adapt.js" defer></script>`)}

<h2 id="shopify">Shopify</h2>
<p>Upload <code>adapt.js</code> under <strong>Content › Files</strong>, copy its link, then in <strong>Online Store › Themes › Edit code</strong> open <code>theme.liquid</code> and add the tag before <code>&lt;/body&gt;</code>.</p>

<h2 id="wix">Wix and Squarespace</h2>
<p>Wix: <strong>Settings › Custom Code › Add Custom Code</strong>, place it in <em>Body - end</em>, on all pages. Squarespace: <strong>Settings › Advanced › Code Injection › Footer</strong>. Both need the file hosted somewhere you control.</p>

<h2 id="webflow">Webflow</h2>
<p><strong>Site settings › Custom code › Footer code</strong>. Publish to see it; the Designer preview doesn't run custom code.</p>

<h2 id="gtm">Google Tag Manager</h2>
<p>Create a <strong>Custom HTML</strong> tag with the script line, fire it on <strong>All Pages</strong> at <em>DOM Ready</em>. Adapt mounts once, however many times the tag fires.</p>

<h2 id="react">React and Next.js</h2>
<p>Call <code>createAdapt</code> once on the client. In Next.js, from a client component in your root layout:</p>
${code("jsx", `"use client";
import { useEffect } from "react";
import { createAdapt } from "adapt-a11y";

export function Accessibility() {
  useEffect(() => {
    createAdapt({ statementUrl: "/accessibility" });
  }, []);
  return null;
}`)}
${note(`<code>createAdapt</code> returns the same instance if it's called again, so React's double effects in development are harmless.`)}

<h2 id="vue">Vue and Nuxt</h2>
${code("js", `// main.js (Vue) or a client-only plugin (Nuxt)
import { createAdapt } from "adapt-a11y";
createAdapt();`)}`,
      },
      {
        slug: "fixed-version",
        title: "Pin a version",
        summary: "Serve a fixed release so your site never changes without you.",
        body: `
<p>Self-hosting <code>adapt.js</code> already pins the version: it changes only when you replace the file. If you load it from a public CDN once the package is published, put the exact version in the address and add Subresource Integrity, so the browser refuses a file that isn't the one you tested:</p>
${code("html", `<script
  src="https://cdn.jsdelivr.net/npm/adapt-a11y@0.1.0/dist/adapt.js"
  integrity="sha384-…"
  crossorigin="anonymous"
  defer
></script>`)}
${warn(`The package isn't published yet, so this address doesn't work today. Self-host <code>dist/adapt.js</code> until it is.`)}
<h2 id="hash">Make the integrity hash</h2>
${code("sh", `cat dist/adapt.js | openssl dgst -sha384 -binary | openssl base64 -A`)}
<p>Prefix the result with <code>sha384-</code>.</p>
<h2 id="which">Which version is running?</h2>
<p>In the console: ${c("Adapt.createAdapt().version")} (script tag) or ${c("adapt.version")} (module).</p>`,
      },
      {
        slug: "tour",
        title: "A tour of the panel",
        summary: "Tiles, trays, tabs and search: how it's put together, and why.",
        body: `
<p>Adapt's panel is built so nobody has to open anything just to read it. Every feature is a <strong>tile</strong> that says what it is and what it's set to.</p>
<h2 id="tiles">Tiles</h2>
<ul>
<li><strong>Switch tiles</strong> (Bold Text, Reduce Motion…) turn on or off when pressed. On is blue, and the tile says "On".</li>
<li><strong>Step tiles</strong> (Font, Line Height, Links…) move to the next option each press. Dots show which option you're on.</li>
<li><strong>Wide tiles</strong> hold their choices right on them: Text Size has − and +, Contrast shows the themes themselves, Cursor is a three-way switch.</li>
<li>Hover a tile, or Tab to it, and a one-line explanation appears. Screen readers get the same sentence as the tile's description.</li>
</ul>
<h2 id="trays">Trays</h2>
<p>A tile with the <span class="glyph">⚙︎</span> sliders button has finer options: intensity, colors, sizes. Pressing it raises a tray from the bottom of the panel; the panel steps back behind it. <strong>Done</strong>, the close button, <kbd>Esc</kbd> or a click on the dimmed area closes it.</p>
<h2 id="tabs">Tabs</h2>
<p>Under the title, two tabs (three if the site turns on Page Check):</p>
${table(["Tab", "What's in it"], [
  ["Adjust", "Everything a visitor can change, in groups: Profiles, Text, Color, Reading and Listening (Listen, Translate, Reader View, Dictionary, reading guides, read on click), Content and Motion, Pointer and Keyboard, and Panel and Button. Every group under Profiles folds shut and opens with a press."],
  ["Navigate", "Every heading, landmark or link on the page. Choose one to go straight there."],
  ["Check", "Automated WCAG 2.2 checks for the site's team. Off unless the site turns it on."],
])}
<h2 id="search">Search</h2>
<p>The round search button beside the tabs (or <kbd>/</kbd>) stretches into a field and finds any setting by the words people use: "subtitles", "zoom", "dark", "dyslexia".</p>
<h2 id="confirm">What just happened</h2>
<p>The line under the title says how many adjustments are on. When you turn on a profile or reset, it says what happened for a moment ("Dyslexia on · 5 changes"), then goes back to the count. Screen readers hear the same message.</p>
${tryIt("reading", "See Reading and Listening")}`,
      },
    ],
  },

  {
    id: "visitors",
    title: "Using Adapt",
    icon: "hand",
    blurb: "For visitors: profiles, settings, translation and the button itself.",
    articles: [
      {
        slug: "profiles",
        title: "Turn on a profile",
        summary: "One tap sets up what a need calls for. Every part of it can be changed after.",
        body: `
<p>Profiles are at the top of the <strong>Adjust</strong> tab. Each one is only a shortcut: it switches on ordinary settings you can see, and change, one by one. When you turn a profile on, the tiles it changed light up in turn, so you can see exactly what it did.</p>
${table(["Profile", "What it turns on"], [
  ["Low Vision", "Text 150%, Legible font, Bold Text, Focus Ring, Large cursor"],
  ["ADHD", "Calm Mode, Reading mask, Narrow Text, Reduce Motion, Stop Auto-Play"],
  ["Eye Comfort", "Soft Dark theme, Reduce Motion, Stop Auto-Play"],
  ["Second Language", "Dictionary, Read Selection"],
  ["Older Adults", "Text 125%, 1.5 line height, Focus Ring, underlined links, Bigger Targets, Icon Labels"],
  ["Dyslexia", "Legible font, wider spacing, 1.75 line height, left-aligned text, Narrow Text, cream Paper Tint, Reading Guide"],
  ["Deaf &amp; HoH", "Captions on, boxed, at 150%"],
  ["Color Blind", "Green-Weak color filter, underlined links. Pick Red-Weak or Blue-Weak in Color Filters"],
  ["Cognitive", "Text 125%, wider spacing, highlighted links, Calm Mode, Icon Labels, Reduce Motion. Pictures stay, since they help explain"],
  ["Motor", "Large cursor, Bigger Targets, Focus Ring, Reduce Motion"],
  ["Autism &amp; Sensory", "60% saturation, Calm Mode, Reduce Motion, Stop Auto-Play, Mute Sound"],
  ["Read Aloud", "Starts reading the page, then Read on Click, Read Selection and Read Focus, with Focus Ring, underlined links, Outline Headings and Reduce Motion"],
  ["Keyboard Only", "Focus Ring, underlined links, Outline Headings"],
  ["Photosensitive", "Reduce Motion (animated GIFs freeze too), Stop Auto-Play, 50% saturation. Adapt can't change a video once it plays"],
])}
<h2 id="several">More than one</h2>
<p>Profiles add up. Turning one off puts back what you had before you turned it on, except what another active profile still needs.</p>
<h2 id="blind">Read Aloud isn't a screen reader</h2>
<p>Blind visitors already use a screen reader they know and trust, and an overlay that pretends to be one gets in its way. Read Aloud is for people who would rather listen: it reads the page and whatever you click, select or Tab to in the device's own voice. Adapt's own panel works fully with screen readers.</p>
${tryIt("profiles", "Show the profiles")}`,
      },
      {
        slug: "settings",
        title: "Change a setting",
        summary: "Press a tile; open its tray for more. What each kind of tile does.",
        body: `
<h2 id="press">Press a tile</h2>
<p>A switch tile turns on or off. A step tile moves to its next option: Font goes Original → System → Legible → Dyslexia → back to Original. The dots on the tile show where you are.</p>
<h2 id="tray">Fine-tune in a tray</h2>
<p>The small sliders button in a tile's corner opens its tray: color filter intensity, caption size, the large cursor's color, how long Hover to Click waits. Changes apply as you make them; there's nothing to save.</p>
<h2 id="keyboard">With a keyboard</h2>
<ul>
<li><kbd>Tab</kbd> moves between tiles; <kbd>Enter</kbd> or <kbd>Space</kbd> presses one.</li>
<li>Inside a segmented control or a set of colors, the arrow keys choose.</li>
<li><kbd>Esc</kbd> closes a tray, then the search, then the panel.</li>
</ul>
<h2 id="saved">Where it's saved</h2>
<p>On your device, for this site only, in your browser's local storage. Other tabs of the same site follow along at once. Nothing is sent anywhere.</p>`,
      },
      {
        slug: "reset",
        title: "Reset your settings",
        summary: "Back to the site as its designers made it, in one step.",
        body: `
${steps([
  "Open the panel.",
  "Press <strong>Reset</strong> at the top. It only appears when something is on.",
  "Confirm. Every setting, profile and translation turns off.",
])}
<p>The size and side you chose for the button reset too. To clear everything without the panel, clear this site's data in your browser's settings.</p>`,
      },
      {
        slug: "move-hide",
        title: "Move or enlarge the tab",
        summary: "Put the tab on the other side, or make it bigger.",
        body: `
<p>Adapt opens from a small blue tab at the edge of the screen. It sits flush with the edge, so it never covers the page's own buttons, and one press opens the panel. At the bottom of the <strong>Adjust</strong> tab, open <strong>Panel and Button</strong>:</p>
<ul>
<li><strong>Appearance</strong>: Auto, Light or Dark, for the panel itself.</li>
<li><strong>Side</strong>: Left or Right, if it covers something you use.</li>
</ul>
<p>The panel also opens any time with <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>A</kbd>. Sites that prefer the round floating button can set <code>launcher: "button"</code>.</p>
${note(`The tab also steps out of the way by itself: if keyboard focus lands on something underneath it, it moves up until focus moves on (WCAG 2.4.11, Focus Not Obscured).`)}
${tryIt("button", "Show Panel and Button")}`,
      },
      {
        slug: "translate",
        title: "Translate a page",
        summary: "Pick a language and the whole page changes into it, in place.",
        body: `
${steps([
  "Open the panel, then <strong>Reading and Listening</strong>.",
  "Press <strong>Translate This Page</strong>.",
  "Pick a language. Yours are at the top; type to find any other.",
])}
<p>The page changes in place, what you're looking at first. Your choice is remembered, so the next page on this site opens translated too. Pick <strong>Original</strong> to put every word back.</p>
<h2 id="how">Where it's translated</h2>
<p>Chrome and Edge on computers translate about 40 languages on the device: nothing is sent, and after a one-time download it's instant. Every other language, and every other browser, goes through Google Translate, which receives the page's text. The panel says which before you pick. A site can use its own service instead, or turn Google off.</p>
${tryIt("language", "Open Translate")}`,
      },
      {
        slug: "dictionary",
        title: "Look up a word",
        summary: "Double-click any word to see what it means, right where you're reading.",
        body: `
${steps([
  "Under <strong>Reading and Listening</strong>, turn on <strong>Dictionary</strong>.",
  "Double-click any word on the page.",
  "A card shows its meanings and an example. Press the speaker to hear it said.",
])}
<p>With a keyboard: select a word (for example with <kbd>Shift</kbd> and the arrow keys in caret browsing) and press <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>D</kbd>. Focus moves into the card; <kbd>Esc</kbd> brings you back.</p>
<p>If your browser can translate on-device and the word isn't in your language, the card shows its translation too.</p>
${note(`Definitions come from <a href="https://www.wiktionary.org" target="_blank" rel="noopener">Wiktionary</a>. Only the word you look up is sent, with no page text, cookies or referrer. It's the one part of Adapt that uses the internet, which is why it's off until you turn it on.`)}`,
      },
      {
        slug: "listen",
        title: "Listen to a page",
        summary: "Read Aloud, with your device's own voices, highlighting as it goes.",
        body: `
<p>Under <strong>Reading and Listening</strong>, press the play button on <strong>Listen to This Page</strong>. Adapt reads the main content from the top, highlights each sentence and word, and scrolls along. The panel stays open, and the same button stops it. Close the panel and a small player in the corner stops it, or press <kbd>Esc</kbd>.</p>
<h2 id="more">More ways to listen</h2>
${table(["Tile", "What it does"], [
  ["Read on Click", "Click any paragraph, heading or button to hear it."],
  ["Read Selection", "Select text and it's read out."],
  ["Read Focus", "Hear the name of each control as you Tab to it."],
  ["Follow Along", "Highlights words, sentences or both, in the color you choose."],
])}
<h2 id="voice">Voice and speed</h2>
<p>The sliders button on the Listen card chooses a voice and the speed. Voices come from your device, so they work offline and sound like the rest of your system.</p>
${note(`Read Aloud is for people who read more easily by listening. It isn't a screen reader and doesn't try to be one.`)}`,
      },
      {
        slug: "reader",
        title: "Reader View",
        summary: "Just the text of the page, in your font, size and colors.",
        body: `
<p>Under <strong>Reading and Listening</strong>, press <strong>Reader View</strong>. The page's main text opens full screen with nothing else around it. Its bar has text size, four backgrounds (White, Sepia, Gray, Night), four fonts, and <strong>Listen</strong>.</p>
<p>Headings, paragraphs, lists, quotes, tables, links and described images come along. Navigation, ads, forms and anything hidden stay behind. <kbd>Esc</kbd> closes it.</p>`,
      },
      {
        slug: "navigator",
        title: "Jump around a page",
        summary: "Every heading, landmark and link, in one list.",
        body: `
<p>The <strong>Navigate</strong> tab lists the page's headings as an outline, its landmarks (header, navigation, main content, footer…), or its links. Type in <strong>Filter</strong> to narrow the list, then choose an item: the panel closes, the page scrolls there and keyboard focus moves there too.</p>
<p>Items without a name are marked <em>No name</em>. That's a problem in the site, worth telling its owners about.</p>
${tryIt("navigate", "Open Navigate")}`,
      },
      {
        slug: "keyboard",
        title: "Keyboard shortcuts",
        summary: "Everything in Adapt works without a mouse.",
        body: `
${table(["Keys", "Where", "What it does"], [
  ["<kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>A</kbd>", "Anywhere", "Open or close the panel, even when the button is hidden"],
  ["<kbd>Shift</kbd> <kbd>Tab</kbd>", "Top of the page", "Reach the Adapt tab in one press. It comes last in the page's order, so the site's own skip link stays first"],
  ["<kbd>/</kbd>", "Panel", "Search settings"],
  ["<kbd>←</kbd> <kbd>→</kbd> <kbd>Home</kbd> <kbd>End</kbd>", "Tabs", "Switch between Adjust, Navigate and Check"],
  ["<kbd>↑</kbd> <kbd>↓</kbd>", "Lists, choices", "Move between options, languages, results"],
  ["<kbd>Esc</kbd>", "Panel", "Close the tooltip, tray, search, then the panel"],
  ["<kbd>Esc</kbd>", "Page", "Stop reading aloud"],
  ["<kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>D</kbd>", "Page", "Look up the selected word (with Dictionary on)"],
])}
<p>On a Mac, <kbd>Alt</kbd> is <kbd>⌥ Option</kbd>. A site can change or turn off the panel shortcut; see <a href="#/options">All options</a>.</p>`,
      },
    ],
  },

  {
    id: "features",
    title: "Feature guide",
    icon: "layout-grid",
    blurb: "Every setting, what it changes, and who it's for.",
    articles: [
      {
        slug: "features",
        title: "Every feature, explained",
        summary: "36 features in six groups, with the setting name to use from code.",
        body: `
<p>The second column is the name to use with <code>adapt.set()</code> and <code>adapt.get()</code>.</p>
<h2 id="text">Text</h2>
${table(["Feature", "Setting", "What it does"], [
  ["Text Size", c("textScale"), "100, 110, 125, 150, 175 or 200%. Body text grows fully; big headlines grow less, so layouts hold."],
  ["Font", c("font"), "Original, System, Legible (Atkinson Hyperlegible) or Dyslexia (OpenDyslexic). Icons and code keep their own fonts."],
  ["Bold Text", c("boldText"), "Thicker letters everywhere."],
  ["Line Height", c("lineHeight"), "1.5×, 1.75× or 2×."],
  ["Text Spacing", c("spacing"), "Wider or widest letter and word spacing. Wider matches WCAG 1.4.12."],
  ["Alignment", c("textAlign"), "Left, center or right, for every paragraph."],
  ["Links", c("links"), "Underline, highlight or box every link."],
  ["Narrow Text", c("measure"), "Keeps lines of text to about 70 characters, the length the British Dyslexia Association recommends."],
])}
<h2 id="color">Color</h2>
${table(["Feature", "Setting", "What it does"], [
  ["Contrast", c("contrast"), "Soft Dark, Dark, Light, Yellow-on-black or Cream themes, each at least 7:1, with links underlined so they don't rely on color."],
  ["Paper Tint", c("paperTint"), "Cream, peach, blue, mint or gray tint on the page's whites, like tinted paper. Text and photos keep their colors."],
  ["Invert Colors", c("invert"), "Smart leaves photos and video alone; Classic inverts everything."],
  ["Color Filters", c("colorFilters") + " " + c("colorFilter"), "Red-Weak, Green-Weak or Blue-Weak correction (" + c("protanopia") + ", " + c("deuteranopia") + ", " + c("tritanopia") + "), grayscale, or a tint, with intensity."],
  ["Saturation", c("saturation"), "From none (gray) to vivid."],
  ["Dim Whites", c("whitePoint"), "Takes the glare out of bright backgrounds."],
])}
<h2 id="content">Content and motion</h2>
${table(["Feature", "Setting", "What it does"], [
  ["Reduce Motion", c("reduceMotion"), "Stops CSS animations and transitions, smooth scrolling, SVG animation and animations started by script, and freezes animated GIFs on their current frame."],
  ["Stop Auto-Play", c("autoplayVideo") + " = false", "Video waits for you to press play."],
  ["Calm Mode", c("calm"), "Hides chat bubbles, pop-ups and cookie bars, and stops sticky headers from following you."],
  ["Hide Images", c("hideImages"), "Hides pictures and video; their descriptions stay for screen readers."],
  ["Icon Labels", c("iconLabels"), "Writes the accessible name next to buttons and links that are only an icon."],
  ["Outline Headings", c("headings"), "A line beside every heading, so the structure shows."],
  ["Captions", c("captions"), "Turns on captions for every video that has them, in your size and style."],
  ["Mute Sound", c("muteSound"), "Silences all audio and video, including anything that starts later."],
])}
<h2 id="pointer">Pointer and keyboard</h2>
${table(["Feature", "Setting", "What it does"], [
  ["Cursor", c("cursorMode"), "Site's Own, Standard (restores the normal cursor on sites that hide or redraw it) or Large, in six colors."],
  ["Bigger Targets", c("bigTargets"), "Buttons at least 44 px, checkboxes 24 px, and more room around links."],
  ["Hover to Click", c("dwellClick"), "Rest the pointer on a link or button and it clicks for you."],
  ["Focus Ring", c("focusRing"), "A thick two-tone ring on whatever has keyboard focus."],
])}
<h2 id="reading">Reading tools</h2>
${table(["Feature", "Setting", "What it does"], [
  ["Listen", "—", "Reads the page aloud, highlighting as it goes."],
  ["Reader View", "—", "The page's text, alone, in your font and colors."],
  ["Dictionary", c("dictionary"), "Double-click a word for its meaning."],
  ["Reading Guide", c("readingAid"), "A guide bar or a reading window that follows the pointer and focus."],
  ["Hover Text", c("hoverText"), "A large copy of the text under the pointer."],
  ["Read on Click, Selection, Focus", c("speakClick") + " " + c("speakSelection") + " " + c("speakFocus"), "Hear what you click, select or Tab to."],
])}
<h2 id="language">Language</h2>
${table(["Feature", "Setting", "What it does"], [
  ["Translate", c("translateTo"), "A language code (" + c("es") + ", " + c("ja") + "…), or empty for the original."],
])}`,
      },
    ],
  },

  {
    id: "customize",
    title: "Customize",
    icon: "settings-2",
    blurb: "For site owners: options, the API, wording, fonts and analytics.",
    articles: [
      {
        slug: "options",
        title: "All options",
        summary: "Everything createAdapt() accepts, with defaults.",
        body: `
${code("js", `createAdapt({
  launcher: "tab",          // "tab": a small tab at the screen's edge | "button": a round button
  position: "end",          // "end" | "start" (or "right" | "left")
  offsetX: 20,              // px from the side
  offsetY: 20,              // px from the bottom
  theme: "auto",            // "auto" | "light" | "dark"
  shortcut: "alt+shift+a",  // any modifier + one key, or false
  buttonSize: "regular",    // "regular" | "large"
  check: false,             // show the Check tab (developers)
  dictionary: true,         // let visitors turn on Dictionary
  translate: true,          // let visitors translate the page
  translateService: null,   // for browsers without on-device translation: see "Translate in every browser"
  translateFallback: true,  // Google Translate for what the device can't do
  statementUrl: "",         // link to your accessibility statement
  storageKey: "adapt",      // localStorage key
  fonts: {},                // { legible, dyslexia }: CSS font-family stacks
  strings: null,            // reword or translate the panel
});`)}
${table(["Option", "Default", "Notes"], [
  [c("launcher"), c('"tab"'), "How visitors open the panel: a small tab flush with the screen's edge, or a round floating button in the corner."],
  [c("position"), c('"end"'), "The side, following the page's direction: end is right in English, left in Arabic."],
  [c("offsetX") + " " + c("offsetY"), "20", "Move the button clear of your own floating elements (a chat bubble, a cookie bar)."],
  [c("theme"), c('"auto"'), "Auto follows the visitor's system setting."],
  [c("shortcut"), c('"alt+shift+a"'), "Pick a combination your site doesn't use. <code>false</code> turns it off."],
  [c("buttonSize"), c('"regular"'), "The size of the tab or button: regular or large."],
  [c("check"), "false", "Also on with <code>?adapt-check</code> in the page address, so your team can check any page."],
  [c("dictionary"), "true", "<code>false</code> removes Dictionary, and with it Adapt's only network request."],
  [c("translate"), "true", "<code>false</code> removes Translate."],
  [c("translateService"), "null", "A translation service for browsers that can't translate on the device: <code>{ url, apiKey }</code> of a LibreTranslate server, or <code>{ name, translate(texts, from, to) }</code>. See <a href=\"#/translate-everywhere\">Translate in every browser</a>."],
  [c("translateFallback"), "true", "Languages and browsers the device can't translate go through Google Translate, in place. <code>false</code> offers only what the device (or your service) can do."],
  [c("statementUrl"), c('""'), "Shown at the bottom of the Adjust tab."],
  [c("storageKey"), c('"adapt"'), "Change it if two sites share an origin and shouldn't share settings."],
])}`,
      },
      {
        slug: "script-attributes",
        title: "Script attributes",
        summary: "Set options straight on the script tag, no JavaScript needed.",
        body: `
<p>Each option has a <code>data-</code> attribute, in kebab-case:</p>
${table(["Attribute", "Same as", "Example"], [
  [c("data-launcher"), c("launcher"), c('data-launcher="button"')],
  [c("data-position"), c("position"), c('data-position="start"')],
  [c("data-offset-x") + " " + c("data-offset-y"), c("offsetX") + " " + c("offsetY"), c('data-offset-y="96"')],
  [c("data-theme"), c("theme"), c('data-theme="dark"')],
  [c("data-shortcut"), c("shortcut"), c('data-shortcut="false"')],
  [c("data-button-size"), c("buttonSize"), c('data-button-size="large"')],
  [c("data-check"), c("check"), c('data-check="true"')],
  [c("data-dictionary"), c("dictionary"), c('data-dictionary="false"')],
  [c("data-translate"), c("translate"), c('data-translate="false"')],
  [c("data-translate-fallback"), c("translateFallback"), c('data-translate-fallback="false"')],
  [c("data-translate-url") + " " + c("data-translate-key") + " " + c("data-translate-name"), c("translateService"), c('data-translate-url="https://translate.example.com"') + ", for a LibreTranslate server"],
  [c("data-statement-url"), c("statementUrl"), c('data-statement-url="/accessibility"')],
  [c("data-storage-key"), c("storageKey"), c('data-storage-key="shop-a11y"')],
  [c("data-auto"), "—", c('data-auto="false"') + " loads Adapt without mounting it, so you can call <code>Adapt.createAdapt()</code> yourself"],
])}
<p>For booleans, <code>"false"</code>, <code>"0"</code> and <code>"off"</code> mean false; anything else means true.</p>`,
      },
      {
        slug: "position",
        title: "Position the button",
        summary: "Choose the corner and the distance from the edges.",
        body: `
${code("html", `<script src="/js/adapt.js" data-position="start" data-offset-y="96" defer></script>`)}
<p>The panel opens from the same corner, growing out of the button. On phones it becomes a sheet from the bottom edge.</p>
<p>Visitors can move the button to the other side themselves (Adjust › Panel and Button › Side); their choice wins over yours on their device.</p>
${tip(`If your site has its own floating button in the same corner (a chat widget, "back to top"), raise Adapt with <code>offsetY</code> rather than covering it.`)}`,
      },
      {
        slug: "button-size",
        title: "Regular and large buttons",
        summary: "A bigger button for audiences that need one.",
        body: `
<p>The button is 56 px by default, more than twice WCAG's 24 px minimum. For audiences with low vision or motor impairments, start it at 68 px:</p>
${code("html", `<script src="/js/adapt.js" data-button-size="large" defer></script>`)}
<p>Either way, each visitor can switch between Regular and Large in <strong>Panel and Button</strong>.</p>`,
      },
      {
        slug: "api",
        title: "JavaScript API",
        summary: "Open the panel from your own buttons, read and change settings, listen for changes.",
        body: `
<p>With a module import, <code>createAdapt()</code> returns the API. With the script tag, get the same instance with <code>Adapt.createAdapt()</code>; it never mounts twice.</p>
${code("js", `const adapt = Adapt.createAdapt();

adapt.open();            // open the panel as it was left
adapt.open("navigate");  // a tab: "adjust", "navigate", "check"
adapt.open("reading");   // a group: "profiles", "text", "color", "reading",
                         // "content", "pointer", "button"
adapt.close();
adapt.toggle();

adapt.get();             // every setting, e.g. { textScale: 1.25, … }
adapt.set({ textScale: 1.5, boldText: true });
adapt.reset();

const stop = adapt.on((settings, changed, extra) => {
  // changed: the setting names that changed
  // extra.translation: Translate's progress, when that changed
});
stop();                  // unsubscribe

adapt.destroy();         // remove Adapt and every change it made`)}
<p>Setting names and values are in <a href="#/features">Every feature, explained</a>. Values that aren't allowed are ignored.</p>
<h2 id="link">An "Accessibility" link in your footer</h2>
${code("html", `<button type="button" onclick="Adapt.createAdapt().open()">Accessibility</button>`)}`,
      },
      {
        slug: "strings",
        title: "Change the wording",
        summary: "Reword any label, or translate the whole panel.",
        body: `
<p>Pass <code>strings</code> with only what you want to change; everything else keeps its default:</p>
${code("js", `createAdapt({
  strings: {
    title: "Accesibilidad",
    reset: "Restablecer",
    tabs: { adjust: "Ajustar", read: "Leer", navigate: "Navegar" },
    tiles: {
      textScale: { title: "Tamaño del texto" },
    },
  },
});`)}
<p>Every string is in <code>src/strings.js</code>. Tiles have a <code>keywords</code> line too: the words search matches, so add the words your visitors use.</p>
${note(`Translate (the page) and the panel's wording are separate: Translate changes the site's content on the visitor's device; <code>strings</code> is how you, the site, set the panel's own language.`)}`,
      },
      {
        slug: "fonts",
        title: "Self-host the reading fonts",
        summary: "Make Legible and Dyslexia look the same on every device.",
        body: `
<p>Adapt doesn't download fonts, so it never makes a network request on your behalf. The Legible and Dyslexia choices use Atkinson Hyperlegible and OpenDyslexic when they're installed, and good system fallbacks when they're not. To guarantee them, host the fonts yourself and tell Adapt their names:</p>
${code("css", `@font-face {
  font-family: "Atkinson Hyperlegible";
  src: url("/fonts/atkinson-hyperlegible.woff2") format("woff2");
  font-display: swap;
}`)}
${code("js", `createAdapt({
  fonts: {
    legible: '"Atkinson Hyperlegible", Verdana, sans-serif',
    dyslexia: '"OpenDyslexic", Verdana, sans-serif',
  },
});`)}`,
      },
      {
        slug: "analytics",
        title: "Send usage to your analytics",
        summary: "Adapt collects nothing. If you want numbers, send them yourself.",
        body: `
<p>Adapt has no analytics and never will. If your team wants to know which features visitors use, listen for changes and send them to the analytics you already have, under your own privacy policy:</p>
${code("js", `const adapt = Adapt.createAdapt();

adapt.on((settings, changed) => {
  for (const name of changed) {
    plausible("Accessibility", { props: { setting: name, value: String(settings[name]) } });
  }
});`)}
${warn(`Accessibility settings can reveal a disability. Count features, not people: don't attach user ids, and ask yourself whether you need the data at all.`)}`,
      },
      {
        slug: "focus-style",
        title: "Focus styles",
        summary: "Visitors can add a strong focus ring. Your site should still have its own.",
        body: `
<p>The <strong>Focus Ring</strong> setting draws a thick two-tone ring (yellow and black by default) around whatever has keyboard focus, on top of your own styles. Visitors choose its color.</p>
<p>It's a safety net, not a fix. WCAG 2.4.7 asks every site for a visible focus indicator of its own. A good default:</p>
${code("css", `:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}`)}
<p>Turn on Page Check to find controls whose focus can't be seen.</p>`,
      },
      {
        slug: "ignore",
        title: "Exclude parts of a page",
        summary: "Keep a logo, a chart or a game exactly as designed.",
        body: `
<p>Add <code>data-adapt-ignore</code> to an element and Adapt leaves it and everything inside it alone:</p>
${code("html", `<div class="stock-chart" data-adapt-ignore>…</div>`)}
${table(["Feature", "Respects data-adapt-ignore"], [
  ["Text size, font, bold, spacing, alignment, links, headings", "Yes"],
  ["Contrast themes", "Yes"],
  ["Translate", "Yes (so do <code>translate=\"no\"</code> and <code>class=\"notranslate\"</code>)"],
  ["Dictionary, Read Aloud", "Yes"],
  ["Color filters, invert, saturation, dimming", "No: they apply to the whole page as one image"],
])}
${warn(`Use it sparingly. Every ignored element is one the visitor can't adapt; prefer making the element work with larger text instead.`)}`,
      },
    ],
  },

  {
    id: "language",
    title: "Translation & Dictionary",
    icon: "languages",
    blurb: "How on-device translation and Dictionary work, and how to control them.",
    articles: [
      {
        slug: "how-translation-works",
        title: "How translation works",
        summary: "On the visitor's device, with the browser's built-in translator.",
        body: `
<p>Adapt uses the browser's built-in <a href="https://developer.chrome.com/docs/ai/translator-api" target="_blank" rel="noopener">Translator API</a>. The browser downloads a language model once; after that, translation runs locally. No text leaves the device, and there's no service to pay for.</p>
<h2 id="what">What gets translated</h2>
<ul>
<li>All visible text, the text a visitor is looking at first.</li>
<li>The attributes people read or hear: <code>alt</code>, <code>title</code>, <code>placeholder</code>, <code>aria-label</code>, <code>aria-description</code>.</li>
<li>Content your site adds later (search results, infinite scroll), while translation is on.</li>
</ul>
<p>While translated, Adapt sets <code>&lt;html lang&gt;</code> to the new language, so screen readers and Read Aloud switch voice. <strong>Show Original</strong> restores every text and attribute exactly.</p>
<h2 id="skip">What's left alone</h2>
<p>Code, form fields and their values, anything with <code>translate="no"</code>, <code>class="notranslate"</code> or <code>data-adapt-ignore</code>, and the Adapt panel itself.</p>
<h2 id="support">Browser support</h2>
${table(["Browser", "How Adapt translates"], [
  ["Chrome 138+ and Edge on computers", "On the device for about 40 languages; Google Translate for the rest"],
  ["Safari, Firefox, phones and tablets", "Google Translate, every language (or your own service)"],
])}`,
      },
      {
        slug: "translate-everywhere",
        title: "Translate in every browser",
        summary: "Plug in a translation service, and Safari, Firefox and phones translate too.",
        body: `
<p>Only Chrome and Edge on computers can translate on the device today. For every other browser, Adapt can use a translation service you choose. Visitors see the same <strong>Translate This Page</strong> card; it simply names the service and says the page's text is sent there, before they pick a language.</p>
${note(`On-device always comes first. Visitors in Chrome and Edge keep fully private translation even when a service is set up.`)}

<h2 id="libretranslate">LibreTranslate: free, private, yours</h2>
<p><a href="https://libretranslate.com" target="_blank" rel="noopener">LibreTranslate</a> is open source and runs on your own server, so page text never leaves your infrastructure. One command starts it:</p>
${code("sh", `docker run -d -p 5055:5000 libretranslate/libretranslate`)}
<p>(Port 5055 on your machine, because macOS uses 5000 for AirPlay. A ready-made setup with a model cache is in <code>translate-server/</code> in the repository.)</p>
<p>Then point Adapt at it:</p>
${code("html", `<script
  src="/js/adapt.js"
  data-translate-url="https://translate.example.com"
  defer
></script>`)}
<p>Add <code>data-translate-key</code> if your server requires an API key, and <code>data-translate-name</code> to change the name visitors see.</p>

<h2 id="own">DeepL, Google Cloud or anything else</h2>
<p>Pass a function. Adapt hands it a batch of strings and the language codes; return the translations in the same order. Call your own backend, so your API key stays secret:</p>
${code("js", `createAdapt({
  translateService: {
    name: "DeepL",
    async translate(texts, from, to) {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ texts, from, to }),
      });
      return (await res.json()).translations; // same order as texts
    },
  },
});`)}
<p><code>from</code> is the page's language from <code>&lt;html lang&gt;</code>, or <code>null</code> when it isn't known (most services can detect it). Adapt sends text in batches of up to 80 strings or 4,000 characters, translates each distinct string once, and does what's on screen first.</p>

<h2 id="why">Why Adapt doesn't come with one built in</h2>
<p>Every service that works in every browser runs on someone's server: it costs money, has limits, and sees the page's text. That's your decision to make for your site and your visitors, so Adapt never sends text anywhere unless you set a service up.</p>`,
      },
      {
        slug: "prevent-translation",
        title: "Keep content from being translated",
        summary: "Brand names, code, addresses: mark them and they stay as they are.",
        body: `
<p>Adapt follows the web's standard markers, the same ones browser translators follow:</p>
${code("html", `<span translate="no">Adapt</span>
<p class="notranslate">Rue de Rivoli 99, Paris</p>
<div data-adapt-ignore>…</div>`)}
<p><code>translate="no"</code> is the one to prefer: it's part of HTML and every translator respects it.</p>`,
      },
      {
        slug: "detect-language",
        title: "How your page's language is detected",
        summary: "From <html lang>, or from the text itself.",
        body: `
<p>Adapt translates <em>from</em> the language in your page's <code>&lt;html lang&gt;</code> attribute. If it's missing, the browser's Language Detector guesses from the main text, and failing that, the visitor's own language is assumed.</p>
${code("html", `<html lang="en">`)}
<p>Set it on every page: it's WCAG 3.1.1, it tells screen readers how to pronounce your text, and it makes translation right the first time. Page Check flags pages without it. Parts in another language should say so too: ${c('<blockquote lang="fr">')}.</p>`,
      },
      {
        slug: "languages",
        title: "Supported languages",
        summary: "The 39 languages Chrome's on-device translator handles today.",
        body: `
<p>Arabic, Bengali, Bulgarian, Chinese (Simplified and Traditional), Croatian, Czech, Danish, Dutch, English, Finnish, French, German, Greek, Hebrew, Hindi, Hungarian, Indonesian, Italian, Japanese, Kannada, Korean, Lithuanian, Marathi, Norwegian, Polish, Portuguese, Romanian, Russian, Slovak, Slovenian, Spanish, Swedish, Tamil, Telugu, Thai, Turkish, Ukrainian and Vietnamese.</p>
<p>Not every pair is available on every device; when one isn't, the panel says so. The browser decides the list, and it grows with Chrome.</p>
<p>The panel's own wording is English by default. To show it in your site's language, see <a href="#/strings">Change the wording</a>.</p>`,
      },
      {
        slug: "dictionary-privacy",
        title: "What Dictionary sends",
        summary: "The looked-up word, to Wiktionary. Nothing else.",
        body: `
<p>When a visitor looks up a word, Adapt requests <code>https://en.wiktionary.org/api/rest_v1/page/definition/&lt;word&gt;</code>:</p>
<ul>
<li>Only the word (up to four words) is in the request.</li>
<li>No cookies (<code>credentials: "omit"</code>) and no referrer (<code>referrerPolicy: "no-referrer"</code>), so Wiktionary doesn't learn which page it came from.</li>
<li>Answers are cached for the visit; the same word isn't requested twice.</li>
</ul>
<p>Dictionary is off until a visitor turns it on. To remove it from your site entirely:</p>
${code("html", `<script src="/js/adapt.js" data-dictionary="false" defer></script>`)}
<p>Definitions are © Wiktionary contributors under CC BY-SA; the card links to the source.</p>`,
      },
    ],
  },

  {
    id: "developers",
    title: "For developers",
    icon: "code",
    blurb: "Page Check, how Adapt changes a page, compatibility and privacy.",
    articles: [
      {
        slug: "page-check",
        title: "Page Check",
        summary: "Automated WCAG 2.2 checks of the live page, each linked to its success criterion.",
        body: `
<p>Page Check is for the site's team, so it's off by default. Turn it on for your developers only:</p>
${code("js", `createAdapt({ check: import.meta.env.DEV });`)}
<p>Or add <code>?adapt-check</code> to any page's address. Results show issues, things to review, and passes; every finding links to its WCAG "Understanding" page, and <strong>Show</strong> takes you to the element.</p>
<h2 id="checks">The 19 checks</h2>
${table(["Check", "WCAG"], [
  ["Page language", "3.1.1"],
  ["Page title", "2.4.2"],
  ["Pinch zoom allowed", "1.4.4"],
  ["Images have text alternatives", "1.1.1"],
  ["Links have names", "2.4.4"],
  ["Buttons have names", "4.1.2"],
  ["Form fields have labels", "4.1.2"],
  ["Labels aren't placeholders", "3.3.2"],
  ["Headings have text", "2.4.6"],
  ["Heading levels in order", "1.3.1"],
  ["Way to skip repeated blocks", "2.4.1"],
  ["Text contrast", "1.4.3"],
  ["No positive tabindex", "2.4.3"],
  ["Frames have titles", "4.1.2"],
  ["Hidden content isn't focusable", "4.1.2"],
  ["No autoplaying sound", "1.4.2"],
  ["Moving media can be paused", "2.2.2"],
  ["Targets at least 24×24px", "2.5.8"],
  ["Unique ids for references", "1.3.1"],
])}
${warn(`Automated checks find roughly a third of accessibility problems. Use them as a start, then test with a keyboard and a screen reader, and with people who use them.`)}
${tryIt("check", "Run Page Check on this page")}`,
      },
      {
        slug: "dom",
        title: "How Adapt changes a page",
        summary: "One stylesheet, a few attributes, and never your content's meaning.",
        body: `
<h2 id="styles">Styles, switched by attributes</h2>
<p>Adapt adds one stylesheet. Every rule in it is gated on an attribute on <code>&lt;html&gt;</code>, like <code>data-adapt-contrast="dark"</code> or <code>data-adapt-bold</code>, with variants as CSS variables (<code>--adapt-…</code>). Turning a feature on flips one attribute, and content your site renders later is covered automatically.</p>
<h2 id="text">Text size</h2>
<p>Text size is measured per element and written as <code>data-adapt-fs</code>, so body text grows fully and large headings grow less. See <a href="#/text-size">How text sizing works</a>.</p>
<h2 id="never">What it never does</h2>
<ul>
<li>It never rewrites ARIA, alt text or roles, and never guesses labels. Wrong guesses make things worse for screen reader users; Page Check reports what to fix instead.</li>
<li>It never moves or removes your content. Hide Images hides visually only.</li>
<li>Its own interface lives in a shadow root on an <code>&lt;adapt-widget&gt;</code> element, so your CSS can't break it and its CSS can't touch your page.</li>
</ul>
<h2 id="remove">Removing it</h2>
<p><code>adapt.destroy()</code> removes the widget, the stylesheet, every attribute and variable it set, and stops every listener.</p>`,
      },
      {
        slug: "text-size",
        title: "How text sizing works",
        summary: "Why Adapt doesn't just zoom, and what that means for your layout.",
        body: `
<p>Browser zoom makes everything bigger, including your layout, until it breaks into a single cramped column. Adapt makes text bigger instead: it measures each element's font size and sets a new one.</p>
<ul>
<li>Body text grows by the full amount, up to 200%, as WCAG 1.4.4 asks.</li>
<li>Text that's already large grows less, so a 64 px headline doesn't become 128 px.</li>
<li>Images, video, SVG, math and embedded frames are left alone.</li>
</ul>
<p>Layouts built with flexible boxes and <code>rem</code>/<code>em</code> spacing handle this best. Fixed heights on text containers are what usually break. A good test: turn on 200% text and Widest spacing together, and look for text that's cut off or overlapping.</p>`,
      },
      {
        slug: "iframes",
        title: "iframes and embedded content",
        summary: "What reaches inside a frame, and what can't.",
        body: `
<p>Adapt changes the document it's loaded in. Content inside an <code>&lt;iframe&gt;</code>, a video player or a map from another site belongs to that document, which Adapt can't restyle.</p>
<ul>
<li>Color filters, invert, saturation and dimming <strong>do</strong> reach frames: they apply to the whole page as it's drawn.</li>
<li>Text size, fonts and contrast themes don't.</li>
<li>For your own frames, load Adapt inside the frame too, with <code>data-shortcut="false"</code> and a different <code>data-position</code> if both are visible.</li>
</ul>`,
      },
      {
        slug: "browsers",
        title: "Browser support",
        summary: "Current Chrome, Edge, Safari and Firefox, on computers and phones.",
        body: `
<p>Adapt supports the last two years of Chrome, Edge, Safari (macOS and iOS) and Firefox. Older browsers get the panel without some of its motion.</p>
${table(["Feature", "Needs"], [
  ["Translate", "Chrome or Edge 138+ on a computer (elsewhere, the tray explains the browser's own Translate)"],
  ["Read Aloud", "Speech synthesis: every current browser; voices depend on the device"],
  ["Word highlighting while reading", "CSS Custom Highlight API (Chrome, Edge, Safari 17.2+)"],
  ["Animations", "Shown where supported, off with reduced motion"],
])}
<p>Adapt follows the visitor's system: light and dark appearance, reduced motion, increased contrast, and Windows contrast themes.</p>`,
      },
      {
        slug: "privacy",
        title: "Privacy and data",
        summary: "No cookies, no tracking, no accounts. What's stored, and where.",
        body: `
${table(["What", "Where", "Why"], [
  ["Settings that differ from the defaults", "<code>localStorage</code>, key <code>adapt</code>", "So the site looks the visitor's way next time"],
  ["Which groups are open in the panel", "<code>sessionStorage</code>, key <code>adapt:open</code>", "Cleared when the tab closes"],
  ["A word looked up in Dictionary", "Sent to Wiktionary", "Only if the visitor turns Dictionary on"],
  ["The page's text, to translate it", "Sent to Google Translate, or to the service you set up", "Only after the visitor picks a language the device can't translate itself"],
])}
<ul>
<li>No cookies, ever.</li>
<li>No analytics, fingerprinting or third-party scripts.</li>
<li>Translation runs on the device where the browser can. For other languages and browsers, Google Translate receives the page's text, and only after the visitor picks a language. <code>translateFallback: false</code> turns Google off.</li>
</ul>
<p>Because Adapt stores nothing on a server and identifies no one, it doesn't need a cookie banner. Do mention it in your privacy notice.</p>`,
      },
      {
        slug: "csp",
        title: "Content Security Policy",
        summary: "What a strict CSP needs to allow.",
        body: `
<p>Adapt is one script and makes no requests of its own, except Dictionary. A strict policy needs:</p>
${table(["Directive", "Why"], [
  ["<code>script-src</code> allowing where <code>adapt.js</code> is served", "Loading the script"],
  ["<code>style-src 'unsafe-inline'</code>", "Adapt adds its styles inline: a stylesheet in the page and one in its shadow root"],
  ["<code>connect-src https://en.wiktionary.org</code>", "Only if you keep Dictionary on"],
  ["<code>connect-src</code> for your translation service", "Only with <code>translateService</code>"],
])}
<p>Sites that can't allow inline styles can't use Adapt today.</p>`,
      },
    ],
  },

  {
    id: "faq",
    title: "Honest answers",
    icon: "circle-help",
    blurb: "Compliance, overlays, screen readers, statements and troubleshooting.",
    articles: [
      {
        slug: "compliance",
        title: "Does Adapt make my site compliant?",
        summary: "No. No widget can, and Adapt doesn't claim to.",
        body: `
<p>Accessibility laws (the ADA in the US, the European Accessibility Act, the UK Equality Act) are about your site working for disabled people. That depends on your site's code: real buttons, labels, alt text, contrast, keyboard access, captions. A script added on top can't write that code for you.</p>
<p>What Adapt does is give visitors control over how your site looks and reads: the preferences their own devices give them, on your site. That's genuinely useful, and it's honest about what it is.</p>
<h2 id="instead">What to do instead</h2>
${steps([
  "Turn on Page Check and fix what it finds.",
  "Test every page with only a keyboard.",
  "Test with a screen reader: VoiceOver on Mac and iPhone, NVDA on Windows.",
  "Ask disabled people to use your site, and pay them for their time.",
  "Publish an accessibility statement with a way to report problems.",
])}`,
      },
      {
        slug: "laws",
        title: "Laws and standards: ADA, Section 508, EN 301 549",
        summary: "What each law asks of a website, the WCAG version behind it, and how Page Check maps to it.",
        body: `
<p>Almost every accessibility law points at the same document: the <a href="https://www.w3.org/TR/WCAG22/" target="_blank" rel="noopener">Web Content Accessibility Guidelines (WCAG)</a>, at level AA. They differ in which version. Here's where things stand as of October 2026. Laws change and this isn't legal advice, so check with counsel for your situation.</p>
${table(["Law or standard", "Who it covers", "WCAG it uses"], [
  ["ADA Title II (US)", "State and local governments: their websites, apps and documents. The DOJ's 2024 rule, with deadlines moved in April 2026 to April 2027 (50,000 people or more) and April 2028 (smaller). The move is being challenged in court.", "2.1 AA"],
  ["ADA Title III (US)", "Businesses open to the public. No technical rule; the DOJ and the courts point to WCAG, and lawsuits usually measure against it.", "2.1 AA in practice"],
  ["Section 508 (US)", "Federal agencies, and the technology they buy.", "2.0 AA"],
  ["EN 301 549 and the European Accessibility Act (EU)", "Many products and services sold in the EU, including e-commerce and banking, since 28 June 2025. Web requirements are clause 9 of EN 301 549 (9.1.1.1 is WCAG 1.1.1, and so on).", "2.1 AA (V3.2.1). V4.1.1 moves to 2.2 once the EU cites it."],
  ["AODA (Ontario)", "Larger organizations in Ontario.", "2.0 AA"],
  ["WCAG 2.2 AA (W3C)", "The current recommendation. Each version adds to the last, so meeting 2.2 AA meets all of the above.", "2.2 AA"],
])}
<h2 id="page-check">In Page Check</h2>
<p>Page Check can check a page against WCAG 2.2, ADA Title II, Section 508 or EN 301 549: pick one at the top of the Check tab. Criteria a standard doesn't include (for example Target Size, new in WCAG 2.2, under Section 508) are set aside and named, not hidden. Every issue says which of these require it, with its EN 301 549 clause.</p>
${note(`Page Check runs automated checks, which catch about a third of real problems. A clean result is a start, not a certificate. See <a href="#/compliance">Does Adapt make my site compliant?</a>`)}
<h2 id="panel">The panel itself</h2>
<p>Adapt's own panel is built to WCAG 2.2 AA, the strictest of these: keyboard and screen reader access, 4.5:1 text contrast, targets of at least 24 px, focus that is never hidden, reduced motion respected. That's about Adapt, not your site: your pages still need their own work.</p>`,
      },
      {
        slug: "overlays",
        title: "Why Adapt doesn't \"fix\" your site",
        summary: "Overlays that rewrite pages have made things worse. Adapt chose not to.",
        body: `
<p>Many accessibility widgets promise automatic compliance by rewriting a page at runtime: guessing labels, injecting ARIA, adding a "screen reader mode". Disabled users and accessibility experts have documented how this breaks the assistive technology people already use, and hundreds of them signed the <a href="https://overlayfactsheet.com" target="_blank" rel="noopener">Overlay Fact Sheet</a>.</p>
<p>Adapt is built the other way round:</p>
<ul>
<li>It changes how a page <em>looks and reads</em>, never what it <em>means</em>.</li>
<li>Every change is one the visitor chose, and can undo.</li>
<li>It tells your team what's wrong, through Page Check, instead of hiding it.</li>
</ul>`,
      },
      {
        slug: "screen-readers",
        title: "Does Adapt work with screen readers?",
        summary: "Its panel is fully accessible, and it stays out of the screen reader's way.",
        body: `
<p>Yes. The panel is a real dialog with a heading, tabs, switches, radio groups and sliders, all with names and states. Tooltips are also descriptions. Changes are announced.</p>
<p>Adapt has no screen reader of its own and never changes what a screen reader hears from your page, except setting <code>lang</code> while a page is translated, so the right voice is used.</p>`,
      },
      {
        slug: "statement",
        title: "Write an accessibility statement",
        summary: "What to put in it, and how to link it from the panel.",
        body: `
<p>A good statement is short and honest:</p>
<ul>
<li>The standard you aim for (WCAG 2.2 AA).</li>
<li>What you know doesn't work yet, and when you plan to fix it.</li>
<li>How to report a problem, and how quickly you'll answer.</li>
<li>When you last tested, and how.</li>
</ul>
<p>Link it from the panel:</p>
${code("html", `<script src="/js/adapt.js" data-statement-url="/accessibility" defer></script>`)}
<p>Don't list Adapt as a reason your site is accessible. List it as one of the ways visitors can adjust it.</p>`,
      },
      {
        slug: "troubleshooting",
        title: "Troubleshooting",
        summary: "The button doesn't appear, a setting doesn't change something, or it clashes with your site.",
        body: `
<h2 id="missing">The button doesn't appear</h2>
<ul>
<li>Check the console for a blocked script. A Content Security Policy or an HTML sanitizer may be removing it; see <a href="#/csp">Content Security Policy</a>.</li>
<li>Look at the edge of the screen: by default Adapt is a small blue tab there, not a round button. Or press <kbd>Alt</kbd> <kbd>Shift</kbd> <kbd>A</kbd>.</li>
<li>Is <code>data-auto="false"</code> on the tag? Then call <code>Adapt.createAdapt()</code> yourself.</li>
</ul>
<h2 id="setting">A setting doesn't change part of my page</h2>
<ul>
<li>Is that part inside an <code>&lt;iframe&gt;</code> or canvas? See <a href="#/iframes">iframes</a>.</li>
<li>Is it marked <code>data-adapt-ignore</code>?</li>
<li>Text drawn as images (pictures of text, SVG text) can't be resized or re-colored. Use real text.</li>
</ul>
<h2 id="clash">It clashes with my site</h2>
<ul>
<li>Covering your own floating button: move Adapt with <code>offsetY</code> or <code>position</code>.</li>
<li>Same keyboard shortcut: set a different <code>shortcut</code>.</li>
<li>Your app replaces <code>&lt;body&gt;</code>: Adapt puts itself back automatically.</li>
</ul>
<h2 id="report">Still stuck?</h2>
<p>Open an issue with the browser, the page address and what you expected. Turn on Page Check first: what it reports is often the answer.</p>`,
      },
    ],
  },
];

export const POPULAR = ["install", "translate", "profiles", "page-check", "api", "compliance"];
