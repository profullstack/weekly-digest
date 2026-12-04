/**
 * One-click unsubscribe (RFC 8058) and bounce suppression helpers.
 *
 * Gmail and Yahoo require both headers on bulk mail: `List-Unsubscribe` with an
 * https URL that accepts a POST with no confirmation step, and
 * `List-Unsubscribe-Post: List-Unsubscribe=One-Click`. The same URL opened with
 * GET should show a page (people click it from the footer too).
 */

/** Random URL-safe token for a subscriber row (stored server-side, compared on unsubscribe). */
export function makeToken(bytes = 24) {
  const buf = new Uint8Array(bytes)
  globalThis.crypto.getRandomValues(buf)
  let s = ''
  for (const b of buf) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** `{ 'List-Unsubscribe', 'List-Unsubscribe-Post' }` for a message. `mailto` is optional. */
export function unsubscribeHeaders({ url, mailto } = {}) {
  if (!url || !/^https:\/\//i.test(url)) throw new Error('unsubscribe url must be https')
  const parts = [`<${url}>`]
  if (mailto) parts.push(`<mailto:${mailto}?subject=unsubscribe>`)
  return {
    'List-Unsubscribe': parts.join(', '),
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  }
}

/** Constant-time string compare (tokens). */
export function safeEqual(a, b) {
  const x = String(a ?? '')
  const y = String(b ?? '')
  if (!x || x.length !== y.length) return false
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i)
  return diff === 0
}

/**
 * Delivery events that mean "never mail this address again". `suppressed` is
 * Resend refusing an address that bounced or complained earlier anywhere on the
 * account. Soft "delivery_delayed" is not here: it usually clears.
 */
export const SUPPRESSING_EVENTS = Object.freeze(['bounced', 'complained', 'suppressed', 'failed'])

export function isSuppressingEvent(event) {
  return SUPPRESSING_EVENTS.includes(String(event ?? '').toLowerCase())
}
