import { useState } from 'react'
import Sheet from './Sheet.jsx'
import Icon from './Icons.jsx'
import Mascot from './Mascot.jsx'
import { FEEDBACK_URL } from '../lib/settings.js'
import { track } from '../lib/backend.js'

function maskPhone(p) {
  const d = (p || '').replace(/\D/g, '').slice(-10)
  return d.length === 10 ? `+91 ••••• ${d.slice(5)}` : 'your mobile number'
}

export default function SettingsSheet({ onClose, onSignOut, onDelete, onMyReports, onTour, myReportCount, phone }) {
  const [confirming, setConfirming] = useState(false)
  return (
    <Sheet title="Your account" onClose={onClose} label="Your account, privacy and sign out">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 16 }}>
        <div className="account-card">
          <div className="account-avatar">
            <Icon name="user" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="account-label">Signed in as</div>
            <div className="account-phone">{maskPhone(phone)}</div>
            <div className="account-meta">
              {myReportCount ? `${myReportCount} report${myReportCount === 1 ? '' : 's'} shared · thank you` : 'No reports shared yet'}
            </div>
          </div>
        </div>
        <button className="menu-row" onClick={onMyReports}>
          <span className="menu-icon">
            <Icon name="history" />
          </span>
          <span className="menu-text">
            <b>My reports</b>
            <span>Every washroom you reported, good or bad</span>
          </span>
          <span className="menu-count">{myReportCount}</span>
          <Icon name="chevron" size={18} />
        </button>
        <button className="menu-row" onClick={onTour}>
          <span className="menu-icon" style={{ background: 'var(--tile-sun)', color: '#8a5a00' }}>
            <Icon name="back" />
          </span>
          <span className="menu-text">
            <b>Welcome tour</b>
            <span>See the welcome pages again</span>
          </span>
          <Icon name="chevron" size={18} />
        </button>
        <button className="btn btn-secondary btn-block signout-btn" onClick={onSignOut}>
          <Icon name="logout" /> Sign out
        </button>
        <div className="settings-hero">
          <Mascot size={64} mood="calm" />
          <div>
            <h3>Our privacy promise</h3>
            <p style={{ fontSize: 14, opacity: 0.95 }}>What HerSpot keeps, and what it never does.</p>
          </div>
        </div>
        <div>
          <ul className="promise" style={{ fontSize: 15 }}>
            <li>
              <span className="check-bubble"><Icon name="check" size={15} /></span>
              <span>Your location is used only while the app is open, to sort washrooms by distance. It never leaves your phone.</span>
            </li>
            <li>
              <span className="check-bubble"><Icon name="check" size={15} /></span>
              <span>Your account holds no location history. Reports are stored without your name or number.</span>
            </li>
            <li>
              <span className="check-bubble"><Icon name="check" size={15} /></span>
              <span>Your number is used only to sign in. It is never shown to anyone, sold, or used for marketing.</span>
            </li>
            <li>
              <span className="check-bubble"><Icon name="check" size={15} /></span>
              <span>We count anonymous app events (like "report sent") to improve HerSpot during testing.</span>
            </li>
          </ul>
        </div>

        <div className="settings-list">
          {FEEDBACK_URL && (
            <a href={FEEDBACK_URL} target="_blank" rel="noreferrer" onClick={() => track('feedback_open')}>
              <span>Share feedback on HerSpot</span>
              <Icon name="route" size={18} />
            </a>
          )}
          {!confirming ? (
            <button className="danger" onClick={() => setConfirming(true)}>
              <span>Delete my account and reports</span>
            </button>
          ) : (
            <div style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8, padding: '12px 0' }}>
              <p className="form-note">
                This removes your {myReportCount} report{myReportCount === 1 ? '' : 's'} and your account. It can't be undone.
              </p>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setConfirming(false)}>
                  Keep
                </button>
                <button className="btn" style={{ flex: 1, background: 'var(--no-bg)', color: 'var(--no-ink)' }} onClick={onDelete}>
                  Delete
                </button>
              </div>
            </div>
          )}
        </div>
        <p className="sample-banner">
          Prototype for testing. Washroom details and older reports are sample data; places are real. HerSpot never gives medical advice.
        </p>
      </div>
    </Sheet>
  )
}
