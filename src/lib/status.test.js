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
