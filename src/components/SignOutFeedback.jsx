import { useState } from 'react'
import Sheet from './Sheet.jsx'
import Mascot from './Mascot.jsx'

const FACES = [
  [1, '😞', 'Not useful'],
  [2, '😕', 'Needs work'],
  [3, '😐', 'Okay'],
  [4, '🙂', 'Good'],
  [5, '😍', 'Loved it'],
]
const TAGS = ['Finding a washroom fast', 'Trusting the status', 'Reporting', 'Safest nearby', 'Voice', 'Look and feel', 'More washrooms']

// Shown when she taps Sign out: a quick, optional rating before she goes.
export default function SignOutFeedback({ onBack, onClose, onSubmit, onSkip }) {
  const [rating, setRating] = useState(0)
  const [tags, setTags] = useState([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const toggle = (t) => setTags(tags.includes(t) ? tags.filter((x) => x !== t) : [...tags, t])

  return (
    <Sheet title="Before you go" sub="How was HerSpot for you?" onBack={onBack} backLabel="Back to your account" onClose={onClose} label="Feedback before signing out">
      <div className="fb">
        <div className="fb-hero">
          <Mascot size={64} mood="look" />
          <p>Your feedback shapes what we build next. It takes 10 seconds. Your name and number are never attached.</p>
        </div>

        <div className="fb-faces" role="radiogroup" aria-label="Rate HerSpot">
          {FACES.map(([n, face, label]) => (
            <button key={n} role="radio" aria-checked={rating === n} aria-label={label} className={rating === n ? 'on' : ''} onClick={() => setRating(n)}>
              <span className="fb-face">{face}</span>
              <span className="fb-label">{label}</span>
            </button>
          ))}
        </div>

        {rating > 0 && (
          <>
            <p className="fb-q">{rating >= 4 ? 'What did you like most?' : 'What should we make better?'}</p>
            <div className="fb-tags">
              {TAGS.map((t) => (
                <button key={t} className={`chip plain ${tags.includes(t) ? 'on' : ''}`} aria-pressed={tags.includes(t)} onClick={() => toggle(t)}>
                  {t}
                </button>
              ))}
            </div>
            <label className="field-label" htmlFor="fb-text">
              Anything else? <span style={{ fontWeight: 500 }}>(optional)</span>
            </label>
            <textarea
              id="fb-text"
              className="fb-text"
              rows={3}
              maxLength={500}
              placeholder="e.g. I'd like to see opening hours"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </>
        )}
      </div>

      <div className="sheet-foot sheet-sticky">
        <button
          className="btn btn-primary btn-block"
          disabled={!rating || busy}
          onClick={async () => {
            setBusy(true)
            await onSubmit({ rating, tags, text })
          }}
        >
          {busy ? 'Sending…' : rating ? 'Send and sign out' : 'Tap a face to rate'}
        </button>
        <button className="btn btn-ghost btn-block" disabled={busy} onClick={onSkip}>
          Skip and sign out
        </button>
      </div>
    </Sheet>
  )
}
