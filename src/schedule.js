/**
 * One issue per ISO week per site. The key is the ISO week (`2026-W49`), so the
 * sender can claim "this week's issue" with a UNIQUE constraint and a second run
 * in the same week finds it already there.
 */

const DAY_MS = 86_400_000

/** ISO-8601 week key for a date, in UTC: `2026-W49`. */
export function issueKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  const day = d.getUTCDay() || 7 // Monday 1 .. Sunday 7
  d.setUTCDate(d.getUTCDate() + 4 - day) // the Thursday decides the year
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1)
  const week = Math.ceil(((d.getTime() - yearStart) / DAY_MS + 1) / 7)
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

/**
 * When this week's issue goes out: `weekday` (1 = Monday .. 7 = Sunday) at
 * `hour` UTC, in the ISO week containing `now`.
 */
export function sendTime(now = new Date(), { weekday = 2, hour = 15 } = {}) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hour))
  const today = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + (weekday - today))
  return d
}

/** True once this week's send time has passed. The sender then creates the issue if it is missing. */
export function isDue(now = new Date(), schedule = {}) {
  return now.getTime() >= sendTime(now, schedule).getTime()
}

/** The window a week's ranking covers: the 7 days before `end`. */
export function weekWindow(end = new Date()) {
  return { since: new Date(end.getTime() - 7 * DAY_MS), until: end }
}
