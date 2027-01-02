import { useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import ComplaintInfo from '../../components/ComplaintInfo.jsx';
import MapView from '../../components/MapView.jsx';
import { Alert, Field, Loadable, Message, PageHeader, Section, StatusBadge } from '../../components/ui.jsx';
import { STATUS } from '../../constants.js';
import { useAction, useApi } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

export default function ComplaintDetails() {
  const { id } = useParams();
  const { state: navState } = useLocation();
  const state = useApi(() => api.getComplaint(id), [id]);
  const { busy, message, run } = useAction();
  const [rating, setRating] = useState('');
  const [reason, setReason] = useState('');

  const support = () => run(() => api.support(id), 'Your support has been recorded.');

  return (
    <>
      <PageHeader title={id} crumbs={[['Dashboard', '/citizen'], ['My complaints', '/citizen/complaints']]} onRefresh={state.reload} />
      {navState?.created && <Alert type="success">Your complaint has been registered.</Alert>}
      <Message message={message} />
      <Loadable state={state}>
        {(c) => (
          <>
            {!c.isOwner && c.status !== STATUS.RESOLVED && (
              <button type="button" className="btn mb-4" disabled={busy || c.hasSupported} onClick={support}>
                {c.hasSupported ? 'You support this complaint' : 'I am affected too'}
              </button>
            )}
            {c.isOwner && c.status === STATUS.SOLUTION && (
              <Section title="Verify the resolution">
                <p className="mb-3">Check the evidence below, then confirm or reject.</p>
                <Field label="Rating (needed to confirm)">
                  <select className="input max-w-xs" value={rating} onChange={(e) => setRating(e.target.value)}>
                    <option value="">Select 1 to 5</option>
                    {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </Field>
                <button type="button" className="btn mb-4" disabled={busy} onClick={() => run(() => api.verify(id, { confirm: true, rating }), 'Thank you. The complaint is resolved.')}>
                  Confirm resolved
                </button>
                <Field label="If it is not solved, explain why">
                  <textarea className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
                </Field>
                <button type="button" className="btn-danger" disabled={busy} onClick={() => run(() => api.verify(id, { confirm: false, reason }), 'The complaint has been reopened.')}>
                  Reject and reopen
                </button>
              </Section>
            )}
            {c.restricted ? (
              <Section title={c.category}>
                <p><StatusBadge status={c.status} /></p>
                <p className="my-2">{c.address} · {c.department} · {c.supportCount} supporters</p>
                <p className="mb-3 text-sm text-muted">The reporter's details and photographs are private.</p>
                <MapView complaints={[c]} center={[c.lat, c.lng]} zoom={16} height="16rem" />
              </Section>
            ) : (
              <ComplaintInfo complaint={c} />
            )}
          </>
        )}
      </Loadable>
    </>
  );
}
