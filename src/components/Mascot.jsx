// "Spot", HerSpot's water-drop mascot.
const BODY = 'M60 10C60 10 20 54 20 80a40 40 0 0 0 80 0C100 54 60 10 60 10z'

function Eyes({ mood }) {
  if (mood === 'calm') {
    return (
      <g stroke="#2b1d5c" strokeWidth="3.5" strokeLinecap="round" fill="none">
        <path d="M42 78q6 6 12 0" />
        <path d="M66 78q6 6 12 0" />
      </g>
    )
  }
  return (
    <g>
      <ellipse cx="48" cy="76" rx="8" ry="9" fill="#fff" />
      <ellipse cx="72" cy="76" rx="8" ry="9" fill="#fff" />
      <circle cx={mood === 'look' ? 51 : 49} cy="78" r="4.5" fill="#2b1d5c" />
      <circle cx={mood === 'look' ? 75 : 73} cy="78" r="4.5" fill="#2b1d5c" />
      <circle cx={mood === 'look' ? 52.5 : 50.5} cy="76.5" r="1.4" fill="#fff" />
      <circle cx={mood === 'look' ? 76.5 : 74.5} cy="76.5" r="1.4" fill="#fff" />
    </g>
  )
}

function Prop({ prop }) {
  if (prop === 'pin')
    return (
      <g transform="translate(86 14)">
        <path d="M14 34s-12-10.5-12-19a12 12 0 0 1 24 0c0 8.5-12 19-12 19z" fill="#ffd231" stroke="#2b1d5c" strokeWidth="2.5" />
        <circle cx="14" cy="15" r="4.5" fill="#fff" stroke="#2b1d5c" strokeWidth="2.5" />
      </g>
    )
  if (prop === 'shield')
    return (
      <g transform="translate(84 58)">
        <path d="M16 2l13 5v9c0 8.5-5.6 15.6-13 18.6C8.6 31.6 3 24.5 3 16V7z" fill="#5bbf8a" stroke="#2b1d5c" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M10 17l4.5 4.5L22 13" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    )
  if (prop === 'phone')
    return (
      <g transform="translate(88 50) rotate(12)">
        <rect x="2" y="2" width="22" height="36" rx="5" fill="#fff" stroke="#2b1d5c" strokeWidth="2.5" />
        <rect x="7" y="9" width="12" height="4" rx="2" fill="#ffd231" />
        <rect x="7" y="16" width="12" height="4" rx="2" fill="#c9bffb" />
        <rect x="7" y="23" width="8" height="4" rx="2" fill="#c9bffb" />
      </g>
    )
  if (prop === 'stars')
    return (
      <g fill="#ffd231" stroke="#2b1d5c" strokeWidth="2" strokeLinejoin="round">
        <path d="M100 20l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" />
        <path d="M18 34l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
        <path d="M108 60l1.6 3.6 3.6 1.6-3.6 1.6-1.6 3.6-1.6-3.6-3.6-1.6 3.6-1.6z" />
      </g>
    )
  return null
}

export default function Mascot({ size = 140, mood = 'happy', prop = null, tone = '#a593ff', className = '' }) {
  return (
    <svg className={`mascot ${className}`} width={size} height={size} viewBox="0 0 120 124" aria-hidden="true">
      <ellipse cx="60" cy="120" rx="30" ry="4" fill="#2b1d5c" opacity="0.12" />
      <path d={BODY} fill={tone} stroke="#2b1d5c" strokeWidth="3" strokeLinejoin="round" />
      <path d="M38 64c2-8 7-16 12-22" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.55" />
      <Eyes mood={mood} />
      <ellipse cx="38" cy="90" rx="6" ry="3.5" fill="#ff8fa3" opacity="0.55" />
      <ellipse cx="82" cy="90" rx="6" ry="3.5" fill="#ff8fa3" opacity="0.55" />
      {mood === 'wow' ? (
        <ellipse cx="60" cy="96" rx="4.5" ry="5.5" fill="#2b1d5c" />
      ) : (
        <path d="M51 93q9 9 18 0" stroke="#2b1d5c" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      )}
      <Prop prop={prop} />
    </svg>
  )
}

export function Clouds({ className = '' }) {
  return (
    <svg className={`clouds ${className}`} viewBox="0 0 400 90" preserveAspectRatio="none" aria-hidden="true">
      <g fill="#ffffff">
        <circle cx="30" cy="80" r="42" />
        <circle cx="95" cy="70" r="38" />
        <circle cx="160" cy="84" r="40" />
        <circle cx="225" cy="66" r="44" />
        <circle cx="295" cy="82" r="40" />
        <circle cx="360" cy="70" r="44" />
        <rect x="0" y="80" width="400" height="10" />
      </g>
    </svg>
  )
}
