import { CONDITIONS, KEY_CONDITIONS } from './conditions.js'

export const MINUTE = 60e3
export const HOUR = 60 * MINUTE
export const HALF_LIFE = 6 * HOUR
export const MAX_AGE = 14 * 24 * HOUR
export const RECENT = 24 * HOUR
export const REPORT_COOLDOWN = 30 * MINUTE

// A report: { uid, t, c: { water: 1 | -1, ... }, flagged? }. 1 = yes, -1 = no, missing = not noticed.
// Each account counts once per washroom (its latest answer); weight halves every HALF_LIFE.
export function conditionStatus(reports, key, now = Date.now()) {
  const latestByUser = new Map()
  for (const r of reports) {
    const v = r.c?.[key]
    if (v !== 1 && v !== -1) continue
    if (now - r.t > MAX_AGE) continue
    const prev = latestByUser.get(r.uid)
    if (!prev || r.t > prev.t) latestByUser.set(r.uid, { t: r.t, v, flagged: !!r.flagged })
  }
  const votes = [...latestByUser.values()]
  if (!votes.length) return { value: 'unknown', lastReported: null, confirmed: 0, freshness: 'none' }

  let yes = 0
  let no = 0
  let last = 0
  for (const x of votes) {
    let w = Math.pow(0.5, Math.max(0, now - x.t) / HALF_LIFE)
    if (x.flagged) w *= 0.5
    if (x.v === 1) yes += w
    else no += w
    if (x.t > last) last = x.t
  }
  const share = yes / (yes + no)
  const value = share >= 0.7 ? 'yes' : share <= 0.3 ? 'no' : 'mixed'
  const recent = votes.filter((x) => now - x.t <= RECENT)
  const confirmed =
    value === 'mixed' ? recent.length : recent.filter((x) => (x.v === 1) === (value === 'yes')).length
  const age = now - last
  const freshness = age <= 2 * HOUR ? 'fresh' : age <= RECENT ? 'today' : 'stale'
  return { value, lastReported: last, confirmed, freshness }
}

export function washroomStatus(reports, now = Date.now()) {
  const conditions = {}
  let lastReported = null
  for (const { key } of CONDITIONS) {
    const s = conditionStatus(reports, key, now)
    conditions[key] = s
    if (s.lastReported && (!lastReported || s.lastReported > lastReported)) lastReported = s.lastReported
  }
  const keyValues = KEY_CONDITIONS.map((k) => conditions[k].value).filter((v) => v !== 'unknown')
  let overall = 'unknown'
  if (keyValues.includes('no')) overall = 'bad'
  else if (keyValues.includes('mixed')) overall = 'mixed'
  else if (keyValues.length) overall = 'good'
  return { conditions, overall, lastReported }
}

export function canReport(reports, uid, now = Date.now()) {
  const mine = reports.filter((r) => r.uid === uid).map((r) => r.t)
  if (!mine.length) return { ok: true }
  const last = Math.max(...mine)
  const wait = REPORT_COOLDOWN - (now - last)
  return wait > 0 ? { ok: false, last, waitMs: wait } : { ok: true }
}

export const WEEK = 7 * 24 * HOUR

// How many reports (and from how many women) this washroom got in the past week, plus the latest few.
export function reportSummary(reports, now = Date.now(), latest = 5) {
  // A report sent a moment ago can be newer than the screen's clock (which ticks once a minute): keep it.
  const week = reports.filter((r) => now - r.t <= WEEK)
  return {
    weekCount: week.length,
    weekWomen: new Set(week.map((r) => r.uid)).size,
    recent: [...reports].sort((a, b) => b.t - a.t).slice(0, latest),
  }
}

// Share of positive answers in the past week. `rank` is smoothed so 1 of 1 doesn't beat 18 of 20.
export function feedback(reports, now = Date.now()) {
  let yes = 0
  let no = 0
  let count = 0
  for (const r of reports) {
    if (now - r.t > WEEK) continue
    count++
    for (const v of Object.values(r.c || {})) {
      if (v === 1) yes++
      else if (v === -1) no++
    }
  }
  const total = yes + no
  return { count, positive: total ? Math.round((yes / total) * 100) : null, rank: (yes + 1) / (total + 2) }
}
