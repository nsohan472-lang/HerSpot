import Icon from './Icons.jsx'

export default function LocationAsk({ onAllow, onSkip }) {
  return (
    <div className="screen">
      <div className="screen-top">
        <div className="wordmark">
          Her<span>Spot</span>
        </div>
      </div>
      <div className="screen-body">
        <div className="hero-icon">
          <Icon name="locate" size={34} />
        </div>
        <h1>Show washrooms near you?</h1>
        <p className="lead">
          We use your location only while HerSpot is open, to sort washrooms by distance. It is worked out on your phone
          and never stored or sent anywhere.
        </p>
      </div>
      <div className="screen-foot">
        <button className="btn btn-primary btn-block" onClick={onAllow}>
          Use my location
        </button>
        <button className="btn btn-secondary btn-block" onClick={onSkip}>
          Choose my area instead
        </button>
      </div>
    </div>
  )
}
