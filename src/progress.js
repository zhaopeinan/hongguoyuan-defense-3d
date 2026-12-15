// Pure progression helpers, kept independent from the DOM so they can be
// tested without a browser.
export function pickNextCampaignChapter(meta, chapters) {
  if (!meta || !Array.isArray(chapters)) return null;
  const stars = Math.max(0, Number(meta.stars) || 0);
  return chapters.find((chapter) => (
    stars >= chapter.unlockStars && (meta.chapterStars?.[chapter.id] || 0) < 3
  )) || null;
}
