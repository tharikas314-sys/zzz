import { useState } from 'react';
import { useParams } from 'react-router-dom';
import ComplaintInfo from '../../components/ComplaintInfo.jsx';
import { Field, Loadable, Message, PageHeader, Section } from '../../components/ui.jsx';
import { STATUS } from '../../constants.js';
import { useAction, useApi } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

export default function ComplaintDetails() {
  const { id } = useParams();
  const state = useApi(() => Promise.all([api.getComplaint(id), api.departments()]), [id]);
  const { busy, message, run } = useAction();
  const [departmentId, setDepartmentId] = useState('');

  return (
    <>
      <PageHeader title={id} crumbs={[['Overview', '/admin'], ['Complaints', '/admin/complaints']]} onRefresh={state.reload} />
      <Message message={message} />
      <Loadable state={state}>
        {([c, departments]) => (
          <>
            {c.status !== STATUS.RESOLVED && (
              <Section title="Assignment">
                {c.groupId && <p className="mb-2 text-sm">Reassigning moves the whole duplicate group {c.groupId}.</p>}
                <Field label="Department">
                  <select className="input max-w-md" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
                    <option value="">Select a department</option>
                    {departments.filter((d) => d.active && d.id !== c.departmentId).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </Field>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn" disabled={busy || !departmentId} onClick={async () => (await run(() => api.assign(id, departmentId), 'Assignment saved.')) && setDepartmentId('')}>
                    {c.departmentId ? 'Reassign' : 'Assign'}
                  </button>
                  {c.status === STATUS.SUBMITTED && (
                    <button type="button" className="btn-outline" disabled={busy} onClick={() => run(() => api.markUnderReview(id), 'Moved to Under Review.')}>Mark under review</button>
                  )}
                </div>
              </Section>
            )}
            <ComplaintInfo complaint={c} />
          </>
        )}
      </Loadable>
    </>
  );
}
