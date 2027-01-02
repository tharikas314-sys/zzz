// The read-only parts of a complaint, shared by the three detail pages.
import { formatDate, formatDateTime } from '../constants.js';
import MapView from './MapView.jsx';
import { Section, StatusBadge } from './ui.jsx';

export function Photos({ images, label }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {images.map((src, i) => (
        <img key={i} src={src} alt={`${label} ${i + 1}`} className="h-40 w-full border border-line object-cover" />
      ))}
    </div>
  );
}

export default function ComplaintInfo({ complaint: c }) {
  const facts = [
    ['Category', c.category],
    ['Status', <StatusBadge status={c.status} />],
    ['Department', c.department],
    ['Address', c.address],
    ['Reported', formatDateTime(c.createdAt)],
    ['Original deadline', formatDate(c.deadline)],
    ['Expected completion', formatDate(c.expectedDate)],
    ['Supporters', c.supportCount],
    ['GPS', `${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}${c.accuracy ? ` (±${Math.round(c.accuracy)} m)` : ''}`],
    c.reporter && ['Reported by', [c.reporter.name, c.reporter.phone].filter(Boolean).join(', ')],
    c.groupId && ['Duplicate group', c.groupId],
  ].filter(Boolean);

  return (
    <>
      <Section title="Complaint">
        <p className="mb-3 whitespace-pre-wrap">{c.description}</p>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {facts.map(([label, value]) => (
            <div key={label} className="border-b border-line pb-1">
              <dt className="font-bold text-muted">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section title="Photographs"><Photos images={c.images} label="Complaint photograph" /></Section>
      <Section title="Location"><MapView complaints={[c]} center={[c.lat, c.lng]} zoom={16} height="16rem" /></Section>

      {c.resolutions.length > 0 && (
        <Section title="Resolution evidence">
          {c.resolutions.map((r, i) => (
            <article key={r.at + i} className="mb-3 border-b border-line pb-3 last:border-0">
              <h3>Attempt {i + 1}: {r.decision === 'confirmed' ? 'Confirmed' : r.decision === 'rejected' ? 'Rejected' : 'Awaiting verification'}</h3>
              <p className="text-sm text-muted">{r.by}, {formatDateTime(r.at)}</p>
              <p className="my-1">{r.note}</p>
              {r.reason && <p className="text-red-800">Citizen's explanation: {r.reason}</p>}
              {r.rating && <p>Rating: {r.rating} out of 5</p>}
              <Photos images={r.photos} label="Resolution photograph" />
            </article>
          ))}
        </Section>
      )}

      <Section title="Status history">
        <ol className="border-l-2 border-navy pl-4">
          {c.history.map((h, i) => (
            <li key={i} className="mb-3">
              <StatusBadge status={h.status} />
              <p className="text-sm">{h.note}</p>
              <p className="text-xs text-muted">{h.actor} · {formatDateTime(h.at)}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section title="Progress notes and activity">
        {c.updates.length === 0 && <p className="text-muted">No activity yet.</p>}
        <ul>
          {c.updates.map((u, i) => (
            <li key={i} className="border-b border-line py-2 last:border-0">
              <p>{u.note}</p>
              <p className="text-xs text-muted">{u.actor} · {formatDateTime(u.at)}</p>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
