import { Link } from 'react-router-dom';
import { ComplaintTable } from '../../components/ComplaintList.jsx';
import { Alert, Loadable, PageHeader, Stats } from '../../components/ui.jsx';
import { STATUS } from '../../constants.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useApi } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

export default function Dashboard() {
  const { user } = useAuth();
  const state = useApi(() => api.listComplaints());

  return (
    <>
      <PageHeader title={`Welcome, ${user.name}`} onRefresh={state.reload}>
        <Link className="btn" to="/citizen/report">Report an issue</Link>
      </PageHeader>
      <Loadable state={state}>
        {(all) => {
          const mine = all.filter((c) => c.isOwner);
          const waiting = mine.filter((c) => c.status === STATUS.SOLUTION);
          return (
            <>
              {waiting.map((c) => (
                <Alert key={c.id} type="warning">
                  {c.id} is waiting for your verification. <Link className="inline-block py-2 font-bold" to={`/citizen/complaints/${c.id}`}>Review the evidence</Link>
                </Alert>
              ))}
              <Stats items={[
                ['Reported by me', mine.length, '/citizen/complaints'],
                ['Open', mine.filter((c) => c.status !== STATUS.RESOLVED).length],
                ['Resolved', mine.filter((c) => c.status === STATUS.RESOLVED).length],
                ['Supported', all.length - mine.length, '/citizen/complaints'],
              ]} />
              <h2 className="mb-2">Recent complaints</h2>
              <ComplaintTable complaints={mine.slice(0, 5)} basePath="/citizen/complaints" empty="You have not reported anything yet." />
            </>
          );
        }}
      </Loadable>
    </>
  );
}
