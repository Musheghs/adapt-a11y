const ANIMATED = /\.(gif|apng)(?:[?#]|$)|^data:image\/(?:gif|apng)/i;

const ROTATE_OFF = /\b(pause|stop)\b/i;
const ROTATE_ON = /\b(play|start|resume)\b/i;
const labelOf = (b) => b.getAttribute("aria-label") || b.getAttribute("title") || b.textContent || "";

export function createMotion(doc) {
  const sliders = new Map();
  let sliderTimer = 0;
  const pausedMotion = new Set();
  const pausedVideo = new Set();
  const frozen = new Map();
  let reduce = false;
  let noAutoplay = false;

  function onPlay(e) {
    const media = e.target;
    if (!noAutoplay || !(media instanceof HTMLVideoElement)) return;
    if (navigator.userActivation?.isActive) return;
    media.pause();
    pausedVideo.add(media);
  }

  function freeze(img) {
    if (frozen.has(img) || !img.isConnected || !img.naturalWidth || !ANIMATED.test(img.currentSrc || img.src)) return;
    const r = img.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const still = doc.createElement("canvas");
    still.width = img.naturalWidth;
    still.height = img.naturalHeight;
    try {
      still.getContext("2d").drawImage(img, 0, 0);
    } catch {
      return;
    }
    still.className = img.className;
    for (const k of img.style) still.style.setProperty(k, img.style.getPropertyValue(k), img.style.getPropertyPriority(k));
    still.style.width = `${r.width}px`;
    still.style.height = `${r.height}px`;
    const display = getComputedStyle(img).display;
    still.style.display = display === "inline" ? "inline-block" : display;
    still.setAttribute("data-adapt-frozen", "");
    if (img.alt) {
      still.setAttribute("role", "img");
      still.setAttribute("aria-label", img.alt);
    } else still.setAttribute("aria-hidden", "true");
    frozen.set(img, { still, display: img.style.getPropertyValue("display"), priority: img.style.getPropertyPriority("display") });
    img.before(still);
    img.style.setProperty("display", "none", "important");
  }

  function thaw() {
    for (const [img, { still, display, priority }] of frozen) {
      still.remove();
      if (display) img.style.setProperty("display", display, priority);
      else img.style.removeProperty("display");
    }
    frozen.clear();
  }

  function hold(el, resume) {
    if (!sliders.has(el)) sliders.set(el, resume);
  }

  function stopSliders() {
    const w = doc.defaultView || window;
    const $ = w.jQuery;
    for (const el of doc.querySelectorAll(".swiper, .swiper-container")) {
      const s = el.swiper;
      if (s?.autoplay?.running && !s.autoplay.paused) {
        s.autoplay.stop();
        hold(el, () => s.autoplay.start());
      }
    }
    if ($?.fn?.slick) {
      for (const el of doc.querySelectorAll(".slick-initialized")) {
        try {
          if ($(el).slick("slickGetOption", "autoplay") && !sliders.has(el)) {
            $(el).slick("slickPause");
            hold(el, () => $(el).slick("slickPlay"));
          }
        } catch {}
      }
    }
    if ($?.fn?.owlCarousel) {
      for (const el of doc.querySelectorAll(".owl-carousel.owl-loaded")) {
        if ($(el).data("owl.carousel")?.settings?.autoplay && !sliders.has(el)) {
          $(el).trigger("stop.owl.autoplay");
          hold(el, () => $(el).trigger("play.owl.autoplay"));
        }
      }
    }
    if (w.Flickity?.data) {
      for (const el of doc.querySelectorAll(".flickity-enabled")) {
        const f = w.Flickity.data(el);
        if (f?.player?.state === "playing") {
          f.pausePlayer();
          hold(el, () => f.unpausePlayer());
        }
      }
    }
    for (const el of doc.querySelectorAll(".carousel")) {
      if (sliders.has(el)) continue;
      const c = w.bootstrap?.Carousel?.getInstance?.(el);
      if (c) {
        c.pause();
        hold(el, () => c.cycle());
      } else if ($?.fn?.carousel && $(el).data("bs.carousel")) {
        $(el).carousel("pause");
        hold(el, () => $(el).carousel("cycle"));
      }
    }
    for (const el of doc.querySelectorAll('[aria-roledescription="carousel" i], [aria-roledescription="slideshow" i], [aria-roledescription="slider" i]')) {
      if (sliders.has(el)) continue;
      const stop = [...el.querySelectorAll("button, [role='button']")].find((b) => ROTATE_OFF.test(labelOf(b)) && b.getAttribute("aria-pressed") !== "true");
      if (!stop) continue;
      stop.click();
      hold(el, () => [...el.querySelectorAll("button, [role='button']")].find((b) => ROTATE_ON.test(labelOf(b)))?.click());
    }
  }

  function resumeSliders() {
    for (const [el, resume] of sliders) {
      if (!el.isConnected) continue;
      try {
        resume();
      } catch {}
    }
    sliders.clear();
  }

  function onLoad(e) {
    if (reduce && e.target instanceof HTMLImageElement) freeze(e.target);
  }

  function setReduce(on) {
    if (on === reduce) return;
    reduce = on;
    if (on) {
      for (const img of doc.images) freeze(img);
      doc.addEventListener("load", onLoad, true);
      for (const svg of doc.querySelectorAll("svg")) {
        if (svg.animationsPaused && !svg.animationsPaused()) {
          svg.pauseAnimations();
          pausedMotion.add(svg);
        }
      }
      for (const a of doc.getAnimations?.() || []) {
        const fromCss =
          (window.CSSAnimation && a instanceof CSSAnimation) || (window.CSSTransition && a instanceof CSSTransition);
        if (!fromCss && a.playState === "running") {
          a.pause();
          pausedMotion.add(a);
        }
      }
      for (const m of doc.querySelectorAll("marquee")) {
        m.stop?.();
        pausedMotion.add(m);
      }
      stopSliders();
      sliderTimer = setInterval(stopSliders, 2000);
    } else {
      clearInterval(sliderTimer);
      resumeSliders();
      doc.removeEventListener("load", onLoad, true);
      thaw();
      for (const item of pausedMotion) {
        if (item instanceof SVGSVGElement) item.unpauseAnimations();
        else if (item.tagName === "MARQUEE") item.start?.();
        else item.play?.();
      }
      pausedMotion.clear();
    }
  }

  function setAutoplay(allowed) {
    if (!allowed === noAutoplay) return;
    noAutoplay = !allowed;
    if (noAutoplay) {
      for (const v of doc.querySelectorAll("video")) {
        if (!v.paused) {
          v.pause();
          pausedVideo.add(v);
        }
      }
      doc.addEventListener("play", onPlay, true);
    } else {
      doc.removeEventListener("play", onPlay, true);
      for (const v of pausedVideo) v.play().catch(() => {});
      pausedVideo.clear();
    }
  }

  return {
    setReduce,
    setAutoplay,
    destroy() {
      setReduce(false);
      setAutoplay(true);
    },
  };
}
