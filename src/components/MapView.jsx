import { useEffect, useMemo } from 'react'
import { MapContainer, TileLayer, CircleMarker, useMap } from 'react-leaflet'
import L from 'leaflet'

const FILL = { good: '#8ba88a', bad: '#b88a8a', mixed: '#b8a66a', unknown: '#a6a6a6' }

function Fly({ lat, lng, zoom }) {
  const map = useMap()
  useEffect(() => {
    map.flyTo([lat, lng], zoom ?? map.getZoom(), { duration: 0.6 })
  }, [map, lat, lng, zoom])
  return null
}

export default function MapView({ items, statuses, center, userPos, selectedId, onSelect }) {
  const renderer = useMemo(() => L.canvas({ tolerance: 12 }), [])
  return (
    <MapContainer center={[center.lat, center.lng]} zoom={center.zoom || 14} zoomControl={false} className="map" renderer={renderer} preferCanvas>
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        maxZoom={19}
      />
      <Fly lat={center.lat} lng={center.lng} zoom={center.zoom} />
      {userPos && (
        <>
          <CircleMarker center={[userPos.lat, userPos.lng]} radius={18} interactive={false} pathOptions={{ stroke: false, fillColor: '#5b7fa6', fillOpacity: 0.15 }} />
          <CircleMarker center={[userPos.lat, userPos.lng]} radius={7} interactive={false} pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#5b7fa6', fillOpacity: 1 }} />
        </>
      )}
      {items.map((w) => {
        const selected = w.id === selectedId
        return (
          <CircleMarker
            key={w.id}
            center={[w.lat, w.lng]}
            radius={selected ? 13 : 9}
            pathOptions={{ color: selected ? '#2a2a2a' : '#ffffff', weight: selected ? 3 : 2, fillColor: FILL[statuses[w.id].overall], fillOpacity: 1 }}
            eventHandlers={{ click: () => onSelect(w.id) }}
          />
        )
      })}
    </MapContainer>
  )
}
