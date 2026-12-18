import { useState } from 'react'
import Sheet from './Sheet.jsx'
import Icon from './Icons.jsx'
import { CONDITIONS, CONDITION_TILE, TYPE_LABEL, VALUE_LABEL, VALUE_LABEL_HI, OVERALL_LABEL } from '../lib/conditions.js'
import { directionsUrl, formatDistance, timeAgo, timeAgoHi, walkMinutes } from '../lib/geo.js'
import { canReport } from '../lib/status.js'
import { canReadAloud, speak, stopSpeaking } from '../lib/voice.js'
import { FeeBadge, OVERALL_COLOR, TypeTile } from './WashroomCard.jsx'
import Mascot from './Mascot.jsx'
import { track } from '../lib/backend.js'

const TIP_KEY = 'herspot-tip-status'

function meta(s) {
  if (s.value === 'unknown') return 'No reports yet'
  const when = timeAgo(s.lastReported)
  if (s.freshness === 'stale') return `Last report ${when}`
  if (s.value === 'mixed') return `${when} · recent reports disagree`
  return `${when} · ${s.confirmed} ${s.confirmed === 1 ? 'woman' : 'women'} agree${s.confirmed === 1 ? 's' : ''}`
}

function readAloudText(w, status, dist, lang) {
  if (lang === 'hi') {
    const parts = [`${w.name}.`]
    if (dist != null) parts.push(`${formatDistance(dist).replace('km', 'किलोमीटर').replace('m', 'मीटर')}, लगभग ${walkMinutes(dist)} मिनट पैदल।`)
    if (w.fee) parts.push(`इस्तेमाल के ${w.fee} रुपये लगते हैं।`)
    for (const c of CONDITIONS) {
      const s = status.conditions[c.key]
      let line = `${c.hi}: ${VALUE_LABEL_HI[s.value]}`
      if (s.value !== 'unknown') line += `, ${timeAgoHi(s.lastReported)}`
      if (s.value === 'yes' || s.value === 'no') line += `, ${s.confirmed} महिलाओं ने बताया`
      parts.push(line + '।')
    }
    return parts.join(' ')
  }
  const parts = [`${w.name}.`]
  if (dist != null) parts.push(`${formatDistance(dist).replace('km', 'kilometres').replace(' m', ' metres')}, about ${walkMinutes(dist)} minutes walk.`)
  if (w.fee) parts.push(`It charges ${w.fee} rupees to use.`)
  for (const c of CONDITIONS) {
    const s = status.conditions[c.key]
    let line = `${c.label}: ${VALUE_LABEL[s.value]}`
    if (s.value !== 'unknown') line += `, ${timeAgo(s.lastReported)}`
    if ((s.value === 'yes' || s.value === 'no') && s.confirmed) line += `, ${s.confirmed} ${s.confirmed === 1 ? 'woman agrees' : 'women agree'}`
    parts.push(line + '.')
  }
  return parts.join(' ')
}

export default function DetailSheet({ w, isNew, status, summary, dist, reports, uid, saved, lang, onToggleSave, onReport, onStillTrue, onClose, onDirections }) {
  const [open, setOpen] = useState(null)
  const [tip, setTip] = useState(() => !localStorage.getItem(TIP_KEY))
  const [speaking, setSpeaking] = useState(false)
  const allowed = canReport(reports, uid)
  const anyKnown = Object.values(status.conditions).some((s) => s.value === 'yes' || s.value === 'no')

  const close = () => {
    stopSpeaking()
    onClose()
  }

  return (
    <Sheet
      title={w.name}
      icon={<TypeTile type={w.type} size={52} />}
      onClose={close}
      sub={
        <>
          {isNew && <span className="new-badge">New</span>}
          <span className="badge">{TYPE_LABEL[w.type]}</span>
          <FeeBadge w={w} />
          {dist != null && (
            <span>
              {formatDistance(dist)} · {walkMinutes(dist)} min walk
            </span>
          )}
        </>
      }
    >
      <div className={`overall overall-${status.overall}`} style={{ marginTop: 14 }}>
        <span className="dot" style={{ background: OVERALL_COLOR[status.overall] }} />
        <span>{OVERALL_LABEL[status.overall]}</span>
        {status.lastReported && <span className="when">· last checked {timeAgo(status.lastReported)}</span>}
      </div>

      {isNew && (
        <p className="new-note">
          A woman added this washroom {w.t ? `on ${new Date(w.t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : 'recently'}. Nobody else has
          checked it yet. If you're there, tell others how it is.
        </p>
      )}

      <div className="actions">
        <a className="btn btn-primary" href={directionsUrl(w)} target="_blank" rel="noreferrer" onClick={onDirections}>
          <Icon name="route" /> Directions
        </a>
        {canReadAloud && (
          <button
            className={`icon-btn ${speaking ? 'mic-on' : ''}`}
            aria-label={speaking ? 'Stop reading' : 'Read status aloud'}
            onClick={() => {
              if (speaking) {
                stopSpeaking()
                setSpeaking(false)
                return
              }
              track('read_aloud', { lang })
              setSpeaking(true)
              speak(readAloudText(w, status, dist, lang), lang, { onEnd: () => setSpeaking(false) })
            }}
          >
            <Icon name="speaker" />
          </button>
        )}
        <button className={`icon-btn ${saved ? 'on' : ''}`} aria-label={saved ? 'Remove from saved' : 'Save washroom'} onClick={onToggleSave}>
          <Icon name="star" filled={saved} />
        </button>
      </div>

      {tip && (
        <div className="tip">
          <Mascot size={52} mood="look" />
          <span>
            Each tile shows what women found and when. <b>Green</b> is yes, <b>coral</b> is no, <b>yellow</b> means reports disagree,
            and <b>grey</b> means no one has checked yet. Tap a tile to see what it means.
          </span>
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

      <div className="cond-grid">
        {CONDITIONS.map((c) => {
          const s = status.conditions[c.key]
          const isOpen = open === c.key
          return (
            <button
              key={c.key}
              className={`tile ${isOpen ? 'open' : ''}`}
              onClick={() => setOpen(isOpen ? null : c.key)}
              aria-expanded={isOpen}
            >
              <div className="tile-icon" style={{ background: CONDITION_TILE[c.key] }}>
                <Icon name={c.key} />
              </div>
              <div className="tile-label">{c.label}</div>
              {isOpen ? (
                <div className="tile-help">{c.help}</div>
              ) : (
                <>
                  <span className={`cond-value v-${s.value}`}>{VALUE_LABEL[s.value]}</span>
                  <div className="cond-meta">{meta(s)}</div>
                </>
              )}
            </button>
          )
        })}
      </div>

      {summary && summary.recent.length > 0 && (
        <section className="recent" aria-label="Recent reports">
          <div className="recent-head">
            <h3>Recent reports</h3>
            <span>
              {summary.weekCount} this week · {summary.weekWomen} {summary.weekWomen === 1 ? 'woman' : 'women'}
            </span>
          </div>
          <div className="recent-list">
            {summary.recent.map((r) => {
              const mine = r.uid === uid
              return (
                <div className="rr" key={r.id || `${r.uid}-${r.t}`}>
                  <div className={`rr-avatar ${mine ? 'you' : ''}`}>
                    <Icon name="user" size={18} />
                  </div>
                  <div className="rr-body">
                    <div className="rr-head">
                      <b>{mine ? 'You' : 'A woman'}</b>
                      <span>· {timeAgo(r.t)}</span>
                      {!r.seed && (
                        <span className="rr-verified">
                          <Icon name="check" size={12} /> Verified number
                        </span>
                      )}
                    </div>
                    <div className="rr-chips">
                      {CONDITIONS.filter((c) => r.c?.[c.key] === 1 || r.c?.[c.key] === -1).map((c) => (
                        <span key={c.key} className={`mini v-${r.c[c.key] === 1 ? 'yes' : 'no'}`}>
                          <Icon name={c.key} size={13} />
                          {c.label}: {r.c[c.key] === 1 ? 'yes' : 'no'}
                        </span>
                      ))}
                    </div>
                    {r.n && <p className="rr-note">“{r.n}”</p>}
                  </div>
                </div>
              )
            })}
          </div>
          <p className="recent-foot">Names and numbers are never shown. Prototype: older reports are sample data.</p>
        </section>
      )}

      <div className="sheet-foot">
        {allowed.ok ? (
          <>
            <button className="btn btn-primary btn-block" onClick={onReport}>
              Report what you found
            </button>
            {anyKnown && (
              <button className="btn btn-secondary btn-block" onClick={onStillTrue}>
                <Icon name="check" /> Been here now? Confirm it's still true
              </button>
            )}
          </>
        ) : (
          <p className="cooldown">
            Thanks, you reported here {timeAgo(allowed.last)}. You can report again in {Math.ceil(allowed.waitMs / 60e3)} min.
          </p>
        )}
      </div>
    </Sheet>
  )
}
