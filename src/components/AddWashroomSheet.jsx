import { useState } from 'react'
import Sheet from './Sheet.jsx'
import Icon from './Icons.jsx'
import Mascot from './Mascot.jsx'
import { TypeTile } from './WashroomCard.jsx'
import { ADD_TYPES, FEE_OPTIONS, cleanName, placeProblem } from '../lib/addPlace.js'
import { formatDistance } from '../lib/geo.js'

// Step 2 of adding a washroom (step 1 is placing the pin on the map): name, kind, and whether it's paid.
export default function AddWashroomSheet({ pos, city, duplicates, left, onBack, onClose, onOpen, onSave, onReport }) {
  const [name, setName] = useState('')
  const [type, setType] = useState(null)
  const [paid, setPaid] = useState(false)
  const [fee, setFee] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [savedId, setSavedId] = useState(null)

  if (savedId) {
    return (
      <Sheet title="Added. Thank you!" onClose={onClose} label="Washroom added">
        <div className="thanks">
          <Mascot size={110} mood="happy" prop="stars" />
          <p className="lead">
            <b>{cleanName(name)}</b> is on the map now, marked <span className="new-badge">New</span> until another woman confirms it.
          </p>
          <button className="btn btn-primary btn-block" onClick={() => onReport(savedId)}>
            Say how it was (2 seconds)
          </button>
          <button className="btn btn-ghost btn-block" onClick={onClose}>
            Done
          </button>
        </div>
      </Sheet>
    )
  }

  const place = { name: cleanName(name), type, lat: pos.lat, lng: pos.lng, city, fee: paid ? fee : null }

  const save = async () => {
    const problem = placeProblem(place) || (paid && !fee ? 'Choose the fee.' : null)
    if (problem) return setError(problem)
    if (left <= 0) return setError("You've added 5 washrooms today. Thank you! You can add more tomorrow.")
    setBusy(true)
    setError('')
    try {
      setSavedId(await onSave(place))
    } catch (e) {
      console.error(e)
      setError("It couldn't be saved. Check your internet and try again.")
      setBusy(false)
    }
  }

  return (
    <Sheet title="Add a washroom" sub={`Pinned in ${city}`} onBack={onBack} backLabel="Move the pin" onClose={onClose} label="Add a washroom">
      <div className="add-form">
        {duplicates.length > 0 && (
          <div className="notice notice-info" role="status">
            <span className="notice-icon" aria-hidden="true">
              <Icon name="info" />
            </span>
            <div className="notice-text">
              <strong>Is it one of these?</strong>
              <span>{duplicates.length === 1 ? 'This washroom is' : 'These washrooms are'} already on HerSpot, right by your pin.</span>
              <span className="notice-actions">
                {duplicates.map(({ w, d }) => (
                  <button key={w.id} className="notice-btn" onClick={() => onOpen(w.id)}>
                    {w.name} · {formatDistance(d)}
                  </button>
                ))}
              </span>
            </div>
          </div>
        )}

        <label className="field-label" htmlFor="add-name">
          Name or landmark
        </label>
        <input
          id="add-name"
          className="text-field"
          maxLength={80}
          autoComplete="off"
          placeholder="e.g. Phoenix Mall, level 2"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setError('')
          }}
        />

        <p className="field-label">What kind of place?</p>
        <div className="type-grid" role="radiogroup" aria-label="Kind of place">
          {ADD_TYPES.map(([k, label]) => (
            <button key={k} role="radio" aria-checked={type === k} className={`type-opt ${type === k ? 'on' : ''}`} onClick={() => setType(k)}>
              <TypeTile type={k} size={34} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <p className="field-label">Does it cost anything?</p>
        <div className="fee-row">
          <div className="seg" role="radiogroup" aria-label="Cost">
            <button role="radio" aria-checked={!paid} className={!paid ? 'on' : ''} onClick={() => setPaid(false)}>
              Free
            </button>
            <button role="radio" aria-checked={paid} className={paid ? 'on' : ''} onClick={() => setPaid(true)}>
              Paid
            </button>
          </div>
          {paid && (
            <div className="fee-opts" role="radiogroup" aria-label="Fee">
              {FEE_OPTIONS.map((f) => (
                <button key={f} role="radio" aria-checked={fee === f} className={`chip plain ${fee === f ? 'on' : ''}`} onClick={() => setFee(f)}>
                  ₹{f}
                </button>
              ))}
            </div>
          )}
        </div>

        {error && (
          <div className="notice notice-error" role="alert">
            <span className="notice-icon" aria-hidden="true">
              !
            </span>
            <div className="notice-text">
              <span>{error}</span>
            </div>
          </div>
        )}
      </div>

      <div className="sheet-foot sheet-sticky">
        <button className="btn btn-primary btn-block" disabled={busy || left <= 0} onClick={save}>
          {busy ? 'Adding…' : left <= 0 ? 'Daily limit reached' : 'Add to the map'}
        </button>
        <p className="form-note" style={{ textAlign: 'center' }}>
          Shown as New, without your name, until another woman confirms it.
        </p>
      </div>
    </Sheet>
  )
}
