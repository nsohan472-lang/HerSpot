import { useEffect, useRef, useState } from 'react'
import { MODE, sendOtp, track } from '../lib/backend.js'
import Mascot, { Clouds } from './Mascot.jsx'
import Icon from './Icons.jsx'

const RESEND_AFTER = 30

function friendlyError(e) {
  const code = e?.code || ''
  if (code.includes('invalid-phone-number')) return 'That number does not look right. Please check the 10 digits.'
  if (code.includes('too-many-requests')) return 'Too many tries. Please wait a few minutes and try again.'
  if (code.includes('invalid-verification-code')) return 'That code is not right. Please check the SMS and try again.'
  if (code.includes('code-expired')) return 'That code has expired. Tap "Resend code".'
  if (code.includes('billing') || code.includes('quota')) return 'We could not send the SMS right now. Please try again shortly.'
  return e?.message?.startsWith('Firebase') ? 'Something went wrong. Please try again.' : e?.message || 'Something went wrong.'
}

export default function SignIn({ onBack }) {
  const [step, setStep] = useState('number')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [wait, setWait] = useState(0)
  const [bye] = useState(() => {
    const v = sessionStorage.getItem('herspot-bye')
    sessionStorage.removeItem('herspot-bye')
    return v === 'thanks'
  })
  const confirmRef = useRef(null)
  const codeInput = useRef(null)

  useEffect(() => {
    track('signin_view')
  }, [])

  useEffect(() => {
    if (wait <= 0) return
    const id = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(id)
  }, [wait])

  const send = async () => {
    setError('')
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Please enter a 10-digit Indian mobile number.')
      return
    }
    setBusy(true)
    try {
      confirmRef.current = await sendOtp(phone, 'send-otp')
      track('signin_otp_sent')
      setStep('code')
      setWait(RESEND_AFTER)
      setTimeout(() => codeInput.current?.focus(), 50)
    } catch (e) {
      track('signin_error', { at: 'send', code: e?.code || 'unknown' })
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  const verify = async (value = code) => {
    if (value.length !== 6) return
    setError('')
    setBusy(true)
    sessionStorage.setItem('herspot-greet', '1')
    try {
      await confirmRef.current.confirm(value)
      track('signin_success')
    } catch (e) {
      sessionStorage.removeItem('herspot-greet')
      track('signin_error', { at: 'verify', code: e?.code || 'unknown' })
      setError(friendlyError(e))
      setBusy(false)
    }
  }

  return (
    <div className="screen">
      <div className="hero short">
        <div className="hero-top">
          <button
            className="icon-btn hero-back"
            aria-label={step === 'code' ? 'Back to mobile number' : 'Back to welcome'}
            onClick={() => {
              if (step === 'number') return onBack?.()
              setStep('number')
              setCode('')
              setError('')
            }}
          >
            <Icon name="back" />
          </button>
          <div className="wordmark" style={{ marginRight: 'auto', marginLeft: 8 }}>
            Her<span>Spot</span>
          </div>
        </div>
        <span className="sparkle" style={{ top: '36%', left: '22%' }}>
          ✦
        </span>
        <Mascot size={124} mood={step === 'code' ? 'look' : 'happy'} prop="phone" />
        <Clouds />
      </div>
      <div className="panel">
        <div className="panel-body">
          {step === 'number' ? (
            <>
              <h1>Sign in with your mobile number</h1>
              <p className="lead">So every report comes from a real person. Your number is never shown to anyone.</p>
              <div>
                <label className="field-label" htmlFor="phone">
                  Mobile number
                </label>
                <div className="phone-field">
                  <span>+91</span>
                  <input
                    id="phone"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={10}
                    placeholder="98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    onKeyDown={(e) => e.key === 'Enter' && send()}
                    autoFocus
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <h1>Enter the 6-digit code</h1>
              <p className="lead">
                We sent it by SMS to +91 {phone.slice(0, 5)} {phone.slice(5)}.{' '}
                <button
                  className="link-btn"
                  onClick={() => {
                    setStep('number')
                    setCode('')
                    setError('')
                  }}
                >
                  Change number
                </button>
              </p>
              <div className="phone-field">
                <input
                  ref={codeInput}
                  className="otp-input"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="••••••"
                  aria-label="One-time code"
                  value={code}
                  onChange={(e) => {
                    const v = e.target.value.replace(/\D/g, '').slice(0, 6)
                    setCode(v)
                    if (v.length === 6) verify(v)
                  }}
                />
              </div>
              <div>
                {wait > 0 ? (
                  <p className="form-note">Didn't get it? You can resend in {wait} s.</p>
                ) : (
                  <button className="link-btn" onClick={send} disabled={busy}>
                    Resend code
                  </button>
                )}
              </div>
            </>
          )}
          {step === 'number' && bye && (
            <p className="bye-note" role="status">
              Thank you for your feedback. You're signed out; see you soon.
            </p>
          )}
          {MODE === 'demo' && <p className="demo-note">Demo mode: any number works, and the code is 123456.</p>}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="panel-foot">
          {step === 'number' ? (
            <button id="send-otp" className="btn btn-primary btn-block" onClick={send} disabled={busy || phone.length !== 10}>
              {busy ? 'Sending…' : 'Send code'}
            </button>
          ) : (
            <button className="btn btn-primary btn-block" onClick={() => verify()} disabled={busy || code.length !== 6}>
              {busy ? 'Checking…' : 'Continue'}
            </button>
          )}
          <p className="form-note" style={{ textAlign: 'center' }}>
            No password needed. You stay signed in on this phone.
          </p>
        </div>
      </div>
    </div>
  )
}
