/**
 * Ranks a directory's listings for "top of the week" from real signals only.
 * The site supplies the counts for the week (views, outbound clicks, upvotes,
 * comments, installs) and whether the listing was approved inside the window;
 * nothing here invents a number.
 *
 *   score = views*w.views + clicks*w.clicks + applications*w.applications
 *         + follows*w.follows + posts*w.posts + votes*w.votes + comments*w.comments
 *         + installs*w.installs + (isNew ? w.isNew : 0)
 *
 * A listing with no activity at all scores 0 and is left out, so a quiet week
 * gives a shorter list rather than a padded one.
 */

export const DEFAULT_WEIGHTS = Object.freeze({
  views: 1,
  clicks: 8,
  applications: 12,
  follows: 12,
  posts: 2,
  votes: 15,
  comments: 10,
  installs: 12,
  isNew: 25,
})

const num = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0)

export function scoreListing(l, weights = DEFAULT_WEIGHTS) {
  const w = { ...DEFAULT_WEIGHTS, ...weights }
  return (
    num(l.views) * w.views +
    num(l.clicks) * w.clicks +
    num(l.applications) * w.applications +
    num(l.follows) * w.follows +
    num(l.posts) * w.posts +
    num(l.votes) * w.votes +
    num(l.comments) * w.comments +
    num(l.installs) * w.installs +
    (l.isNew ? w.isNew : 0)
  )
}

/**
 * @param {Array<object>} listings  each needs `id`; signal fields are optional
 * @param {{ limit?: number, weights?: object, exclude?: (l) => boolean }} opts
 * @returns the top `limit` listings with `score` and `rank` added, best first.
 *          Ties break on applications, votes, clicks, then title, so a run is repeatable.
 */
export function rankListings(listings, { limit = 10, weights, exclude } = {}) {
  return (listings ?? [])
    .filter((l) => l && l.id != null && !(exclude && exclude(l)))
    .map((l) => ({ ...l, score: scoreListing(l, weights) }))
    .filter((l) => l.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        num(b.applications) - num(a.applications) ||
        num(b.follows) - num(a.follows) ||
        num(b.votes) - num(a.votes) ||
        num(b.clicks) - num(a.clicks) ||
        num(b.posts) - num(a.posts) ||
        String(a.title ?? '').localeCompare(String(b.title ?? '')),
    )
    .slice(0, Math.max(0, limit))
    .map((l, i) => ({ ...l, rank: i + 1 }))
}
