import { useEffect, useState } from 'react'
import Welcome from './components/Welcome.jsx'
import SignIn from './components/SignIn.jsx'
import LocationAsk from './components/LocationAsk.jsx'
import Home from './components/Home.jsx'
import { onAuth, track } from './lib/backend.js'
import Mascot from './components/Mascot.jsx'

if (!localStorage.getItem('herspot-t0')) localStorage.setItem('herspot-t0', String(Date.now()))

export default function App() {
  const [user, setUser] = useState(undefined)
  const [welcomed, setWelcomed] = useState(() => !!localStorage.getItem('herspot-welcomed'))
  const [loc, setLoc] = useState(() => localStorage.getItem('herspot-loc'))

  useEffect(() => onAuth(setUser), [])
  useEffect(() => {
    track('app_open', { returning: welcomed })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  let screen
  if (user === undefined) {
    screen = (
      <div className="splash">
        <Mascot size={110} />
        <div className="wordmark">
          Her<span>Spot</span>
        </div>
      </div>
    )
  } else if (!user && !welcomed) {
    screen = (
      <Welcome
        onDone={() => {
          localStorage.setItem('herspot-welcomed', '1')
          setWelcomed(true)
        }}
      />
    )
  } else if (!user) {
    screen = <SignIn />
  } else if (!loc) {
    const choose = (v) => {
      localStorage.setItem('herspot-loc', v)
      setLoc(v)
    }
    screen = <LocationAsk onAllow={() => choose('allow')} onSkip={() => choose('area')} />
  } else {
    screen = <Home uid={user.uid} phone={user.phone} useLocation={loc === 'allow'} />
  }

  return <div className="app">{screen}</div>
}
