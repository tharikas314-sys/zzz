import { Link } from 'react-router-dom';
import { Loadable, PageHeader } from '../../components/ui.jsx';
import { formatDateTime } from '../../constants.js';
import { useApi } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

export default function Notifications() {
  const state = useApi(() => api.notifications());
  return (
    <>
      <PageHeader title="Notifications" crumbs={[['Dashboard', '/citizen']]} onRefresh={state.reload}>
        <button type="button" className="btn-outline" onClick={() => api.markRead()}>Mark all as read</button>
      </PageHeader>
      <Loadable state={state}>
        {(items) =>
          items.length === 0 ? <p className="card text-muted">You have no notifications.</p> : (
            <ul>
              {items.map((n) => (
                <li key={n.id} className={`card mb-2 ${n.read ? '' : 'border-l-4 border-l-navy font-bold'}`}>
                  <Link className="block min-h-11" to={`/citizen/complaints/${n.complaintId}`} onClick={() => api.markRead(n.id)}>
                    {n.message}
                    {!n.read && <span className="ml-2 text-xs uppercase">New</span>}
                    <span className="block text-xs font-normal text-muted">{formatDateTime(n.at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )
        }
      </Loadable>
    </>
  );
}
