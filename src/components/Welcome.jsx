import { useEffect, useState } from 'react'
import Icon from './Icons.jsx'
import Mascot, { Clouds } from './Mascot.jsx'
import { track } from '../lib/backend.js'
import { CONDITION_TILE } from '../lib/conditions.js'

const SLIDES = [
  {
    mascot: { mood: 'happy', prop: 'pin' },
    title: 'Find a washroom you can trust',
    body: 'See washrooms near you, with what other women found there today: water, a working lock, light and cleanliness.',
  },
  {
    mascot: { mood: 'look', prop: 'stars' },
    title: 'Status from women, right now',
    body: 'Every detail shows when it was last checked and how many women agree. Recent reports count more.',
    sample: true,
  },
  {
    mascot: { mood: 'calm', prop: 'shield' },
    title: 'Private by design',
    promise: [
      'Your location is used only while HerSpot is open. It never leaves your phone.',
      'Your reports are anonymous. No one sees your name or number.',
      'Your number is never sold or used for marketing.',
    ],
  },
]

function SampleTile({ icon, label, value, cls, meta }) {
  return (
    <div className="tile" style={{ minHeight: 0 }}>
      <div className="tile-icon" style={{ background: CONDITION_TILE[icon] }}>
        <Icon name={icon} />
      </div>
      <div className="tile-label">{label}</div>
      <span className={`cond-value ${cls}`}>{value}</span>
      <div className="cond-meta">{meta}</div>
    </div>
  )
}

export default function Welcome({ onDone, startAt = 0, tour = false }) {
  const [i, setI] = useState(() => Math.min(Math.max(0, startAt), SLIDES.length - 1))
  const s = SLIDES[i]
  const last = i === SLIDES.length - 1

  useEffect(() => {
    track('welcome_view', { slide: i + 1 })
  }, [i])

  const skip = () => {
    track('welcome_skip', { slide: i + 1 })
    onDone(i)
  }

  return (
    <div className="screen">
      <div className={`hero ${s.promise || s.sample ? 'short' : ''}`}>
        <div className="hero-top">
          <div className="wordmark">
            Her<span>Spot</span>
          </div>
          {!last && (
            <button className="btn btn-ghost" onClick={skip}>
              Skip
            </button>
          )}
        </div>
        <span className="sparkle" style={{ top: '30%', left: '18%' }}>✦</span>
        <span className="sparkle" style={{ top: '22%', right: '22%', fontSize: 10 }}>✦</span>
        <span className="sparkle" style={{ top: '55%', right: '14%' }}>✦</span>
        <Mascot key={i} size={s.promise || s.sample ? 132 : 168} {...s.mascot} />
        <Clouds />
      </div>
      <div className="panel">
        <div className="panel-body" key={i} style={{ animation: 'fade 0.35s ease' }}>
          <h1>{s.title}</h1>
          {s.body && <p className="lead">{s.body}</p>}
          {s.sample && (
            <div className="sample-tiles" aria-label="Example status">
              <SampleTile icon="water" label="Water" value="Yes" cls="v-yes" meta="12 min ago · 3 women agree" />
              <SampleTile icon="lock" label="Lock works" value="Mixed reports" cls="v-mixed" meta="40 min ago" />
            </div>
          )}
          {s.promise && (
            <ul className="promise">
              {s.promise.map((p) => (
                <li key={p}>
                  <span className="check-bubble">
                    <Icon name="check" size={16} />
                  </span>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="panel-foot">
          <div className="dots" aria-hidden="true">
            {SLIDES.map((_, j) => (
              <i key={j} className={j === i ? 'on' : ''} />
            ))}
          </div>
          <div className="row" style={{ display: 'flex', gap: 10 }}>
            {i > 0 && (
              <button className="btn btn-secondary" style={{ flex: '0 0 auto', padding: '0 20px' }} onClick={() => setI(i - 1)} aria-label="Back to previous slide">
                <Icon name="back" /> Back
              </button>
            )}
            <button
              className="btn btn-primary"
              style={{ flex: 1 }}
              onClick={() => {
                if (last) {
                  track('welcome_done')
                  onDone(i)
                } else setI(i + 1)
              }}
            >
              {last ? (tour ? 'Back to HerSpot' : 'Get started') : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
