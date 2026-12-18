import { PLACES } from './places.js'
import { HOUR } from '../lib/status.js'

const VENUES = [
  'Tulsi Café',
  'Sunrise Supermarket',
  'Hotel Sagar Residency',
  'Green Leaf Restaurant',
  'Mitra Medical & General Store',
  'Chai Kona',
  'Moonlight Bakery',
  'Annapurna Family Restaurant',
  'Lotus Book Café',
  'Fresh Basket Mart',
]

function hash(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function rng(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function buildWashrooms() {
  const list = []
  for (const [city, area, lat, lng, kinds] of PLACES) {
    ;[...kinds].forEach((k, i) => {
      const id = `${city}-${area}-${k}`.toLowerCase().replace(/[^a-z0-9]+/g, '-')
      const r = rng(hash(id))
      const offset = i === 0 ? 0 : 0.0012
      const w = {
        id,
        city,
        area,
        lat: +(lat + (r() - 0.5) * offset * 2).toFixed(5),
        lng: +(lng + (r() - 0.5) * offset * 2).toFixed(5),
      }
      if (k === 'R') {
        w.type = 'railway'
        w.name = /metro/i.test(area) ? `${area} – women's washroom` : `${area} station – ladies' washroom`
      } else if (k === 'P') {
        w.type = 'public'
        w.name = `${area} public toilet`
      } else {
        w.type = 'partner'
        w.name = `${VENUES[hash(id) % VENUES.length]}, ${area}`
      }
      list.push(w)
    })
  }
  return list
}

export const WASHROOMS = buildWashrooms()
export const WASHROOM_BY_ID = Object.fromEntries(WASHROOMS.map((w) => [w.id, w]))

// Sample past reports, timed relative to when the app opens so the status looks live.
export function seedReports(now = Date.now()) {
  const byId = {}
  for (const w of WASHROOMS) {
    const r = rng(hash(w.id + ':reports'))
    const quality = r()
    const unchecked = r() < 0.15
    const count = unchecked ? 0 : 1 + Math.floor(r() * 5)
    const free = w.type === 'partner' ? true : w.type === 'railway' ? r() < 0.6 : r() < 0.3
    const baby = w.type === 'partner' ? r() < 0.45 : r() < 0.08
    const p = {
      clean: 0.35 + 0.62 * quality,
      water: 0.5 + 0.48 * quality,
      lock: 0.6 + 0.38 * quality,
      light: 0.55 + 0.4 * quality,
      padBin: w.type === 'partner' ? 0.4 + 0.5 * quality : 0.1 + 0.5 * quality,
      safe: 0.45 + 0.5 * quality,
    }
    const reports = []
    for (let i = 0; i < count; i++) {
      const age = Math.pow(r(), 2) * 30 * HOUR + 4 * 60e3
      const c = {}
      for (const [key, prob] of Object.entries(p)) {
        if (r() < 0.7) c[key] = r() < prob ? 1 : -1
      }
      if (r() < 0.5) c.free = free ? 1 : -1
      if (r() < (baby ? 0.6 : 0.2)) c.baby = baby ? 1 : -1
      reports.push({ id: `seed-${w.id}-${i}`, uid: `seed-${i}`, t: now - age, c, seed: true })
    }
    byId[w.id] = reports
  }
  return byId
}
