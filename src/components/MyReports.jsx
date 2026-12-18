import { useMemo, useState } from 'react'
import Icon from './Icons.jsx'
import Mascot from './Mascot.jsx'
import { TypeTile } from './WashroomCard.jsx'
import { CONDITIONS } from '../lib/conditions.js'
import { distanceM, formatDistance, timeAgo } from '../lib/geo.js'
import { washroomById } from '../data/seed.js'

const DATE = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

// A report is "positive" if every answer was yes, a "problem" if any answer was no.
function verdict(c) {
  const v = Object.values(c || {})
  if (v.includes(-1)) return v.includes(1) ? 'mixed' : 'bad'
  return 'good'
}
const VERDICT = { good: 'All good', mixed: 'Some problems', bad: 'Problem' }
const TABS = [
  ['all', 'All'],
  ['good', 'Positive'],
  ['problem', 'Problems'],
]

export default function MyReports({ live, uid, origin, onBack, onOpen }) {
  const [tab, setTab] = useState('all')
  const mine = useMemo(() => {
    const out = []
    for (const [wid, list] of Object.entries(live)) {
      for (const r of list) {
        if (r.uid !== uid) continue
        const w = washroomById(wid)
        if (w) out.push({ ...r, w, verdict: verdict(r.c) })
      }
    }
    return out.sort((a, b) => b.t - a.t)
  }, [live, uid])
  const good = mine.filter((r) => r.verdict === 'good').length
  const shown = mine.filter((r) => tab === 'all' || (tab === 'good' ? r.verdict === 'good' : r.verdict !== 'good'))

  return (
    <div className="page" role="dialog" aria-modal="true" aria-label="My reports">
      <header className="page-head">
        <button className="icon-btn back-btn" onClick={onBack} aria-label="Back to map">
          <Icon name="back" />
        </button>
        <h2>My reports</h2>
      </header>

      <div className="page-body">
        <div className="mine-hero">
          <Mascot size={72} mood={mine.length ? 'happy' : 'look'} prop={mine.length ? 'stars' : undefined} />
          <div>
            <div className="mine-big">{mine.length}</div>
            <div className="mine-sub">
              {mine.length
                ? `report${mine.length === 1 ? '' : 's'} shared · ${good} positive · ${mine.length - good} with problems`
                : 'reports shared so far'}
            </div>
          </div>
        </div>

        {mine.length > 0 && (
          <div className="seg" role="tablist" aria-label="Show">
            {TABS.map(([k, l]) => (
              <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
                {l}
              </button>
            ))}
          </div>
        )}

        {!mine.length && (
          <p className="empty" style={{ textAlign: 'center' }}>
            Washrooms you report on will be listed here, so you can remember the good ones and avoid the bad ones. Open any washroom
            and tap <b>Report what you found</b>.
          </p>
        )}

        <div className="mine-list">
          {shown.map((r) => (
            <button key={r.id || `${r.w.id}-${r.t}`} className="card mine-row" onClick={() => onOpen(r.w.id)}>
              <div className="card-head">
                <TypeTile type={r.w.type} size={42} />
                <div className="card-main">
                  <div className="card-title">{r.w.name}</div>
                  <div className="card-meta">
                    {DATE.format(r.t)} · {timeAgo(r.t)}
                    {origin && ` · ${formatDistance(distanceM(origin, r.w))} away`}
                  </div>
                </div>
                <span className={`overall overall-${r.verdict}`}>{VERDICT[r.verdict]}</span>
              </div>
              <div className="rr-chips">
                {CONDITIONS.filter((c) => r.c?.[c.key] === 1 || r.c?.[c.key] === -1).map((c) => (
                  <span key={c.key} className={`mini v-${r.c[c.key] === 1 ? 'yes' : 'no'}`}>
                    <Icon name={c.key} size={13} />
                    {c.label}: {r.c[c.key] === 1 ? 'yes' : 'no'}
                  </span>
                ))}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
