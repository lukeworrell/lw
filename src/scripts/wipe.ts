// Shared by projectGallery.ts (the real per-project gallery) and
// introHero.ts (the homepage hero) — both drive the same one-shot `wipe`
// composite slide (see content.config.ts), just on different triggers
// (gallery navigation vs. the hero's own auto-cycle timer).

export function resetWipe(frame: ParentNode) {
  const to = frame.querySelector<HTMLElement>('[data-wipe-to]');
  if (!to) return;
  to.style.transition = 'none';
  to.style.clipPath = 'inset(0 100% 0 0)';
}

export function playWipe(frame: ParentNode) {
  const wipe = frame.querySelector<HTMLElement>('[data-wipe]');
  const to = frame.querySelector<HTMLElement>('[data-wipe-to]');
  if (!wipe || !to) return;
  const ms = getWipeMs(frame) ?? 5000;
  resetWipe(frame);
  // Force the reset above to actually paint before starting the real
  // transition — otherwise the browser can coalesce "snap back clipped"
  // and "animate open" into the same paint and skip straight to the end
  // state instead of actually wiping.
  void to.offsetWidth;
  requestAnimationFrame(() => {
    to.style.transition = `clip-path ${ms}ms linear`;
    to.style.clipPath = 'inset(0 0% 0 0)';
  });
}

// Null when this frame isn't a wipe slide at all — distinct from "wipe
// slide with no explicit wipeMs," which still has a real duration (the
// default below) and shouldn't be confused with "not a wipe."
export function getWipeMs(frame: ParentNode): number | null {
  const wipe = frame.querySelector<HTMLElement>('[data-wipe]');
  if (!wipe) return null;
  return Number(wipe.dataset.wipeMs) || 5000;
}
