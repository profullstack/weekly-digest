/**
 * Throttled sending through Resend's batch endpoint (100 messages per request).
 * Resend's rate limit is per account, shared by every site on it, so the pause
 * between requests matters more than raw speed. One retry on 429/5xx.
 *
 * Returns per-message results in input order: `{ to, id?, error? }`. The ids
 * are what a later bounce sweep looks up (`GET /emails/{id}` -> last_event).
 */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Send through a site's existing one-message mail transport. */
export async function sendBatches(messages, { send, pauseMs = 0, batchSize = 50, concurrency = 1 } = {}) {
  if (typeof send !== 'function') throw new Error('send function is required')
  if (!Number.isInteger(batchSize) || batchSize < 1) throw new Error('batchSize must be a positive integer')
  if (!Number.isInteger(concurrency) || concurrency < 1) throw new Error('concurrency must be a positive integer')
  const out = []
  for (let i = 0; i < messages.length; i += batchSize) {
    if (i > 0 && pauseMs > 0) await sleep(pauseMs)
    const chunk = messages.slice(i, i + batchSize)
    for (let j = 0; j < chunk.length; j += concurrency) {
      const group = chunk.slice(j, j + concurrency)
      const results = await Promise.all(group.map(async (message) => {
        const to = firstTo(message)
        try {
          const result = await send(message)
          if (result === false) return { to, id: null, error: 'transport reported not sent' }
          return { to, id: typeof result === 'string' ? result : result?.id ?? null }
        } catch (error) {
          return { to, id: null, error: String(error?.message ?? error).slice(0, 300) }
        }
      }))
      out.push(...results)
    }
  }
  return out
}

export async function sendResendBatches(messages, { apiKey, pauseMs = 600, batchSize = 100, fetchImpl = fetch } = {}) {
  if (!apiKey) throw new Error('apiKey is required')
  const out = []
  for (let i = 0; i < messages.length; i += batchSize) {
    if (i > 0) await sleep(pauseMs)
    const chunk = messages.slice(i, i + batchSize)
    let res
    for (let attempt = 0; attempt < 2; attempt++) {
      res = await fetchImpl('https://api.resend.com/emails/batch', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(chunk),
      })
      if (res.ok || (res.status !== 429 && res.status < 500)) break
      await sleep(pauseMs * 3)
    }
    if (res.ok) {
      const body = await res.json().catch(() => ({}))
      const ids = Array.isArray(body?.data) ? body.data : []
      chunk.forEach((m, j) => out.push({ to: firstTo(m), id: ids[j]?.id ?? null }))
    } else {
      const error = `resend ${res.status}: ${(await res.text().catch(() => '')).slice(0, 300)}`
      chunk.forEach((m) => out.push({ to: firstTo(m), id: null, error }))
    }
  }
  return out
}

/** `GET /emails/{id}` -> last_event (delivered, bounced, complained, suppressed, ...), or null. */
export async function resendLastEvent(id, { apiKey, fetchImpl = fetch } = {}) {
  const res = await fetchImpl(`https://api.resend.com/emails/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  })
  if (!res.ok) return null
  const body = await res.json().catch(() => null)
  return body?.last_event ?? null
}

const firstTo = (m) => (Array.isArray(m.to) ? m.to[0] : m.to)
