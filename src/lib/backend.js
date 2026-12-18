import { firebaseConfig } from './firebaseConfig.js'

export const MODE = firebaseConfig ? 'firebase' : 'demo'

let fb = null
async function firebase() {
  if (fb) return fb
  const [{ initializeApp }, auth, db] = await Promise.all([
    import('firebase/app'),
    import('firebase/auth'),
    import('firebase/database'),
  ])
  const app = initializeApp(firebaseConfig)
  fb = { auth, db, authInstance: auth.getAuth(app), dbInstance: db.getDatabase(app) }
  return fb
}

// ---------- demo mode (this device only) ----------
const DEMO_USER = 'herspot-demo-user'
const DEMO_REPORTS = 'herspot-demo-reports'
const DEMO_PLACES = 'herspot-demo-places'
const demoPlaceListeners = new Set()
const readDemoPlaces = () => JSON.parse(localStorage.getItem(DEMO_PLACES) || '[]')
const demoAuthListeners = new Set()
const demoReportListeners = new Set()
const readDemoReports = () => JSON.parse(localStorage.getItem(DEMO_REPORTS) || '{}')
const emitDemoReports = () => demoReportListeners.forEach((cb) => cb(readDemoReports()))
const emitDemoAuth = () => {
  const u = JSON.parse(localStorage.getItem(DEMO_USER) || 'null')
  demoAuthListeners.forEach((cb) => cb(u))
}
if (MODE === 'demo') {
  window.addEventListener('storage', (e) => {
    if (e.key === DEMO_REPORTS) emitDemoReports()
  })
}

// ---------- auth ----------
export function onAuth(cb) {
  if (MODE === 'demo') {
    demoAuthListeners.add(cb)
    emitDemoAuth()
    return () => demoAuthListeners.delete(cb)
  }
  let unsub = () => {}
  firebase().then(({ auth, authInstance }) => {
    unsub = auth.onAuthStateChanged(authInstance, (u) => cb(u ? { uid: u.uid, phone: u.phoneNumber } : null))
  })
  return () => unsub()
}

let recaptcha = null
export async function sendOtp(phone10) {
  const phone = `+91${phone10}`
  if (MODE === 'demo') {
    return {
      confirm: async (code) => {
        if (code !== '123456') throw Object.assign(new Error('Wrong demo code'), { code: 'auth/invalid-verification-code' })
        localStorage.setItem(DEMO_USER, JSON.stringify({ uid: `demo-${phone10.slice(-4)}`, phone: phone }))
        emitDemoAuth()
      },
    }
  }
  const { auth, authInstance } = await firebase()
  // A brand-new hidden box for every attempt. reCAPTCHA refuses to render twice into the same
  // element, so reusing the button (after a failed send, a resend, or going back) broke sign-in.
  try {
    recaptcha?.clear()
  } catch {
    /* already gone */
  }
  document.getElementById('recaptcha-box')?.remove()
  const box = document.createElement('div')
  box.id = 'recaptcha-box'
  document.body.appendChild(box)
  recaptcha = new auth.RecaptchaVerifier(authInstance, box, { size: 'invisible' })
  const result = await auth.signInWithPhoneNumber(authInstance, phone, recaptcha)
  return { confirm: (code) => result.confirm(code) }
}

// A short-lived proof that she's signed in, for the read-aloud voice service.
export async function getIdToken() {
  if (MODE === 'demo') return null
  const { authInstance } = await firebase()
  return authInstance.currentUser ? authInstance.currentUser.getIdToken() : null
}

export async function signOutUser() {
  if (MODE === 'demo') {
    localStorage.removeItem(DEMO_USER)
    emitDemoAuth()
    return
  }
  const { auth, authInstance } = await firebase()
  await auth.signOut(authInstance)
}

// ---------- reports ----------
// Stored at reports/{washroomId}/{reportId} = { uid, t, c }
export function subscribeReports(cb) {
  if (MODE === 'demo') {
    demoReportListeners.add(cb)
    cb(readDemoReports())
    return () => demoReportListeners.delete(cb)
  }
  let unsub = () => {}
  firebase().then(({ db, dbInstance }) => {
    unsub = db.onValue(
      db.ref(dbInstance, 'reports'),
      (snap) => {
        const raw = snap.val() || {}
        const out = {}
        for (const [wid, reports] of Object.entries(raw)) {
          out[wid] = Object.entries(reports).map(([id, r]) => ({ id, ...r }))
        }
        cb(out)
      },
      (err) => console.error('reports subscription failed', err),
    )
  })
  return () => unsub()
}

export async function addReport(wid, uid, c) {
  if (MODE === 'demo') {
    const all = readDemoReports()
    const id = `r${Date.now()}`
    all[wid] = [...(all[wid] || []), { id, uid, t: Date.now(), c }]
    localStorage.setItem(DEMO_REPORTS, JSON.stringify(all))
    emitDemoReports()
    return
  }
  const { db, dbInstance } = await firebase()
  await db.push(db.ref(dbInstance, `reports/${wid}`), { uid, t: db.serverTimestamp(), c })
}

export async function deleteMyData(uid, liveReports) {
  const mine = []
  for (const [wid, list] of Object.entries(liveReports)) {
    for (const r of list) if (r.uid === uid) mine.push([wid, r.id])
  }
  if (MODE === 'demo') {
    const all = readDemoReports()
    for (const [wid, id] of mine) all[wid] = (all[wid] || []).filter((r) => r.id !== id)
    localStorage.setItem(DEMO_REPORTS, JSON.stringify(all))
    emitDemoReports()
    localStorage.removeItem(DEMO_USER)
    emitDemoAuth()
    return
  }
  const { db, dbInstance, auth, authInstance } = await firebase()
  const updates = {}
  for (const [wid, id] of mine) updates[`reports/${wid}/${id}`] = null
  if (mine.length) await db.update(db.ref(dbInstance), updates)
  const user = authInstance.currentUser
  try {
    if (user) await auth.deleteUser(user)
  } catch {
    await auth.signOut(authInstance)
  }
}

// ---------- washrooms women added ----------
// Stored at places/{id} = { uid, t, name, type, lat, lng, city, fee? }. Shown as "New" until another woman reports on it.
export function subscribePlaces(cb) {
  if (MODE === 'demo') {
    demoPlaceListeners.add(cb)
    cb(readDemoPlaces())
    return () => demoPlaceListeners.delete(cb)
  }
  let unsub = () => {}
  firebase().then(({ db, dbInstance }) => {
    unsub = db.onValue(
      db.ref(dbInstance, 'places'),
      (snap) => cb(Object.entries(snap.val() || {}).map(([key, p]) => ({ ...p, id: `u-${key}`, added: true }))),
      (err) => console.error('places subscription failed', err),
    )
  })
  return () => unsub()
}

// Returns the new washroom's id.
export async function addPlace(uid, place) {
  const entry = { uid, t: Date.now(), name: place.name, type: place.type, lat: place.lat, lng: place.lng, city: place.city }
  if (place.fee) entry.fee = place.fee
  if (MODE === 'demo') {
    const id = `u-d${Date.now()}`
    const all = [...readDemoPlaces(), { ...entry, id, added: true }]
    localStorage.setItem(DEMO_PLACES, JSON.stringify(all))
    demoPlaceListeners.forEach((cb) => cb(all))
    return id
  }
  const { db, dbInstance } = await firebase()
  const ref = await db.push(db.ref(dbInstance, 'places'), { ...entry, t: db.serverTimestamp() })
  return `u-${ref.key}`
}

// ---------- usage events for testing (no location, no phone number) ----------
const SESSION = Math.random().toString(36).slice(2, 10)
export async function track(event, data = {}) {
  const payload = { e: event, s: SESSION, t: Date.now(), ...data }
  if (MODE === 'demo') {
    if (import.meta.env.DEV) console.debug('[track]', payload)
    return
  }
  try {
    const { db, dbInstance, authInstance } = await firebase()
    const uid = authInstance.currentUser?.uid
    if (!uid) return
    await db.push(db.ref(dbInstance, 'events'), { ...payload, uid, t: db.serverTimestamp() })
  } catch {
    // usage tracking must never break the app
  }
}

// ---------- feedback (asked when she signs out) ----------
// Stored at feedback/{id} = { uid, t, rating 1–5, tags?, text? }. Never shown to other users.
export async function sendFeedback(uid, { rating, tags = [], text = '' }) {
  const entry = { uid, rating, t: Date.now() }
  if (tags.length) entry.tags = tags.join(',')
  if (text.trim()) entry.text = text.trim().slice(0, 500)
  if (MODE === 'demo') {
    const all = JSON.parse(localStorage.getItem('herspot-demo-feedback') || '[]')
    localStorage.setItem('herspot-demo-feedback', JSON.stringify([...all, entry]))
    return
  }
  const { db, dbInstance } = await firebase()
  await db.push(db.ref(dbInstance, 'feedback'), { ...entry, t: db.serverTimestamp() })
}
