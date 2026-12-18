import { useEffect, useState } from 'react'
import Welcome from './components/Welcome.jsx'
import SignIn from './components/SignIn.jsx'
import LocationAsk from './components/LocationAsk.jsx'
import Home from './components/Home.jsx'
import { onAuth, track } from './lib/backend.js'
import Mascot from './components/Mascot.jsx'
import Greeting from './components/Greeting.jsx'

if (!localStorage.getItem('herspot-t0')) localStorage.setItem('herspot-t0', String(Date.now()))

export default function App() {
  const [user, setUser] = useState(undefined)
  const [welcomed, setWelcomed] = useState(() => !!localStorage.getItem('herspot-welcomed'))
  const [loc, setLoc] = useState(() => localStorage.getItem('herspot-loc'))
  const [, rerender] = useState(0)
  const [tour, setTour] = useState(false) // the welcome pages, reopened after sign-in
  // Set by the sign-in screen just before the code is confirmed: greet her once per sign-in.
  const showGreet = user && sessionStorage.getItem('herspot-greet') === '1'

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
  } else if (showGreet) {
    screen = (
      <Greeting
        returning={localStorage.getItem('herspot-signed-in-before') === '1'}
        onDone={() => {
          sessionStorage.removeItem('herspot-greet')
          localStorage.setItem('herspot-signed-in-before', '1')
          rerender((n) => n + 1)
        }}
      />
    )
  } else if (!user && !welcomed) {
    screen = (
      <Welcome
        startAt={Number(localStorage.getItem('herspot-welcome-slide') || 0)}
        onDone={(slide) => {
          localStorage.setItem('herspot-welcome-slide', String(slide))
          localStorage.setItem('herspot-welcomed', '1')
          setWelcomed(true)
        }}
      />
    )
  } else if (!user) {
    screen = (
      <SignIn
        onBack={() => {
          localStorage.removeItem('herspot-welcomed')
          setWelcomed(false)
        }}
      />
    )
  } else if (!loc) {
    const choose = (v) => {
      localStorage.setItem('herspot-loc', v)
      setLoc(v)
    }
    screen = <LocationAsk onAllow={() => choose('allow')} onSkip={() => choose('area')} onBack={() => setTour(true)} />
  } else {
    screen = <Home uid={user.uid} phone={user.phone} useLocation={loc === 'allow'} onTour={() => setTour(true)} />
  }

  return (
    <div className="app">
      {screen}
      {user && tour && (
        <div className="tour-layer">
          <Welcome tour startAt={0} onDone={() => setTour(false)} />
        </div>
      )}
    </div>
  )
}
