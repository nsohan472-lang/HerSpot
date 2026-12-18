import Sheet from './Sheet.jsx'
import Icon from './Icons.jsx'
import { track } from '../lib/backend.js'

const NUMBERS = [
  { n: '112', what: 'National emergency: police, ambulance, fire' },
  { n: '181', what: "Women's helpline, 24 hours" },
]

export default function EmergencySheet({ onClose }) {
  return (
    <Sheet title="Need help now?" sub="Tap a number to open your phone's dialler." onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 16 }}>
        {NUMBERS.map(({ n, what }) => (
          <a key={n} className="call-btn" href={`tel:${n}`} onClick={() => track('emergency_call', { n })}>
            <div className="cond-icon">
              <Icon name="phone" size={24} />
            </div>
            <div>
              <strong>Call {n}</strong>
              <span className="card-meta">{what}</span>
            </div>
          </a>
        ))}
        <p className="form-note">HerSpot does not share your location with anyone. You decide what to tell them.</p>
      </div>
    </Sheet>
  )
}
