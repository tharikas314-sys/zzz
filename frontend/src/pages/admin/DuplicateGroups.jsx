import { Link } from 'react-router-dom';
import { Loadable, Message, PageHeader, Section, StatusBadge, Table } from '../../components/ui.jsx';
import { useAction, useApi } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

const link = (c) => <Link className="inline-flex min-h-11 items-center font-bold" to={`/admin/complaints/${c.id}`}>{c.id}</Link>;

export default function DuplicateGroups() {
  const state = useApi(() => api.duplicateData());
  const { busy, message, run } = useAction();

  return (
    <>
      <PageHeader title="Duplicate groups" crumbs={[['Overview', '/admin']]} onRefresh={state.reload} />
      <p className="mb-3 text-sm">Linked complaints keep their own ID and history. Nothing is merged or deleted.</p>
      <Message message={message} />
      <Loadable state={state}>
        {({ groups, suggestions, radius }) => (
          <>
            {groups.length === 0 && <p className="card mb-4 text-muted">No duplicate groups yet.</p>}
            {groups.map((group) => (
              <Section key={group.id} title={`Group ${group.id}`}>
                <Table
                  rows={group.items}
                  columns={[
                    ['ID', link],
                    ['Location', (c) => c.address],
                    ['Status', (c) => <StatusBadge status={c.status} />],
                    ['Department', (c) => c.department],
                    ['Actions', (c) => <button type="button" className="btn-outline" disabled={busy} onClick={() => run(() => api.unlinkComplaint(c.id), `${c.id} removed from the group.`)}>Remove</button>],
                  ]}
                />
              </Section>
            ))}
            <Section title={`Possible duplicates within ${radius} m`}>
              <Table
                rows={suggestions}
                rowKey={(s) => s.a.id + s.b.id}
                empty="No possible duplicates."
                columns={[
                  ['First', (s) => link(s.a)],
                  ['Second', (s) => link(s.b)],
                  ['Category', (s) => s.a.category],
                  ['Distance', (s) => `${s.distance} m`],
                  ['Actions', (s) => <button type="button" className="btn-outline" disabled={busy} onClick={() => run(() => api.linkComplaints(s.a.id, s.b.id), 'Complaints linked.')}>Link</button>],
                ]}
              />
            </Section>
          </>
        )}
      </Loadable>
    </>
  );
}
