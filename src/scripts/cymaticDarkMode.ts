// One-off request for the "Cymatic Ceiling" project: reaching its video
// slide or beyond — either forward past the title-card slide, or
// backward (the gallery loops) straight to the panel-module-study gif at
// the end — flips the whole site to dark mode: everything that reads
// var(--color-bg)/var(--color-fg) inverts (see the .is-dark-mode
// overrides in global.css and ProjectEntry.astro), transitioning
// smoothly rather than snapping.
//
// --color-bg while dark isn't a single fixed color — the video's walls,
// the grasshopper study's background, and the panel study's background
// are each a visibly different near-black, and matching the one actually
// on screen (rather than one flat approximation) is what "some of the
// blacks vary slightly" was about. Sampled directly from each slide's
// own image/frame.
//
// Scoped entirely to this one project's own galleries: projectGallery.ts
// dispatches a generic 'gallery:index' event on every slide change (any
// gallery, any project) that bubbles up to the containing <article>, so
// listening on just this article's subtree — rather than teaching the
// generic script about Cymatic Ceiling specifically — is what keeps that
// script project-agnostic.
//
// Desktop and mobile behave differently here (see each branch below):
// desktop is a sticky latch that only reverts once mostly scrolled away;
// mobile has no memory at all, tracking only whether the gallery is
// currently centered, since a latch reads as invasive in a continuous-
// scroll list where this project sits among many unrelated ones.

const SLUG = 'cymatic-ceiling';
// The video slide (0-indexed) — everything from here on (video, then the
// two closing gif studies) is what triggers the dark half of the deck.
const DARK_FROM_INDEX = 2;

// Per-slide background, sampled from each one's own dominant/background
// tone. Index 0 (the ceiling render) has no single flat tone to sample —
// it only shows up here at all because the latch means you can land back
// on it after dark mode has already triggered — so it falls back to a
// plain neutral dark instead of an actual sample.
const DARK_BG_BY_INDEX: Record<number, string> = {
  0: '#0a0a0a', // ceiling-render.gif — no flat background to sample; plain neutral
  1: '#000000', // sound-statement slide, once swapped to its dark/black version
  2: '#323232', // video (probes-detail.mp4) — its wall color
  3: '#000000', // grasshopper-study.gif — true black
  4: '#000000', // panel-module-study.gif
};

import { isMobile } from './isMobile';

const article = document.querySelector<HTMLElement>(`[data-slug="${SLUG}"]`);

if (article) {
  function setDark(on: boolean, index?: number) {
    document.documentElement.classList.toggle('is-dark-mode', on);
    if (on) {
      const bg = (index !== undefined && DARK_BG_BY_INDEX[index]) || DARK_BG_BY_INDEX[DARK_FROM_INDEX];
      document.documentElement.style.setProperty('--color-bg', bg);
    } else {
      document.documentElement.style.removeProperty('--color-bg');
    }
  }

  if (isMobile()) {
    // Mobile: no latch, no memory — dark mode is purely a live reflection
    // of two things re-checked on every change: is the gallery roughly
    // centered in the viewport, and is its current slide one of the dark
    // ones (see DARK_FROM_INDEX). The instant either goes false — scrolled
    // even slightly off-center, not just mostly off-screen — it reverts,
    // rather than staying dark through the rest of a long continuous
    // scroll past other, unrelated projects.
    const gallery = article.querySelector<HTMLElement>('.project__gallery');
    let currentIndex = 0;
    let centered = false;

    function reconcile() {
      setDark(centered && currentIndex >= DARK_FROM_INDEX, currentIndex);
    }

    article.addEventListener('gallery:index', (event) => {
      const index = (event as CustomEvent<{ index: number }>).detail?.index;
      if (typeof index !== 'number') return;
      currentIndex = index;
      reconcile();
    });

    if (gallery) {
      // Shrinks the observed viewport down to a thin band across its
      // vertical middle (16% tall) — "intersecting" this root then means
      // "roughly centered," not just "on screen somewhere."
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            centered = entry.isIntersecting;
            reconcile();
          }
        },
        { rootMargin: '-42% 0px -42% 0px', threshold: 0 },
      );
      observer.observe(gallery);
    }
  } else {
    // Desktop: a latch, not a per-slide toggle — once triggered, cycling
    // back to the title card or opening gif afterward keeps dark mode on
    // (the title card swaps to its black-background version instead, see
    // .cymatic-sound-- in ProjectEntry.astro, so it doesn't read as a
    // jarring white slide).
    //
    // Scrolling this project out of view turns dark mode off — visually —
    // but the fact that it had triggered is remembered (not reset), and
    // the gallery's own current slide doesn't change just because you
    // scrolled away from it. So scrolling back finds both still true and
    // restores dark mode immediately, matching whatever slide is still
    // showing, without needing to click through the gallery again. Swipe
    // off, swipe back: dark again. Swipe off again: light again, every
    // time. A real page navigation resets everything for free, since
    // nothing here persists across one.
    let triggered = false;
    let currentIndex = 0;

    article.addEventListener('gallery:index', (event) => {
      const index = (event as CustomEvent<{ index: number }>).detail?.index;
      if (typeof index !== 'number') return;
      currentIndex = index;
      if (index >= DARK_FROM_INDEX) triggered = true;
      if (triggered) setDark(true, index);
    });

    // A fairly generous intersection threshold (mostly gone/back, not
    // just no-longer-perfectly-centered) so it doesn't flicker during an
    // in-progress scroll snap that's about to settle back on it.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            if (triggered) setDark(true, currentIndex);
          } else {
            setDark(false);
          }
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(article);
  }
}
