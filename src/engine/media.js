import { trusted } from "./trusted.js";

const SPEECH = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : undefined;
export const liveCaptionsSupported = !!SPEECH && "processLocally" in SPEECH.prototype && typeof SPEECH.available === "function";

const EMBEDS = [
  {
    test: /^https?:\/\/(?:www\.)?youtube(?:-nocookie)?\.com\/embed\//i,
    add(url, lang) {
      url.searchParams.set("cc_load_policy", "1");
      if (lang) url.searchParams.set("cc_lang_pref", lang);
    },
  },
  {
    test: /^https?:\/\/player\.vimeo\.com\/video\//i,
    add(url, lang) {
      url.searchParams.set("texttrack", lang || "en");
    },
  },
];

const GRID_X = 16;
const GRID_Y = 9;
const CELLS = GRID_X * GRID_Y;
const FLASH_AREA = 341 * 256;
const SAMPLE_MS = 30;
const LINE = 84;

const linear = (c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const LUMA = Array.from({ length: 256 }, (_, i) => linear(i));
const tail = (text) => {
  if (text.length <= LINE * 2) return text;
  const cut = text.slice(-LINE * 2);
  const space = cut.indexOf(" ");
  return space > 0 ? cut.slice(space + 1) : cut;
};

export function createMedia(doc, layer, { S, onState = () => {} } = {}) {
  const M = S?.media || {};
  const shown = new Map();
  const muted = new Set();
  const embeds = new Map();
  const sped = new Map();
  const graphs = new Map();
  const guarded = new Map();
  const allowed = new WeakSet();
  const lives = new Map();
  const ours = new WeakSet();

  let captions = false;
  let live = false;
  let mute = false;
  let speed = 1;
  let mono = false;
  let dialogue = false;
  let flash = false;
  let describe = false;
  let voiceURI = "";
  let rate = 1;
  let talking = null;
  let spoken = new WeakSet();
  const described = new Map();
  let listening = false;
  let embedWatch = null;
  let ctx = null;
  let waitingForGesture = false;
  let state = { live: "idle", lang: "" };

  const pageLang = () => (doc.documentElement.lang || navigator.language || "en").toLowerCase().split("-")[0];
  const langOf = (el) => el.closest?.("[lang]")?.getAttribute("lang") || doc.documentElement.lang || navigator.language || "en";
  const regional = (lang) => (lang.includes("-") ? lang : (navigator.languages || []).find((l) => l.toLowerCase().startsWith(`${lang.toLowerCase()}-`)) || lang);
  const audioWanted = () => mono || dialogue;

  function setState(patch) {
    state = { ...state, ...patch };
    onState({ ...state });
  }

  function clean(media) {
    if (media.srcObject) return false;
    const src = media.currentSrc || media.src;
    if (!src) return false;
    if (src.startsWith("blob:") || src.startsWith("data:")) return true;
    try {
      if (new URL(src, location.href).origin === location.origin) return true;
    } catch {
      return false;
    }
    return media.crossOrigin != null;
  }

  function ownTracks(video) {
    return [...(video.textTracks || [])].filter((t) => (t.kind === "subtitles" || t.kind === "captions") && !ours.has(t));
  }

  function showCaptions(video) {
    const tracks = ownTracks(video);
    if (!tracks.length || tracks.some((t) => t.mode === "showing")) return;
    const lang = pageLang();
    const inLang = (t) => (t.language || "").toLowerCase().startsWith(lang);
    const pick = tracks.find((t) => t.kind === "captions" && inLang(t)) || tracks.find(inLang) || tracks[0];
    shown.set(pick, pick.mode);
    pick.mode = "showing";
  }

  function captionEmbed(frame) {
    const src = frame.getAttribute("src");
    if (!src || embeds.has(frame)) return;
    const kind = EMBEDS.find((e) => e.test.test(src));
    if (!kind) return;
    let url;
    try {
      url = new URL(src, location.href);
    } catch {
      return;
    }
    kind.add(url, langOf(frame).toLowerCase().split("-")[0]);
    const next = url.toString();
    if (next === src) return;
    embeds.set(frame, { original: src, ours: next });
    frame.setAttribute("src", next);
  }

  function releaseEmbeds() {
    for (const [frame, { original, ours: mine }] of embeds) if (frame.getAttribute("src") === mine) frame.setAttribute("src", original);
    embeds.clear();
  }

  function watchEmbeds(on) {
    if (!on) {
      embedWatch?.disconnect();
      embedWatch = null;
      return;
    }
    doc.querySelectorAll("iframe[src]").forEach(captionEmbed);
    embedWatch = new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === "attributes") {
          const frame = r.target;
          const mine = embeds.get(frame);
          if (mine && frame.getAttribute("src") !== mine.ours) embeds.delete(frame);
          captionEmbed(frame);
          continue;
        }
        for (const n of r.addedNodes) {
          if (n.nodeType !== 1) continue;
          if (n.tagName === "IFRAME") captionEmbed(n);
          else if (n.firstElementChild) n.querySelectorAll("iframe[src]").forEach(captionEmbed);
        }
      }
    });
    embedWatch.observe(doc.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
  }

  function silence(media) {
    if (!media.muted) {
      media.muted = true;
      muted.add(media);
    }
  }

  function applySpeed(media) {
    if (media.srcObject || !Number.isFinite(media.duration || 0)) return;
    const mine = sped.get(media);
    if (mine !== undefined && media.playbackRate !== mine) return;
    if (mine === undefined && (speed === 1 || media.playbackRate !== 1)) return;
    if ("preservesPitch" in media) media.preservesPitch = true;
    media.playbackRate = speed;
    if (speed === 1) sped.delete(media);
    else sped.set(media, speed);
  }

  function context() {
    if (!ctx) {
      try {
        ctx = new AudioContext({ latencyHint: "playback" });
      } catch {
        return null;
      }
      ctx.onstatechange = () => {
        if (ctx.state === "running") doc.querySelectorAll("video, audio").forEach(route);
      };
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
      if (!waitingForGesture) {
        waitingForGesture = true;
        const wake = () => {
          waitingForGesture = false;
          doc.removeEventListener("pointerdown", wake, true);
          doc.removeEventListener("keydown", wake, true);
          ctx?.resume().catch(() => {});
        };
        doc.addEventListener("pointerdown", wake, true);
        doc.addEventListener("keydown", wake, true);
      }
    }
    return ctx;
  }

  function wire(g) {
    const c = g.source.context;
    for (const n of [g.source, g.mono, g.low, g.mid, g.comp, g.gain]) n.disconnect();
    let node = g.source;
    if (mono) {
      node.connect(g.mono);
      node = g.mono;
    }
    if (dialogue) {
      node.connect(g.low);
      g.low.connect(g.mid);
      g.mid.connect(g.comp);
      g.comp.connect(g.gain);
      node = g.gain;
    }
    node.connect(c.destination);
  }

  function route(media) {
    let g = graphs.get(media);
    if (!g) {
      if (!audioWanted() || media.muted || media.paused || !clean(media)) return;
      const c = context();
      if (!c || c.state !== "running") return;
      let source;
      try {
        source = c.createMediaElementSource(media);
      } catch {
        return;
      }
      const monoNode = c.createGain();
      monoNode.channelCount = 1;
      monoNode.channelCountMode = "explicit";
      monoNode.channelInterpretation = "speakers";
      const low = c.createBiquadFilter();
      low.type = "lowshelf";
      low.frequency.value = 220;
      low.gain.value = -5;
      const mid = c.createBiquadFilter();
      mid.type = "peaking";
      mid.frequency.value = 2600;
      mid.Q.value = 0.8;
      mid.gain.value = 5;
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -30;
      comp.knee.value = 20;
      comp.ratio.value = 3;
      comp.attack.value = 0.01;
      comp.release.value = 0.25;
      const gain = c.createGain();
      gain.gain.value = 1.4;
      g = { source, mono: monoNode, low, mid, comp, gain };
      graphs.set(media, g);
    }
    wire(g);
  }

  let notice = null;
  function warn(video) {
    if (doc.fullscreenElement) doc.exitFullscreen?.().catch(() => {});
    notice?.remove();
    notice = doc.createElement("div");
    notice.className = "flash-notice";
    notice.setAttribute("role", "alertdialog");
    notice.setAttribute("aria-labelledby", "adapt-flash-title");
    notice.setAttribute("aria-describedby", "adapt-flash-body");
    notice.innerHTML = trusted(`<p class="flash-notice-title" id="adapt-flash-title"></p><p class="flash-notice-body" id="adapt-flash-body"></p><div class="flash-notice-actions"><button type="button" class="button" data-flash="play"></button><button type="button" class="button button--primary" data-flash="dismiss"></button></div>`);
    notice.querySelector(".flash-notice-title").textContent = M.flashTitle || "Paused: this video flashes";
    notice.querySelector(".flash-notice-body").textContent = M.flashBody || "";
    notice.querySelector('[data-flash="dismiss"]').textContent = M.flashOk || "OK";
    notice.querySelector('[data-flash="play"]').textContent = M.flashPlay || "Play Anyway";
    const returnFocus = doc.activeElement;
    const close = () => {
      notice?.remove();
      notice = null;
      if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    };
    notice.addEventListener("click", (e) => {
      const b = e.target.closest("[data-flash]");
      if (!b) return;
      if (b.dataset.flash === "play") {
        allowed.add(video);
        unguard(video);
        video.play().catch(() => {});
      }
      close();
    });
    notice.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    });
    layer.append(notice);
    const r = video.getBoundingClientRect();
    const box = notice.getBoundingClientRect();
    const x = Math.max(8, Math.min(r.left + r.width / 2 - box.width / 2, innerWidth - box.width - 8));
    const y = Math.max(8, Math.min(r.top + Math.min(r.height / 2, 120) - box.height / 2, innerHeight - box.height - 8));
    notice.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    notice.querySelector('[data-flash="dismiss"]').focus({ preventScroll: true });
  }

  function guard(video) {
    if (!flash || guarded.has(video) || allowed.has(video) || !(video instanceof HTMLVideoElement) || !clean(video)) return;
    const canvas = doc.createElement("canvas");
    canvas.width = GRID_X;
    canvas.height = GRID_Y;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    if (!g) return;
    const st = { last: 0, ext: new Float32Array(CELLS).fill(-1), dir: new Int8Array(CELLS), hits: Array.from({ length: CELLS }, () => []), handle: 0, timer: 0 };
    guarded.set(video, st);

    const sample = (now) => {
      if (!guarded.has(video)) return;
      schedule();
      if (video.paused || now - st.last < SAMPLE_MS || !video.videoWidth) return;
      st.last = now;
      let data;
      try {
        g.drawImage(video, 0, 0, GRID_X, GRID_Y);
        data = g.getImageData(0, 0, GRID_X, GRID_Y).data;
      } catch {
        unguard(video);
        return;
      }
      const r = video.getBoundingClientRect();
      const cell = Math.max(1, (r.width / GRID_X) * (r.height / GRID_Y));
      const needed = Math.min(Math.round(CELLS / 4), Math.max(2, Math.ceil(FLASH_AREA / cell)));
      let flashing = 0;
      for (let i = 0; i < CELLS; i++) {
        const R = data[i * 4];
        const G = data[i * 4 + 1];
        const B = data[i * 4 + 2];
        const L = 0.2126 * LUMA[R] + 0.7152 * LUMA[G] + 0.0722 * LUMA[B];
        const red = R + G + B > 0 && R / (R + G + B) >= 0.8;
        const ext = st.ext[i];
        if (ext < 0) {
          st.ext[i] = L;
          continue;
        }
        const delta = L - ext;
        const dir = delta > 0 ? 1 : -1;
        const big = Math.abs(delta) >= 0.1 && Math.min(L, ext) < 0.8;
        if ((big || (red && Math.abs(delta) >= 0.05)) && dir !== st.dir[i]) {
          st.dir[i] = dir;
          st.ext[i] = L;
          const hits = st.hits[i];
          hits.push(now);
          while (hits.length && now - hits[0] > 1000) hits.shift();
          if (hits.length >= 7) flashing++;
        } else if (dir === st.dir[i] && Math.abs(delta) > 0) st.ext[i] = dir > 0 ? Math.max(ext, L) : Math.min(ext, L);
      }
      if (flashing >= needed) {
        video.pause();
        for (const h of st.hits) h.length = 0;
        warn(video);
      }
    };
    const schedule = () => {
      if ("requestVideoFrameCallback" in video) st.handle = video.requestVideoFrameCallback(sample);
      else st.timer = setTimeout(() => sample(performance.now()), SAMPLE_MS);
    };
    schedule();
  }

  function unguard(video) {
    const st = guarded.get(video);
    if (!st) return;
    if (st.handle) video.cancelVideoFrameCallback?.(st.handle);
    clearTimeout(st.timer);
    guarded.delete(video);
  }

  async function startLive(video) {
    if (!liveCaptionsSupported || !captions || !live || lives.has(video) || !(video instanceof HTMLVideoElement)) return;
    if (ownTracks(video).length || video.paused || !clean(video) || typeof video.captureStream !== "function") return;
    const lang = regional(langOf(video));
    const item = { video, lang, rec: null, track: null, cues: new Map(), stopped: false, audio: null };
    lives.set(video, item);
    let status = "unavailable";
    try {
      status = await SPEECH.available({ langs: [lang], processLocally: true });
    } catch {
      status = "unavailable";
    }
    if (status === "downloadable" || status === "downloading") {
      setState({ live: "downloading", lang });
      try {
        status = (await SPEECH.install({ langs: [lang], processLocally: true })) ? "available" : "unavailable";
      } catch {
        status = "unavailable";
      }
    }
    if (item.stopped || lives.get(video) !== item) return;
    if (status !== "available") {
      item.failed = true;
      setState({ live: "unavailable", lang });
      return;
    }
    let stream;
    try {
      stream = video.captureStream();
    } catch {
      item.failed = true;
      setState({ live: "blocked", lang });
      return;
    }
    const begin = () => {
      const audio = stream.getAudioTracks()[0];
      if (!audio || item.stopped) return false;
      item.audio = audio;
      item.track ??= video.addTextTrack("captions", M.liveLabel || "Live captions", lang);
      ours.add(item.track);
      item.track.mode = "showing";
      listen(item);
      setState({ live: "on", lang });
      return true;
    };
    if (!begin()) stream.addEventListener("addtrack", () => item.audio || begin(), { once: true });
  }

  function listen(item) {
    const rec = new SPEECH();
    rec.lang = item.lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.processLocally = true;
    item.rec = rec;
    item.cues.clear();
    rec.onresult = (e) => {
      const t = item.video.currentTime;
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i];
        const text = tail(result[0].transcript.trim());
        if (!text) continue;
        let cue = item.cues.get(i);
        if (!cue) {
          for (const c of item.cues.values()) if (c.endTime > t) c.endTime = t;
          cue = new VTTCue(t, t + 3, text);
          try {
            item.track.addCue(cue);
          } catch {
            continue;
          }
          item.cues.set(i, cue);
        } else {
          cue.text = text;
          cue.endTime = Math.max(cue.endTime, t + 1.5);
        }
        if (result.isFinal) cue.endTime = t + 2;
      }
    };
    rec.onend = () => {
      if (item.stopped || lives.get(item.video) !== item) return;
      if (item.video.ended || item.audio?.readyState !== "live") return;
      setTimeout(() => {
        if (!item.stopped && lives.get(item.video) === item) listen(item);
      }, 300);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "language-not-supported" || e.error === "service-not-allowed") {
        item.stopped = true;
        setState({ live: "unavailable", lang: item.lang });
      }
    };
    try {
      rec.start(item.audio);
    } catch {
      item.stopped = true;
    }
  }

  function stopLive() {
    for (const item of lives.values()) {
      item.stopped = true;
      try {
        item.rec?.abort();
      } catch {}
      if (item.track) item.track.mode = "disabled";
    }
    lives.clear();
    setState({ live: "idle" });
  }

  const cueText = (c) => (c.text || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

  function wireDescriptions(v) {
    if (!describe || !(v instanceof HTMLVideoElement)) return;
    for (const t of v.textTracks || []) {
      if (t.kind !== "descriptions" || described.has(t)) continue;
      const onCue = () => describeCue(v, t);
      described.set(t, { mode: t.mode, onCue });
      if (t.mode === "disabled") t.mode = "hidden";
      t.addEventListener("cuechange", onCue);
    }
  }

  function unwireDescriptions() {
    for (const [t, { mode, onCue }] of described) {
      t.removeEventListener("cuechange", onCue);
      t.mode = mode;
    }
    described.clear();
    if (talking) {
      speechSynthesis.cancel();
      quiet(false);
    }
  }

  function describeCue(v, t) {
    if (v.paused && !talking) return;
    const c = [...(t.activeCues || [])].find((x) => !spoken.has(x));
    if (!c) return;
    spoken.add(c);
    const text = cueText(c);
    if (text && window.speechSynthesis) narrate(v, text, c.endTime - c.startTime);
  }

  function narrate(v, text, room) {
    if (talking) {
      speechSynthesis.cancel();
      quiet(false);
    }
    const need = text.split(/\s+/).length / (2.6 * rate);
    const t = { video: v, paused: false, volume: null };
    if (need > room + 0.25 && !v.paused) {
      v.pause();
      t.paused = true;
    } else if (!v.muted) {
      t.volume = v.volume;
      v.volume = v.volume * 0.4;
    }
    talking = t;
    const u = new SpeechSynthesisUtterance(text);
    const voice = speechSynthesis.getVoices().find((x) => x.voiceURI === voiceURI);
    if (voice) u.voice = voice;
    u.lang = voice?.lang || langOf(v);
    u.rate = rate;
    u.onend = u.onerror = () => talking === t && quiet(true);
    speechSynthesis.speak(u);
  }

  function quiet(resume) {
    const t = talking;
    if (!t) return;
    talking = null;
    if (t.volume !== null) t.video.volume = t.volume;
    if (t.paused && resume && t.video.paused) t.video.play().catch(() => {});
  }

  async function readCues(m, t) {
    const before = t.mode;
    if (before === "disabled") t.mode = "hidden";
    const el = [...m.querySelectorAll("track")].find((x) => x.track === t);
    if (!t.cues?.length && el && el.readyState !== 2 && el.readyState !== 3) {
      await new Promise((resolve) => {
        el.addEventListener("load", resolve, { once: true });
        el.addEventListener("error", resolve, { once: true });
        setTimeout(resolve, 2500);
      });
    }
    const cues = [...(t.cues || [])].map((c) => ({ start: c.startTime, end: c.endTime, text: cueText(c) })).filter((c) => c.text);
    if (before === "disabled" && t.mode === "hidden" && !shown.has(t)) t.mode = "disabled";
    return cues;
  }

  async function transcripts() {
    const out = [];
    for (const m of all()) {
      if (m.closest("adapt-widget") || !(m.currentSrc || m.src || m.querySelector("source[src]"))) continue;
      const tracks = [...(m.textTracks || [])].filter((t) => (t.kind === "captions" || t.kind === "subtitles") && !ours.has(t));
      const lang = pageLang();
      const pick = tracks.find((t) => t.mode === "showing") || tracks.find((t) => (t.language || "").toLowerCase().split("-")[0] === lang) || tracks[0];
      out.push({ media: m, label: pick ? pick.label || pick.language || "" : "", cues: pick ? await readCues(m, pick) : [] });
    }
    return out;
  }

  function onMedia(e) {
    const m = e.target;
    if (!(m instanceof HTMLMediaElement)) return;
    if (e.type === "seeked") {
      spoken = new WeakSet();
      return;
    }
    if (describe) wireDescriptions(m);
    if (e.type === "emptied" || e.type === "loadstart") {
      sped.delete(m);
      unguard(m);
      const item = lives.get(m);
      if (item) {
        item.stopped = true;
        try {
          item.rec?.abort();
        } catch {}
        lives.delete(m);
      }
      return;
    }
    if (captions && m instanceof HTMLVideoElement) showCaptions(m);
    if (mute) silence(m);
    if (speed !== 1 || sped.has(m)) applySpeed(m);
    if (audioWanted() || graphs.has(m)) route(m);
    if (e.type === "play" || e.type === "playing") {
      guard(m);
      startLive(m);
    }
  }

  function sync() {
    const want = captions || mute || speed !== 1 || sped.size > 0 || audioWanted() || graphs.size > 0 || flash || describe;
    if (want === listening) return;
    listening = want;
    const method = want ? "addEventListener" : "removeEventListener";
    for (const type of ["loadedmetadata", "play", "playing", "volumechange", "emptied", "loadstart", "seeked"]) doc[method](type, onMedia, true);
  }

  const all = () => doc.querySelectorAll("video, audio");

  return {
    configure(s) {
      rate = Number(s.speechRate) || 1;
      voiceURI = s.speechVoice || "";
      const nextDescribe = !!s.audioDescriptions && typeof speechSynthesis !== "undefined";
      if (nextDescribe !== describe) {
        describe = nextDescribe;
        if (describe) doc.querySelectorAll("video").forEach(wireDescriptions);
        else unwireDescriptions();
      }
      const nextCaptions = !!s.captions;
      const nextLive = !!s.liveCaptions && liveCaptionsSupported;
      if (nextCaptions !== captions) {
        captions = nextCaptions;
        if (captions) doc.querySelectorAll("video").forEach(showCaptions);
        else {
          shown.forEach((mode, track) => (track.mode = mode));
          shown.clear();
        }
        watchEmbeds(captions);
        if (!captions) releaseEmbeds();
      }
      if (captions && nextLive) {
        if (!live) {
          live = true;
          doc.querySelectorAll("video").forEach(startLive);
        }
      } else if (live) {
        live = false;
        stopLive();
      }
      if (!!s.muteSound !== mute) {
        mute = !!s.muteSound;
        if (mute) all().forEach(silence);
        else {
          muted.forEach((m) => (m.muted = false));
          muted.clear();
        }
      }
      const nextSpeed = Number(s.videoSpeed) || 1;
      if (nextSpeed !== speed) {
        speed = nextSpeed;
        for (const m of all()) applySpeed(m);
      }
      if (!!s.monoAudio !== mono || !!s.clearDialogue !== dialogue) {
        mono = !!s.monoAudio;
        dialogue = !!s.clearDialogue;
        if (audioWanted()) context();
        for (const g of graphs.values()) wire(g);
        if (audioWanted()) all().forEach(route);
      }
      if (!!s.flashGuard !== flash) {
        flash = !!s.flashGuard;
        if (flash) doc.querySelectorAll("video").forEach((v) => !v.paused && guard(v));
        else for (const v of [...guarded.keys()]) unguard(v);
      }
      sync();
    },
    get state() {
      return { ...state };
    },
    transcripts,
    pauseAll() {
      for (const m of all()) if (!m.paused) m.pause();
      for (const f of doc.querySelectorAll("iframe[src]")) {
        let url;
        try {
          url = new URL(f.src, doc.baseURI);
        } catch {
          continue;
        }
        const message = /(^|\.)(youtube(-nocookie)?\.com)$/.test(url.hostname) ? { event: "command", func: "pauseVideo", args: [] } : /(^|\.)vimeo\.com$/.test(url.hostname) ? { method: "pause" } : null;
        if (message) f.contentWindow?.postMessage(JSON.stringify(message), url.origin);
      }
    },
    destroy() {
      this.configure({});
      for (const v of [...guarded.keys()]) unguard(v);
      notice?.remove();
      for (const g of graphs.values()) {
        for (const n of [g.source, g.mono, g.low, g.mid, g.comp, g.gain]) n.disconnect();
        g.source.connect(g.source.context.destination);
      }
    },
  };
}
