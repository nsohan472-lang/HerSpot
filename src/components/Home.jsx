import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Icon from './Icons.jsx'
import MapView from './MapView.jsx'
import WashroomCard, { OVERALL_COLOR } from './WashroomCard.jsx'
import DetailSheet from './DetailSheet.jsx'
import ReportSheet from './ReportSheet.jsx'
import SettingsSheet from './SettingsSheet.jsx'
import MyReports from './MyReports.jsx'
import ChipRail from './ChipRail.jsx'
import SignOutFeedback from './SignOutFeedback.jsx'
import AddWashroomSheet from './AddWashroomSheet.jsx'
import Mascot from './Mascot.jsx'
import { CITIES, PINCODES, PLACES } from '../data/places.js'
import { WASHROOMS, seedFor, setAddedPlaces, washroomById, washroomsAround } from '../data/seed.js'
import { addsLeftToday, isUnconfirmed, nearbyDuplicates } from '../lib/addPlace.js'
import { CONDITIONS, CONDITION_TILE, FILTERS, OVERALL_LABEL, OVERALL_SHORT } from '../lib/conditions.js'
import { feedback, reportSummary, washroomStatus } from '../lib/status.js'
import { distanceM, formatDistance } from '../lib/geo.js'
import { addPlace, addReport, deleteMyData, sendFeedback, signOutUser, subscribePlaces, subscribeReports, track } from '../lib/backend.js'
import { canListen, conditionLabel, listen, parseQuery, speak } from '../lib/voice.js'

const CITY_RADIUS_M = 60e3
const BEST_RADIUS_M = 2000
const PENDING_KEY = 'herspot-pending'
const SAVED_KEY = 'herspot-saved'
const label = (k) => CONDITIONS.find((c) => c.key === k).label
const SAFEST = ['safe', 'light', 'lock']
const placeFor = (area) => PLACES.find((p) => p[1] === area)

function nearestCity(pos) {
  let best = null
  for (const [name, c] of Object.entries(CITIES)) {
    const d = distanceM(pos, c)
    if (!best || d < best.d) best = { name, d }
  }
  return best
}

function rank(items, statuses, fbs, { filters, saved, safest, query, origin, savedSet, sort = 'near' }) {
  const q = query.trim().toLowerCase()
  const withDist = items.map((w) => ({ w, d: distanceM(origin, w) })).sort((a, b) => a.d - b.d)
  let matches = withDist.filter(({ w }) => {
    if (q && !/^\d+$/.test(q) && !`${w.name} ${w.area}`.toLowerCase().includes(q)) return false
    if (saved && !savedSet.has(w.id)) return false
    if (safest && !SAFEST.every((k) => statuses[w.id].conditions[k].value === 'yes')) return false
    return [...filters].every((k) => statuses[w.id].conditions[k].value === 'yes')
  })
  if (sort === 'best') {
    const near = matches.filter((m) => m.d <= BEST_RADIUS_M)
    matches = near.sort((a, b) => fbs[b.w.id].rank - fbs[a.w.id].rank || a.d - b.d)
  }
  return { matches, all: withDist }
}

export default function Home({ uid, phone, useLocation, onTour }) {
  const [now, setNow] = useState(() => Date.now())
  const [live, setLive] = useState({})
  const [city, setCity] = useState(() => localStorage.getItem('herspot-city') || 'Mumbai')
  const [userPos, setUserPos] = useState(null)
  const [locState, setLocState] = useState(useLocation ? 'waiting' : 'off')
  const [areaOrigin, setAreaOrigin] = useState(null)
  const [center, setCenter] = useState(() => CITIES[localStorage.getItem('herspot-city') || 'Mumbai'])
  const [view, setView] = useState('map')
  const [sort, setSort] = useState('near')
  const [filters, setFilters] = useState(() => new Set())
  const [savedOnly, setSavedOnly] = useState(false)
  const [safest, setSafest] = useState(false)
  const [savedSet, setSavedSet] = useState(() => new Set(JSON.parse(localStorage.getItem(SAVED_KEY) || '[]')))
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [report, setReport] = useState(null)
  const [sheet, setSheet] = useState(null)
  const [page, setPage] = useState(null)
  const [toast, setToast] = useState('')
  const [pending, setPending] = useState(null)
  const [lang, setLang] = useState(() => localStorage.getItem('herspot-lang') || 'en')
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState('')
  const [safeTip, setSafeTip] = useState(false)
  const [added, setAdded] = useState([]) // washrooms women added
  const [adding, setAdding] = useState(null) // null | { step: 'pin' } | { step: 'form', pos, city }
  const lastCenter = useRef(null)
  const [spots, setSpots] = useState([]) // points we've filled with nearby washrooms: { city, lat, lng, r }
  const firstFix = useRef(true)
  const firstSeen = useRef(false)

  useEffect(() => subscribeReports(setLive), [])
  useEffect(
    () =>
      subscribePlaces((list) => {
        setAddedPlaces(list)
        setAdded(list)
      }),
    [],
  )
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

  const reportsFor = useCallback(
    (id) => {
      const w = washroomById(id)
      return [...(w ? seedFor(w) : []), ...(live[id] || [])]
    },
    [live],
  )

  const chooseCity = useCallback((name, { fly = true } = {}) => {
    setCity(name)
    localStorage.setItem('herspot-city', name)
    setAreaOrigin(null)
    if (fly) setCenter({ ...CITIES[name] })
  }, [])

  // Fill a point's surroundings with washrooms so one is always within a few hundred metres.
  const fillAround = useCallback((c, pos, r) => {
    setSpots((prev) =>
      prev.some((s) => s.city === c && s.r >= r && distanceM(s, pos) < 350) ? prev : [...prev.slice(-40), { city: c, lat: pos.lat, lng: pos.lng, r }],
    )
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
            setCenter({ ...pos, zoom: 16 })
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
          setToast('Location is off. Search for your area, station or pincode instead.')
        }
      },
      { enableHighAccuracy: true, maximumAge: 30000, timeout: 20000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [useLocation, chooseCity])

  const userInCity = userPos && distanceM(userPos, CITIES[city]) <= CITY_RADIUS_M
  const origin = areaOrigin || (userInCity ? { ...userPos, label: 'you' } : { ...CITIES[city], label: `central ${city}` })
  const originKey = `${city}:${origin.lat.toFixed(3)},${origin.lng.toFixed(3)}`
  useEffect(() => {
    const [c, ll] = originKey.split(':')
    const [lat, lng] = ll.split(',').map(Number)
    fillAround(c, { lat, lng }, 1500)
  }, [originKey, fillAround])

  const cityItems = useMemo(() => {
    const byId = new Map(WASHROOMS.filter((w) => w.city === city).map((w) => [w.id, w]))
    for (const s of spots) if (s.city === city) for (const w of washroomsAround(city, s, s.r)) byId.set(w.id, w)
    for (const w of added) if (w.city === city) byId.set(w.id, w)
    for (const id of savedSet) {
      const w = washroomById(id)
      if (w?.city === city) byId.set(w.id, w)
    }
    return [...byId.values()]
  }, [city, spots, savedSet, added])

  const { statuses, summaries, fbs } = useMemo(() => {
    const st = {}
    const su = {}
    const fb = {}
    for (const w of cityItems) {
      const r = reportsFor(w.id)
      st[w.id] = washroomStatus(r, now)
      su[w.id] = reportSummary(r, now)
      fb[w.id] = feedback(r, now)
    }
    return { statuses: st, summaries: su, fbs: fb }
  }, [cityItems, reportsFor, now])
  const statusOf = (id) => statuses[id] || washroomStatus(reportsFor(id), now)
  const summaryOf = (id) => summaries[id] || reportSummary(reportsFor(id), now)

  const opts = { filters, saved: savedOnly, safest, query, origin, savedSet }
  const { matches, all } = rank(cityItems, statuses, fbs, opts)
  const listRank = sort === 'best' ? rank(cityItems, statuses, fbs, { ...opts, sort }) : { matches, all }
  const filtering = filters.size > 0 || savedOnly || safest || query.trim()
  const areas = useMemo(() => [...new Set(PLACES.filter((p) => p[0] === city).map((p) => p[1]))], [city])
  const q = query.trim().toLowerCase()
  const pinSuggestions = /^\d{3,6}$/.test(q)
    ? Object.entries(PINCODES)
        .filter(([pin]) => pin.startsWith(q))
        .slice(0, 5)
    : []
  const suggestions = q && !/^\d+$/.test(q) ? PLACES.filter((p) => p[0] === city && p[1].toLowerCase().includes(q)).slice(0, 5) : []
  const unknownPin = /^\d{6}$/.test(q) && !PINCODES[q]
  const savedByCity = {}
  for (const id of savedSet) {
    const c = washroomById(id)?.city
    if (c && c !== city) savedByCity[c] = (savedByCity[c] || 0) + 1
  }
  const savedElsewhere = Object.values(savedByCity).reduce((a, b) => a + b, 0)
  const cityLinks = Object.entries(savedByCity).map(([c, n], i) => (
    <span key={c}>
      {i > 0 && ', '}
      <button
        className="link-btn city-link"
        onClick={() => {
          chooseCity(c)
          track('saved_city_jump')
        }}
      >
        {c} ({n})
      </button>
    </span>
  ))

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
      else if (age > 60e3 && washroomById(p.id)) setPending(p)
    }
    check()
    const onVis = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  // The phone's back button (and the browser's) closes the top layer instead of leaving the app.
  const depth = (selectedId ? 1 : 0) + (report ? 1 : 0) + (sheet ? 1 : 0) + (page ? 1 : 0) + (adding ? 1 : 0)
  const pushed = useRef(0)
  const skipPop = useRef(0)
  const layers = useRef({})
  useEffect(() => {
    layers.current = { report, sheet, selectedId, page, adding }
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
      else if (l.adding) setAdding(null)
      else if (l.sheet) setSheet(null)
      else if (l.selectedId) setSelectedId(null)
      else if (l.page) setPage(null)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const selected = selectedId && washroomById(selectedId)
  const distTo = (w) => distanceM(origin, w)

  const open = (id) => {
    setSelectedId(id)
    track('washroom_open', { type: washroomById(id)?.type, overall: statusOf(id).overall })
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

  const pickArea = (p, how = 'area') => {
    const [c, area, lat, lng] = p
    if (c !== city) chooseCity(c, { fly: false })
    setAreaOrigin({ lat, lng, label: area })
    setCenter({ lat, lng, zoom: 16 })
    setQuery('')
    track(how === 'pin' ? 'pincode_search' : 'area_search')
  }

  const onMapMove = useCallback(
    (c, zoom) => {
      lastCenter.current = c
      if (zoom >= 15 && distanceM(c, CITIES[city]) <= CITY_RADIUS_M) fillAround(city, c, 1200)
    },
    [city, fillAround],
  )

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
          setCenter({ lat: p[2], lng: p[3], zoom: 16 })
        }
        setFilters(nextFilters)
        setSavedOnly(false)
        setSafest(false)
        setQuery('')
        setView('list')
        const res = rank(cityItems, statuses, fbs, { filters: nextFilters, saved: false, query: '', origin: o, savedSet })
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

  // Adding a missing washroom: 1) drop the pin, 2) name it.
  const startAdd = () => {
    setSelectedId(null)
    setView('map')
    if (userInCity) setCenter({ ...userPos, zoom: 17 })
    else if (lastCenter.current) setCenter({ ...lastCenter.current, zoom: 17 })
    setAdding({ step: 'pin' })
    track('add_start')
  }
  const confirmPin = () => {
    const pos = lastCenter.current || center
    const near = nearestCity(pos)
    if (near.d > CITY_RADIUS_M) {
      setToast(`HerSpot covers 6 cities for now. Move the pin inside ${city}.`)
      return
    }
    if (near.name !== city) chooseCity(near.name, { fly: false })
    setAdding({ step: 'form', pos: { lat: pos.lat, lng: pos.lng }, city: near.name })
  }
  const isNew = (w) => isUnconfirmed(w, live[w.id])

  const submitReport = async (c) => {
    await addReport(report.id, uid, c)
  }

  const myReportCount = Object.values(live)
    .flat()
    .filter((r) => r.uid === uid).length
  const list = filtering && !listRank.matches.length ? listRank.all.slice(0, 5) : listRank.matches
  const peek = matches[0]

  // When she narrows the list (filters, saved, safest), zoom the map to show what's left near her.
  const narrowing = filters.size > 0 || savedOnly || safest
  const fitList = narrowing && matches.length ? (savedOnly ? matches : matches.slice(0, 6)) : []
  const fit =
    view === 'map' && fitList.length
      ? {
          key: `${[...filters].sort().join()}|${savedOnly}|${safest}|${originKey}|${savedSet.size}`,
          points: [origin, ...fitList.map((m) => m.w)],
          bottom: savedOnly ? 320 : 200,
        }
      : null

  return (
    <div className="home">
      <header className="topbar">
        <div className="topbar-row">
          <button
            className="icon-btn account-btn"
            aria-label="Your account, privacy and sign out"
            title="Your account and sign out"
            onClick={() => setSheet('settings')}
          >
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
              <b>Safest nearby</b> shows only washrooms where women recently said all three: they <b>felt safe</b>, it was <b>well lit</b>, and the{' '}
              <b>door locked</b>.
            </div>
          </div>
        </div>
        <div className="topbar-row">
          <label className="search">
            <Icon name="search" size={18} />
            <input
              placeholder={lang === 'hi' ? 'इलाका, स्टेशन या पिनकोड' : 'Area, station or pincode'}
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
        {(suggestions.length > 0 || pinSuggestions.length > 0) && (
          <div className="chips" aria-label="Areas">
            {pinSuggestions.map(([pin, area]) => (
              <button key={pin} className="chip" onClick={() => pickArea(placeFor(area), 'pin')}>
                <span className="chip-tile" style={{ background: 'var(--tile-lilac)' }}>
                  <Icon name="pin" size={15} />
                </span>
                {pin} · {area}
              </button>
            ))}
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
        {unknownPin && (
          <div className="voice-bar area-bar" role="status">
            <Icon name="pin" size={16} /> We don't know pincode {q} yet. Try your area or station name.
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
                setCenter(userInCity ? { ...userPos, zoom: 16 } : { ...CITIES[city] })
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
              Saved ({savedSet.size})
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
              fit={fit}
              onMoveEnd={onMapMove}
            />
            {adding?.step === 'pin' ? (
              <>
                <div className="pick-top" role="status">
                  <Mascot size={40} mood="look" />
                  <div>
                    <b>Where is the washroom?</b>
                    <span>Move the map so the pin sits on its entrance.</span>
                  </div>
                </div>
                <svg className="pick-pin" width="44" height="56" viewBox="0 0 44 56" aria-hidden="true">
                  <path d="M22 54S4 34 4 21a18 18 0 0 1 36 0c0 13-18 33-18 33z" fill="#6442ef" stroke="#fff" strokeWidth="3" />
                  <circle cx="22" cy="21" r="7" fill="#fff" />
                </svg>
                <div className="pick-bar">
                  <button className="btn btn-secondary" onClick={() => setAdding(null)}>
                    Cancel
                  </button>
                  <button className="btn btn-primary" onClick={confirmPin}>
                    Pin it here
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="legend" aria-label="Map colours">
                  {['good', 'mixed', 'bad', 'unknown'].map((k) => (
                    <span key={k} title={OVERALL_LABEL[k]}>
                      <i className="dot" style={{ background: OVERALL_COLOR[k] }} /> {OVERALL_SHORT[k]}
                    </span>
                  ))}
                </div>
                <button
                  className="icon-btn locate-btn"
                  aria-label="Centre on me"
                  onClick={() => {
                    if (userPos) {
                      setAreaOrigin(null)
                      setCenter({ ...userPos, zoom: 16 })
                    } else setToast(locState === 'waiting' ? 'Finding your location…' : 'Location is off. Search for your area, station or pincode instead.')
                  }}
                >
                  <Icon name="locate" />
                </button>
                <button className="add-btn" onClick={startAdd} aria-label="Add a washroom that's missing from the map" title="Add a missing washroom">
                  <Icon name="plus" /> Add
                </button>
                <div className={`peek ${savedOnly ? 'saved-peek' : ''}`}>
                  {filtering && !matches.length ? (
                    <div className="empty">
                      {savedOnly ? (
                        savedElsewhere ? (
                          <>
                            You have no saved washrooms in {city}. Your saved ones are in {cityLinks}. Tap a city to go there.
                          </>
                        ) : (
                          'No saved washrooms yet. Open one and tap the star.'
                        )
                      ) : (
                        `No washroom near ${origin.label} is confirmed for that yet.`
                      )}{' '}
                      {!savedOnly && (
                        <button className="link-btn" onClick={() => setView('list')}>
                          See the closest ones
                        </button>
                      )}
                    </div>
                  ) : savedOnly ? (
                    <>
                      <div className="section-note" style={{ marginBottom: 6 }}>
                        <Icon name="star" size={13} filled /> Saved in {city} · {matches.length}
                        {savedElsewhere > 0 && <> · also in {cityLinks}</>}
                      </div>
                      <ChipRail axis="y" className="saved-rail" label="Saved washrooms" speed={12}>
                        {matches.map(({ w, d }) => (
                          <WashroomCard
                            key={w.id}
                            w={w}
                            status={statuses[w.id]}
                            fb={fbs[w.id]}
                            dist={d}
                            saved
                            compact
                            isNew={isNew(w)}
                            onClick={() => open(w.id)}
                          />
                        ))}
                      </ChipRail>
                    </>
                  ) : (
                    peek && (
                      <>
                        <div className="section-note" style={{ marginBottom: 6 }}>
                          {safest ? 'Safest' : 'Nearest'} to {origin.label}
                        </div>
                        <WashroomCard
                          w={peek.w}
                          status={statuses[peek.w.id]}
                          fb={fbs[peek.w.id]}
                          dist={peek.d}
                          saved={savedSet.has(peek.w.id)}
                          safety={safest}
                          compact
                          isNew={isNew(peek.w)}
                          onClick={() => open(peek.w.id)}
                        />
                      </>
                    )
                  )}
                </div>
              </>
            )}
          </>
        ) : (
          <div className="list">
            <div className="list-head">
              <h2>Nearby washrooms</h2>
              <p>What women reported this week. Choose by distance or by the best feedback.</p>
              <div className="seg" role="tablist" aria-label="Sort by">
                <button role="tab" aria-selected={sort === 'near'} className={sort === 'near' ? 'on' : ''} onClick={() => setSort('near')}>
                  <Icon name="pin" size={15} /> Nearest
                </button>
                <button
                  role="tab"
                  aria-selected={sort === 'best'}
                  className={sort === 'best' ? 'on' : ''}
                  onClick={() => {
                    setSort('best')
                    track('sort_best')
                  }}
                >
                  <Icon name="trophy" size={15} /> Best feedback
                </button>
              </div>
            </div>
            <p className="section-note">
              {filtering && !listRank.matches.length
                ? `No washroom is confirmed for that yet. Here are the closest to ${origin.label}, with fewer checks:`
                : sort === 'best'
                  ? `${list.length} washrooms within 2 km of ${origin.label}, best feedback first`
                  : `${list.length} washroom${list.length === 1 ? '' : 's'} sorted by distance from ${origin.label}`}
            </p>
            {list.slice(0, 60).map(({ w, d }) => (
              <WashroomCard
                key={w.id}
                w={w}
                status={statuses[w.id]}
                summary={summaries[w.id]}
                fb={fbs[w.id]}
                dist={d}
                saved={savedSet.has(w.id)}
                safety={safest}
                note
                isNew={isNew(w)}
                onClick={() => open(w.id)}
              />
            ))}
            <button className="list-add" onClick={startAdd}>
              <Mascot size={44} mood="happy" />
              <span>
                <b>Know a washroom that's not here?</b>
                Add it in 15 seconds so the next woman finds it.
              </span>
            </button>
            <p className="sample-banner">Prototype: places and cafés are real; washroom details and reports are sample data.</p>
          </div>
        )}

        {!adding && (
          <div className="view-toggle" role="tablist" aria-label="View">
            <button className={view === 'map' ? 'on' : ''} role="tab" aria-selected={view === 'map'} onClick={() => setView('map')}>
              <Icon name="map" size={14} /> Map
            </button>
            <button className={view === 'list' ? 'on' : ''} role="tab" aria-selected={view === 'list'} onClick={() => setView('list')}>
              <Icon name="list" size={14} /> List
            </button>
          </div>
        )}

        {pending && !report && !selectedId && washroomById(pending.id) && (
          <div className="prompt-banner" role="status">
            <div>
              <b style={{ color: 'var(--ink)' }}>Did you visit {washroomById(pending.id).name}?</b>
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

      {page === 'mine' && <MyReports live={live} uid={uid} origin={userInCity ? userPos : null} onBack={() => setPage(null)} onOpen={(id) => open(id)} />}

      {selected && !report && (
        <DetailSheet
          w={selected}
          status={statusOf(selected.id)}
          dist={distTo(selected)}
          reports={reportsFor(selected.id)}
          summary={summaryOf(selected.id)}
          isNew={isNew(selected)}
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
            for (const [k, s] of Object.entries(statusOf(selected.id).conditions)) {
              if (s.value === 'yes') initial[k] = 1
              if (s.value === 'no') initial[k] = -1
            }
            setReport({ id: selected.id, initial })
          }}
        />
      )}
      {report && washroomById(report.id) && (
        <ReportSheet
          w={washroomById(report.id)}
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
      {adding?.step === 'form' && (
        <AddWashroomSheet
          pos={adding.pos}
          city={adding.city}
          left={addsLeftToday(added, uid)}
          duplicates={nearbyDuplicates(adding.pos, [...cityItems, ...washroomsAround(adding.city, adding.pos, 150)])}
          onBack={() => setAdding({ step: 'pin' })}
          onClose={() => setAdding(null)}
          onOpen={(id) => {
            setAdding(null)
            open(id)
            track('add_duplicate_picked')
          }}
          onSave={async (place) => {
            const id = await addPlace(uid, place)
            track('add_saved', { type: place.type, paid: !!place.fee })
            return id
          }}
          onReport={(id) => {
            setAdding(null)
            setReport({ id })
          }}
        />
      )}
      {sheet === 'settings' && (
        <SettingsSheet
          myReportCount={myReportCount}
          phone={phone}
          onClose={() => setSheet(null)}
          onTour={() => {
            setSheet(null)
            track('tour_open')
            onTour?.()
          }}
          onMyReports={() => {
            setSheet(null)
            setPage('mine')
            track('my_reports_open')
          }}
          onSignOut={() => {
            setSheet('feedback')
            track('signout_feedback_view')
          }}
          onDelete={async () => {
            track('account_delete')
            await deleteMyData(uid, live)
          }}
        />
      )}
      {sheet === 'feedback' && (
        <SignOutFeedback
          onBack={() => setSheet('settings')}
          onClose={() => setSheet(null)}
          onSkip={async () => {
            await track('sign_out', { feedback: false })
            signOutUser()
          }}
          onSubmit={async (fb) => {
            try {
              await sendFeedback(uid, fb)
              sessionStorage.setItem('herspot-bye', 'thanks')
            } catch {
              // feedback must never stop her signing out
            }
            await track('sign_out', { feedback: true, rating: fb.rating })
            signOutUser()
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
