export function distanceM(a, b) {
  const R = 6371e3
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export function formatDistance(m) {
  if (m < 1000) return `${Math.round(m / 10) * 10} m`
  return `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`
}

export function walkMinutes(m) {
  return Math.max(1, Math.round(m / 75))
}

export function timeAgo(t, now = Date.now()) {
  const min = Math.round((now - t) / 60e3)
  if (min < 1) return 'just now'
  if (min < 60) return `${min} min ago`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  return `${d} day${d > 1 ? 's' : ''} ago`
}

export function timeAgoHi(t, now = Date.now()) {
  const min = Math.round((now - t) / 60e3)
  if (min < 1) return 'अभी'
  if (min < 60) return `${min} मिनट पहले`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} घंटे पहले`
  return `${Math.round(h / 24)} दिन पहले`
}

export function directionsUrl(w) {
  return `https://www.google.com/maps/dir/?api=1&destination=${w.lat},${w.lng}&travelmode=walking`
}
