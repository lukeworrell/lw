// Drives the `wipe` composite slide's spring/winter cycle (see
// content.config.ts, ProjectEntry.astro's .wipe/.wipe__layer CSS, which
// owns the actual animation as @keyframes) — a soft, wide-feathered mask
// wipe between two images, holding a few seconds on each end rather than
// an abrupt hard edge sweeping across. This file just starts/stops the
// right animation class; the timing itself lives entirely in CSS so the
// real gallery and the homepage hero can't drift out of sync with it.
//
// Two variants, same visual language, different endings:
//  - The real gallery (startWipeLoop) loops forever while the slide
//    stays active: spring -> winter -> spring -> ... (.is-cycling).
//  - The homepage hero (startWipeOnce) plays through to winter exactly
//    once and holds there (.is-cycling-once) — introHero.ts listens for
//    this animation's 'animationend' to know when to advance to the next
//    hero slide, rather than looping back to spring itself.

function getWipe(frame: ParentNode): HTMLElement | null {
  return frame.querySelector<HTMLElement>('[data-wipe]');
}

function getToLayer(wipe: HTMLElement): HTMLElement | null {
  return wipe.querySelector<HTMLElement>('.wipe__layer--to');
}

// Clears any inline mask-position stopWipe() froze in place (see there),
// so the next start genuinely begins from the CSS default (spring,
// fully hidden) instead of resuming wherever it last got frozen.
function clearFreeze(wipe: HTMLElement) {
  const to = getToLayer(wipe);
  if (!to) return;
  to.style.maskPosition = '';
  to.style.webkitMaskPosition = '';
}

export function startWipeLoop(frame: ParentNode) {
  const wipe = getWipe(frame);
  if (!wipe) return;
  clearFreeze(wipe);
  wipe.classList.remove('is-cycling', 'is-cycling-once');
  // Force the removal above to actually apply before re-adding the
  // class, so re-activating an already-cycling slide restarts the
  // animation from spring instead of the browser treating "remove then
  // immediately re-add the same class" as a no-op.
  void wipe.offsetWidth;
  wipe.classList.add('is-cycling');
}

export function startWipeOnce(frame: ParentNode) {
  const wipe = getWipe(frame);
  if (!wipe) return;
  clearFreeze(wipe);
  wipe.classList.remove('is-cycling', 'is-cycling-once');
  void wipe.offsetWidth;
  wipe.classList.add('is-cycling-once');
}

export function stopWipe(frame: ParentNode) {
  const wipe = getWipe(frame);
  if (!wipe) return;
  const to = getToLayer(wipe);
  if (to) {
    // Freeze wherever the wipe currently was *before* dropping the
    // animation class — without this, removing .is-cycling/-once snaps
    // the "to" layer straight back to the plain CSS rule's default
    // (spring, fully hidden), which briefly flashed spring right as a
    // just-finished winter frame fades out (its opacity transition is
    // what's actually supposed to hide it, not this reset).
    const cs = getComputedStyle(to);
    to.style.maskPosition = cs.maskPosition;
    to.style.webkitMaskPosition = cs.webkitMaskPosition || cs.maskPosition;
  }
  wipe.classList.remove('is-cycling', 'is-cycling-once');
}

// Null when this frame isn't a wipe slide at all — lets introHero.ts
// tell "not a wipe" apart from "a wipe slide, but I don't have its
// element yet," and attach its 'animationend' listener directly to the
// right element rather than re-querying for it.
export function getWipeElement(frame: ParentNode): HTMLElement | null {
  return getWipe(frame);
}
