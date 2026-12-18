import { test } from 'node:test'
import assert from 'node:assert/strict'
import handler, { verifyUser } from './tts.js'

function mockRes() {
  const r = { code: 0, headers: {}, body: null }
  r.status = (c) => ((r.code = c), r)
  r.json = (b) => ((r.body = b), r)
  r.send = (b) => ((r.body = b), r)
  r.setHeader = (k, v) => (r.headers[k] = v)
  return r
}
const req = (over = {}) => ({ method: 'POST', headers: { authorization: 'Bearer t' }, body: { text: 'Hello', lang: 'en' }, ...over })
const ok = { verify: async () => 'user-1' }

test('tts: not configured without a key', async () => {
  delete process.env.ELEVENLABS_API_KEY
  const res = mockRes()
  await handler(req(), res, ok)
  assert.equal(res.code, 503)
})

test('tts: rejects anyone not signed in, and bad tokens', async () => {
  process.env.ELEVENLABS_API_KEY = 'k'
  const res = mockRes()
  await handler(req(), res, { verify: async () => null })
  assert.equal(res.code, 401)
  assert.equal(await verifyUser(''), null)
  assert.equal(await verifyUser('Bearer not-a-jwt'), null)
})

test('tts: rejects GET, empty and over-long text', async () => {
  process.env.ELEVENLABS_API_KEY = 'k'
  for (const [r, code] of [
    [req({ method: 'GET' }), 405],
    [req({ body: { text: '  ' } }), 400],
    [req({ body: { text: 'x'.repeat(1201) } }), 413],
  ]) {
    const res = mockRes()
    await handler(r, res, ok)
    assert.equal(res.code, code)
  }
})

test('tts: asks ElevenLabs for a calm voice in the right language and returns mp3', async () => {
  process.env.ELEVENLABS_API_KEY = 'secret'
  delete process.env.ELEVENLABS_VOICE_ID
  let call
  const fakeFetch = async (url, init) => {
    call = { url, init, body: JSON.parse(init.body) }
    return { ok: true, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer }
  }
  const res = mockRes()
  await handler(req({ body: { text: 'नमस्ते', lang: 'hi' } }), res, { ...ok, fetch: fakeFetch })
  assert.equal(res.code, 200)
  assert.equal(res.headers['Content-Type'], 'audio/mpeg')
  assert.match(call.url, /text-to-speech\/EXAVITQu4vr4xnSDxMaL/)
  assert.equal(call.init.headers['xi-api-key'], 'secret')
  assert.equal(call.body.language_code, 'hi')
  assert.ok(call.body.voice_settings.stability >= 0.6 && call.body.voice_settings.speed < 1)
})

test('tts: a failing voice service gives 502, not a crash', async () => {
  process.env.ELEVENLABS_API_KEY = 'k'
  const res = mockRes()
  const orig = console.error
  console.error = () => {}
  await handler(req(), res, { ...ok, fetch: async () => ({ ok: false, status: 401, text: async () => 'bad key' }) })
  console.error = orig
  assert.equal(res.code, 502)
})

test('tts: a paid-only voice on a free plan falls back to the built-in calm voice', async () => {
  process.env.ELEVENLABS_API_KEY = 'k'
  process.env.ELEVENLABS_VOICE_ID = 'LIBRARY-VOICE'
  const urls = []
  const fakeFetch = async (url) => {
    urls.push(url)
    return /LIBRARY-VOICE/.test(url) ? { ok: false, status: 402, text: async () => 'paid_plan_required' } : { ok: true, arrayBuffer: async () => new Uint8Array([1]).buffer }
  }
  const res = mockRes()
  await handler(req(), res, { ...ok, fetch: fakeFetch })
  assert.equal(res.code, 200)
  assert.equal(urls.length, 2)
  assert.match(urls[1], /EXAVITQu4vr4xnSDxMaL/)
  delete process.env.ELEVENLABS_VOICE_ID
})
