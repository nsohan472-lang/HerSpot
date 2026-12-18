import { CITIES, MUMBAI_CAFES, PLACES } from './places.js'
import { HOUR } from '../lib/status.js'
import { distanceM } from '../lib/geo.js'

// Everything in this file is sample data for the prototype. Places, cafés and areas are real;
// the washrooms' details and every report are synthetic.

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
  'Saffron Kitchen',
  'Blue Door Café',
]
const LANDMARKS = ['Market', 'Bus Stop', 'Garden', 'Main Road', 'Post Office', 'Bazaar', 'Hospital Road', 'Signal', 'Municipal Office', 'Lake Road']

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

// Public toilets are often pay-and-use (₹5–₹10); some stations charge ₹5. Cafés and partners don't charge.
function feeFor(type, r) {
  if (type === 'public') return r() < 0.55 ? (r() < 0.5 ? 5 : 10) : 0
  if (type === 'railway') return r() < 0.35 ? 5 : 0
  return 0
}

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')

function buildWashrooms() {
  const list = []
  for (const [city, area, lat, lng, kinds] of PLACES) {
    ;[...kinds].forEach((k, i) => {
      const id = slug(`${city}-${area}-${k}`)
      const r = rng(hash(id))
      const offset = i === 0 ? 0 : 0.0012
      const w = { id, city, area, lat: +(lat + (r() - 0.5) * offset * 2).toFixed(5), lng: +(lng + (r() - 0.5) * offset * 2).toFixed(5) }
      if (k === 'R') {
        w.type = 'railway'
        w.name = /metro/i.test(area) ? `${area} – women's washroom` : `${area} station – ladies' washroom`
      } else if (k === 'P') {
        w.type = 'public'
        w.name = `${area} public toilet`
      } else if (city === 'Mumbai') {
        return // Mumbai's venues are the real cafés below
      } else {
        w.type = 'partner'
        w.name = `${VENUES[hash(id) % VENUES.length]}, ${area}`
      }
      w.fee = feeFor(w.type, r)
      list.push(w)
    })
  }
  for (const [name, area, lat, lng] of MUMBAI_CAFES) {
    list.push({ id: slug(`mumbai-cafe-${name}`), city: 'Mumbai', area, lat, lng, type: 'cafe', name, fee: 0, real: true })
  }
  return list
}

export const WASHROOMS = buildWashrooms()
export const WASHROOM_BY_ID = Object.fromEntries(WASHROOMS.map((w) => [w.id, w]))

// ---------- filler washrooms: one in every ~400 m square, so one is always within about 300–450 m ----------
const CELL_LAT = 0.0036 // ≈ 400 m
const cellLng = (city) => CELL_LAT / Math.cos((CITIES[city].lat * Math.PI) / 180)
const AREA_POINTS = PLACES.map(([city, area, lat, lng]) => ({ city, area, lat, lng }))

function nearestArea(city, pos) {
  let best = null
  for (const p of AREA_POINTS) {
    if (p.city !== city) continue
    const d = distanceM(pos, p)
    if (!best || d < best.d) best = { area: p.area, d }
  }
  return best && best.d < 4000 ? best.area : city
}

function cellWashroom(city, i, j) {
  const id = `g-${slug(city)}-${i}-${j}`
  if (WASHROOM_BY_ID[id]) return WASHROOM_BY_ID[id]
  const r = rng(hash(id))
  const lat = +((i + 0.25 + r() * 0.5) * CELL_LAT).toFixed(5)
  const lng = +((j + 0.25 + r() * 0.5) * cellLng(city)).toFixed(5)
  const area = nearestArea(city, { lat, lng })
  const partner = r() < 0.35
  const w = { id, city, area, lat, lng, filler: true }
  if (partner) {
    w.type = 'partner'
    w.name = `${VENUES[Math.floor(r() * VENUES.length)]}, near ${area} ${LANDMARKS[Math.floor(r() * LANDMARKS.length)]}`
  } else {
    w.type = 'public'
    const kind = ['public toilet', "women's toilet", 'community toilet', 'pay & use toilet'][Math.floor(r() * 4)]
    w.name = `${area} ${LANDMARKS[Math.floor(r() * LANDMARKS.length)]} ${kind}`
  }
  w.fee = feeFor(w.type, r)
  WASHROOM_BY_ID[id] = w
  return w
}

// Filler washrooms within radiusM of a point (stable: the same square always gives the same washroom).
export function washroomsAround(city, pos, radiusM = 1500) {
  const dLat = radiusM / 111e3
  const lngStep = cellLng(city)
  const dLng = dLat / Math.cos((pos.lat * Math.PI) / 180)
  const out = []
  for (let i = Math.floor((pos.lat - dLat) / CELL_LAT); i <= Math.floor((pos.lat + dLat) / CELL_LAT); i++) {
    for (let j = Math.floor((pos.lng - dLng) / lngStep); j <= Math.floor((pos.lng + dLng) / lngStep); j++) {
      const w = cellWashroom(city, i, j)
      if (distanceM(pos, w) <= radiusM) out.push(w)
    }
  }
  return out
}

// A filler washroom id names its square, so it can be rebuilt (e.g. for "My reports") without a search.
// Washrooms women added through the app (kept in step with the database by Home).
const ADDED = new Map()
export function setAddedPlaces(list) {
  ADDED.clear()
  for (const w of list) ADDED.set(w.id, w)
}

export function washroomById(id) {
  if (WASHROOM_BY_ID[id]) return WASHROOM_BY_ID[id]
  if (ADDED.has(id)) return ADDED.get(id)
  const m = /^g-([a-z]+)-(-?\d+)-(-?\d+)$/.exec(id)
  if (!m) return null
  const city = Object.keys(CITIES).find((c) => slug(c) === m[1])
  return city ? cellWashroom(city, Number(m[2]), Number(m[3])) : null
}

// ---------- sample reports ----------
const NOTES = {
  'water:-1': ['No water in the tap. Carry a bottle.', 'Flush not working today.'],
  'lock:-1': ['Latch is broken. Ask a friend to wait outside.', 'Door does not lock properly.'],
  'clean:-1': ['Floor was wet and dirty.', 'Needs cleaning, avoid if you can.'],
  'safe:-1': ['Men standing near the entrance in the evening.'],
  'light:-1': ['Bulb not working inside.'],
  'clean:1': ['Cleaned recently, floor was dry.', 'Very clean, attendant on duty.', 'Clean and smelled fine.'],
  'water:1': ['Running water and a mug.', 'Water and soap available.'],
  'safe:1': ['Lady attendant at the entrance.', 'Felt safe, lots of women around.'],
  'pads:1': ['Pad vending machine works, ₹5 a pad.', 'Pad machine near the mirror, working.'],
  'baby:1': ['Separate baby care room with a changing table.', 'Baby care room near the entrance, clean.'],
  'lock:1': ['Lock works fine.'],
}
const CAFE_NOTES = ['Staff were happy to let me use it.', 'Ask at the counter, they hand you the key.', 'Clean and well kept.', 'No purchase needed, just asked politely.']
const NOTE_ORDER = ['water:-1', 'lock:-1', 'safe:-1', 'clean:-1', 'light:-1', 'baby:1', 'pads:1', 'safe:1', 'clean:1', 'water:1', 'lock:1']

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

const T0 = Date.now()
const reportCache = new Map()

// Reports are timed relative to when the app opened, so the status looks live.
export function seedFor(w, now = T0) {
  if (w.added) return [] // never invent reports for a place a woman just added
  const key = `${w.id}@${now}`
  if (reportCache.has(key)) return reportCache.get(key)
  const r = rng(hash(w.id + ':reports'))
  // Real cafés lean positive: we make no negative claims about real businesses.
  const quality = w.real ? 0.65 + 0.35 * r() : r()
  const unchecked = !w.real && r() < 0.05
  const count = unchecked ? 0 : 4 + Math.floor(r() * 9)
  const babyRate = { partner: 0.45, venue: 0.45, cafe: 0.35, railway: 0.25, public: 0.08 }[w.type]
  const padsRate = { railway: 0.5, partner: 0.3, venue: 0.3, cafe: 0.2, public: 0.15 }[w.type]
  const baby = r() < babyRate
  const pads = r() < padsRate
  const p = {
    clean: 0.35 + 0.62 * quality,
    water: 0.5 + 0.48 * quality,
    lock: 0.6 + 0.38 * quality,
    light: 0.55 + 0.4 * quality,
    safe: 0.45 + 0.5 * quality,
  }
  const reports = []
  for (let i = 0; i < count; i++) {
    // The newest report is within the last ~8 hours; the rest spread over the past week.
    const age = i === 0 ? Math.pow(r(), 2) * 8 * HOUR + 5 * 60e3 : Math.pow(r(), 1.4) * 7 * 24 * HOUR + 20 * 60e3
    const c = {}
    for (const [k, prob] of Object.entries(p)) {
      if (r() < 0.72) c[k] = r() < prob ? 1 : w.real ? undefined : -1
      if (c[k] === undefined) delete c[k]
    }
    if (r() < 0.55) c.pads = pads ? 1 : w.real ? undefined : -1
    if (r() < (baby ? 0.6 : 0.2)) c.baby = baby ? 1 : w.real ? undefined : -1
    for (const k of Object.keys(c)) if (c[k] === undefined) delete c[k]
    const report = { id: `seed-${w.id}-${i}`, uid: `seed-${w.id}-${i}`, t: now - age, c, seed: true }
    if (r() < 0.45) report.n = w.real ? CAFE_NOTES[Math.floor(r() * CAFE_NOTES.length)] : noteFor(c, r)
    if (!report.n) delete report.n
    reports.push(report)
  }
  reportCache.set(key, reports)
  return reports
}
