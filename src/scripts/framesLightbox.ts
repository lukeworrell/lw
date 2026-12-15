// One shared lightbox for all photos, rather than one dialog per photo —
// keeps the DOM small and means each large (1800px) variant is only
// ever requested the moment its thumbnail (or a next/prev navigation)
// reveals it: the button just carries the precomputed URLs as data
// attributes until then, nothing is fetched upfront.
//
// Photos are addressed by their position in document order — every
// [data-photo] button on the page, spanning every category — so moving
// through with next/prev continues through the whole page, not just the
// category you opened it from.
//
// Desktop uses a single-image viewer with click zones (openAt below),
// unchanged. Mobile uses a completely separate element (see
// .lightbox__track in frames.astro, hidden on desktop) — a real native
// horizontal scroll-snap carousel for a frictionless swipe, holding only
// 3 slides (prev/current/next) at a time rather than all 60+ photos:
// syncMobileTrack re-populates them and silently re-centers on the
// middle one every time the current photo changes, so a swipe always has
// a neighbor already scrolled-into-place to land on in either direction.

const dialog = document.querySelector<HTMLDialogElement>('[data-lightbox]');
const viewer = document.querySelector<HTMLElement>('[data-lightbox-viewer]');
const img = document.querySelector<HTMLImageElement>('[data-lightbox-img]');
const webpSource = document.querySelector<HTMLSourceElement>('[data-lightbox-webp]');
const caption = document.querySelector<HTMLElement>('[data-lightbox-caption]');
const prevZone = document.querySelector<HTMLButtonElement>('[data-lightbox-prev]');
const nextZone = document.querySelector<HTMLButtonElement>('[data-lightbox-next]');

const track = document.querySelector<HTMLElement>('[data-lightbox-track]');
const slidePrev = document.querySelector<HTMLElement>('[data-lightbox-slide="prev"]');
const slideCurrent = document.querySelector<HTMLElement>('[data-lightbox-slide="current"]');
const slideNext = document.querySelector<HTMLElement>('[data-lightbox-slide="next"]');

const photos = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-photo]'));

import { isMobile } from './isMobile';

let currentIndex = -1;

// Warms the browser's HTTP cache for a photo's full-res pair ahead of
// time, so by the moment it's actually shown (a click, or landing on it
// via next/prev) the <img>/<source> swap below is a cache hit instead of
// a fresh network fetch — that round-trip for an untouched 1800px image
// was the whole reason opening or advancing the lightbox felt slow.
// Plain Image() objects, never attached to the DOM: nothing to clean up,
// and assigning .src is enough to start (and cache) the fetch. Guarded
// by index so each photo is only ever requested once no matter how many
// times it's hovered/focused/passed over navigating.
const preloaded = new Set<number>();
function preload(index: number) {
  if (preloaded.has(index)) return;
  const button = photos[index];
  if (!button) return;
  preloaded.add(index);
  const webp = button.dataset.fullWebp;
  const jpg = button.dataset.fullJpg;
  if (webp) new Image().src = webp;
  if (jpg) new Image().src = jpg;
}

photos.forEach((button, index) => {
  // mouseenter/focus: a head start from hovering/tabbing to a thumbnail
  // before the click that actually opens it. pointerdown: the same head
  // start on touch, where there's no hover — fires right before the
  // click event that calls openAt below.
  button.addEventListener('mouseenter', () => preload(index));
  button.addEventListener('focus', () => preload(index));
  button.addEventListener('pointerdown', () => preload(index));
});

function populateSlide(slide: HTMLElement | null, index: number) {
  if (!slide) return;
  const source = slide.querySelector<HTMLSourceElement>('[data-slide-webp]');
  const image = slide.querySelector<HTMLImageElement>('[data-slide-img]');
  const button = photos[index];

  // No photo at this position — the very start or end of the whole set.
  // The slide stays in the row (so the track's scrollable width, and
  // therefore its snap points, don't shift) but shows nothing.
  slide.style.visibility = button ? 'visible' : 'hidden';
  if (!source || !image || !button) return;

  source.srcset = button.dataset.fullWebp ?? '';
  image.src = button.dataset.fullJpg ?? '';
  image.alt = button.dataset.alt ?? '';
}

function syncMobileTrack(index: number) {
  if (!track) return;
  populateSlide(slidePrev, index - 1);
  populateSlide(slideCurrent, index);
  populateSlide(slideNext, index + 1);
  track.style.setProperty('--ratio', photos[index]?.dataset.ratio ?? '1');
  // Re-centers on the "current" slide with no animation — this runs both
  // right after opening and right after a swipe has already landed the
  // user on a neighbor, so there's nothing to animate away from either
  // time, just a silent reset back to the middle.
  track.scrollTo({ left: track.clientWidth, behavior: 'auto' });
}

if (dialog && viewer && img && webpSource && caption && prevZone && nextZone) {
  const openAt = (index: number) => {
    const button = photos[index];
    if (!button) return;
    currentIndex = index;

    webpSource.srcset = button.dataset.fullWebp ?? '';
    img.src = button.dataset.fullJpg ?? '';
    img.alt = button.dataset.alt ?? '';
    viewer.style.setProperty('--ratio', button.dataset.ratio ?? '1');
    caption.textContent = button.dataset.label ?? '';

    prevZone.disabled = index === 0;
    nextZone.disabled = index === photos.length - 1;

    if (!dialog.open) dialog.showModal();
    if (isMobile()) syncMobileTrack(index);

    // Warms the next click/swipe in either direction — by the time
    // you've looked at this one long enough to decide to move on, its
    // neighbor is usually already cached.
    preload(index - 1);
    preload(index + 1);
  };

  photos.forEach((button, index) => {
    button.addEventListener('click', () => openAt(index));
  });

  prevZone.addEventListener('click', () => {
    if (currentIndex > 0) openAt(currentIndex - 1);
  });

  nextZone.addEventListener('click', () => {
    if (currentIndex < photos.length - 1) openAt(currentIndex + 1);
  });

  // Only a click that lands directly on the dialog itself — the film
  // outside the photo, since the zones/track above cover the photo
  // entirely — closes it. Escape closes it too, natively, since this is
  // a real <dialog> opened with showModal().
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  if (track) {
    // Debounced rather than reacting to every scroll event — only where
    // it actually settles (after a swipe's momentum finishes, or the
    // instant re-center in syncMobileTrack) should count as a real move.
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    track.addEventListener(
      'scroll',
      () => {
        clearTimeout(settleTimer);
        settleTimer = setTimeout(() => {
          const width = track.clientWidth || 1;
          const settled = Math.round(track.scrollLeft / width); // 0 = prev, 1 = current, 2 = next
          const requested = currentIndex + (settled - 1);
          const clamped = Math.min(photos.length - 1, Math.max(0, requested));
          currentIndex = clamped;
          caption.textContent = photos[clamped]?.dataset.label ?? '';
          prevZone.disabled = clamped === 0;
          nextZone.disabled = clamped === photos.length - 1;
          syncMobileTrack(clamped);
        }, 100);
      },
      { passive: true },
    );
  }
}
