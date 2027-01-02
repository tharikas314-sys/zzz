import { useState } from 'react';
import { STATUSES } from '../constants.js';
import MapView, { Legend } from './MapView.jsx';

// Filterable map used by the citizen map and the public map.
export default function CivicMapPanel({ complaints, linkBase, center, picked }) {
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const shown = complaints.filter((c) => (!status || c.status === status) && (!category || c.category === category));

  return (
    <>
      <div className="mb-2 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-bold">
          Status
          <select className="input mt-1" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="text-sm font-bold">
          Category
          <select className="input mt-1" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All</option>
            {[...new Set(complaints.map((c) => c.category))].map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
      </div>
      <Legend />
      <p className="mb-2 text-sm text-muted">{shown.length} complaints shown</p>
      <MapView complaints={shown} linkBase={linkBase} center={center} picked={picked} zoom={picked ? 14 : 11} height="60vh" />
    </>
  );
}
