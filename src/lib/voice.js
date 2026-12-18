import { CONDITIONS } from './conditions.js'
import { MODE, getIdToken } from './backend.js'

const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)
export const canListen = !!Recognition
export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

export function listen(lang, { onResult, onError, onEnd }) {
  const rec = new Recognition()
  rec.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'
  rec.interimResults = false
  rec.maxAlternatives = 1
  rec.onresult = (e) => onResult(e.results[0][0].transcript)
  rec.onerror = (e) => onError?.(e.error)
  rec.onend = () => onEnd?.()
  rec.start()
  return () => rec.abort()
}

const WORDS = {
  clean: ['clean', 'saaf', 'saf', 'साफ', 'साफ़', 'सफाई', 'सफ़ाई'],
  water: ['water', 'pani', 'paani', 'पानी'],
  lock: ['lock', 'latch', 'kundi', 'taala', 'tala', 'कुंडी', 'ताला'],
  light: ['light', 'roshni', 'batti', 'रोशनी', 'बत्ती', 'लाइट'],
  pads: ['pad', 'pads', 'vending', 'machine', 'sanitary', 'पैड', 'मशीन'],
  safe: ['safe', 'surakshit', 'सुरक्षित', 'सेफ'],
  baby: ['baby', 'bachcha', 'bacche', 'diaper', 'nappy', 'feeding', 'care room', 'mother', 'फीडिंग', 'बच्चा', 'बच्चे', 'बेबी'],
}

export function parseQuery(text, areas) {
  const t = text.toLowerCase()
  const filters = Object.entries(WORDS)
    .filter(([, words]) => words.some((w) => t.includes(w)))
    .map(([k]) => k)
  const area = areas.filter((a) => t.includes(a.toLowerCase())).sort((a, b) => b.length - a.length)[0]
  return { filters, area: area || null }
}

// ---------- speaking ----------
// First choice: the calm ElevenLabs voice (via /api/tts). If it isn't set up, fails or is blocked, the phone's own voice.
// A real 50 ms silent WAV, played inside her tap to unlock audio on phones.
const SILENT = (() => {
  const n = 400 // 8 kHz × 0.05 s
  const b = new DataView(new ArrayBuffer(44 + n))
  const w = (o, str) => [...str].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)))
  w(0, 'RIFF')
  b.setUint32(4, 36 + n, true)
  w(8, 'WAVE')
  w(12, 'fmt ')
  b.setUint32(16, 16, true)
  b.setUint16(20, 1, true)
  b.setUint16(22, 1, true)
  b.setUint32(24, 8000, true)
  b.setUint32(28, 8000, true)
  b.setUint16(32, 1, true)
  b.setUint16(34, 8, true)
  w(36, 'data')
  b.setUint32(40, n, true)
  for (let i = 0; i < n; i++) b.setUint8(44 + i, 128)
  let bin = ''
  for (let i = 0; i < b.byteLength; i++) bin += String.fromCharCode(b.getUint8(i))
  return `data:audio/wav;base64,${btoa(bin)}`
})()
let cloud = MODE === 'firebase'
export const canReadAloud = canSpeak || MODE === 'firebase'
let audio = null
let aborter = null
let endCb = null

async function cloudSpeak(text, lang, el) {
  const token = await getIdToken()
  if (!token) return false
  aborter = new AbortController()
  const r = await fetch('/api/tts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ text, lang }),
    signal: aborter.signal,
  })
  if (r.status === 503 || r.status === 404) cloud = false // not set up: stop trying this session
  if (!r.ok) return false
  const url = URL.createObjectURL(await r.blob())
  if (audio !== el) return true // stopped or replaced while loading
  el.src = url
  el.onended = () => {
    URL.revokeObjectURL(url)
    endCb?.()
  }
  await el.play()
  return true
}

// onEnd is called when speech finishes or is stopped.
export function speak(text, lang, { onEnd } = {}) {
  stopSpeaking()
  endCb = onEnd
  if (cloud) {
    // Create and "unlock" the audio element now, inside her tap, so phones allow it to play later.
    const el = new Audio(SILENT)
    el.play().catch(() => {})
    audio = el
    cloudSpeak(text, lang, el)
      .then((ok) => ok || (audio === el && browserSpeak(text, lang)))
      .catch((e) => e?.name !== 'AbortError' && audio === el && browserSpeak(text, lang))
    return
  }
  browserSpeak(text, lang)
}

function browserSpeak(text, lang) {
  if (!canSpeak) return endCb?.()
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang === u.lang)
  if (voice) u.voice = voice
  u.rate = 0.95
  u.onend = () => endCb?.()
  window.speechSynthesis.speak(u)
}

export function stopSpeaking() {
  aborter?.abort()
  aborter = null
  if (audio) {
    audio.pause()
    audio = null
  }
  if (canSpeak) window.speechSynthesis.cancel()
  const cb = endCb
  endCb = null
  cb?.()
}

export function conditionLabel(key, lang) {
  const c = CONDITIONS.find((x) => x.key === key)
  return lang === 'hi' ? c.hi : c.label.toLowerCase()
}
