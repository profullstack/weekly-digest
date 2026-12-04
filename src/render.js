/**
 * Renders one recipient's weekly digest as { subject, text, html }.
 *
 *   1. Top listings of the week (same for everyone in an issue)
 *   2. Your listings: status, the week's numbers, an upgrade CTA (only when the
 *      recipient owns listings)
 *   3. A promo slot (pass @profullstack/cross-promo's promoBlock output)
 *   4. Footer: why you get this, one-click unsubscribe, preferences
 *
 * Everything the site passes in is escaped; titles and taglines come from
 * submitters and must never become markup or links of their own.
 */

const esc = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const safeUrl = (u) => (/^https?:\/\//i.test(String(u ?? '')) ? String(u) : '#')
const clip = (s, n) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t
}
const fmt = (n) => Number(n || 0).toLocaleString('en-US')
const METRICS = [
  ['views', 'views'],
  ['clicks', 'clicks'],
  ['applications', 'applications'],
  ['follows', 'new follows'],
  ['posts', 'new posts'],
  ['installs', 'installs'],
  ['votes', 'upvotes'],
  ['comments', 'comments'],
  ['reviews', 'reviews'],
]
const ownerMetrics = (o) =>
  METRICS.filter(([key]) => o[key] !== undefined && o[key] !== null && Number.isFinite(Number(o[key])))
    .map(([key, label]) => [fmt(o[key]), label])

const TONES = { live: '#15803d', hidden: '#b45309', review: '#2563eb', off: '#6b7280' }

export function digestSubject({ site, top = [], subject }) {
  if (subject) return subject
  if (!top.length) return `Your week on ${site.name}`
  const lead = clip(top[0].title, 40)
  return `Top ${top.length} on ${site.name} this week: ${lead}${top.length > 1 ? ' and more' : ''}`
}

export function renderDigest(input) {
  const { site, issue = {}, top = [], owned = [], upgrade, promo, links = {}, intro, postal } = input
  if (!site?.name || !site?.url) throw new Error('site.name and site.url are required')
  if (!links.unsubscribe) throw new Error('links.unsubscribe is required')
  const accent = site.accent || '#111827'
  const subject = digestSubject(input)
  const dateLabel = issue.dateLabel || ''

  // ---- text ----
  const t = []
  t.push(`${site.name} weekly digest${dateLabel ? ` (${dateLabel})` : ''}`, '')
  if (intro) t.push(intro, '')
  if (top.length) {
    t.push(`TOP ${top.length} THIS WEEK`, '')
    for (const l of top) {
      t.push(`${l.rank ?? ''}. ${clip(l.title, 80)}${l.isNew ? ' (new)' : ''}`)
      if (l.tagline) t.push(`   ${clip(l.tagline, 140)}`)
      t.push(`   ${safeUrl(l.url)}`)
    }
    t.push('')
  }
  if (owned.length) {
    t.push(owned.length === 1 ? 'YOUR LISTING' : 'YOUR LISTINGS', '')
    for (const o of owned) {
      t.push(`- ${clip(o.title, 80)}: ${o.statusLabel ?? ''}`)
      const metrics = ownerMetrics(o)
      t.push(metrics.length ? `  This week: ${metrics.map(([n, label]) => `${n} ${label}`).join(' · ')}` : '  No weekly activity is tracked for this listing yet.')
      if (o.note) t.push(`  ${o.note}`)
      if (o.cta?.url) t.push(`  ${o.cta.label}: ${safeUrl(o.cta.url)}`)
      if (o.url && o.url !== o.cta?.url) t.push(`  Manage: ${safeUrl(o.url)}`)
    }
    if (upgrade?.url) t.push('', `${upgrade.label}${upgrade.note ? ` (${upgrade.note})` : ''}: ${safeUrl(upgrade.url)}`)
    t.push('')
  }
  if (promo?.text) t.push(promo.text.trim(), '')
  if (links.browse) t.push(`Browse everything: ${safeUrl(links.browse)}`, '')
  t.push('--')
  t.push(input.reason || `You get this weekly digest because you have an account or a listing on ${site.name}.`)
  t.push(`Unsubscribe in one click: ${links.unsubscribe}`)
  if (links.preferences) t.push(`Email preferences: ${links.preferences}`)
  if (postal) t.push(postal)
  const text = t.join('\n')

  // ---- html ----
  const h = []
  h.push(
    `<!doctype html><html><body style="margin:0;padding:0;background:#f4f4f5;">`,
    `<div style="display:none;max-height:0;overflow:hidden;">${esc(top.slice(0, 3).map((l) => clip(l.title, 40)).join(', '))}</div>`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;"><tr><td align="center" style="padding:24px 12px;">`,
    `<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111827;">`,
    `<tr><td style="padding:24px 28px 8px;"><a href="${esc(safeUrl(site.url))}" style="color:${esc(accent)};font-weight:700;font-size:20px;text-decoration:none;">${esc(site.name)}</a>`,
    `<div style="color:#6b7280;font-size:13px;margin-top:4px;">The weekly digest${dateLabel ? ` &middot; ${esc(dateLabel)}` : ''}</div></td></tr>`,
  )
  if (intro) h.push(`<tr><td style="padding:8px 28px;font-size:15px;line-height:1.5;">${esc(intro)}</td></tr>`)
  if (top.length) {
    h.push(`<tr><td style="padding:16px 28px 4px;"><h2 style="margin:0;font-size:17px;">Top ${top.length} this week</h2></td></tr>`)
    for (const l of top) {
      h.push(
        `<tr><td style="padding:10px 28px;border-bottom:1px solid #f1f5f9;">`,
        `<table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr>`,
        `<td width="32" valign="top" style="font-weight:700;color:#9ca3af;font-size:16px;">${esc(l.rank ?? '')}</td>`,
        l.logo && /^https:\/\//i.test(l.logo)
          ? `<td width="44" valign="top"><img src="${esc(l.logo)}" width="36" height="36" alt="" style="border-radius:8px;display:block;"></td>`
          : '',
        `<td valign="top"><a href="${esc(safeUrl(l.url))}" style="color:#111827;font-weight:600;font-size:15px;text-decoration:none;">${esc(clip(l.title, 80))}</a>`,
        l.isNew ? ` <span style="background:#ecfdf5;color:#047857;font-size:11px;padding:1px 6px;border-radius:9px;">new</span>` : '',
        l.tagline ? `<div style="color:#4b5563;font-size:13px;line-height:1.4;margin-top:2px;">${esc(clip(l.tagline, 140))}</div>` : '',
        l.category ? `<div style="color:#9ca3af;font-size:12px;margin-top:2px;">${esc(clip(l.category, 40))}</div>` : '',
        `</td></tr></table></td></tr>`,
      )
    }
  }
  if (owned.length) {
    h.push(`<tr><td style="padding:22px 28px 4px;"><h2 style="margin:0;font-size:17px;">${owned.length === 1 ? 'Your listing' : 'Your listings'}</h2></td></tr>`)
    for (const o of owned) {
      const tone = TONES[o.statusTone] || TONES.off
      h.push(
        `<tr><td style="padding:8px 28px;"><div style="border:1px solid #e5e7eb;border-radius:10px;padding:12px 14px;">`,
        `<div><a href="${esc(safeUrl(o.url))}" style="color:#111827;font-weight:600;text-decoration:none;">${esc(clip(o.title, 80))}</a>`,
        ` <span style="color:${tone};font-size:12px;font-weight:600;">&#9679; ${esc(o.statusLabel ?? '')}</span></div>`,
        ownerMetrics(o).length
          ? `<div style="color:#4b5563;font-size:13px;margin-top:4px;">This week: ${ownerMetrics(o).map(([n, label]) => `<b>${n}</b> ${esc(label)}`).join(' &middot; ')}</div>`
          : '<div style="color:#6b7280;font-size:13px;margin-top:4px;">No weekly activity is tracked for this listing yet.</div>',
        o.note ? `<div style="color:#6b7280;font-size:13px;margin-top:4px;">${esc(o.note)}</div>` : '',
        o.cta?.url
          ? `<div style="margin-top:8px;"><a href="${esc(safeUrl(o.cta.url))}" style="display:inline-block;background:${esc(accent)};color:#ffffff;font-size:13px;font-weight:600;padding:7px 12px;border-radius:8px;text-decoration:none;">${esc(o.cta.label)}</a></div>`
          : '',
        `</div></td></tr>`,
      )
    }
    if (upgrade?.url) {
      h.push(
        `<tr><td style="padding:8px 28px 4px;font-size:13px;color:#4b5563;">`,
        `<a href="${esc(safeUrl(upgrade.url))}" style="color:${esc(accent)};font-weight:600;">${esc(upgrade.label)}</a>${upgrade.note ? ` &middot; ${esc(upgrade.note)}` : ''}`,
        `</td></tr>`,
      )
    }
  }
  if (promo?.html) h.push(`<tr><td style="padding:20px 28px 4px;">${promo.html}</td></tr>`)
  if (links.browse) {
    h.push(`<tr><td style="padding:16px 28px;"><a href="${esc(safeUrl(links.browse))}" style="color:${esc(accent)};font-size:14px;font-weight:600;">Browse everything on ${esc(site.name)} &rarr;</a></td></tr>`)
  }
  h.push(
    `<tr><td style="padding:18px 28px 24px;border-top:1px solid #f1f5f9;color:#9ca3af;font-size:12px;line-height:1.5;">`,
    `${esc(input.reason || `You get this weekly digest because you have an account or a listing on ${site.name}.`)}<br>`,
    `<a href="${esc(links.unsubscribe)}" style="color:#6b7280;">Unsubscribe</a>`,
    links.preferences ? ` &middot; <a href="${esc(links.preferences)}" style="color:#6b7280;">Email preferences</a>` : '',
    postal ? `<br>${esc(postal)}` : '',
    `</td></tr></table></td></tr></table></body></html>`,
  )

  return { subject, text, html: h.join('') }
}
