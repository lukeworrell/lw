// Whether this is a phone-class device, in either orientation — used
// everywhere the site branches between mobile's continuous-scroll/swipe
// interaction and desktop's click-driven, scroll-snapped one. Width alone
// (the old check, still used for the *layout* queries in SiteHeader.astro
// and ProjectEntry.astro's first mobile block) breaks the moment a phone
// rotates to landscape, since its width then exceeds any sane portrait
// breakpoint — so this also matches on a short *height*, which stays true
// for a phone regardless of rotation. Height alone would also catch a
// merely-short desktop browser window, so that branch additionally
// requires a coarse (touch) pointer, which a mouse/trackpad never reports.
export const MOBILE_QUERY = '(max-width: 700px), ((max-height: 700px) and (pointer: coarse))';

export function isMobile(): boolean {
  return window.matchMedia(MOBILE_QUERY).matches;
}
