// <season-transition> — a reusable custom element: two pixel-aligned
// images (before/after) stacked in one box, the "after" image revealed
// left-to-right through a wide, soft-edged CSS mask (never a hard clip),
// with an optional falling-snow canvas and a small caption bar whose
// label can grow a second, fading-in suffix once the reveal starts.
//
// Props (HTML attributes):
//   before-src, after-src   image URLs — same pixel dimensions, no pan/zoom
//   label                   caption text shown from the start, e.g. "Street approach"
//   after-label             appended (italic) once the reveal starts, e.g. "Winter"
//   delay                   ms to hold on "before" once visible, before wiping (default 2300)
//   duration                ms the wipe itself takes (default 4500, eased)
//   feather                 0–1, how wide the soft edge is as a fraction of the
//                           image's own width (default 0.65 — a very wide, gradual blend)
//   snow                    "off" disables the snow canvas entirely (default on)
//   trigger                 "view" (default, IntersectionObserver), "load"
//                           (autoplay immediately), "hover" (forward on
//                           mouseenter, back on mouseleave), or "click" (toggle)
//
// Methods: playForward(), playBackward(), toggle().
//
// prefers-reduced-motion: the wipe becomes an instant swap (no delay, no
// eased transition) and the snow canvas never runs at all.

const TEMPLATE = `
<style>
  :host {
    display: block;
  }

  .container {
    position: relative;
    width: 100%;
    overflow: hidden;
    background: #000;
    line-height: 0;
  }

  /* Normal-flow "before" image drives the container's own height off its
     real aspect ratio — nothing here guesses or hardcodes it. */
  .before {
    display: block;
    width: 100%;
    height: auto;
  }

  .after {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    mask-repeat: no-repeat;
    -webkit-mask-repeat: no-repeat;
    /* 3x the element's own width — only a third of this gradient is ever
       "in view" at once, which is what lets sliding its position act as
       a sweeping soft-edged wipe rather than just resizing a hard edge. */
    mask-size: 300% 100%;
    -webkit-mask-size: 300% 100%;
    transition: mask-position var(--st-duration, 0ms) var(--st-ease, linear), -webkit-mask-position var(--st-duration, 0ms) var(--st-ease, linear);
  }

  canvas.snow {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    opacity: 0;
    transition: opacity 1000ms linear;
  }

  canvas.snow.is-visible {
    opacity: 1;
  }

  .caption {
    position: absolute;
    left: 0;
    bottom: 0;
    background: rgba(255, 255, 255, 0.85);
    padding: 0.5em 0.9em;
    font-family: 'IBM Plex Mono', ui-monospace, 'Courier New', monospace;
    text-transform: uppercase;
    letter-spacing: 0.14em;
    font-size: 0.7rem;
    color: #111;
    max-width: 100%;
  }

  .caption .suffix {
    opacity: 0;
    font-style: italic;
    transition: opacity 1000ms linear;
  }

  .caption .suffix.is-visible {
    opacity: 1;
  }

  @media (prefers-reduced-motion: reduce) {
    .after,
    .caption .suffix {
      transition: none !important;
    }
  }
</style>
<div class="container" part="container">
  <img class="before" part="before" alt="" />
  <img class="after" part="after" alt="" />
  <canvas class="snow" part="snow"></canvas>
  <div class="caption" part="caption"><span class="label"></span><span class="suffix"></span></div>
</div>
`;

class SeasonTransitionElement extends HTMLElement {
  static get observedAttributes() {
    return ['before-src', 'after-src', 'label', 'after-label', 'delay', 'duration', 'feather', 'snow'];
  }

  constructor() {
    super();
    this._root = this.attachShadow({ mode: 'open' });
    this._root.innerHTML = TEMPLATE;
    this._beforeImg = this._root.querySelector('.before');
    this._afterImg = this._root.querySelector('.after');
    this._canvas = this._root.querySelector('canvas.snow');
    this._captionLabel = this._root.querySelector('.label');
    this._captionSuffix = this._root.querySelector('.suffix');
    this._container = this._root.querySelector('.container');
    this._state = 'before';
    this._triggered = false;
    this._snowFlakes = [];
    this._rafId = null;
    this._snowTime = 0;
  }

  connectedCallback() {
    this._reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this._applyProps();
    this._applyMaskGeometry();
    this._setMaskPosition(100, false); // start fully on "before"

    const trigger = this.getAttribute('trigger') || 'view';
    if (trigger === 'view') {
      this._observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting && !this._triggered) {
              this._triggered = true;
              this._scheduleStart();
              this._observer.disconnect();
            }
          }
        },
        { threshold: 0.3 },
      );
      this._observer.observe(this);
    } else if (trigger === 'load') {
      this._triggered = true;
      this._scheduleStart();
    } else if (trigger === 'hover') {
      this.addEventListener('mouseenter', () => this.playForward());
      this.addEventListener('mouseleave', () => this.playBackward());
    } else if (trigger === 'click') {
      this.addEventListener('click', () => this.toggle());
    }

    if (!this._reducedMotion && this._snowEnabled) {
      this._initSnow();
      this._onResize = () => this._resizeCanvas();
      window.addEventListener('resize', this._onResize);
    }
  }

  disconnectedCallback() {
    this._observer?.disconnect();
    if (this._rafId) cancelAnimationFrame(this._rafId);
    if (this._onResize) window.removeEventListener('resize', this._onResize);
  }

  attributeChangedCallback() {
    if (!this._afterImg) return; // not connected yet
    this._applyProps();
    this._applyMaskGeometry();
  }

  _applyProps() {
    this._beforeImg.src = this.getAttribute('before-src') || '';
    this._afterImg.src = this.getAttribute('after-src') || '';
    this._captionLabel.textContent = this.getAttribute('label') || '';
    this._afterLabelText = this.getAttribute('after-label') || '';
    this._delay = Number(this.getAttribute('delay')) || 2300;
    this._duration = Number(this.getAttribute('duration')) || 4500;
    this._feather = this.getAttribute('feather') != null ? Number(this.getAttribute('feather')) : 0.65;
    this._snowEnabled = this.getAttribute('snow') !== 'off';
    this._afterImg.style.setProperty('--st-duration', `${this._reducedMotion ? 0 : this._duration}ms`);
    this._afterImg.style.setProperty('--st-ease', 'ease-in-out');
  }

  // The gradient's own opaque/soft/transparent stops, expressed as
  // percentages of the 300%-wide mask image — see the file-level comment
  // for why sliding this (not redrawing it) is what animates the wipe.
  _applyMaskGeometry() {
    const halfBandPct = (Math.max(0, this._feather) * 100) / 6;
    const start = Math.max(0, 50 - halfBandPct);
    const end = Math.min(100, 50 + halfBandPct);
    const gradient = `linear-gradient(to right, black 0%, black ${start}%, transparent ${end}%, transparent 100%)`;
    this._afterImg.style.maskImage = gradient;
    this._afterImg.style.webkitMaskImage = gradient;
  }

  // pct: 0 = "after" fully revealed, 100 = fully hidden (showing "before").
  _setMaskPosition(pct, animate) {
    if (!animate) {
      const prev = this._afterImg.style.transition;
      this._afterImg.style.transition = 'none';
      this._afterImg.style.maskPosition = `${pct}% 0`;
      this._afterImg.style.webkitMaskPosition = `${pct}% 0`;
      void this._afterImg.offsetWidth; // force the no-transition frame to actually paint
      this._afterImg.style.transition = prev;
    } else {
      this._afterImg.style.maskPosition = `${pct}% 0`;
      this._afterImg.style.webkitMaskPosition = `${pct}% 0`;
    }
  }

  _scheduleStart() {
    if (this._reducedMotion) {
      this.playForward();
      return;
    }
    this._delayTimer = setTimeout(() => this.playForward(), this._delay);
  }

  playForward() {
    this._state = 'after';
    this._setMaskPosition(0, true);
    this._updateCaption(true);
    this._fadeSnow(true);
  }

  playBackward() {
    this._state = 'before';
    this._setMaskPosition(100, true);
    this._updateCaption(false);
    this._fadeSnow(false);
  }

  toggle() {
    if (this._state === 'before') this.playForward();
    else this.playBackward();
  }

  _updateCaption(toAfter) {
    if (!this._afterLabelText) return;
    if (toAfter) {
      this._captionSuffix.textContent = ` (${this._afterLabelText})`;
      if (this._reducedMotion) {
        this._captionSuffix.classList.add('is-visible');
      } else {
        requestAnimationFrame(() => this._captionSuffix.classList.add('is-visible'));
      }
    } else {
      this._captionSuffix.classList.remove('is-visible');
    }
  }

  _fadeSnow(on) {
    if (!this._snowEnabled || this._reducedMotion) return;
    this._canvas.classList.toggle('is-visible', on);
  }

  _initSnow() {
    this._resizeCanvas();
    const count = 120;
    const flakes = [];
    for (let i = 0; i < count; i++) {
      const big = Math.random() < 0.12; // a few larger, blurred "bokeh" flakes
      flakes.push({
        x: Math.random(),
        y: Math.random(),
        r: big ? 3 + Math.random() * 2 : 1 + Math.random() * 3,
        o: 0.4 + Math.random() * 0.5,
        speed: 0.02 + Math.random() * 0.035,
        swayAmp: 0.01 + Math.random() * 0.02,
        swayFreq: 0.3 + Math.random() * 0.6,
        swayPhase: Math.random() * Math.PI * 2,
        blur: big,
      });
    }
    this._snowFlakes = flakes;
    let lastTs = performance.now();
    const loop = (ts) => {
      const dt = Math.min(64, ts - lastTs) / 1000;
      lastTs = ts;
      this._stepSnow(dt);
      this._rafId = requestAnimationFrame(loop);
    };
    this._rafId = requestAnimationFrame(loop);
  }

  _resizeCanvas() {
    const rect = this._container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this._canvas.width = Math.max(1, Math.round(rect.width * dpr));
    this._canvas.height = Math.max(1, Math.round(rect.height * dpr));
    this._ctx = this._canvas.getContext('2d');
    this._ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._w = rect.width;
    this._h = rect.height;
  }

  _stepSnow(dt) {
    const ctx = this._ctx;
    if (!ctx || !this._w || !this._h) return;
    ctx.clearRect(0, 0, this._w, this._h);
    this._snowTime += dt;
    for (const f of this._snowFlakes) {
      f.y += f.speed * dt;
      if (f.y > 1.05) {
        f.y = -0.05;
        f.x = Math.random();
      }
      const sway = Math.sin(this._snowTime * f.swayFreq + f.swayPhase) * f.swayAmp;
      const px = (f.x + sway) * this._w;
      const py = f.y * this._h;
      ctx.save();
      ctx.globalAlpha = f.o;
      if (f.blur) ctx.filter = 'blur(2px)';
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, f.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

customElements.define('season-transition', SeasonTransitionElement);
