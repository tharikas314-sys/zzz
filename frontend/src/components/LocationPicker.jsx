import { useEffect, useRef, useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { reverseGeocode } from '../services/geocode.js';
import MapView from './MapView.jsx';
import { Alert, Field } from './ui.jsx';

export default function LocationPicker({ value, onChange }) {
  const [status, setStatus] = useState('');
  const latest = useRef(value);
  latest.current = value;

  // Look up the address shortly after the pin stops moving.
  useEffect(() => {
    if (value.lat == null) return undefined;
    const timer = setTimeout(() => {
      reverseGeocode(value.lat, value.lng)
        .then((address) => {
          const current = latest.current;
          if (current.lat === value.lat && current.lng === value.lng) onChange({ ...current, address });
        })
        .catch(() => setStatus('Could not look up the address. Please type it.'));
    }, 800);
    return () => clearTimeout(timer);
  }, [value.lat, value.lng]);

  const locate = () => {
    if (!navigator.geolocation) return setStatus('This browser does not support GPS. Tap the map instead.');
    setStatus('Finding your location…');
    navigator.geolocation.getCurrentPosition(
      ({ coords, timestamp }) => {
        setStatus('');
        onChange({ ...latest.current, lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy, capturedAt: new Date(timestamp).toISOString() });
      },
      (error) => setStatus(error.code === 1 ? 'Location permission was denied. Tap the map instead.' : 'Could not get your location. Tap the map instead.'),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const pick = (lat, lng) => onChange({ ...latest.current, lat, lng, accuracy: null, capturedAt: new Date().toISOString() });
  const picked = value.lat == null ? null : [value.lat, value.lng];

  return (
    <>
      <button type="button" className="btn-outline mb-2" onClick={locate}>
        <LocateFixed size={16} aria-hidden="true" /> Use my current location
      </button>
      {status && <Alert>{status}</Alert>}
      {value.accuracy > 50 && <Alert type="warning">GPS accuracy is only ±{Math.round(value.accuracy)} m. Please drag the pin to the exact spot.</Alert>}
      <p className="mb-2 text-sm text-muted">Tap the map or drag the pin to correct the location.</p>
      <MapView height="18rem" zoom={picked ? 16 : 12} center={picked} picked={picked} onPick={pick} />
      {picked && (
        <p className="my-2 text-sm">
          {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
          {value.accuracy != null ? ` · accuracy ±${Math.round(value.accuracy)} m` : ' · placed manually'}
          {value.capturedAt && ` · ${new Date(value.capturedAt).toLocaleTimeString('en-IN')}`}
        </p>
      )}
      <Field label="Address (you can edit this)">
        <input className="input" value={value.address} onChange={(e) => onChange({ ...value, address: e.target.value })} />
      </Field>
    </>
  );
}
