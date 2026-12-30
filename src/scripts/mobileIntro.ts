// Mobile-only landing sequence, replacing the desktop scroll-driven hero
// (see introHero.ts, which no-ops entirely on mobile) with a fixed-
// duration one: a blank splash showing "Luke Worrell" for a beat, then a
// single animation that hands off to the header and the project list at
// once — the reverse of the header's own "LW" -> "Luke Worrell" reveal
// (see SiteHeader.astro's .site-name__reveal), collapsing back down to
// "LW" as the name travels from the splash to its real position in the
// band. See index.astro for why the splash panel and the name are two
// separate fixed elements rather than one nested inside the other.

import { isMobile } from './isMobile';

if (isMobile()) {
  const splash = document.querySelector<HTMLElement>('[data-mobile-splash]');
  const splashName = document.querySelector<HTMLElement>('[data-mobile-splash-name]');
  const header = document.querySelector<HTMLElement>('[data-site-header]');
  const realName = document.querySelector<HTMLElement>('[data-site-name]');
  const firstProjectGallery = document.querySelector<HTMLElement>('[data-project] .project__gallery');

  if (splash && splashName && header && realName) {
    const SPLASH_DURATION_MS = 1500;
    const TRAVEL_DURATION_MS = 900;
    // Same curve as the splash panel's own slide-up (see index.astro) —
    // a gentle ease-out, not the more mechanical default "ease", so the
    // whole handoff reads as one coordinated motion.
    const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

    // Freeze the splash text's own starting position as explicit pixels
    // (it's positioned declaratively in CSS — top: 75%; left: 50% — so
    // the markup/stylesheet reads clearly on their own) so the handoff
    // below is a clean, direct interpolation instead of trying to
    // transition between a percentage-based start and a pixel-based end
    // value. getBoundingClientRect() already reflects the CSS
    // transform: translateY(-50%) that positions it, so this capture
    // alone doesn't move anything.
    const startRect = splashName.getBoundingClientRect();
    splashName.style.margin = '0';
    splashName.style.left = `${startRect.left}px`;
    splashName.style.top = `${startRect.top}px`;
    splashName.style.transform = 'none';

    const restSpans = Array.from(splashName.querySelectorAll<HTMLElement>('.mobile-splash__rest'));

    setTimeout(() => {
      // Same reasoning as startRect above, for the same reason:
      // .is-collapsed (below) transitions each span's width down to 0 in
      // CSS, but its stylesheet default has no width of its own to
      // transition from other than "however wide its text naturally
      // renders" — an unmeasured CSS max-width large enough to never clip
      // normal content (an earlier approach here) is necessarily much
      // bigger than that, so the transition spends its first third or so
      // animating through a range that's still wider than the actual text
      // and therefore invisible, then does the whole real shrink in the
      // remainder — reading as a stall followed by a sudden collapse
      // instead of one smooth motion. Freezing the true rendered width as
      // an explicit pixel value up front gives the transition a real
      // start point to animate from, so it shrinks smoothly for its
      // entire duration.
      //
      // Measured here — right as the collapse begins, not back when the
      // splash first appeared — rather than frozen immediately on load:
      // on a cold cache, the custom heading font (IBM Plex Mono 700,
      // loaded via @fontsource — see global.css) can still be loading at
      // that earlier point, so an immediate measurement can capture the
      // fallback font's (narrower) rendering of "uke "/"orrell" instead.
      // Freezing that narrower width, then having the real font swap in
      // moments later, clips the frozen-too-narrow box's overflow — the
      // second "l" (and sometimes more) of "Worrell" reads as cut off.
      // By SPLASH_DURATION_MS (1.5s) in, the font has always long since
      // finished loading, so measuring this late is immune to that race
      // entirely rather than trying to detect/await the font explicitly.
      restSpans.forEach((span) => {
        span.style.width = `${span.getBoundingClientRect().width}px`;
      });

      const endRect = realName.getBoundingClientRect();
      const endStyle = getComputedStyle(realName);

      splashName.style.transition = `left ${TRAVEL_DURATION_MS}ms ${EASE}, top ${TRAVEL_DURATION_MS}ms ${EASE}, font-size ${TRAVEL_DURATION_MS}ms ${EASE}`;
      splashName.style.left = `${endRect.left}px`;
      splashName.style.top = `${endRect.top}px`;
      splashName.style.fontSize = endStyle.fontSize;
      splashName.classList.add('is-collapsed');
      // An inline width set above (to fix the pacing issue, see its own
      // comment) permanently outranks the stylesheet's .is-collapsed
      // { width: 0 } — inline styles always win over a class selector, no
      // matter how the class is toggled — so the collapse target has to
      // be set inline too, the same way left/top/font-size are above.
      restSpans.forEach((span) => {
        span.style.width = '0px';
      });

      splash.classList.add('is-leaving');
      firstProjectGallery?.classList.remove('is-locked');
    }, SPLASH_DURATION_MS);

    // The band and nav fade in right as the name actually lands in the
    // corner — not the instant it starts traveling there — so the
    // reveal reads as one continuous "arrival," not two animations that
    // happen to overlap. See SiteHeader.astro's own .is-revealed
    // transition for the fade itself.
    setTimeout(
      () => {
        header.classList.add('is-revealed');
      },
      SPLASH_DURATION_MS + TRAVEL_DURATION_MS,
    );

    // A fixed timeout rather than waiting on 'transitionend' — every
    // property above shares the same TRAVEL_DURATION_MS and easing, so
    // they finish together; no real event to gain by waiting for one.
    setTimeout(
      () => {
        splash.style.display = 'none';
        splashName.style.display = 'none';
      },
      SPLASH_DURATION_MS + TRAVEL_DURATION_MS,
    );

    // Once already on the homepage, clicking "LW" just scrolls back to
    // the top of the project list — the splash/landing sequence above is
    // only for a genuine fresh load (a real refresh, or first arriving
    // here), not something replayed every time the name is tapped.
    realName.addEventListener('click', (event) => {
      event.preventDefault();
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }
}
