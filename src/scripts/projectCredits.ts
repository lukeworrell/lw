// Keeps .project__credits in sync with the active slide for a project
// whose images carry a per-image "group" instead of one static
// "teammates" credit (see content.config.ts) — e.g. zca-work-samples,
// where each slide is from a different sub-project. Scoped per-article,
// reacting to the generic gallery:index event (see projectGallery.ts)
// bubbling from whichever gallery changed — the inline row and the
// fullscreen slideshow both render the same images array in the same
// order, so either one's index looks up correctly in data-groups below.
// Projects with no "group" set render no data-groups attribute at all
// (see ProjectEntry.astro), so this no-ops for every other project.

document.querySelectorAll<HTMLElement>('[data-project]').forEach((article) => {
  const credits = article.querySelector<HTMLElement>('[data-credits]');
  const groups = credits?.dataset.groups ? (JSON.parse(credits.dataset.groups) as (string | null)[]) : null;
  if (!credits || !groups) return;

  article.addEventListener('gallery:index', (event) => {
    const { index } = (event as CustomEvent<{ index: number }>).detail;
    const group = groups[index];
    if (group) credits.textContent = group;
  });
});
