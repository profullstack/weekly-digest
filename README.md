# @profullstack/weekly-digest

The weekly email for directory sites: **top listings of the week** (ranked from real
signals), **your listings** (status, the week's numbers, an upgrade CTA using the site's own
plans), a **promo slot** for the network (pass `@profullstack/cross-promo` output), and a footer
with **one-click unsubscribe**. Zero dependencies; runs in Node 18+, Bun and Deno
(`npm:@profullstack/weekly-digest`).

```js
import {
  issueKey, isDue, weekWindow, rankListings, renderDigest,
  unsubscribeHeaders, sendBatches, sendResendBatches, resendLastEvent, isSuppressingEvent, makeToken,
} from '@profullstack/weekly-digest'

if (isDue(new Date(), { weekday: 2, hour: 15 })) {         // Tuesday 15:00 UTC
  const key = issueKey()                                   // '2026-W49': UNIQUE per site
  const top = rankListings(weekSignals, { limit: 10 })     // views/clicks/applications/votes/isNew...
  const { subject, text, html } = renderDigest({ site, top, owned, upgrade, promo, links })
  const headers = unsubscribeHeaders({ url: links.unsubscribe })
  const results = await sendBatches(messages, { send: siteMailer, batchSize: 50, concurrency: 1 })
  // Resend batch endpoint remains available through sendResendBatches.
}
// later: for each sent id, isSuppressingEvent(await resendLastEvent(id, { apiKey })) -> suppress
```

What the site owns (storage, who is subscribed, which numbers it has):

- **Subscribers:** registered users and listing owners default to subscribed. Keep one row per
  email with a random `makeToken()` token and a status (`subscribed`, `unsubscribed`,
  `suppressed`). The unsubscribe URL must accept **POST with no confirmation** (RFC 8058) and
  show a page on GET.
- **One send per week:** claim the issue with a UNIQUE `issueKey()`, and each recipient with
  UNIQUE `(issue, email)` before sending, so a crash sends nothing twice.
- **Transport:** sendBatches adapts a site's one-message mail transport and isolates
  per-recipient failures; sendResendBatches uses Resend's batch endpoint. Send a few
  batches per scheduler tick, not the whole list at once.
- **Bounces:** keep the Resend id of every send; sweep `resendLastEvent()` a day later and mark
  `bounced`/`complained`/`suppressed` addresses suppressed for good.

Ranking: `score = views + 8 clicks + 12 applications + 12 new follows + 2 new posts + 15 votes + 10 comments + 12 installs + 25 if new this week`
(override with `weights`). Zero-activity listings are dropped, so a quiet week sends a shorter list.

Used by: saasrow (first). MIT.
