import Icon from './Icons.jsx'
import { KEY_CONDITIONS, OVERALL_LABEL, TYPE_LABEL, TYPE_ICON, CONDITIONS } from '../lib/conditions.js'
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

export default function WashroomCard({ w, status, summary, dist, onClick, saved, safety }) {
  const keys = safety ? ['safe', 'light', 'lock'] : KEY_CONDITIONS
  const overall = safety ? 'good' : status.overall
  const when = safety ? status.conditions.safe.lastReported : status.lastReported
  return (
    <button className="card" onClick={onClick}>
      <div className="card-head">
        <TypeTile type={w.type} />
        <div className="card-main">
          <div className="card-title">
            {saved && <Icon name="star" size={15} filled className="inline-star" />}
            {w.name}
          </div>
          <div className="card-meta">
            {TYPE_LABEL[w.type]}
            {w.type === 'partner' && ' · free, no purchase needed'}
          </div>
          {summary?.weekCount > 0 && (
            <div className="card-meta card-trust">
              <Icon name="people" size={14} /> {summary.weekCount} report{summary.weekCount === 1 ? '' : 's'} this week
            </div>
          )}
        </div>
        {dist != null && (
          <div className="card-dist">
            <b>{formatDistance(dist)}</b>
            <span className="card-meta">{walkMinutes(dist)} min walk</span>
          </div>
        )}
      </div>
      <div className={`overall overall-${overall}`}>
        <span className="dot" style={{ background: OVERALL_COLOR[overall] }} />
        <span>{safety ? 'Women felt safe here' : OVERALL_LABEL[overall]}</span>
        {when && <span className="when">· {timeAgo(when)}</span>}
      </div>
      {(safety || status.overall !== 'unknown') && (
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
    </button>
  )
}
