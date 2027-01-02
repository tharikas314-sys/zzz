import { useEffect } from 'react';
import L from 'leaflet';
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { Link } from 'react-router-dom';
import 'leaflet/dist/leaflet.css';
import { CHENNAI, STATUS_COLOURS } from '../constants.js';
import { StatusBadge } from './ui.jsx';

const TILE_URL = import.meta.env.VITE_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = TILE_URL.includes('maptiler')
  ? '&copy; <a href="https://www.maptiler.com/copyright/">MapTiler</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
  : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>';

const pin = (colour, size = 18) =>
  L.divIcon({ className: '', iconSize: [size, size], iconAnchor: [size / 2, size / 2], html: `<div class="map-pin" style="width:${size}px;height:${size}px;background:${colour}"></div>` });

function Recentre({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.setView(center, map.getZoom());
  }, [map, center?.[0], center?.[1]]);
  return null;
}

function TapToPlace({ onPick }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

export default function MapView({ complaints = [], center, zoom = 12, height = '28rem', picked, onPick, radius, linkBase }) {
  return (
    <MapContainer center={center || CHENNAI} zoom={zoom} style={{ height, width: '100%' }} className="border border-line">
      <TileLayer url={TILE_URL} attribution={ATTRIBUTION} />
      <Recentre center={center} />
      {complaints.map((c) => (
        <Marker key={c.id} position={[c.lat, c.lng]} icon={pin(STATUS_COLOURS[c.status])} title={`${c.id} ${c.status}`}>
          <Popup>
            <strong>{c.id}</strong><br />
            {c.category}<br />
            {c.address}<br />
            <StatusBadge status={c.status} />
            {linkBase && <><br /><Link to={`${linkBase}/${c.id}`}>View details</Link></>}
          </Popup>
        </Marker>
      ))}
      {onPick && <TapToPlace onPick={onPick} />}
      {picked && (
        <Marker
          position={picked}
          icon={pin('#0b2a55', 28)}
          draggable={Boolean(onPick)}
          title="Selected location"
          eventHandlers={{ dragend: (e) => { const p = e.target.getLatLng(); onPick?.(p.lat, p.lng); } }}
        />
      )}
      {picked && radius && <Circle center={picked} radius={radius} pathOptions={{ color: '#0b2a55', weight: 1 }} />}
    </MapContainer>
  );
}

export function Legend() {
  return (
    <ul className="my-2 flex flex-wrap gap-2" aria-label="Marker colours">
      {Object.keys(STATUS_COLOURS).map((s) => <li key={s}><StatusBadge status={s} /></li>)}
    </ul>
  );
}
