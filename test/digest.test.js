import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  issueKey,
  sendTime,
  isDue,
  rankListings,
  scoreListing,
  renderDigest,
  unsubscribeHeaders,
  makeToken,
  safeEqual,
  isSuppressingEvent,
  sendBatches,
  sendResendBatches,
} from '../src/index.js'

test('issueKey follows ISO weeks across year ends', () => {
  assert.equal(issueKey(new Date('2026-12-04T10:00:00Z')), '2026-W49')
  assert.equal(issueKey(new Date('2027-01-01T10:00:00Z')), '2026-W53')
  assert.equal(issueKey(new Date('2024-12-30T10:00:00Z')), '2025-W01')
})

test('sendTime/isDue: Tuesday 15:00 UTC of the current ISO week', () => {
  const fri = new Date('2026-12-04T10:00:00Z')
  assert.equal(sendTime(fri).toISOString(), '2026-12-01T15:00:00.000Z')
  assert.equal(isDue(fri), true)
  assert.equal(isDue(new Date('2026-11-30T23:00:00Z')), false) // Monday
  assert.equal(isDue(new Date('2026-12-01T14:59:00Z')), false)
  assert.equal(isDue(new Date('2026-12-06T23:59:00Z')), true) // Sunday still same week
})

test('rankListings uses real signals, drops zero activity, breaks ties stably', () => {
  const ranked = rankListings(
    [
      { id: 'a', title: 'A', views: 120 },
      { id: 'b', title: 'B', views: 10, votes: 6 },
      { id: 'c', title: 'C', isNew: true },
      { id: 'd', title: 'D' },
      { id: 'e', title: 'E', views: 25 },
      { id: 'f', title: 'Adult', views: 1000, adult: true },
    ],
    { limit: 3, exclude: (l) => l.adult },
  )
  assert.deepEqual(ranked.map((l) => [l.id, l.rank]), [['a', 1], ['b', 2], ['c', 3]])
  assert.equal(scoreListing({ views: -5, clicks: 'x' }), 0)
})

test('ranking and owner metrics support weekly follows and posts', () => {
  const ranked = rankListings([
    { id: 'posts', title: 'Posts', posts: 15 },
    { id: 'follows', title: 'Follows', follows: 3 },
  ])
  assert.deepEqual(ranked.map((item) => item.id), ['follows', 'posts'])
  const out = renderDigest({
    site: { name: 'RSSAmp', url: 'https://rssamp.com' },
    owned: [{ title: 'My profile', follows: 3, posts: 15 }],
    links: { unsubscribe: 'https://rssamp.com/newsletter/unsubscribe?u=u&t=t' },
  })
  assert.ok(out.text.includes('This week: 3 new follows · 15 new posts'))
})

test('job applications are a first-class weekly signal and owner metric', () => {
  const ranked = rankListings([
    { id: 'views', title: 'Views', views: 20 },
    { id: 'applications', title: 'Applications', applications: 2 },
  ])
  assert.deepEqual(ranked.map((item) => item.id), ['applications', 'views'])
  const out = renderDigest({
    site: { name: 'Jobs', url: 'https://jobs.example' },
    owned: [{ title: 'My job', applications: 2 }],
    links: { unsubscribe: 'https://jobs.example/unsubscribe' },
  })
  assert.ok(out.text.includes('This week: 2 applications'))
})

test('unsubscribe headers are RFC 8058 one-click', () => {
  const h = unsubscribeHeaders({ url: 'https://x.test/u?t=1', mailto: 'unsub@x.test' })
  assert.equal(h['List-Unsubscribe'], '<https://x.test/u?t=1>, <mailto:unsub@x.test?subject=unsubscribe>')
  assert.equal(h['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click')
  assert.throws(() => unsubscribeHeaders({ url: 'http://x.test' }))
})

test('tokens and suppression', () => {
  const t = makeToken()
  assert.match(t, /^[A-Za-z0-9_-]{32}$/)
  assert.equal(safeEqual(t, t), true)
  assert.equal(safeEqual(t, makeToken()), false)
  assert.equal(safeEqual('', ''), false)
  for (const e of ['bounced', 'complained', 'suppressed']) assert.equal(isSuppressingEvent(e), true)
  assert.equal(isSuppressingEvent('delivered'), false)
  assert.equal(isSuppressingEvent('delivery_delayed'), false)
})

test('renderDigest escapes submitter text and carries unsubscribe in both parts', () => {
  const out = renderDigest({
    site: { name: 'SaaSRow', url: 'https://saasrow.example' },
    issue: { dateLabel: 'Dec 1, 2026' },
    top: [
      { rank: 1, title: '<script>x</script>Tool', url: 'https://saasrow.example/software/1', tagline: 'Fast & "good"', isNew: true },
      { rank: 2, title: 'Two', url: 'javascript:alert(1)' },
    ],
    owned: [
      {
        title: 'Mine',
        url: 'https://saasrow.example/manage/t',
        statusLabel: 'Live',
        statusTone: 'live',
        views: 1234,
        clicks: 5,
        votes: 2,
        cta: { label: 'Feature it', url: 'https://saasrow.example/featured' },
      },
    ],
    upgrade: { label: 'See listing plans', url: 'https://saasrow.example/featured' },
    promo: { text: 'More from the network', html: '<p>promo</p>' },
    links: { unsubscribe: 'https://saasrow.example/u?t=abc', preferences: 'https://saasrow.example/digest?t=abc' },
  })
  assert.match(out.subject, /^Top 2 on SaaSRow this week: .*Tool and more$/)
  assert.ok(!out.html.includes('<script>'))
  assert.ok(out.html.includes('&lt;script&gt;'))
  assert.ok(!out.html.includes('javascript:'))
  assert.ok(out.html.includes('https://saasrow.example/u?t=abc'))
  assert.ok(out.text.includes('Unsubscribe in one click: https://saasrow.example/u?t=abc'))
  assert.ok(out.text.includes('1,234 views'))
  assert.ok(out.html.includes('<p>promo</p>'))
  assert.throws(() => renderDigest({ site: { name: 'x', url: 'https://x' }, links: {} }))
})

test('renderDigest lists only weekly metrics the site actually tracks', () => {
  const out = renderDigest({
    site: { name: 'Directory', url: 'https://directory.test' },
    owned: [{ title: 'My listing', url: 'https://directory.test/manage', installs: 4, comments: 0 }],
    links: { unsubscribe: 'https://directory.test/unsubscribe?t=x' },
  })
  assert.ok(out.text.includes('This week: 4 installs · 0 comments'))
  assert.ok(!out.text.includes('views'))
  assert.ok(!out.html.includes('views'))
})

test('sendResendBatches chunks, maps ids in order, retries a 429 once', async () => {
  const calls = []
  let first = true
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body)
    calls.push(body.length)
    if (first) {
      first = false
      return new Response('slow down', { status: 429 })
    }
    return new Response(JSON.stringify({ data: body.map((m) => ({ id: `id-${m.to}` })) }), { status: 200 })
  }
  const msgs = Array.from({ length: 150 }, (_, i) => ({ to: `u${i}@x.io`, subject: 's', text: 't' }))
  const res = await sendResendBatches(msgs, { apiKey: 'k', pauseMs: 1, fetchImpl })
  assert.deepEqual(calls, [100, 100, 50])
  assert.equal(res.length, 150)
  assert.equal(res[0].id, 'id-u0@x.io')
  assert.equal(res[149].id, 'id-u149@x.io')
})

test('sendBatches adapts an existing transport, preserves order, and isolates failures', async () => {
  const calls = []
  const messages = Array.from({ length: 5 }, (_, i) => ({ to: `u${i}@x.io`, subject: 's' }))
  const results = await sendBatches(messages, {
    batchSize: 2,
    concurrency: 1,
    send: async (message) => {
      calls.push(message.to)
      if (message.to === 'u2@x.io') throw new Error('provider refused recipient')
      return { id: `mail-${message.to}` }
    },
  })
  assert.deepEqual(calls, messages.map((m) => m.to))
  assert.deepEqual(results[0], { to: 'u0@x.io', id: 'mail-u0@x.io' })
  assert.deepEqual(results[2], { to: 'u2@x.io', id: null, error: 'provider refused recipient' })
  assert.deepEqual(results[4], { to: 'u4@x.io', id: 'mail-u4@x.io' })
  await assert.rejects(sendBatches([], {}), /send function is required/)
})
