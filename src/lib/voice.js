import { CONDITIONS } from './conditions.js'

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
  padBin: ['pad', 'dustbin', 'bin', 'पैड'],
  safe: ['safe', 'surakshit', 'सुरक्षित', 'सेफ'],
  baby: ['baby', 'bachcha', 'bacche', 'diaper', 'nappy', 'feeding', 'care room', 'mother', 'फीडिंग', 'बच्चा', 'बच्चे', 'बेबी'],
  free: ['free', 'muft', 'मुफ्त', 'मुफ़्त', 'फ्री'],
}

export function parseQuery(text, areas) {
  const t = text.toLowerCase()
  const filters = Object.entries(WORDS)
    .filter(([, words]) => words.some((w) => t.includes(w)))
    .map(([k]) => k)
  const area = areas
    .filter((a) => t.includes(a.toLowerCase()))
    .sort((a, b) => b.length - a.length)[0]
  return { filters, area: area || null }
}

export function speak(text, lang) {
  if (!canSpeak) return
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN'
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang === u.lang)
  if (voice) u.voice = voice
  u.rate = 0.95
  window.speechSynthesis.speak(u)
}

export function stopSpeaking() {
  if (canSpeak) window.speechSynthesis.cancel()
}

export function conditionLabel(key, lang) {
  const c = CONDITIONS.find((x) => x.key === key)
  return lang === 'hi' ? c.hi : c.label.toLowerCase()
}
