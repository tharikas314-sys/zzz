import { useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { Link } from 'react-router-dom';
import CivicMapPanel from '../../components/CivicMapPanel.jsx';
import { Alert, Loadable, PageHeader, StatusBadge, Table } from '../../components/ui.jsx';
import { useApi } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

export default function NearbyMap() {
  const all = useApi(() => api.publicComplaints());
  const [position, setPosition] = useState(null);
  const [radius, setRadius] = useState(2000);
  const [note, setNote] = useState('');

  const near = useApi(
    () => (position ? api.nearbyComplaints({ lat: position[0], lng: position[1], radius }) : Promise.resolve([])),
    [position, radius],
  );

  const locate = () => {
    if (!navigator.geolocation) return setNote('This browser does not support GPS.');
    setNote('Finding your location…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setNote(''); setPosition([coords.latitude, coords.longitude]); },
      () => setNote('Could not get your location. Please allow location access.'),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  return (
    <>
      <PageHeader title="Civic issues near you" crumbs={[['Dashboard', '/citizen']]} onRefresh={all.reload}>
        <button type="button" className="btn" onClick={locate}><LocateFixed size={16} aria-hidden="true" /> Find near me</button>
      </PageHeader>
      {note && <Alert>{note}</Alert>}
      <Loadable state={all}>
        {(complaints) => <CivicMapPanel complaints={complaints} linkBase="/citizen/complaints" center={position} picked={position} />}
      </Loadable>
      {position && (
        <section className="mt-4">
          <label className="text-sm font-bold">
            Search distance
            <select className="input mt-1 max-w-xs" value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
              {[500, 2000, 5000, 20000].map((r) => <option key={r} value={r}>{r / 1000} km</option>)}
            </select>
          </label>
          <h2 className="my-2">Open complaints nearby</h2>
          <Table
            rows={near.data || []}
            empty="No open complaints within this distance."
            columns={[
              ['ID', (c) => <Link className="inline-flex min-h-11 items-center" to={`/citizen/complaints/${c.id}`}>{c.id}</Link>],
              ['Category', (c) => c.category],
              ['Location', (c) => c.address],
              ['Status', (c) => <StatusBadge status={c.status} />],
              ['Distance', (c) => `${c.distance} m`],
            ]}
          />
        </section>
      )}
    </>
  );
}
