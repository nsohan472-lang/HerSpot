import { useEffect, useMemo, useRef, useState } from 'react'
import Sheet from './Sheet.jsx'
import Icon from './Icons.jsx'
import { CONDITIONS, CONDITION_TILE, VALUE_LABEL } from '../lib/conditions.js'
import Mascot from './Mascot.jsx'
import { washroomStatus } from '../lib/status.js'
import { track } from '../lib/backend.js'

export default function ReportSheet({ w, reports, uid, initial, onSubmit, onClose }) {
  const [answers, setAnswers] = useState(initial || {})
  const [done, setDone] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const started = useRef(Date.now())
  const count = Object.keys(answers).length
  const before = useMemo(() => washroomStatus(reports), [reports])

  useEffect(() => {
    track('report_open', { quick: !!initial })
  }, [initial])

  const set = (key, v) => {
    setAnswers((a) => {
      const next = { ...a }
      if (next[key] === v) delete next[key]
      else next[key] = v
      return next
    })
  }

  // Chips cycle: not noticed → yes → no → not noticed.
  const cycle = (key) =>
    setAnswers((a) => {
      const next = { ...a }
      if (next[key] === undefined) next[key] = 1
      else if (next[key] === 1) next[key] = -1
      else delete next[key]
      return next
    })

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await onSubmit(answers)
      const after = washroomStatus([...reports, { uid, t: Date.now(), c: answers }])
      track('report_submitted', { ms: Date.now() - started.current, n: count, quick: !!initial })
      setDone(
        Object.keys(answers).map((k) => ({
          key: k,
          label: CONDITIONS.find((c) => c.key === k).label,
          from: before.conditions[k].value,
          to: after.conditions[k].value,
          n: after.conditions[k].confirmed,
        })),
      )
    } catch (e) {
      console.error(e)
      setError('Your report could not be saved. Please check your internet and try again.')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <Sheet title="Thank you" onClose={() => onClose(true)} label="Report saved">
        <div className="thanks">
          <Mascot size={84} mood="happy" prop="stars" />
          <p className="lead">Your report is live. The next woman who looks here will see it straight away.</p>
          <div className="changes">
            {done.map((d) => (
              <div key={d.key}>
                <span>{d.label}</span>
                <span>
                  {d.from !== d.to && <span className="card-meta">{VALUE_LABEL[d.from]} → </span>}
                  <span className={`cond-value v-${d.to}`}>{VALUE_LABEL[d.to]}</span>
                  {(d.to === 'yes' || d.to === 'no') && (
                    <span className="card-meta">
                      {' '}
                      · {d.n} {d.n === 1 ? 'woman' : 'women'}
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
          <button className="btn btn-primary btn-block" onClick={() => onClose(true)}>
            Done
          </button>
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet
      title={initial ? 'Still true?' : 'Was it clean?'}
      sub={w.name}
      onBack={() => onClose(false)}
      backLabel="Back to washroom details"
      onClose={() => onClose(true)}
      label="Report this washroom"
    >
      {/* The one question that matters most: two big buttons, so a report can be two taps. */}
      <div className="quick" role="group" aria-label="Was it clean?">
        <button className={`quick-btn yes ${answers.clean === 1 ? 'on' : ''}`} aria-pressed={answers.clean === 1} onClick={() => set('clean', 1)}>
          <span className="quick-face" aria-hidden="true">
            👍
          </span>
          Clean
        </button>
        <button className={`quick-btn no ${answers.clean === -1 ? 'on' : ''}`} aria-pressed={answers.clean === -1} onClick={() => set('clean', -1)}>
          <span className="quick-face" aria-hidden="true">
            👎
          </span>
          Not clean
        </button>
      </div>

      <div className="more-head">
        <span>Anything else? (optional)</span>
        <span className="more-hint">Tap once ✓ · twice ✗</span>
      </div>
      <div className="tri-chips">
        {CONDITIONS.filter((c) => c.key !== 'clean').map((c) => {
          const v = answers[c.key]
          const state = v === 1 ? 'yes' : v === -1 ? 'no' : 'none'
          return (
            <button
              key={c.key}
              className={`tri tri-${state}`}
              aria-label={`${c.label}: ${state === 'yes' ? 'yes' : state === 'no' ? 'no' : 'not noticed'}. Tap to change.`}
              onClick={() => {
                cycle(c.key)
              }}
            >
              <span className="tri-tile" style={{ background: CONDITION_TILE[c.key] }}>
                <Icon name={c.key} size={15} />
              </span>
              {c.label}
              <span className="tri-mark" aria-hidden="true">
                {state === 'yes' ? '✓' : state === 'no' ? '✗' : ''}
              </span>
            </button>
          )
        })}
      </div>
      {error && (
        <p className="error" role="alert" style={{ marginTop: 12 }}>
          {error}
        </p>
      )}
      <div className="sheet-foot sheet-sticky">
        <button className="btn btn-primary btn-block" disabled={!count || busy} onClick={submit}>
          {busy ? 'Saving…' : initial ? 'Confirm' : count ? `Send${count > 1 ? ` ${count} answers` : ''}` : 'Tap what you noticed'}
        </button>
        <p className="form-note" style={{ textAlign: 'center' }}>
          {initial ? "Change anything that's different first. " : ''}Anonymous: no name or number.
        </p>
      </div>
    </Sheet>
  )
}
