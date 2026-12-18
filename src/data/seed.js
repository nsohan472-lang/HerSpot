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

// Short notes a woman might leave, picked to match what the report says.
const NOTES = {
  'water:-1': ['No water in the tap. Carry a bottle.', 'Flush not working today.'],
  'lock:-1': ['Latch is broken. Ask a friend to wait outside.', 'Door does not lock properly.'],
  'clean:-1': ['Floor was wet and dirty.', 'Needs cleaning, avoid if you can.'],
  'safe:-1': ['Men standing near the entrance in the evening.'],
  'light:-1': ['Bulb not working inside.'],
  'free:-1': ['₹5 pay and use.', '₹10 charge, attendant keeps it clean.'],
  'clean:1': ['Cleaned recently, floor was dry.', 'Very clean, attendant on duty.', 'Clean and smelled fine.'],
  'water:1': ['Running water and a mug.', 'Water and soap available.'],
  'safe:1': ['Lady attendant at the entrance.', 'Felt safe, lots of women around.'],
  'padBin:1': ['Covered pad bin inside each stall.'],
  'baby:1': ['Separate baby care room with a changing table.', 'Baby care room near the entrance, clean.'],
  'lock:1': ['Lock works fine.'],
}
const NOTE_ORDER = ['water:-1', 'lock:-1', 'safe:-1', 'clean:-1', 'light:-1', 'free:-1', 'baby:1', 'safe:1', 'clean:1', 'padBin:1', 'water:1', 'lock:1']

function noteFor(c, r) {
  for (const k of NOTE_ORDER) {
    const [key, v] = k.split(':')
    if (c[key] === Number(v)) {
      const pool = NOTES[k]
      return pool[Math.floor(r() * pool.length)]
    }
  }
  return null
}

// Sample past reports (synthetic), timed relative to when the app opens so the status looks live.
export function seedReports(now = Date.now()) {
  const byId = {}
  for (const w of WASHROOMS) {
    const r = rng(hash(w.id + ':reports'))
    const quality = r()
    const unchecked = r() < 0.05
    const count = unchecked ? 0 : 4 + Math.floor(r() * 9)
    const free = w.type === 'partner' ? true : w.type === 'railway' ? r() < 0.6 : r() < 0.3
    const baby = w.type === 'partner' ? r() < 0.45 : w.type === 'railway' ? r() < 0.25 : r() < 0.08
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
      // The newest report is within the last ~8 hours; the rest spread over the past week.
      const age = i === 0 ? Math.pow(r(), 2) * 8 * HOUR + 5 * 60e3 : Math.pow(r(), 1.4) * 7 * 24 * HOUR + 20 * 60e3
      const c = {}
      for (const [key, prob] of Object.entries(p)) {
        if (r() < 0.72) c[key] = r() < prob ? 1 : -1
      }
      if (r() < 0.5) c.free = free ? 1 : -1
      if (r() < (baby ? 0.6 : 0.2)) c.baby = baby ? 1 : -1
      const report = { id: `seed-${w.id}-${i}`, uid: `seed-${w.id}-${i}`, t: now - age, c, seed: true }
      if (r() < 0.45) report.n = noteFor(c, r)
      reports.push(report)
    }
    byId[w.id] = reports
  }
  return byId
}
