import { useEffect } from 'react'
import Icon from './Icons.jsx'

export default function Sheet({ title, sub, onClose, onBack, backLabel = 'Back', children, label, icon }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={label || title}>
        <div className="grabber" />
        <div className="sheet-head">
          <div className="sheet-head-main">
            {onBack && (
              <button className="icon-btn back-btn" onClick={onBack} aria-label={backLabel}>
                <Icon name="back" />
              </button>
            )}
            {icon}
            <div>
              <h2>{title}</h2>
              {sub && <div className="sheet-sub">{sub}</div>}
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </>
  )
}
