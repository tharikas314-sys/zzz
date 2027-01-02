import { useState } from 'react';
import { useParams } from 'react-router-dom';
import ComplaintInfo from '../../components/ComplaintInfo.jsx';
import PhotoPicker from '../../components/PhotoPicker.jsx';
import { Field, Loadable, Message, PageHeader, Section } from '../../components/ui.jsx';
import { STATUS } from '../../constants.js';
import { useAction, useApi } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

export default function ComplaintDetails() {
  const { id } = useParams();
  const state = useApi(() => api.getComplaint(id), [id]);
  const { busy, message, run } = useAction();
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState('');
  const [workNote, setWorkNote] = useState('');
  const [photos, setPhotos] = useState([]);

  return (
    <>
      <PageHeader title={id} crumbs={[['Dashboard', '/department'], ['Complaints', '/department/complaints']]} onRefresh={state.reload} />
      <Message message={message} />
      <Loadable state={state}>
        {(c) => (
          <>
            {c.status === STATUS.ASSIGNED && !c.accepted && (
              <Section title="Respond to assignment">
                <button type="button" className="btn mb-3" disabled={busy} onClick={() => run(() => api.respond(id, true), 'Assignment accepted.')}>Accept</button>
                <Field label="Reason (needed to reject)">
                  <textarea className="input" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
                </Field>
                <button type="button" className="btn-danger" disabled={busy} onClick={() => run(() => api.respond(id, false, reason), 'Assignment rejected and returned for review.')}>Reject</button>
              </Section>
            )}

            {c.accepted && c.status !== STATUS.RESOLVED && (
              <Section title="Work">
                {[STATUS.ASSIGNED, STATUS.REOPENED].includes(c.status) && (
                  <button type="button" className="btn mb-4" disabled={busy} onClick={() => run(() => api.progress(id, { action: 'start' }), 'Work started.')}>Start work</button>
                )}
                <Field label="Progress note">
                  <textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
                </Field>
                <button type="button" className="btn-outline mb-4" disabled={busy} onClick={async () => (await run(() => api.progress(id, { action: 'note', note }), 'Note added.')) && setNote('')}>Add note</button>
                <Field label="Expected completion date" hint="This does not change the original deadline">
                  <input type="date" className="input max-w-xs" value={date} onChange={(e) => setDate(e.target.value)} />
                </Field>
                <button type="button" className="btn-outline" disabled={busy} onClick={() => run(() => api.progress(id, { action: 'date', expectedDate: date }), 'Date saved.')}>Save date</button>
              </Section>
            )}

            {c.status === STATUS.PROGRESS && (
              <Section title="Submit resolution">
                <Field label="Work done">
                  <textarea className="input" rows={3} value={workNote} onChange={(e) => setWorkNote(e.target.value)} />
                </Field>
                <PhotoPicker photos={photos} onChange={setPhotos} />
                <button type="button" className="btn mt-3" disabled={busy} onClick={() => run(() => api.submitResolution(id, { note: workNote, photos }), 'Sent to the citizen for verification.')}>
                  Submit for verification
                </button>
              </Section>
            )}
            <ComplaintInfo complaint={c} />
          </>
        )}
      </Loadable>
    </>
  );
}
