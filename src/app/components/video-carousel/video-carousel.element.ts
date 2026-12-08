// @ts-nocheck
// Vanilla <video-carousel> custom element from the Lyft'd carousel pack, kept as shipped.
// Browser only: import it dynamically (see VideoCarouselComponent) so SSR never evaluates it.
// <video-carousel> — Lyft'd PWA video carousel. Vanilla custom element, no dependencies, offline-safe.
// Swipe/drag/wheel/arrow keys; centred card autoplays muted; press-and-hold (or hover) previews; tap opens a glass floating player.
// Usage: <link rel="stylesheet" href="video-carousel.css"> <video-carousel class="vc-theme-lyftd"></video-carousel>
//        import "./video-carousel.js"; el.videos = [{ src, poster, title, caption, duration? }]
const SVG = (d, vb = "0 0 24 24") => `<svg viewBox="${vb}" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
const I = {
  play: SVG("M8 5.14v13.72a1 1 0 0 0 1.52.85l10.29-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14z"),
  pause: SVG("M7 4h3.5v16H7zM13.5 4H17v16h-3.5z"),
  vol: SVG("M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"),
  mute: SVG("M4 9v6h4l5 4V5L8 9H4zm12.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4z"),
  close: SVG("M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7l-1.4-1.4L9.2 12 2.9 5.7l1.4-1.4 6.3 6.3 6.3-6.3z"),
  pip: SVG("M19 7h-8v6h8V7zm2-4H3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H3V5h18v14z"),
  prev: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>`,
  next: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>`,
};
const SPRING = "linear(0,0.019,0.069,0.141,0.228,0.324,0.423,0.52,0.614,0.7,0.778,0.847,0.906,0.956,0.996,1.027,1.05,1.067,1.077,1.082,1.083,1.081,1.077,1.071,1.063,1.055,1.047,1.039,1.031,1.024,1.017,1.012,1.007,1.003,1,0.997,0.996,0.994,0.993,0.993,1)";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (s) => { if (!isFinite(s)) return "0:00"; s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const mq = (q) => window.matchMedia?.(q);
const COVERFLOW_MS = 380;
let uid = 0;

class VideoCarousel extends HTMLElement {
  constructor() {
    super();
    this._videos = []; this._i = 0; this._li = 0; this._didStart = false; this._loop = false; this._mid = 0; this._base = 0; this._cards = []; this._p = null; this._preview = null; this._player = null;
    this._visible = true; this._eat = false; this._raf = 0; this._wheelLock = 0; this._id = `vc${++uid}`;
    this._onCoverflowEnd = (e) => {
      if (e && e.target !== this._playFace) return;
      if (e && e.propertyName && e.propertyName !== "transform") return;
      this._playFace?.removeEventListener("transitionend", this._onCoverflowEnd);
      this._playFace = null;
      clearTimeout(this._autoT);
      this._resume();
    };
    // Only attached where `scrollend` is missing (older Safari): a debounce stands in for it. No style work happens here.
    this._onScroll = () => { clearTimeout(this._recT); this._recT = setTimeout(() => this._settle(), 120); };
    this._onVis = () => this._resume();
  }
  get videos() { return this._videos; }
  set videos(v) { this._videos = Array.isArray(v) ? v : []; if (this.isConnected) this._render(); }
  get active() { return this._li; }
  set active(i) { this.go(this._phys(+i), false); }
  get holdDelay() { return +(this.getAttribute("hold-delay") || 300); }
  get _reduced() { return !!mq("(prefers-reduced-motion: reduce)")?.matches; }
  get _saveData() { return !!navigator.connection?.saveData; }
  get _autoOK() {
    return !this._reduced && !this._saveData && !this.hasAttribute("no-autoplay") && this._visible && !document.hidden && !this._player;
  }

  connectedCallback() {
    this.classList.add("vc");
    if (!this.hasAttribute("role")) this.setAttribute("role", "region");
    this.setAttribute("aria-roledescription", "carousel");
    if (!this.hasAttribute("aria-label")) this.setAttribute("aria-label", this.getAttribute("label") || "Videos");
    document.addEventListener("visibilitychange", this._onVis);
    this._hostIO = new IntersectionObserver((es) => { this._visible = es[es.length - 1].isIntersecting; this._resume(); }, { threshold: 0.25 });
    this._hostIO.observe(this);
    this._orbitMq = mq("(min-width: 768px)");
    this._onOrbit = () => {
      this.classList.toggle("vc-orbit", !!this._orbitMq?.matches);
      if (this._cards?.length) this.go(this._base + this._li, false);
    };
    this._orbitMq?.addEventListener?.("change", this._onOrbit);
    this.classList.toggle("vc-orbit", !!this._orbitMq?.matches);
    this._render();
  }
  disconnectedCallback() {
    this._orbitMq?.removeEventListener?.("change", this._onOrbit);
    document.removeEventListener("visibilitychange", this._onVis);
    clearTimeout(this._recT);
    this._hostIO?.disconnect(); this._lazyIO?.disconnect(); this._activeIO?.disconnect(); this._cardIO?.disconnect(); this._sizeRO?.disconnect();
    this._closePlayer(true);
  }

  // ---------- render ----------
  _render() {
    this._lazyIO?.disconnect(); this._activeIO?.disconnect();
    const n = this._videos.length;
    // Endless loop: the set is repeated COPIES times and the track re-centres on the middle copy after each swipe.
    this._loop = n > 1; this._mid = this._loop ? 2 : 0; this._base = this._mid * n;
    const copies = this._loop ? 5 : 1;
    const cards = Array.from({ length: copies * n }, (_, k) => ({ v: this._videos[k % n], i: k % n, k, real: Math.floor(k / n) === this._mid }));
    const posterBox = (aspect) => {
      const [widthRatio, heightRatio] = String(aspect || "9/16").split("/").map(Number);
      const width = 720;
      return {width, height: widthRatio && heightRatio ? Math.round(width * heightRatio / widthRatio) : 1280};
    };
    this.innerHTML = `
      <p class="vc-sr" id="${this._id}-hint">Swipe or use arrow keys to browse. Press and hold a video to preview it, tap to open the player.</p>
      <div class="vc-track" tabindex="-1">${cards.map(({ v, i, real }) => `
        <div class="vc-card${v.placeholder ? " vc-placeholder" : ""}${real ? "" : " vc-clone"}" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${n}: ${esc(v.title)}" data-i="${i}"${real ? "" : ' aria-hidden="true"'}
             style="${v.aspect ? `--vc-aspect:${esc(v.aspect)};` : ""}${v.position ? `--vc-pos:${esc(v.position)};` : ""}">
          <div class="vc-cf"><div class="vc-lift"><div class="vc-inner">
            ${v.placeholder
              ? `<div class="vc-ph" aria-hidden="true"><span class="vc-ph-badge">${esc(v.badge || "Coming Soon / Intro")}</span><span class="vc-ph-play">${I.play}</span></div>`
              : `<img src="${esc(v.poster)}" alt="" width="${posterBox(v.aspect).width}" height="${posterBox(v.aspect).height}" draggable="false" loading="${real && i === this._li ? "eager" : "lazy"}" fetchpriority="${real && i === this._li ? "high" : "low"}" decoding="async">
            <video muted playsinline webkit-playsinline loop preload="none" disablepictureinpicture disableremoteplayback
                   poster="${esc(v.poster)}" data-src="${esc(v.src)}" aria-hidden="true" tabindex="-1"></video>`}
            ${v.placeholder ? "" : `<button type="button" class="vc-sound" aria-label="Unmute video">${I.mute}</button>`}
            <div class="vc-scrim"></div>
            <div class="vc-meta"><div class="vc-row"><h3 class="vc-title">${esc(v.title)}</h3><span class="vc-dur">${esc(v.duration || "")}</span></div>
              ${v.caption ? `<p class="vc-cap">${esc(v.caption)}</p>` : ""}</div>
            <div class="vc-prog"><i></i></div>
          </div></div></div>
          <button class="vc-hit" type="button" tabindex="${real && i === this._li ? 0 : -1}" aria-label="${v.placeholder ? `Coming soon: ${esc(v.title)}` : `Play ${esc(v.title)}`}"${v.placeholder ? ' aria-disabled="true"' : ""} aria-describedby="${this._id}-hint"></button>
        </div>`).join("")}
      </div>
      <div class="vc-bar">
        <button class="vc-nav vc-prev" type="button" aria-label="Previous video">${I.prev}</button>
        <div class="vc-dots">${this._videos.map((v, i) => `<button type="button" aria-label="Go to ${esc(v.title)}" data-i="${i}"></button>`).join("")}</div>
        <button class="vc-nav vc-next" type="button" aria-label="Next video">${I.next}</button>
      </div>
      <div class="vc-sr" aria-live="polite" aria-atomic="true"></div>`;
    this._track = this.querySelector(".vc-track");
    this._cards = [...this.querySelectorAll(".vc-card")];
    this._live = this.querySelector('[aria-live]');
    this._cards.forEach((c, k) => {
      const i = k % n;
      const v = c.querySelector("video");
      if (v) {
        v.muted = true; v.defaultMuted = true;
        v.addEventListener("playing", () => { c.classList.add("vc-playing"); this._tick(); });
        v.addEventListener("loadedmetadata", () => {
          const d = c.querySelector(".vc-dur"); if (!this._videos[i].duration) d.textContent = fmt(v.duration);
          if (!this._videos[i].aspect && v.videoWidth) c.style.setProperty("--vc-aspect", `${v.videoWidth} / ${v.videoHeight}`);
        });
      }
      c.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && !e.buttons && !this._dragging && !c.classList.contains("vc-placeholder")) { clearTimeout(this._hoverT); this._hoverT = setTimeout(() => this._startPreview(c), 90); } });
      c.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { clearTimeout(this._hoverT); if (this._preview === c) this._endPreview(); } });
      c.querySelector(".vc-hit").addEventListener("click", (e) => {
        if (this._eat) { e.preventDefault(); return; }
        if (this._videos[i]?.placeholder) { if (k !== this._i) this.go(k); return; }
        this.open(i, c);
      });
      c.querySelector(".vc-hit").addEventListener("focus", () => { if (k !== this._i && !this._p) this.go(k); });
      c.querySelector(".vc-sound")?.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const video = this._load(c);
        const button = e.currentTarget;
        if (!video) return;
        if (video.muted) {
          this._unmuted = c;
          this._cards.forEach((other) => { if (other !== c) this._stop(other); });
          video.currentTime = 0;
          video.muted = false;
          const playback = video.play();
          if (playback) playback.catch(() => {});
          button.setAttribute("aria-label", "Mute video");
          button.innerHTML = I.vol;
        } else {
          if (this._unmuted === c) this._unmuted = null;
          video.muted = true;
          button.setAttribute("aria-label", "Unmute video");
          button.innerHTML = I.mute;
        }
      });
    });
    // Posters only until a slide is the centered one. Neighbors never receive a src here.
    this._cardIO?.disconnect();
    this._cardIO = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) return;
        const video = entry.target.querySelector("video");
        if (video && !video.paused) video.pause();
        entry.target.classList.remove("vc-playing");
      });
    }, { threshold: 0.2 });
    this._cards.forEach((c) => this._cardIO.observe(c));

    const t = this._track;
    if ("onscrollend" in window) t.addEventListener("scrollend", () => this._settle());
    else t.addEventListener("scroll", this._onScroll, { passive: true });
    t.addEventListener("pointerdown", (e) => this._down(e));
    t.addEventListener("pointermove", (e) => this._move(e));
    t.addEventListener("pointerup", (e) => this._up(e));
    t.addEventListener("pointercancel", (e) => this._cancel(e));
    t.addEventListener("contextmenu", (e) => { if (e.target.closest(".vc-card")) e.preventDefault(); });
    t.addEventListener("selectstart", (e) => e.preventDefault());
    t.addEventListener("dragstart", (e) => e.preventDefault());
    t.addEventListener("wheel", (e) => this._wheel(e), { passive: false });
    this.addEventListener("keydown", (e) => this._key(e));
    this.querySelector(".vc-prev").addEventListener("click", () => this.go(this._i - 1));
    this.querySelector(".vc-next").addEventListener("click", () => this.go(this._i + 1));
    this.querySelectorAll(".vc-dots button").forEach((b) => b.addEventListener("click", () => this.go(this._phys(+b.dataset.i))));
    if (n && !this._didStart) {
      const start = +(this.getAttribute("start-index") || 0);
      this._li = Number.isFinite(start) ? Math.max(0, Math.min(n - 1, start | 0)) : 0;
      this._didStart = true;
    } else {
      this._li = Math.min(this._li, Math.max(0, n - 1));
    }
    this._i = this._base + this._li;
    // The track can be laid out after the first frame (e.g. inside a hidden or not-yet-sized parent), so centre on the
    // middle copy once it has a real width and keep the active card centred when its size changes.
    this._sizeRO?.disconnect();
    let placed = false;
    this._sizeRO = new ResizeObserver(() => {
      if (!t.clientWidth || !this._cards.some((c) => c.offsetWidth)) return;
      this._observeActive();
      if (!placed) { placed = true; this.go(this._i, false); }
      else if (!this._dragging && !this._player) this.go(this._i, false);
    });
    this._sizeRO.observe(t);
  }

  // ---------- discrete active state ----------
  // The root is shrunk to exactly one card-width slot in the middle of the track, so only the centred card can reach
  // the threshold. Scrolling itself runs untouched on the compositor; JS only flips one class when a card snaps in,
  // and CSS animates the scale/opacity.
  _isOrbit() { return !!this._orbitMq?.matches; }
  // Shortest signed step around the ring, so the last card rotates into the first instead of sliding the long way.
  _ringOffset(index, active, n) {
    let d = index - active;
    if (d > n / 2) d -= n;
    if (d < -n / 2) d += n;
    return d;
  }
  _observeActive() {
    this._activeIO?.disconnect();
    if (this._isOrbit()) return;
    const t = this._track, w = this._cards[0]?.offsetWidth; if (!t || !w) return;
    const side = Math.max(0, (t.clientWidth - w) / 2);
    this._activeIO = new IntersectionObserver((es) => {
      if (this._jumping) return;
      let best = null;
      for (const e of es) if (e.intersectionRatio >= 0.7 && (!best || e.intersectionRatio > best.intersectionRatio)) best = e;
      if (!best) return;
      const k = this._cards.indexOf(best.target);
      if (k > -1 && k !== this._i) this._setActive(k);
    }, { root: t, rootMargin: `0px ${-side}px 0px ${-side}px`, threshold: 0.7 });
    this._cards.forEach((c) => this._activeIO.observe(c));
  }
  // Apply a state change with card transitions suppressed, for jumps that must not visibly animate.
  _instant(fn) {
    const t = this._track;
    t.classList.add("vc-instant");
    fn();
    void t.offsetHeight;
    t.classList.remove("vc-instant");
  }
  // One read at rest, as a safety net in case a fast fling skipped past the observer threshold.
  _syncNearest() {
    const t = this._track, c0 = this._cards[0], c1 = this._cards[1]; if (!t || !c0) return;
    const w = c0.offsetWidth, step = (c1 ? c1.offsetLeft - c0.offsetLeft : w) || w;
    const k = Math.round((t.scrollLeft + t.clientWidth / 2 - c0.offsetLeft - w / 2) / step);
    const i = Math.max(0, Math.min(this._cards.length - 1, k));
    if (i !== this._i) this._setActive(i);
  }
  _setActive(i) {
    const n = this._videos.length, li = n ? i % n : 0;
    const changed = li !== this._li; this._i = i; this._li = li;
    this._cards.forEach((c, k) => {
      c.classList.toggle("vc-card--active", k === i);
      c.classList.toggle("vc-card--prev", k === i - 1);
      c.classList.toggle("vc-card--next", k === i + 1);
      c.classList.toggle("vc-card--far", k !== i && k !== i - 1 && k !== i + 1);
      if (n > 0) {
        const off = this._ringOffset(k % n, li, n);
        c.dataset.offset = Math.abs(off) >= 2 ? "far" : String(off);
      }
      c.querySelector(".vc-hit").tabIndex = k === this._base + li ? 0 : -1;
      if (k !== i) this._stop(c);
    });
    this.querySelectorAll(".vc-dots button").forEach((b, k) => b.setAttribute("aria-current", String(k === li)));
    this.querySelector(".vc-prev").disabled = !this._loop && i <= 0;
    this.querySelector(".vc-next").disabled = !this._loop && i >= this._cards.length - 1;
    if (changed) {
      this._live.textContent = `${this._videos[li]?.title ?? ""}, ${li + 1} of ${n}`;
      this.dispatchEvent(new CustomEvent("vc-change", { detail: { index: li, video: this._videos[li] }, bubbles: true }));
    }
    this._retainCenter();
    this._armPlayback();
  }
  // Play the centred clip only after the coverflow transform has finished. A click (unmute) plays immediately.
  _armPlayback() {
    this._playFace?.removeEventListener("transitionend", this._onCoverflowEnd);
    clearTimeout(this._autoT);
    const card = this._cards[this._i];
    const face = this._isOrbit() ? card : card?.querySelector(".vc-inner");
    this._playFace = face || null;
    if (!face || this._preview || this._player) return;
    if (this._track?.classList.contains("vc-instant") || this._reduced) { this._playFace = null; this._resume(); return; }
    face.addEventListener("transitionend", this._onCoverflowEnd);
    const wait = this._isOrbit() ? 550 : COVERFLOW_MS;
    this._autoT = setTimeout(() => this._onCoverflowEnd(), wait + 40);
  }
  _settle() { if (!this._dragging) this._track.classList.remove("vc-dragging"); this._syncNearest(); this._recenter(); }

  // Nearest physical card for a logical index, so dots and Home/End take the shortest way round.
  _phys(li) {
    const n = this._videos.length; if (!this._loop) return li;
    return Math.max(0, Math.min(this._cards.length - 1, li + n * Math.round((this._i - li) / n)));
  }
  // Invisible jump back to the middle copy once the track is at rest; the layout is identical so nothing moves.
  _recenter() {
    clearTimeout(this._recT);
    if (!this._loop || this._dragging || this._p || this._player || this._jumping) return;
    const n = this._videos.length;
    if (Math.floor(this._i / n) === this._mid) return;
    this._jumping = true;
    // Do the jump on a frame boundary with scroll-snap suspended, so snap never re-resolves mid-jump.
    requestAnimationFrame(() => {
      this._jumping = false;
      if (this._dragging || this._p || this._player) return;
      const copy = Math.floor(this._i / n);
      if (copy === this._mid) return;
      const t = this._track, cs = this._cards;
      const shift = (this._mid - copy) * (cs[n].offsetLeft - cs[0].offsetLeft);
      const target = this._i + (this._mid - copy) * n;
      const focused = this.contains(document.activeElement) && document.activeElement.classList.contains("vc-hit");
      t.style.scrollSnapType = "none";
      this._instant(() => { t.scrollTo({ left: t.scrollLeft + shift, behavior: "auto" }); this._setActive(target); });
      t.style.scrollSnapType = "";
      if (focused) cs[this._i].querySelector(".vc-hit").focus({ preventScroll: true });
    });
  }

  go(i, smooth = true) {
    if (this._isOrbit()) {
      const n = this._videos.length;
      if (!n || !this._cards.length) return;
      const li = ((i % n) + n) % n;
      const real = this._base + li;
      if (!smooth || this._reduced) this._instant(() => this._setActive(real));
      else this._setActive(real);
      return;
    }
    const k = Math.max(0, Math.min(this._cards.length - 1, i | 0));
    const t = this._track, c = this._cards[k]; if (!t || !c) return;
    const left = c.offsetLeft + c.offsetWidth / 2 - t.clientWidth / 2;
    if (smooth && !this._reduced) { t.scrollTo({ left, behavior: "smooth" }); return; }
    this._instant(() => { t.scrollTo({ left, behavior: "auto" }); this._setActive(k); });
  }
  next() { this.go(this._i + 1); }
  prev() { this.go(this._i - 1); }

  // ---------- video control ----------
  // The centered card is the only one with offset 0 and vc-card--active. Clones share the logical offset, so both checks are required.
  _isCenter(c) { return !!c && c.dataset.offset === "0" && c.classList.contains("vc-card--active"); }
  _retainCenter() {
    if (this._player) return;
    this._cards.forEach((c) => { if (this._isCenter(c)) this._load(c); else this._release(c); });
  }
  _load(c) {
    const v = c?.querySelector("video");
    if (!v) return null;
    if (!v.getAttribute("src") && v.dataset.src) {
      v.preload = "metadata";
      v.src = v.dataset.src;
      const resumeAt = this._resumeAt;
      if (resumeAt && this._isCenter(c)) {
        this._resumeAt = 0;
        v.addEventListener("loadeddata", () => { try { v.currentTime = resumeAt; } catch {} }, { once: true });
      }
    }
    return v;
  }
  _release(c) {
    const v = c?.querySelector("video");
    if (!v?.getAttribute("src")) return;
    try { v.pause(); } catch {}
    v.removeAttribute("src");
    v.load();
    v.preload = "none";
    c.classList.remove("vc-playing");
  }
  _playOnly(c) {
    this._cards.forEach((o) => { if (o !== c) { this._stop(o); this._release(o); } });
    if (!c) return;
    const v = this._load(c); if (!v) return;
    if (c !== this._unmuted) v.muted = true;
    if (!v.paused) return;
    const p = v.play(); if (p) p.catch(() => {});
  }
  _stop(c, poster = true) {
    const v = c.querySelector("video"); if (v && !v.paused) v.pause();
    if (poster && !c.classList.contains("vc-card--active")) c.classList.remove("vc-playing");
  }
  _resume() {
    if (this._preview || this._player) return;
    if (this._autoOK) this._playOnly(this._cards[this._i]);
    else this._cards.forEach((c) => this._stop(c, false));
  }
  _tick() {
    if (this._raf) return;
    const loop = () => {
      let any = false;
      this._cards.forEach((c) => {
        const v = c.querySelector("video");
        if (v && !v.paused && v.duration) { any = true; c.querySelector(".vc-prog").style.setProperty("--p", (v.currentTime / v.duration).toFixed(4)); }
      });
      this._raf = any ? requestAnimationFrame(loop) : 0;
    };
    this._raf = requestAnimationFrame(loop);
  }
  _startPreview(c) {
    if (this._preview === c || this._player || c.classList.contains("vc-placeholder")) return;
    if (this._preview) this._endPreview(true);
    this._preview = c; c.classList.add("vc-preview");
    this._playOnly(c);
    this.dispatchEvent(new CustomEvent("vc-preview", { detail: { index: +c.dataset.i }, bubbles: true }));
  }
  _endPreview(silent) {
    const c = this._preview; if (!c) return;
    this._preview = null; c.classList.remove("vc-preview");
    if (!c.classList.contains("vc-card--active") || !this._autoOK) this._stop(c);
    if (!silent) this._resume();
  }

  // ---------- pointer: hold / tap / mouse-drag ----------
  _down(e) {
    if (e.button !== 0 || this._player) return;
    if (e.target.closest(".vc-nav")) return;
    const c = e.target.closest(".vc-card");
    this._p = { id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, t: performance.now(), c, sl: this._track.scrollLeft, moved: false, held: false, vs: [] };
    if (c && e.pointerType !== "mouse") {
      this._holdT = setTimeout(() => {
        const p = this._p; if (!p || p.moved) return;
        p.held = true; this._startPreview(c);
        try { navigator.vibrate?.(8); } catch {}
      }, this.holdDelay);
    }
  }
  _move(e) {
    const p = this._p; if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!p.moved && Math.hypot(dx, dy) > 8) {
      p.moved = true; clearTimeout(this._holdT);
      if (this._isOrbit()) { p.dx = dx; return; }
      if (p.type === "mouse") {
        this._dragging = true; clearTimeout(this._hoverT); this._endPreview();
        this._track.classList.add("vc-dragging");
        try { this._track.setPointerCapture(e.pointerId); } catch {}
      }
    }
    if (this._isOrbit() && p.moved) p.dx = dx;
    if (this._dragging) {
      p.dx = dx;
      p.vs.push([performance.now(), e.clientX]); if (p.vs.length > 6) p.vs.shift();
      if (!this._dragRaf) this._dragRaf = requestAnimationFrame(() => {
        this._dragRaf = 0;
        if (this._dragging && this._p) this._track.scrollLeft = this._p.sl - this._p.dx;
      });
    }
  }
  _up(e) {
    const p = this._p; if (!p || p.id !== e.pointerId) return;
    clearTimeout(this._holdT); this._p = null;
    if (p.held) this._endPreview();
    if (p.held || p.moved) { this._eat = true; setTimeout(() => (this._eat = false), 60); }
    if (this._isOrbit() && p.moved) {
      const dir = p.dx < -48 ? 1 : p.dx > 48 ? -1 : 0;
      if (dir) this.go(this._li + dir);
      return;
    }
    if (this._dragging) {
      cancelAnimationFrame(this._dragRaf); this._dragRaf = 0;
      if (p.dx !== undefined) this._track.scrollLeft = p.sl - p.dx;
      this._dragging = false;
      const vs = p.vs, a = vs[0], b = vs[vs.length - 1];
      const vel = a && b && b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) : 0; // px/ms
      const step = this._cards[0].offsetWidth + 14;
      const target = this._track.scrollLeft - vel * 220;
      const t = this._track, mid0 = this._cards[0].offsetLeft + this._cards[0].offsetWidth / 2 - t.clientWidth / 2;
      this.go(Math.round((target - mid0) / step));
      setTimeout(() => { if (!this._dragging) t.classList.remove("vc-dragging"); }, 650);
    }
  }
  _cancel(e) {
    const p = this._p; if (!p || p.id !== e.pointerId) return;
    clearTimeout(this._holdT); this._p = null;
    if (p.held) this._endPreview();
    cancelAnimationFrame(this._dragRaf); this._dragRaf = 0;
    this._dragging = false; this._track.classList.remove("vc-dragging");
  }
  _wheel(e) {
    if (this.hasAttribute("no-wheel") || e.ctrlKey) return;
    const fine = !!mq("(pointer: fine)")?.matches;
    const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    // Touch and coarse pointers keep vertical wheel/swipe for the page.
    if (!fine && !horizontal) return;
    const delta = horizontal ? e.deltaX : e.deltaY;
    if (!delta) return;
    const dir = Math.sign(delta);
    const orbit = this._isOrbit();
    const to = (orbit ? this._li : this._i) + dir;
    const inBounds = orbit || (to >= 0 && to < this._cards.length);
    if (!inBounds && !fine) return;
    e.preventDefault();
    const now = performance.now();
    if (now < this._wheelLock || !inBounds) return;
    this._wheelLock = now + 420;
    this.go(orbit ? this._li + dir : to);
  }
  _key(e) {
    if (this._player || e.target.closest(".vc-dots")) return;
    const k = e.key; let to = null;
    if (this._isOrbit() && (k === "ArrowRight" || k === "ArrowLeft" || k === "Home" || k === "End")) {
      e.preventDefault();
      const n = this._videos.length;
      const li = k === "Home" ? 0 : k === "End" ? n - 1 : this._li + (k === "ArrowRight" ? 1 : -1);
      this.go(li);
      this._cards[this._i]?.querySelector(".vc-hit")?.focus({ preventScroll: true });
      return;
    }
    if (k === "ArrowRight") to = this._i + 1; else if (k === "ArrowLeft") to = this._i - 1;
    else if (k === "Home") to = this._phys(0); else if (k === "End") to = this._phys(this._videos.length - 1);
    if (to === null) return;
    e.preventDefault(); to = Math.max(0, Math.min(this._cards.length - 1, to));
    this.go(to);
    if (this.contains(document.activeElement)) this._cards[to].querySelector(".vc-hit").focus({ preventScroll: true });
  }

  // ---------- glass floating player ----------
  open(i, tapped) {
    const cfg = this._videos[i], card = tapped || this._cards[this._phys(i)]; if (!cfg || cfg.placeholder || !card || this._player) return;
    clearTimeout(this._hoverT); this._endPreview(true);
    if (card !== this._cards[this._i]) this.go(this._cards.indexOf(card));
    const cv = card.querySelector("video"), t0 = cv?.currentTime || 0;
    this._cards.forEach((c) => { this._stop(c, false); this._release(c); });
    const accent = getComputedStyle(this).getPropertyValue("--vc-accent").trim() || "#00baf0";
    const pipOK = !!(document.pictureInPictureEnabled && HTMLVideoElement.prototype.requestPictureInPicture);
    const el = document.createElement("div");
    el.className = "vcp"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-labelledby", `${this._id}-pt`); el.style.setProperty("--vc-accent", accent);
    el.innerHTML = `
      <div class="vcp-backdrop"></div>
      <div class="vcp-panel">
        <div class="vcp-grab" aria-hidden="true"></div>
        <div class="vcp-media">
          <video playsinline webkit-playsinline loop preload="none" poster="${esc(cfg.poster)}"></video>
          <div class="vcp-info"><h2 class="vcp-title" id="${this._id}-pt">${esc(cfg.title)}</h2>${cfg.caption ? `<p class="vcp-cap">${esc(cfg.caption)}</p>` : ""}</div>
          <button class="vcp-bigplay" type="button" tabindex="-1" aria-hidden="true"><span>${I.play}</span></button>
          <button class="vcp-close" type="button" aria-label="Close player">${I.close}</button>
        </div>
        <div class="vcp-ctrls">
          <button class="vcp-btn vcp-play" type="button" aria-label="Pause">${I.pause}</button>
          <span class="vcp-time vcp-cur">0:00</span>
          <input class="vcp-scrub" type="range" min="0" max="1000" step="1" value="0" aria-label="Seek">
          <span class="vcp-time vcp-tot">${esc(cfg.duration || "0:00")}</span>
          <button class="vcp-btn vcp-mute" type="button" aria-label="Mute">${I.vol}</button>
          ${pipOK ? `<button class="vcp-btn vcp-pip" type="button" aria-label="Picture in picture">${I.pip}</button>` : ""}
        </div>
      </div>`;
    const $ = (s) => el.querySelector(s);
    const panel = $(".vcp-panel"), media = $(".vcp-media"), v = $("video"), bd = $(".vcp-backdrop");
    v.preload = "none";
    if (t0) v.addEventListener("loadedmetadata", () => { try { v.currentTime = t0; } catch {} }, { once: true });
    v.src = cfg.src;
    const scrub = $(".vcp-scrub"), playB = $(".vcp-play"), muteB = $(".vcp-mute");
    // size: keep the video's aspect, fit the viewport (88vw on phones, up to 500px on desktop)
    const asp = (() => { const s = cfg.aspect || (cv.videoWidth ? `${cv.videoWidth}/${cv.videoHeight}` : "9/16"); const [a, b] = String(s).split("/").map(Number); return a && b ? a / b : 9 / 16; })();
    const vw = window.innerWidth, vh = window.innerHeight;
    const chrome = 10 + 12 + 50 + (mq("(pointer: coarse)")?.matches ? 12 : 0);
    const w = Math.round(Math.min(vw * 0.88, vw >= 768 ? 500 : 9999, (vh * 0.92 - chrome) * asp + 20));
    el.style.setProperty("--vcp-w", `${w}px`); el.style.setProperty("--vcp-aspect", String(asp));
    document.body.appendChild(el);
    document.documentElement.classList.add("vcp-lock");
    this._player = { el, i, card, v, returnTo: document.activeElement?.closest?.(".vc-card") ? card.querySelector(".vc-hit") : document.activeElement };

    // state + controls
    const sync = () => {
      const paused = v.paused;
      el.classList.toggle("vcp-paused", paused);
      playB.innerHTML = paused ? I.play : I.pause; playB.setAttribute("aria-label", paused ? "Play" : "Pause");
      muteB.innerHTML = v.muted ? I.mute : I.vol; muteB.setAttribute("aria-label", v.muted ? "Unmute" : "Mute");
    };
    const toggle = () => { if (v.paused) v.play().catch(() => {}); else v.pause(); };
    let scrubbing = false;
    const loop = () => {
      if (!this._player || this._player.el !== el) return;
      if (v.duration && !scrubbing) {
        const f = v.currentTime / v.duration; scrub.value = String(Math.round(f * 1000));
        scrub.style.setProperty("--p", `${(f * 100).toFixed(2)}%`); $(".vcp-cur").textContent = fmt(v.currentTime);
      }
      requestAnimationFrame(loop);
    };
    v.addEventListener("loadedmetadata", () => {
      $(".vcp-tot").textContent = fmt(v.duration);
      if (t0 > 0.05 && t0 < v.duration) v.currentTime = t0;
    });
    ["play", "pause", "volumechange"].forEach((n) => v.addEventListener(n, sync));
    playB.addEventListener("click", toggle);
    muteB.addEventListener("click", () => { v.muted = !v.muted; });
    scrub.addEventListener("input", () => {
      scrubbing = true; const f = +scrub.value / 1000; scrub.style.setProperty("--p", `${f * 100}%`);
      if (v.duration) { v.currentTime = f * v.duration; $(".vcp-cur").textContent = fmt(v.currentTime); }
    });
    scrub.addEventListener("change", () => (scrubbing = false));
    scrub.addEventListener("pointerup", () => (scrubbing = false));
    $(".vcp-close").addEventListener("click", () => this.close());
    bd.addEventListener("click", () => this.close());
    $(".vcp-pip")?.addEventListener("click", async () => {
      try {
        await v.requestPictureInPicture();
        v.addEventListener("leavepictureinpicture", () => { if (this._pip === el) { this._pip = null; el.remove(); } }, { once: true });
        this._pip = el; this.close({ keepVideo: true });
      } catch {}
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); this.close(); }
      else if (e.key === "Tab") { // focus trap
        const f = [...el.querySelectorAll("button:not([tabindex='-1']), input")]; const a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      } else if (e.target === scrub) return;
      else if (e.key === " " || e.key === "k") { if (!e.target.closest("button")) { e.preventDefault(); toggle(); } }
      else if (e.key === "m") muteB.click();
      else if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); v.currentTime = Math.max(0, v.currentTime + (e.key === "ArrowRight" ? 5 : -5)); }
    });
    // swipe down to close; tap the video to play/pause
    let d = null;
    panel.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button, input") || e.button !== 0) return;
      d = { id: e.pointerId, y: e.clientY, x: e.clientX, t: performance.now(), dy: 0 };
      try { panel.setPointerCapture(e.pointerId); } catch {}
    });
    panel.addEventListener("pointermove", (e) => {
      if (!d || d.id !== e.pointerId) return;
      d.dy = Math.max(0, e.clientY - d.y);
      if (d.dy > 4) { panel.style.transform = `translateY(${d.dy}px) scale(${1 - Math.min(d.dy, 400) / 2200})`; bd.style.opacity = String(1 - Math.min(d.dy, 360) / 480); }
    });
    const end = (e) => {
      if (!d || d.id !== e.pointerId) return;
      const { dy, t, x, y } = d; d = null;
      const vel = dy / Math.max(1, performance.now() - t);
      if (dy > 110 || (dy > 40 && vel > 0.6)) return this.close();
      if (dy < 6 && Math.hypot(e.clientX - x, e.clientY - y) < 8 && e.type === "pointerup" && e.target.closest(".vcp-media")) toggle();
      panel.animate([{ transform: panel.style.transform || "none" }, { transform: "none" }], { duration: 420, easing: SPRING });
      bd.animate([{ opacity: bd.style.opacity || 1 }, { opacity: 1 }], { duration: 200 });
      panel.style.transform = ""; bd.style.opacity = "";
    };
    panel.addEventListener("pointerup", end); panel.addEventListener("pointercancel", end);
    el.addEventListener("contextmenu", (e) => { if (e.target.closest(".vcp-media")) e.preventDefault(); });

    // play with sound (we're inside the tap's user gesture); fall back to muted if the browser refuses
    v.muted = false;
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}); sync(); });
    sync(); requestAnimationFrame(loop);

    // FLIP: grow from the tapped card into the floating glass panel
    card.classList.add("vc-hidden");
    const from = card.querySelector(".vc-inner").getBoundingClientRect();
    const pr = panel.getBoundingClientRect(), mr = media.getBoundingClientRect();
    if (this._reduced) {
      panel.animate([{ opacity: 0, transform: "scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: "ease-out" });
    } else {
      const s = from.width / mr.width;
      const tx = from.left - pr.left - s * (mr.left - pr.left), ty = from.top - pr.top - s * (mr.top - pr.top);
      panel.animate([{ transform: `translate(${tx}px, ${ty}px) scale(${s})`, borderRadius: `${24 / s}px` }, { transform: "none", borderRadius: "24px" }], { duration: 640, easing: SPRING });
      $(".vcp-ctrls").animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], { duration: 640 });
    }
    bd.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: "ease-out" });
    setTimeout(() => (this._player?.el === el) && playB.focus({ preventScroll: true }), 30);
    this.dispatchEvent(new CustomEvent("vc-open", { detail: { index: i, video: cfg }, bubbles: true }));
  }

  close(opts = {}) { this._closePlayer(false, opts); }
  _closePlayer(instant, { keepVideo } = {}) {
    const P = this._player; if (!P) return;
    this._player = null;
    const { el, card, v } = P, panel = el.querySelector(".vcp-panel"), bd = el.querySelector(".vcp-backdrop");
    this._resumeAt = v.currentTime || 0;
    document.documentElement.classList.remove("vcp-lock");
    const finish = () => {
      card.classList.remove("vc-hidden");
      if (keepVideo) { el.style.cssText += ";visibility:hidden;pointer-events:none"; } else { v.pause(); el.remove(); }
      this.dispatchEvent(new CustomEvent("vc-close", { detail: { index: P.i }, bubbles: true }));
      this._recenter();
      this._resume();
    };
    if (!instant) P.returnTo?.focus?.({ preventScroll: true });
    if (instant || keepVideo) return finish();
    const to = card.querySelector(".vc-inner").getBoundingClientRect();
    const onScreen = to.right > 0 && to.left < innerWidth && to.bottom > 0 && to.top < innerHeight;
    const cur = getComputedStyle(panel).transform;
    panel.style.transform = "";
    const pr = panel.getBoundingClientRect(), mr = el.querySelector(".vcp-media").getBoundingClientRect();
    let anim;
    if (onScreen && !this._reduced) {
      const s = to.width / mr.width;
      const tx = to.left - pr.left - s * (mr.left - pr.left), ty = to.top - pr.top - s * (mr.top - pr.top);
      el.querySelector(".vcp-ctrls").animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" });
      anim = panel.animate([{ transform: cur === "none" ? "none" : cur }, { transform: `translate(${tx}px, ${ty}px) scale(${s})` }], { duration: 360, easing: "cubic-bezier(.3,.7,.2,1)", fill: "forwards" });
    } else {
      anim = panel.animate([{ transform: cur === "none" ? "none" : cur, opacity: 1 }, { transform: "translateY(40px) scale(.94)", opacity: 0 }], { duration: 240, easing: "ease-in", fill: "forwards" });
    }
    bd.animate([{ opacity: getComputedStyle(bd).opacity }, { opacity: 0 }], { duration: 320, fill: "forwards" });
    anim.onfinish = finish;
  }
}
if (!customElements.get("video-carousel")) customElements.define("video-carousel", VideoCarousel);
export default VideoCarousel;
