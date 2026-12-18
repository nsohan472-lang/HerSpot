import { distanceM } from './geo.js'

// Women can add a washroom that's missing from the map. These rules keep the map trustworthy:
// a real name, a sensible spot, no duplicates, and a daily cap so one account can't flood it.

export const ADD_TYPES = [
  ['public', 'Public toilet'],
  ['railway', 'Railway / metro'],
  ['cafe', 'Café / restaurant'],
  ['venue', 'Shop, mall or hotel'],
]
export const FEE_OPTIONS = [5, 10, 20]
export const DUPLICATE_M = 60
export const DAILY_LIMIT = 5
const DAY = 24 * 3600e3

// India's bounding box: a pin outside it is a mistake.
const inIndia = (lat, lng) => lat >= 6 && lat <= 37.5 && lng >= 68 && lng <= 98

export function cleanName(s) {
  return String(s || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
}

// Returns null when the place can be added, otherwise a short reason to show her.
export function placeProblem({ name, type, lat, lng, fee }) {
  const n = cleanName(name)
  if (n.length < 3) return 'Add a name so other women can find it, e.g. "Phoenix Mall, level 2".'
  if (!/[a-zA-Zऀ-ॿ]/.test(n)) return 'The name needs some letters, not just numbers.'
  if (!ADD_TYPES.some(([k]) => k === type)) return 'Choose what kind of place it is.'
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !inIndia(lat, lng)) return 'Move the pin onto the washroom on the map.'
  if (fee != null && !FEE_OPTIONS.includes(fee)) return 'Choose the fee.'
  return null
}

// Washrooms already on the map within DUPLICATE_M of the pin, nearest first.
export function nearbyDuplicates(pos, items, max = 3) {
  return items
    .map((w) => ({ w, d: distanceM(pos, w) }))
    .filter((x) => x.d <= DUPLICATE_M)
    .sort((a, b) => a.d - b.d)
    .slice(0, max)
}

export function addsLeftToday(added, uid, now = Date.now()) {
  const mine = added.filter((p) => p.uid === uid && now - p.t < DAY).length
  return Math.max(0, DAILY_LIMIT - mine)
}

// "New" until a woman other than the one who added it has reported on it.
export function isUnconfirmed(w, liveReports = []) {
  return !!w.added && !liveReports.some((r) => r.uid !== w.uid)
}
