import { useEffect, useRef, useState } from 'react'
import { MODE, sendOtp, track } from '../lib/backend.js'
import Mascot, { Clouds } from './Mascot.jsx'
import Icon from './Icons.jsx'
import { authError, NO_SMS, phoneProblem, typingHint } from '../lib/signinErrors.js'

const RESEND_AFTER = 30

const ACTION_LABEL = { edit: 'Edit number', retry: 'Try again', resend: 'Send a new code', reload: 'Reload page' }

// One look for every sign-in problem: a soft card with an icon, a short title, one line of help and,
// when there is one, the next step as a button. tone 'info' is for "maybe" problems (no SMS yet).
function Notice({ msg, tone = 'error', onAction, secondary }) {
  return (
    <div className={`notice notice-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <span className="notice-icon" aria-hidden="true">
        {tone === 'error' ? '!' : <Icon name="info" />}
      </span>
      <div className="notice-text">
        <strong>{msg.title}</strong>
        <span>{msg.body}</span>
        {(msg.action || secondary) && (
          <span className="notice-actions">
            {msg.action && (
              <button className="notice-btn" onClick={() => onAction(msg.action)}>
                {ACTION_LABEL[msg.action]}
              </button>
            )}
            {secondary}
          </span>
        )}
      </div>
    </div>
  )
}

export default function SignIn({ onBack }) {
  const [step, setStep] = useState('number')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [shake, setShake] = useState(0)
  const [wait, setWait] = useState(0)
  const [bye] = useState(() => {
    const v = sessionStorage.getItem('herspot-bye')
    sessionStorage.removeItem('herspot-bye')
    return v === 'thanks'
  })
  const confirmRef = useRef(null)
  const codeInput = useRef(null)
  const phoneInput = useRef(null)
  const hint = step === 'number' ? typingHint(phone) : null
  const fail = (msg) => {
    setError(msg)
    setShake((n) => n + 1)
  }
  const editNumber = () => {
    setStep('number')
    setCode('')
    setError(null)
    setTimeout(() => phoneInput.current?.focus(), 50)
  }
  const onAction = (a) => {
    if (a === 'edit') editNumber()
    else if (a === 'reload') window.location.reload()
    else if (a === 'resend') send()
    else if (step === 'code') verify()
    else send()
  }

  useEffect(() => {
    track('signin_view')
  }, [])

  useEffect(() => {
    if (wait <= 0) return
    const id = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(id)
  }, [wait])

  const send = async () => {
    setError(null)
    const problem = phoneProblem(phone)
    if (problem) {
      track('signin_error', { at: 'number', code: problem.title })
      return fail(problem)
    }
    setBusy(true)
    try {
      confirmRef.current = await sendOtp(phone)
      track('signin_otp_sent')
      setStep('code')
      setCode('')
      setWait(RESEND_AFTER)
      setTimeout(() => codeInput.current?.focus(), 50)
    } catch (e) {
      track('signin_error', { at: 'send', code: e?.code || 'unknown' })
      fail(authError(e))
    } finally {
      setBusy(false)
    }
  }

  const verify = async (value = code) => {
    if (value.length !== 6) return
    setError(null)
    setBusy(true)
    sessionStorage.setItem('herspot-greet', '1')
    try {
      await confirmRef.current.confirm(value)
      track('signin_success')
    } catch (e) {
      sessionStorage.removeItem('herspot-greet')
      track('signin_error', { at: 'verify', code: e?.code || 'unknown' })
      fail(authError(e))
      setCode('')
      setBusy(false)
      setTimeout(() => codeInput.current?.focus(), 50)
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
              editNumber()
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
        <Mascot size={124} mood={error || hint || step === 'code' ? 'look' : 'happy'} prop="phone" />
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
                <div key={`p${shake}`} className={`phone-field ${hint || error ? 'bad' : ''} ${shake ? 'shake' : ''}`}>
                  <span>+91</span>
                  <input
                    ref={phoneInput}
                    id="phone"
                    aria-invalid={Boolean(hint || error)}
                    aria-describedby="phone-help"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={10}
                    placeholder="10-digit number"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
                      setError(null)
                    }}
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
                <button className="link-btn" onClick={editNumber}>
                  Change number
                </button>
              </p>
              <div key={`c${shake}`} className={`phone-field ${error ? 'bad' : ''} ${shake ? 'shake' : ''}`}>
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
                    if (v) setError(null)
                    if (v.length === 6) verify(v)
                  }}
                />
              </div>
              <div>
                {wait > 0 ? (
                  <p className="form-note">Didn't get it? You can resend in {wait} s.</p>
                ) : (
                  !error && (
                    <Notice
                      msg={NO_SMS}
                      tone="info"
                      onAction={onAction}
                      secondary={
                        <button className="notice-btn" onClick={send} disabled={busy}>
                          Resend code
                        </button>
                      }
                    />
                  )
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
          <div id="phone-help">
            {(error || hint) && (
              <Notice
                msg={error || hint}
                onAction={onAction}
                secondary={
                  step === 'code' && wait <= 0 && error?.action !== 'resend' ? (
                    <button className="notice-btn" onClick={send} disabled={busy}>
                      Resend code
                    </button>
                  ) : null
                }
              />
            )}
          </div>
        </div>
        <div className="panel-foot">
          {step === 'number' ? (
            <button id="send-otp" className="btn btn-primary btn-block" onClick={send} disabled={busy || phone.length !== 10 || Boolean(hint)}>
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
