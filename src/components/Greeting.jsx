import { useEffect } from 'react'
import Mascot, { Clouds } from './Mascot.jsx'

export const GREETING_MS = 2500

function partOfDay(h = new Date().getHours()) {
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

// Shown once, right after she signs in: a short, warm hello that moves on by itself (tap to skip).
export default function Greeting({ returning, onDone }) {
  useEffect(() => {
    const id = setTimeout(onDone, GREETING_MS)
    return () => clearTimeout(id)
  }, [onDone])

  return (
    <button className="greeting" onClick={onDone} aria-label="Continue">
      <span className="sparkle" style={{ top: '18%', left: '16%' }}>✦</span>
      <span className="sparkle" style={{ top: '26%', right: '18%', fontSize: 10 }}>✦</span>
      <span className="sparkle" style={{ top: '44%', right: '12%' }}>✦</span>
      <div className="greeting-body">
        <Mascot size={150} mood="happy" prop="stars" />
        <h1>{partOfDay()}!</h1>
        <p className="greeting-title">{returning ? 'Welcome back to HerSpot' : 'Welcome to HerSpot'}</p>
        <p className="greeting-sub">Washrooms near you, checked by women like you.</p>
      </div>
      <Clouds />
      <div className="greeting-foot">
        <div className="greeting-bar">
          <i style={{ animationDuration: `${GREETING_MS}ms` }} />
        </div>
        <span>Tap anywhere to continue</span>
      </div>
    </button>
  )
}
