// Five independent behaviors, all scoped to the work feed:
//  1. Each `[data-gallery]` tracks its own current image. On desktop,
//     clicking the right half advances, the left half goes back; a
//     gallery marked `data-loop` wraps at the ends instead of stopping.
//     On mobile, a project's inline gallery becomes a real native
//     horizontal-scroll carousel instead (see its own CSS in
//     ProjectEntry.astro) — frictionless touch scrolling drives it
//     directly, with no scroll-snap: it glides exactly as far as the
//     user drags and stops wherever they let go. A 'scroll' listener
//     here just keeps setIndex's side effects (video, the gallery:index
//     event) in sync with wherever the user roughly settles.
//  2. Clicking a project's title (or, on mobile, tapping its image too)
//     opens its fullscreen slideshow dialog on desktop; on mobile it
//     instead centers that project in the viewport — see centerProject
//     below — rather than opening anything, since the inline gallery
//     itself is already the full interactive experience there.
//  3. Any <video> in a slide plays (with sound — this only works because
//     it's called synchronously from a click handler, inside the
//     user-gesture window browsers require for unmuted autoplay) when its
//     frame becomes active, and stops (paused, rewound) the moment it
//     doesn't. Generic — works for any project's video slide, not
//     special-cased to Cymatic Ceiling's.
//  4. That same video also stops if you leave it *without* changing
//     slides — scrolling the inline gallery out of view, or closing the
//     fullscreen dialog (clicking off, or Escape). Advancing to a
//     different slide already stops it via #3; this covers the two ways
//     of leaving that don't go through setIndex at all.
//  5. On mobile the fullscreen slideshow itself is never opened (see #2),
//     so its own tap-zone handling is moot there — left exactly as it is
//     for desktop, where clicking its zones still works normally.

import { isMobile } from './isMobile';
import { startWipeLoop, stopWipe } from './wipe';

function isMobileCarousel(gallery: Element): boolean {
  return isMobile() && gallery.closest('[data-slideshow]') === null;
}

// Scrolls the page so this gallery's project sits vertically centered in
// the viewport — the mobile "tap to focus" affordance (see #2 above),
// standing in for desktop's fullscreen dialog now that the inline
// gallery itself already handles browsing that project's images.
function centerProject(gallery: Element) {
  const article = gallery.closest<HTMLElement>('[data-project]');
  if (!article) return;
  const rect = article.getBoundingClientRect();
  const targetY = window.scrollY + rect.top + rect.height / 2 - window.innerHeight / 2;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: Math.max(0, targetY), behavior: reduceMotion ? 'auto' : 'smooth' });
}

function pauseVideos(scope: ParentNode) {
  scope.querySelectorAll<HTMLVideoElement>('video').forEach((video) => {
    video.pause();
    video.currentTime = 0;
  });
}

// Infinite-loop `alternate` slide (see content.config.ts, ProjectEntry.astro):
// crossfades between its two layers every alternateMs while active, no
// click needed. Tracked in a WeakMap (not a data attribute) since the
// running state is a live timer handle, not something serializable onto
// the element itself.
const alternateTimers = new WeakMap<Element, ReturnType<typeof setInterval>>();

function stopAlternates(scope: ParentNode) {
  scope.querySelectorAll<HTMLElement>('[data-alternate]').forEach((alt) => {
    const timer = alternateTimers.get(alt);
    if (timer !== undefined) {
      clearInterval(timer);
      alternateTimers.delete(alt);
    }
    const layers = Array.from(alt.querySelectorAll<HTMLElement>('.alternate__layer'));
    layers.forEach((layer, i) => layer.classList.toggle('is-alternate-active', i === 0));
  });
}

function startAlternate(frame: ParentNode) {
  const alt = frame.querySelector<HTMLElement>('[data-alternate]');
  if (!alt || alternateTimers.has(alt)) return;
  const ms = Number(alt.dataset.alternateMs) || 2500;
  const layers = Array.from(alt.querySelectorAll<HTMLElement>('.alternate__layer'));
  let i = 0;
  const timer = setInterval(() => {
    i = (i + 1) % layers.length;
    layers.forEach((layer, idx) => layer.classList.toggle('is-alternate-active', idx === i));
  }, ms);
  alternateTimers.set(alt, timer);
}

function setIndex(gallery: Element, index: number, loop: boolean) {
  const frames = Array.from(gallery.querySelectorAll<HTMLElement>('.gallery__frame'));
  frames.forEach((frame, i) => {
    const active = i === index;
    frame.classList.toggle('is-active', active);
    const video = frame.querySelector('video');
    if (video) {
      if (active) {
        video.currentTime = 0;
        video.play().catch(() => {});
      } else {
        pauseVideos(frame);
      }
    }
    if (frame.querySelector('[data-wipe]')) {
      if (active) startWipeLoop(frame);
      else stopWipe(frame);
    }
    if (frame.querySelector('[data-alternate]')) {
      if (active) startAlternate(frame);
      else stopAlternates(frame);
    }
  });

  const prev = gallery.querySelector<HTMLButtonElement>('[data-gallery-prev]');
  const next = gallery.querySelector<HTMLButtonElement>('[data-gallery-next]');
  if (prev) prev.disabled = !loop && index === 0;
  if (next) next.disabled = !loop && index === frames.length - 1;

  // Scoped listeners (see cymaticDarkMode.ts) pick this up via bubbling
  // from whichever gallery changed — the event itself stays generic
  // rather than knowing about any one project's behavior.
  gallery.dispatchEvent(new CustomEvent('gallery:index', { detail: { index }, bubbles: true }));
}

document.querySelectorAll<HTMLElement>('[data-gallery]').forEach((gallery) => {
  const carousel = isMobileCarousel(gallery);
  const loop = gallery.hasAttribute('data-loop') && !carousel;
  const frameCount = gallery.querySelectorAll('.gallery__frame').length;
  const activeIndex = Array.from(gallery.querySelectorAll('.gallery__frame')).findIndex((f) =>
    f.classList.contains('is-active'),
  );
  let current = activeIndex === -1 ? 0 : activeIndex;
  setIndex(gallery, current, loop);

  if (carousel) {
    // Each step is a full frame width plus the gap between frames (see
    // this gallery's own CSS) — without adding the gap, this drifts more
    // out of sync with the real slide boundaries the further you are
    // into a gallery, since every gap before the current position adds
    // up.
    const gap = parseFloat(getComputedStyle(gallery).columnGap) || 0;

    // Debounced rather than reacting to every scroll event — only where
    // it actually comes to rest (there's no scroll-snap forcing it to a
    // frame boundary — see this gallery's own CSS — so "rest" just means
    // no scroll events for a beat) counts as a real position to sync to.
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    gallery.addEventListener(
      'scroll',
      () => {
        clearTimeout(settleTimer);
        settleTimer = setTimeout(() => {
          const step = gallery.clientWidth + gap || 1;
          const settled = Math.min(frameCount - 1, Math.max(0, Math.round(gallery.scrollLeft / step)));
          if (settled !== current) setIndex(gallery, (current = settled), loop);
        }, 100);
      },
      { passive: true },
    );

    // A tap anywhere on the image (frames have pointer-events: none —
    // see ProjectEntry.astro — so a real tap's target resolves to the
    // gallery itself) centers this project, same as tapping its title —
    // see #2 above. Guarded to real taps landing directly on the
    // gallery, not any other bubbled click.
    gallery.addEventListener('click', (event) => {
      if (event.target !== gallery) return;
      centerProject(gallery);
    });
  } else {
    const prevZone = gallery.querySelector<HTMLButtonElement>('[data-gallery-prev]');
    const nextZone = gallery.querySelector<HTMLButtonElement>('[data-gallery-next]');

    prevZone?.addEventListener('click', () => {
      if (current > 0) {
        setIndex(gallery, (current -= 1), loop);
      } else if (loop) {
        setIndex(gallery, (current = frameCount - 1), loop);
      }
    });

    nextZone?.addEventListener('click', () => {
      if (current < frameCount - 1) {
        setIndex(gallery, (current += 1), loop);
      } else if (loop) {
        setIndex(gallery, (current = 0), loop);
      }
    });
  }

  // Lets outside code (see introHero.ts) jump this gallery straight to a
  // specific slide — e.g. carrying over whichever image the homepage
  // hero was showing when it handed off to Project 1's real gallery —
  // without reaching into `current`, which is private to this closure.
  gallery.addEventListener('gallery:set-index', (event) => {
    const requested = (event as CustomEvent<{ index: number }>).detail.index;
    if (requested < 0 || requested >= frameCount) return;
    current = requested;
    if (carousel) {
      const gap = parseFloat(getComputedStyle(gallery).columnGap) || 0;
      gallery.scrollTo({ left: requested * (gallery.clientWidth + gap), behavior: 'auto' });
    }
    setIndex(gallery, current, loop);
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-open-slideshow]').forEach((button) => {
  const dialog = document.getElementById(button.dataset.openSlideshow ?? '');
  const inlineGallery = button.closest('[data-project]')?.querySelector<HTMLElement>('.project__gallery[data-gallery]');

  button.addEventListener('click', () => {
    if (isMobile()) {
      if (inlineGallery) centerProject(inlineGallery);
    } else if (dialog instanceof HTMLDialogElement) {
      dialog.showModal();
    }
  });
});

// Same "click anywhere outside the photo to exit" behavior as the frames
// lightbox — only a click landing directly on the dialog (the margin, not
// the gallery viewer or its zones) closes it.
document.querySelectorAll<HTMLDialogElement>('[data-slideshow]').forEach((dialog) => {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  // 'close' fires for both a click-off (.close() above) and Escape (the
  // dialog's own native handling) — one listener covers both. Stopping an
  // alternate loop here too, same reasoning as the video: closing the
  // dialog doesn't go through setIndex, so without this it would keep
  // ticking in the background forever.
  if (dialog.querySelector('video') || dialog.querySelector('[data-alternate]')) {
    dialog.addEventListener('close', () => {
      pauseVideos(dialog);
      stopAlternates(dialog);
    });
  }
});

// Stops a playing video or running alternate loop if its gallery scrolls
// out of view without ever changing slides — e.g. scrolling past the
// project entirely while its video/alternate slide is still the active
// one.
document.querySelectorAll<HTMLElement>('[data-gallery]').forEach((gallery) => {
  if (!gallery.querySelector('video') && !gallery.querySelector('[data-alternate]')) return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) {
          pauseVideos(gallery);
          stopAlternates(gallery);
        }
      }
    },
    { threshold: 0.1 },
  );
  observer.observe(gallery);
});
