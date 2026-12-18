import { useEffect, useMemo, useRef, useState } from 'react'
import Sheet from './Sheet.jsx'
import Icon from './Icons.jsx'
import { CONDITIONS, CONDITION_TILE, VALUE_LABEL } from '../lib/conditions.js'
import Mascot from './Mascot.jsx'
import { washroomStatus } from '../lib/status.js'
import { track } from '../lib/backend.js'

const TIP_KEY = 'herspot-tip-report'

export default function ReportSheet({ w, reports, uid, initial, onSubmit, onClose }) {
  const [answers, setAnswers] = useState(initial || {})
  const [done, setDone] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [tip, setTip] = useState(() => !localStorage.getItem(TIP_KEY))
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
          <Mascot size={120} mood="happy" prop="stars" />
          <p className="lead">Your report is live. The next woman who looks here will see it straight away.</p>
          <div className="changes">
            {done.map((d) => (
              <div key={d.key}>
                <span>{d.label}</span>
                <span>
                  {d.from !== d.to && <span className="card-meta">{VALUE_LABEL[d.from]} → </span>}
                  <span className={`cond-value v-${d.to}`}>{VALUE_LABEL[d.to]}</span>
                  {(d.to === 'yes' || d.to === 'no') && <span className="card-meta"> · {d.n} {d.n === 1 ? 'woman' : 'women'}</span>}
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
      title={initial ? 'Still true?' : 'How was it?'}
      sub={w.name}
      onBack={() => onClose(false)}
      backLabel="Back to washroom details"
      onClose={() => onClose(true)}
      label="Report this washroom"
    >
      {tip && !initial && (
        <div className="tip" style={{ marginTop: 14 }}>
          <Mascot size={48} mood="happy" />
          <span>Tap only what you noticed and skip the rest. It takes a few seconds and helps the next woman.</span>
          <button
            onClick={() => {
              localStorage.setItem(TIP_KEY, '1')
              setTip(false)
            }}
          >
            Got it
          </button>
        </div>
      )}
      {initial && <p className="form-note" style={{ margin: '12px 0' }}>These are the current answers. Change anything that's different, then confirm.</p>}
      <div className="report-list" style={{ marginTop: 12 }}>
        {CONDITIONS.map((c) => (
          <div key={c.key} className="report-row">
            <div className="tile-icon" style={{ background: CONDITION_TILE[c.key] }}>
              <Icon name={c.key} />
            </div>
            <div className="cond-name">{c.label}</div>
            <div className="yn" role="group" aria-label={c.label}>
              <button className={answers[c.key] === 1 ? 'on-yes' : ''} aria-pressed={answers[c.key] === 1} onClick={() => set(c.key, 1)}>
                Yes
              </button>
              <button className={answers[c.key] === -1 ? 'on-no' : ''} aria-pressed={answers[c.key] === -1} onClick={() => set(c.key, -1)}>
                No
              </button>
            </div>
          </div>
        ))}
      </div>
      {error && (
        <p className="error" role="alert" style={{ marginTop: 12 }}>
          {error}
        </p>
      )}
      <div className="sheet-foot sheet-sticky">
        <button className="btn btn-primary btn-block" disabled={!count || busy} onClick={submit}>
          {busy ? 'Saving…' : count ? `Share ${count} answer${count > 1 ? 's' : ''} anonymously` : 'Tap what you noticed'}
        </button>
        <p className="form-note" style={{ textAlign: 'center' }}>
          Shown without your name or number.
        </p>
      </div>
    </Sheet>
  )
}
