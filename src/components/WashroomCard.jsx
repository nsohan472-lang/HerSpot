import Icon from './Icons.jsx'
import { KEY_CONDITIONS, OVERALL_LABEL, TYPE_LABEL, CONDITIONS } from '../lib/conditions.js'
import { formatDistance, timeAgo, walkMinutes } from '../lib/geo.js'

export const OVERALL_COLOR = {
  good: 'var(--yes)',
  bad: 'var(--no)',
  mixed: 'var(--mixed)',
  unknown: 'var(--unknown)',
}

const SHORT = { yes: 'yes', no: 'no', mixed: 'mixed', unknown: 'not checked' }

export default function WashroomCard({ w, status, dist, onClick, saved, safety }) {
  const keys = safety ? ['safe', 'light', 'lock'] : KEY_CONDITIONS
  return (
    <button className="card" onClick={onClick}>
      <div className="card-head">
        <div>
          <div className="card-title">
            {saved && <Icon name="star" size={14} filled className="inline-star" />} {w.name}
          </div>
          <div className="card-meta">
            {TYPE_LABEL[w.type]}
            {w.type === 'partner' && ' · free, no purchase needed'}
          </div>
        </div>
        {dist != null && (
          <div className="card-dist">
            {formatDistance(dist)}
            <div className="card-meta" style={{ fontWeight: 400, textAlign: 'right' }}>
              {walkMinutes(dist)} min walk
            </div>
          </div>
        )}
      </div>
      {safety ? (
        <div className="overall">
          <span className="dot" style={{ background: 'var(--yes)' }} />
          <span>Women felt safe here</span>
          <span className="card-meta">· {timeAgo(status.conditions.safe.lastReported)}</span>
        </div>
      ) : (
        <div className="overall">
          <span className="dot" style={{ background: OVERALL_COLOR[status.overall] }} />
          <span>{OVERALL_LABEL[status.overall]}</span>
          {status.lastReported && <span className="card-meta">· {timeAgo(status.lastReported)}</span>}
        </div>
      )}
      {status.overall !== 'unknown' && (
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
