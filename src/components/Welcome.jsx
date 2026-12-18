import { useEffect, useState } from 'react'
import Icon from './Icons.jsx'
import { track } from '../lib/backend.js'

const SLIDES = [
  {
    icon: 'pin',
    title: 'Find a washroom you can trust',
    body: 'See washrooms near you, with what other women found there today: water, a working lock, light and cleanliness.',
  },
  {
    icon: 'people',
    title: 'Status from women, right now',
    body: 'Every detail shows when it was last checked and how many women agree. Recent reports count more than old ones.',
    sample: true,
  },
  {
    icon: 'shield',
    title: 'Private by design',
    promise: [
      'Your location is used only while HerSpot is open. It never leaves your phone.',
      'Your reports are anonymous. Other women never see your name or number.',
      'Your number is never sold or used for marketing.',
    ],
  },
]

export default function Welcome({ onDone }) {
  const [i, setI] = useState(0)
  const s = SLIDES[i]
  const last = i === SLIDES.length - 1

  useEffect(() => {
    track('welcome_view', { slide: i + 1 })
  }, [i])

  const skip = () => {
    track('welcome_skip', { slide: i + 1 })
    onDone()
  }

  return (
    <div className="screen">
      <div className="screen-top">
        <div className="wordmark">
          Her<span>Spot</span>
        </div>
        {!last && (
          <button className="btn btn-ghost" onClick={skip}>
            Skip
          </button>
        )}
      </div>
      <div className="screen-body" key={i} style={{ animation: 'fade 0.3s ease' }}>
        <div className="hero-icon">
          <Icon name={s.icon} size={34} />
        </div>
        <h1>{s.title}</h1>
        {s.body && <p className="lead">{s.body}</p>}
        {s.sample && (
          <div className="sample-card" aria-label="Example status">
            <div className="cond">
              <div className="cond-icon v-yes">
                <Icon name="water" />
              </div>
              <div className="cond-name">Water</div>
              <div className="cond-right">
                <span className="cond-value v-yes">Yes</span>
                <div className="cond-meta">12 min ago · 3 women agree</div>
              </div>
            </div>
            <div className="cond">
              <div className="cond-icon v-mixed">
                <Icon name="lock" />
              </div>
              <div className="cond-name">Lock works</div>
              <div className="cond-right">
                <span className="cond-value v-mixed">Mixed reports</span>
                <div className="cond-meta">40 min ago · 2 women</div>
              </div>
            </div>
          </div>
        )}
        {s.promise && (
          <ul className="promise">
            {s.promise.map((p) => (
              <li key={p}>
                <Icon name="check" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="screen-foot">
        <div className="dots" aria-hidden="true">
          {SLIDES.map((_, j) => (
            <i key={j} className={j === i ? 'on' : ''} />
          ))}
        </div>
        <button
          className="btn btn-primary btn-block"
          onClick={() => {
            if (last) {
              track('welcome_done')
              onDone()
            } else setI(i + 1)
          }}
        >
          {last ? 'Get started' : 'Next'}
        </button>
      </div>
    </div>
  )
}
