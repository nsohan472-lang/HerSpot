import Icon from './Icons.jsx'
import { KEY_CONDITIONS, OVERALL_SHORT, TYPE_LABEL, TYPE_ICON, CONDITIONS } from '../lib/conditions.js'
import { formatDistance, timeAgo, walkMinutes } from '../lib/geo.js'

export const OVERALL_COLOR = {
  good: 'var(--yes)',
  bad: 'var(--no)',
  mixed: 'var(--mixed)',
  unknown: 'var(--unknown)',
}

const SHORT = { yes: 'yes', no: 'no', mixed: 'mixed', unknown: 'not checked' }

export function TypeTile({ type, size = 48 }) {
  return (
    <div className={`type-tile type-${type}`} style={{ width: size, height: size }}>
      <Icon name={TYPE_ICON[type]} size={Math.round(size * 0.46)} />
    </div>
  )
}

export function FeeBadge({ w }) {
  if (!w.fee) return null
  return (
    <span className="fee-badge" title={`This washroom charges ₹${w.fee} to use`}>
      ₹{w.fee} to use
    </span>
  )
}

// compact: the map's floating card (no condition chips). note: show the latest report's note (list).
export default function WashroomCard({ w, status, summary, fb, dist, onClick, saved, safety, compact, note, isNew }) {
  const keys = safety ? ['safe', 'light', 'lock'] : KEY_CONDITIONS
  const overall = safety ? 'good' : status.overall
  const when = safety ? status.conditions.safe.lastReported : status.lastReported
  const latestNote = note && summary?.recent.find((r) => r.n)
  return (
    <button className={`card ${compact ? 'card-compact' : ''}`} onClick={onClick}>
      <div className="card-head">
        <TypeTile type={w.type} size={compact ? 42 : 48} />
        <div className="card-main">
          <div className="card-title">
            {saved && <Icon name="star" size={15} filled className="inline-star" />}
            {w.name}
          </div>
          <div className="card-meta">
            {isNew && <span className="new-badge">New</span>} {TYPE_LABEL[w.type]} <FeeBadge w={w} />
          </div>
        </div>
        {dist != null && (
          <div className="card-dist">
            <b>{formatDistance(dist)}</b>
            <span className="card-meta">{walkMinutes(dist)} min</span>
          </div>
        )}
      </div>
      <div className="card-status-row">
        <span className={`overall overall-${overall}`}>
          <span className="dot" style={{ background: OVERALL_COLOR[overall] }} />
          {safety ? 'Felt safe' : OVERALL_SHORT[overall]}
          {when && <span className="when">· {timeAgo(when)}</span>}
        </span>
        {fb?.count > 0 && fb.positive != null && (
          <span className="card-trust" title={`${fb.positive}% of answers in the past week were positive`}>
            <Icon name="people" size={14} /> {fb.positive}% positive · {fb.count} report{fb.count === 1 ? '' : 's'}
          </span>
        )}
      </div>
      {!compact && (safety || status.overall !== 'unknown') && (
        <div className="mini-conds">
          {keys.map((k) => {
            const v = status.conditions[k].value
            const c = CONDITIONS.find((x) => x.key === k)
            return (
              <span key={k} className={`mini v-${v}`}>
                <Icon name={k} size={14} />
                {k === 'safe' ? 'Safe' : c.label.split(' ')[0]}: {SHORT[v]}
              </span>
            )
          })}
        </div>
      )}
      {latestNote && (
        <p className="card-note">
          “{latestNote.n}” <span>· {timeAgo(latestNote.t)}</span>
        </p>
      )}
    </button>
  )
}
