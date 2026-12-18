import Mascot, { Clouds } from './Mascot.jsx'

export default function LocationAsk({ onAllow, onSkip }) {
  return (
    <div className="screen">
      <div className="hero">
        <div className="hero-top">
          <div className="wordmark">
            Her<span>Spot</span>
          </div>
        </div>
        <span className="sparkle" style={{ top: '32%', left: '20%' }}>✦</span>
        <span className="sparkle" style={{ top: '50%', right: '16%' }}>✦</span>
        <Mascot size={160} mood="look" prop="pin" />
        <Clouds />
      </div>
      <div className="panel">
        <div className="panel-body">
          <h1>Show washrooms near you?</h1>
          <p className="lead">
            We use your location only while HerSpot is open, to sort washrooms by distance. It's worked out on your phone and
            never stored or sent anywhere.
          </p>
        </div>
        <div className="panel-foot">
          <button className="btn btn-primary btn-block" onClick={onAllow}>
            Use my location
          </button>
          <button className="btn btn-secondary btn-block" onClick={onSkip}>
            Choose my area instead
          </button>
        </div>
      </div>
    </div>
  )
}
