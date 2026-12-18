import { test } from 'node:test'
import assert from 'node:assert/strict'
import { conditionStatus, washroomStatus, canReport, HOUR, MINUTE } from './status.js'

const now = Date.UTC(2026, 11, 18, 12)
const r = (uid, ageMs, c, extra = {}) => ({ uid, t: now - ageMs, c, ...extra })

test('three recent "water: yes" reports give yes, 3 confirmed', () => {
  const s = conditionStatus(
    [r('a', 10 * MINUTE, { water: 1 }), r('b', 20 * MINUTE, { water: 1 }), r('c', 30 * MINUTE, { water: 1 })],
    'water',
    now,
  )
  assert.equal(s.value, 'yes')
  assert.equal(s.confirmed, 3)
  assert.equal(s.freshness, 'fresh')
})

test('a lone week-old report shows as stale', () => {
  const s = conditionStatus([r('a', 7 * 24 * HOUR, { water: 1 })], 'water', now)
  assert.equal(s.value, 'yes')
  assert.equal(s.freshness, 'stale')
  assert.equal(s.confirmed, 0)
})

test('a recent conflict gives mixed', () => {
  const s = conditionStatus([r('a', 10 * MINUTE, { water: 1 }), r('b', 12 * MINUTE, { water: -1 })], 'water', now)
  assert.equal(s.value, 'mixed')
})

test('recent reports outweigh old ones', () => {
  const old = ['a', 'b', 'c'].map((u) => r(u, 2 * 24 * HOUR, { water: -1 }))
  const s = conditionStatus([...old, r('d', 15 * MINUTE, { water: 1 })], 'water', now)
  assert.equal(s.value, 'yes')
})

test('repeat confirmations from one account count once', () => {
  const s = conditionStatus(
    [r('a', 5 * MINUTE, { water: 1 }), r('a', 6 * MINUTE, { water: 1 }), r('a', 7 * MINUTE, { water: 1 })],
    'water',
    now,
  )
  assert.equal(s.confirmed, 1)
})

test('a flagged report counts for less', () => {
  const s = conditionStatus(
    [r('a', 10 * MINUTE, { water: -1 }, { flagged: true }), r('b', 10 * MINUTE, { water: 1 })],
    'water',
    now,
  )
  assert.equal(s.value, 'mixed')
  const s2 = conditionStatus(
    [
      r('a', 10 * MINUTE, { water: -1 }, { flagged: true }),
      r('b', 10 * MINUTE, { water: 1 }),
      r('c', 10 * MINUTE, { water: 1 }),
    ],
    'water',
    now,
  )
  assert.equal(s2.value, 'yes')
})

test('no reports means not yet checked', () => {
  const w = washroomStatus([], now)
  assert.equal(w.overall, 'unknown')
  assert.equal(w.conditions.water.value, 'unknown')
})

test('a "no" on water, clean or lock marks the washroom as a problem', () => {
  const w = washroomStatus([r('a', 10 * MINUTE, { water: -1, clean: 1, lock: 1 })], now)
  assert.equal(w.overall, 'bad')
})

test('one account can report the same washroom once per 30 minutes', () => {
  assert.equal(canReport([r('a', 10 * MINUTE, { water: 1 })], 'a', now).ok, false)
  assert.equal(canReport([r('a', 40 * MINUTE, { water: 1 })], 'a', now).ok, true)
  assert.equal(canReport([r('b', 10 * MINUTE, { water: 1 })], 'a', now).ok, true)
})

test('report summary counts the past week and lists the newest first', async () => {
  const { reportSummary, WEEK } = await import('./status.js')
  const now = 10 * WEEK
  const reports = [
    { uid: 'a', t: now - HOUR, c: { water: 1 } },
    { uid: 'a', t: now - 2 * HOUR, c: { water: 1 } },
    { uid: 'b', t: now - 3 * HOUR, c: { clean: -1 } },
    { uid: 'c', t: now - WEEK - HOUR, c: { lock: 1 } },
  ]
  const s = reportSummary(reports, now, 2)
  assert.equal(s.weekCount, 3)
  assert.equal(s.weekWomen, 2)
  assert.deepEqual(s.recent.map((r) => r.t), [now - HOUR, now - 2 * HOUR])
})

test('report summary includes a report sent after the screen clock last ticked', async () => {
  const { reportSummary } = await import('./status.js')
  const s = reportSummary([{ uid: 'me', t: now + 20e3, c: { water: 1 } }, { uid: 'b', t: now - HOUR, c: {} }], now)
  assert.equal(s.recent[0].uid, 'me')
  assert.equal(s.weekCount, 2)
})

test('feedback: share of positive answers this week, smoothed rank', async () => {
  const { feedback, WEEK } = await import('./status.js')
  const strong = Array.from({ length: 10 }, (_, i) => ({ uid: `u${i}`, t: now - HOUR, c: { clean: 1, water: i < 9 ? 1 : -1 } }))
  const thin = [{ uid: 'x', t: now - HOUR, c: { clean: 1 } }]
  const old = [{ uid: 'y', t: now - WEEK - HOUR, c: { clean: -1 } }]
  assert.equal(feedback(strong, now).positive, 95)
  assert.equal(feedback(thin, now).positive, 100)
  assert.ok(feedback(strong, now).rank > feedback(thin, now).rank)
  assert.deepEqual(feedback(old, now), { count: 0, positive: null, rank: 0.5 })
})
