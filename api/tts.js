// Read-aloud voice: turns text into speech with ElevenLabs. Runs on Vercel, so the API key never reaches the app.
// Settings (Vercel → Project → Settings → Environment Variables):
//   ELEVENLABS_API_KEY   required
//   ELEVENLABS_VOICE_ID  optional, defaults to a calm, warm female voice
//   ELEVENLABS_MODEL     optional, defaults to eleven_flash_v2_5 (fast, English + Hindi)
import { createRemoteJWKSet, jwtVerify } from 'jose'

const PROJECT = 'herspot-c319d'
const JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'))
const DEFAULT_VOICE = 'EXAVITQu4vr4xnSDxMaL' // ElevenLabs "Sarah": soft, warm, reassuring
const MAX_CHARS = 1200 // one washroom read aloud is ~500 characters

// Only signed-in HerSpot users can use the voice (it spends ElevenLabs credits).
export async function verifyUser(authorization, jwks = JWKS) {
  const token = (authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer: `https://securetoken.google.com/${PROJECT}`, audience: PROJECT })
    return payload.sub || null
  } catch {
    return null
  }
}

export default async function handler(req, res, deps = {}) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'POST only' })
  }
  const key = process.env.ELEVENLABS_API_KEY
  if (!key) return res.status(503).json({ error: 'voice not configured' })
  const uid = await (deps.verify || verifyUser)(req.headers.authorization)
  if (!uid) return res.status(401).json({ error: 'sign in first' })

  const { text, lang } = req.body || {}
  if (typeof text !== 'string' || !text.trim()) return res.status(400).json({ error: 'text required' })
  if (text.length > MAX_CHARS) return res.status(413).json({ error: 'text too long' })

  const voice = process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE
  const model = process.env.ELEVENLABS_MODEL || 'eleven_flash_v2_5'
  const body = {
    text,
    model_id: model,
    // Calm and steady: high stability, no exaggerated style, a touch slower than normal.
    voice_settings: { stability: 0.7, similarity_boost: 0.75, style: 0, use_speaker_boost: true, speed: 0.92 },
  }
  if (/v2_5/.test(model)) body.language_code = lang === 'hi' ? 'hi' : 'en'

  const call = (v) =>
    (deps.fetch || fetch)(`https://api.elevenlabs.io/v1/text-to-speech/${v}?output_format=mp3_44100_64`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify(body),
    })
  let r = await call(voice)
  // Voice Library voices need a paid ElevenLabs plan. On the free plan, use the built-in calm voice instead,
  // so read-aloud keeps working; the chosen voice takes over automatically once the plan allows it.
  if (r.status === 402 && voice !== DEFAULT_VOICE) r = await call(DEFAULT_VOICE)
  if (!r.ok) {
    console.error('elevenlabs failed', r.status, (await r.text()).slice(0, 300))
    return res.status(502).json({ error: 'voice service failed', status: r.status })
  }
  const audio = Buffer.from(await r.arrayBuffer())
  res.setHeader('Content-Type', 'audio/mpeg')
  res.setHeader('Cache-Control', 'private, max-age=3600')
  return res.status(200).send(audio)
}
