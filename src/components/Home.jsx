import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Icon from './Icons.jsx'
import MapView from './MapView.jsx'
import WashroomCard, { OVERALL_COLOR } from './WashroomCard.jsx'
import DetailSheet from './DetailSheet.jsx'
import ReportSheet from './ReportSheet.jsx'
import SettingsSheet from './SettingsSheet.jsx'
import ChipRail from './ChipRail.jsx'
import { CITIES, PLACES } from '../data/places.js'
import { WASHROOMS, WASHROOM_BY_ID, seedReports } from '../data/seed.js'
import { CONDITIONS, CONDITION_TILE, FILTERS, OVERALL_LABEL } from '../lib/conditions.js'
import { reportSummary, washroomStatus } from '../lib/status.js'
import { distanceM, formatDistance } from '../lib/geo.js'
import { addReport, deleteMyData, signOutUser, subscribeReports, track } from '../lib/backend.js'
import { canListen, conditionLabel, listen, parseQuery, speak } from '../lib/voice.js'

const CITY_RADIUS_M = 60e3
const PENDING_KEY = 'herspot-pending'
const SAVED_KEY = 'herspot-saved'
const label = (k) => CONDITIONS.find((c) => c.key === k).label
const SAFEST = ['safe', 'light', 'lock']

function nearestCity(pos) {
  let best = null
  for (const [name, c] of Object.entries(CITIES)) {
    const d = distanceM(pos, c)
    if (!best || d < best.d) best = { name, d }
  }
  return best
}

function rank(items, statuses, { filters, saved, safest, query, origin, savedSet }) {
  const q = query.trim().toLowerCase()
  const withDist = items.map((w) => ({ w, d: distanceM(origin, w) })).sort((a, b) => a.d - b.d)
  const matches = withDist.filter(({ w }) => {
    if (q && !`${w.name} ${w.area}`.toLowerCase().includes(q)) return false
    if (saved && !savedSet.has(w.id)) return false
    if (safest && !SAFEST.every((k) => statuses[w.id].conditions[k].value === 'yes')) return false
    return [...filters].every((k) => statuses[w.id].conditions[k].value === 'yes')
  })
  return { matches, all: withDist }
}

export default function Home({ uid, phone, useLocation }) {
  const [now, setNow] = useState(() => Date.now())
  const seed = useMemo(() => seedReports(), [])
  const [live, setLive] = useState({})
  const [city, setCity] = useState(() => localStorage.getItem('herspot-city') || 'Mumbai')
  const [userPos, setUserPos] = useState(null)
  const [locState, setLocState] = useState(useLocation ? 'waiting' : 'off')
  const [areaOrigin, setAreaOrigin] = useState(null)
  const [center, setCenter] = useState(() => CITIES[localStorage.getItem('herspot-city') || 'Mumbai'])
  const [view, setView] = useState('map')
  const [filters, setFilters] = useState(() => new Set())
  const [savedOnly, setSavedOnly] = useState(false)
  const [safest, setSafest] = useState(false)
  const [savedSet, setSavedSet] = useState(() => new Set(JSON.parse(localStorage.getItem(SAVED_KEY) || '[]')))
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [report, setReport] = useState(null)
  const [sheet, setSheet] = useState(null)
  const [toast, setToast] = useState('')
  const [pending, setPending] = useState(null)
  const [lang, setLang] = useState(() => localStorage.getItem('herspot-lang') || 'en')
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState('')
  const [safeTip, setSafeTip] = useState(false)
  const firstFix = useRef(true)
  const firstSeen = useRef(false)

  useEffect(() => subscribeReports(setLive), [])
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60e3)
    return () => clearInterval(id)
  }, [])
  useEffect(() => {
    if (!safeTip) return
    const id = setTimeout(() => setSafeTip(false), 4500)
    return () => clearTimeout(id)
  }, [safeTip])
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(''), 3500)
    return () => clearTimeout(id)
  }, [toast])

  const reportsFor = useCallback((id) => [...(seed[id] || []), ...(live[id] || [])], [seed, live])
  const statuses = useMemo(
    () => Object.fromEntries(WASHROOMS.map((w) => [w.id, washroomStatus(reportsFor(w.id), now)])),
    [reportsFor, now],
  )
  const summaries = useMemo(
    () => Object.fromEntries(WASHROOMS.map((w) => [w.id, reportSummary(reportsFor(w.id), now)])),
    [reportsFor, now],
  )

  const chooseCity = useCallback((name, { fly = true } = {}) => {
    setCity(name)
    localStorage.setItem('herspot-city', name)
    setAreaOrigin(null)
    if (fly) setCenter({ ...CITIES[name] })
  }, [])

  // Location: only while the app is open, never sent anywhere.
  useEffect(() => {
    if (!useLocation) return
    if (!navigator.geolocation) {
      setLocState('off')
      return
    }
    const id = navigator.geolocation.watchPosition(
      (p) => {
        const pos = { lat: p.coords.latitude, lng: p.coords.longitude }
        setUserPos(pos)
        setLocState('on')
        if (firstFix.current) {
          firstFix.current = false
          track('location_allowed')
          const near = nearestCity(pos)
          if (near.d <= CITY_RADIUS_M) {
            chooseCity(near.name, { fly: false })
            setCenter({ ...pos, zoom: 15 })
          } else {
            setToast(`HerSpot covers 6 cities for now. Showing ${localStorage.getItem('herspot-city') || 'Mumbai'}.`)
          }
        }
      },
      () => {
        setLocState('denied')
        if (firstFix.current) {
          firstFix.current = false
          track('location_denied')
          setToast('Location is off. Search for your area or station instead.')
        }
      },
      { enableHighAccuracy: true, maximumAge: 30000, timeout: 20000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [useLocation, chooseCity])

  const userInCity = userPos && distanceM(userPos, CITIES[city]) <= CITY_RADIUS_M
  const origin = areaOrigin || (userInCity ? { ...userPos, label: 'you' } : { ...CITIES[city], label: `central ${city}` })
  const cityItems = useMemo(() => WASHROOMS.filter((w) => w.city === city), [city])
  const { matches, all } = rank(cityItems, statuses, { filters, saved: savedOnly, safest, query, origin, savedSet })
  const filtering = filters.size > 0 || savedOnly || safest || query.trim()
  const areas = useMemo(() => [...new Set(PLACES.filter((p) => p[0] === city).map((p) => p[1]))], [city])
  const suggestions = query.trim()
    ? PLACES.filter((p) => p[0] === city && p[1].toLowerCase().includes(query.trim().toLowerCase())).slice(0, 5)
    : []

  useEffect(() => {
    if (firstSeen.current || !cityItems.length) return
    firstSeen.current = true
    const t0 = Number(localStorage.getItem('herspot-t0'))
    if (t0 && !localStorage.getItem('herspot-first-seen')) {
      localStorage.setItem('herspot-first-seen', '1')
      track('first_washrooms_seen', { ms: Date.now() - t0 })
    }
  }, [cityItems])

  // Ask for a report when she comes back after getting directions.
  useEffect(() => {
    const check = () => {
      const p = JSON.parse(localStorage.getItem(PENDING_KEY) || 'null')
      if (!p) return
      const age = Date.now() - p.t
      if (age > 3 * 3600e3) localStorage.removeItem(PENDING_KEY)
      else if (age > 60e3 && WASHROOM_BY_ID[p.id]) setPending(p)
    }
    check()
    const onVis = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  // The phone's back button (and the browser's) closes the top sheet instead of leaving the app.
  const depth = (selectedId ? 1 : 0) + (report ? 1 : 0) + (sheet ? 1 : 0)
  const pushed = useRef(0)
  const skipPop = useRef(0)
  const layers = useRef({})
  useEffect(() => {
    layers.current = { report, sheet, selectedId }
  })
  useEffect(() => {
    while (pushed.current < depth) {
      pushed.current++
      history.pushState({ herspot: pushed.current }, '')
    }
    if (pushed.current > depth) {
      const n = pushed.current - depth
      pushed.current = depth
      skipPop.current++
      history.go(-n)
    }
  }, [depth])
  useEffect(() => {
    const onPop = () => {
      if (skipPop.current > 0) {
        skipPop.current--
        return
      }
      if (pushed.current === 0) return
      pushed.current--
      const l = layers.current
      if (l.report) setReport(null)
      else if (l.sheet) setSheet(null)
      else if (l.selectedId) setSelectedId(null)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const selected = selectedId && WASHROOM_BY_ID[selectedId]
  const distTo = (w) => distanceM(origin, w)

  const open = (id) => {
    setSelectedId(id)
    track('washroom_open', { type: WASHROOM_BY_ID[id].type, overall: statuses[id].overall })
  }

  const toggleFilter = (k) => {
    const next = new Set(filters)
    if (next.has(k)) next.delete(k)
    else next.add(k)
    setFilters(next)
    track('filter', { key: k, on: next.has(k) })
  }

  const toggleSave = (id) => {
    const next = new Set(savedSet)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSavedSet(next)
    localStorage.setItem(SAVED_KEY, JSON.stringify([...next]))
    setToast(next.has(id) ? 'Saved. Find it under "Saved".' : 'Removed from saved.')
  }

  const pickArea = (p) => {
    const [, area, lat, lng] = p
    setAreaOrigin({ lat, lng, label: area })
    setCenter({ lat, lng, zoom: 15 })
    setQuery('')
    track('area_search')
  }

  const startVoice = () => {
    if (listening) return
    setHeard('')
    setListening(true)
    track('voice_start', { lang })
    listen(lang, {
      onResult: (text) => {
        setHeard(text)
        const parsed = parseQuery(text, areas)
        track('voice_result', { lang, filters: parsed.filters.length, area: !!parsed.area })
        if (!parsed.filters.length && !parsed.area) {
          speak(lang === 'hi' ? 'बोलिए: पास में साफ़ वॉशरूम, पानी वाला।' : 'Try saying: nearest clean washroom with water.', lang)
          return
        }
        const nextFilters = new Set(parsed.filters.filter((k) => FILTERS.includes(k)))
        let o = origin
        if (parsed.area) {
          const p = PLACES.find((x) => x[0] === city && x[1] === parsed.area)
          o = { lat: p[2], lng: p[3], label: p[1] }
          setAreaOrigin(o)
          setCenter({ lat: p[2], lng: p[3], zoom: 15 })
        }
        setFilters(nextFilters)
        setSavedOnly(false)
        setSafest(false)
        setQuery('')
        setView('list')
        const res = rank(cityItems, statuses, { filters: nextFilters, saved: false, query: '', origin: o, savedSet })
        const what = [...nextFilters].map((k) => conditionLabel(k, lang)).join(lang === 'hi' ? ', ' : ' and ')
        const top = res.matches[0]
        if (!top) {
          speak(
            lang === 'hi'
              ? 'माफ़ कीजिए, ऐसा कोई वॉशरूम अभी पक्का नहीं है। सबसे पास वाले दिखा रहे हैं।'
              : `Sorry, no washroom nearby is confirmed for ${what || 'that'} yet. Showing the closest ones.`,
            lang,
          )
          return
        }
        const dist = formatDistance(top.d)
        speak(
          lang === 'hi'
            ? `${res.matches.length} वॉशरूम मिले${what ? `, ${what} के साथ` : ''}। सबसे पास: ${top.w.name}, ${dist.replace('km', 'किलोमीटर').replace('m', 'मीटर')}।`
            : `Found ${res.matches.length} washroom${res.matches.length > 1 ? 's' : ''}${what ? ` with ${what}` : ''}${o.label && o.label !== 'you' ? ` near ${o.label}` : ''}. The nearest is ${top.w.name}, ${dist.replace('km', 'kilometres').replace(' m', ' metres')}. ${OVERALL_LABEL[statuses[top.w.id].overall]}.`,
          lang,
        )
      },
      onError: (err) => {
        if (err === 'not-allowed') setToast('Microphone is blocked. Allow it in your browser to search by voice.')
        else if (err !== 'aborted' && err !== 'no-speech') setToast('Sorry, I could not hear that. Please try again.')
      },
      onEnd: () => setListening(false),
    })
  }

  const submitReport = async (c) => {
    await addReport(report.id, uid, c)
  }

  const myReportCount = Object.values(live).flat().filter((r) => r.uid === uid).length
  const list = filtering && !matches.length ? all.slice(0, 5) : matches
  const peek = matches[0]

  return (
    <div className="home">
      <header className="topbar">
        <div className="topbar-row">
          <button className="icon-btn account-btn" aria-label="Your account, privacy and sign out" title="Your account and sign out" onClick={() => setSheet('settings')}>
            <Icon name="user" />
          </button>
          <select className="city-select" value={city} onChange={(e) => chooseCity(e.target.value)} aria-label="City">
            {Object.keys(CITIES).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <div className="spacer" />
          <div className="tip-anchor">
            <button
              className={`safe-btn ${safest ? 'on' : ''}`}
              aria-pressed={safest}
              aria-describedby="safest-tip"
              onClick={() => {
                setSafest(!safest)
                setSafeTip(!safest)
                track('safest_nearby', { on: !safest })
              }}
            >
              <Icon name="shield" size={18} /> Safest nearby
            </button>
            <div id="safest-tip" role="tooltip" className={`hover-tip ${safeTip ? 'show' : ''}`}>
              <b>Safest nearby</b> shows only washrooms where women recently said all three: they <b>felt safe</b>, it was{' '}
              <b>well lit</b>, and the <b>door locked</b>.
            </div>
          </div>
        </div>
        <div className="topbar-row">
          <label className="search">
            <Icon name="search" size={18} />
            <input
              placeholder={lang === 'hi' ? 'इलाका या स्टेशन खोजें' : 'Search area or station'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search area or station"
            />
            {query && (
              <button className="icon-btn" aria-label="Clear search" onClick={() => setQuery('')}>
                <Icon name="close" size={18} />
              </button>
            )}
            {canListen && (
              <button className={`icon-btn ${listening ? 'mic-on' : ''}`} aria-label="Search by voice" onClick={startVoice}>
                <Icon name="mic" size={18} />
              </button>
            )}
          </label>
          {canListen && (
            <button
              className="lang-toggle"
              aria-label={lang === 'hi' ? 'Voice language: Hindi. Switch to English' : 'Voice language: English. Switch to Hindi'}
              onClick={() => {
                const next = lang === 'hi' ? 'en' : 'hi'
                setLang(next)
                localStorage.setItem('herspot-lang', next)
              }}
            >
              {lang === 'hi' ? 'हिं' : 'EN'}
            </button>
          )}
        </div>
        {(listening || heard) && (
          <div className="voice-bar" role="status">
            <Icon name="mic" size={16} />
            {listening ? (lang === 'hi' ? 'सुन रहे हैं… जैसे "पास में साफ़ वॉशरूम"' : 'Listening… try "nearest clean washroom with water"') : `"${heard}"`}
            {!listening && (
              <button className="link-btn" style={{ marginLeft: 'auto', minHeight: 24 }} onClick={() => setHeard('')}>
                <Icon name="close" size={16} />
              </button>
            )}
          </div>
        )}
        {suggestions.length > 0 && (
          <div className="chips" aria-label="Areas">
            {suggestions.map((p) => (
              <button key={p[1]} className="chip" onClick={() => pickArea(p)}>
                <span className="chip-tile" style={{ background: 'var(--tile-lilac)' }}>
                  <Icon name="pin" size={15} />
                </span>
                {p[1]}
              </button>
            ))}
          </div>
        )}
        {safest && (
          <div className="voice-bar safe-bar" role="status">
            <Icon name="shield" size={16} />
            Showing washrooms women recently marked as felt safe, well lit, with a working lock.
            <button className="link-btn" style={{ marginLeft: 'auto', minHeight: 24 }} aria-label="Stop showing safest" onClick={() => setSafest(false)}>
              <Icon name="close" size={16} />
            </button>
          </div>
        )}
        {areaOrigin && (
          <div className="voice-bar area-bar" role="status">
            <Icon name="pin" size={16} />
            <span>
              Showing washrooms near <b>{areaOrigin.label}</b>
            </span>
            <button
              className="link-btn"
              style={{ marginLeft: 'auto', minHeight: 32, whiteSpace: 'nowrap' }}
              onClick={() => {
                setAreaOrigin(null)
                setCenter(userInCity ? { ...userPos, zoom: 15 } : { ...CITIES[city] })
              }}
            >
              <Icon name="back" size={14} /> {userInCity ? 'Back to near me' : `Back to all of ${city}`}
            </button>
          </div>
        )}
        <ChipRail label="Filters">
          {savedSet.size > 0 && (
            <button className={`chip ${savedOnly ? 'on' : ''}`} aria-pressed={savedOnly} onClick={() => setSavedOnly(!savedOnly)}>
              <span className="chip-tile" style={{ background: 'var(--tile-sun)' }}>
                <Icon name="star" size={15} filled={savedOnly} />
              </span>
              Saved
            </button>
          )}
          {FILTERS.map((k) => (
            <button key={k} className={`chip ${filters.has(k) ? 'on' : ''}`} aria-pressed={filters.has(k)} onClick={() => toggleFilter(k)}>
              <span className="chip-tile" style={{ background: CONDITION_TILE[k] }}>
                <Icon name={k} size={15} />
              </span>
              {label(k)}
            </button>
          ))}
        </ChipRail>
      </header>

      <main className="content">
        {view === 'map' ? (
          <>
            <MapView
              items={filtering && matches.length ? matches.map((m) => m.w) : cityItems}
              statuses={statuses}
              center={center}
              userPos={userPos}
              selectedId={selectedId}
              onSelect={open}
            />
            <div className="legend" aria-label="Map colours">
              {['good', 'mixed', 'bad', 'unknown'].map((k) => (
                <span key={k}>
                  <i className="dot" style={{ background: OVERALL_COLOR[k] }} /> {OVERALL_LABEL[k]}
                </span>
              ))}
            </div>
            <button
              className="icon-btn locate-btn"
              aria-label="Centre on me"
              onClick={() => {
                if (userPos) {
                  setAreaOrigin(null)
                  setCenter({ ...userPos, zoom: 15 })
                } else setToast(locState === 'waiting' ? 'Finding your location…' : 'Location is off. Search for your area or station instead.')
              }}
            >
              <Icon name="locate" />
            </button>
            <div className="peek">
              {filtering && !matches.length ? (
                <div className="empty">
                  No washroom near {origin.label} is confirmed for that yet.{' '}
                  <button className="link-btn" onClick={() => setView('list')}>
                    See the closest ones
                  </button>
                </div>
              ) : (
                peek && (
                  <>
                    <div className="section-note" style={{ marginBottom: 4 }}>
                      {safest ? 'Safest' : 'Nearest'} to {origin.label}
                    </div>
                    <WashroomCard w={peek.w} status={statuses[peek.w.id]} summary={summaries[peek.w.id]} dist={peek.d} saved={savedSet.has(peek.w.id)} safety={safest} onClick={() => open(peek.w.id)} />
                  </>
                )
              )}
            </div>
          </>
        ) : (
          <div className="list">
            <p className="section-note">
              {filtering && !matches.length
                ? `No washroom is confirmed for that yet. Here are the closest to ${origin.label}, with fewer checks:`
                : `${list.length} washroom${list.length === 1 ? '' : 's'} sorted by distance from ${origin.label}`}
            </p>
            {list.map(({ w, d }) => (
              <WashroomCard key={w.id} w={w} status={statuses[w.id]} summary={summaries[w.id]} dist={d} saved={savedSet.has(w.id)} safety={safest} onClick={() => open(w.id)} />
            ))}
            <p className="sample-banner">Prototype: places are real; washroom details and older reports are sample data.</p>
          </div>
        )}

        <div className="view-toggle" role="tablist" aria-label="View">
          <button className={view === 'map' ? 'on' : ''} role="tab" aria-selected={view === 'map'} onClick={() => setView('map')}>
            <Icon name="map" size={16} /> Map
          </button>
          <button className={view === 'list' ? 'on' : ''} role="tab" aria-selected={view === 'list'} onClick={() => setView('list')}>
            <Icon name="list" size={16} /> List
          </button>
        </div>

        {pending && !report && !selectedId && (
          <div className="prompt-banner" role="status">
            <div>
              <b style={{ color: 'var(--ink)' }}>Did you visit {WASHROOM_BY_ID[pending.id].name}?</b>
              <p className="form-note">Tell the next woman what you found. It takes a few seconds.</p>
            </div>
            <div className="row">
              <button
                className="btn btn-primary"
                style={{ flex: 1 }}
                onClick={() => {
                  localStorage.removeItem(PENDING_KEY)
                  setReport({ id: pending.id })
                  setPending(null)
                  track('report_prompt', { accepted: true })
                }}
              >
                Report now
              </button>
              <button
                className="btn btn-secondary"
                onClick={() => {
                  localStorage.removeItem(PENDING_KEY)
                  setPending(null)
                  track('report_prompt', { accepted: false })
                }}
              >
                Not now
              </button>
            </div>
          </div>
        )}
      </main>

      {selected && !report && (
        <DetailSheet
          w={selected}
          status={statuses[selected.id]}
          dist={distTo(selected)}
          reports={reportsFor(selected.id)}
          summary={summaries[selected.id]}
          uid={uid}
          lang={lang}
          saved={savedSet.has(selected.id)}
          onToggleSave={() => toggleSave(selected.id)}
          onClose={() => setSelectedId(null)}
          onDirections={() => {
            localStorage.setItem(PENDING_KEY, JSON.stringify({ id: selected.id, t: Date.now() }))
            track('directions', { type: selected.type })
          }}
          onReport={() => setReport({ id: selected.id })}
          onStillTrue={() => {
            const initial = {}
            for (const [k, s] of Object.entries(statuses[selected.id].conditions)) {
              if (s.value === 'yes') initial[k] = 1
              if (s.value === 'no') initial[k] = -1
            }
            setReport({ id: selected.id, initial })
          }}
        />
      )}
      {report && (
        <ReportSheet
          w={WASHROOM_BY_ID[report.id]}
          reports={reportsFor(report.id)}
          uid={uid}
          initial={report.initial}
          onSubmit={submitReport}
          onClose={(done) => {
            setReport(null)
            if (done) setSelectedId(null)
          }}
        />
      )}
      {sheet === 'settings' && (
        <SettingsSheet
          myReportCount={myReportCount}
          phone={phone}
          onClose={() => setSheet(null)}
          onSignOut={() => {
            track('sign_out')
            signOutUser()
          }}
          onDelete={async () => {
            track('account_delete')
            await deleteMyData(uid, live)
          }}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}
