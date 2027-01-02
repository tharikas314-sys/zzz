import { ComplaintTable } from '../../components/ComplaintList.jsx';
import { Loadable, PageHeader, Stats } from '../../components/ui.jsx';
import { STATUS } from '../../constants.js';
import { useApi } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

export default function Dashboard() {
  const state = useApi(() => Promise.all([api.departmentStats(), api.listComplaints()]));
  return (
    <>
      <PageHeader title="Department dashboard" onRefresh={state.reload} />
      <Loadable state={state}>
        {([stats, list]) => (
          <>
            <p className="mb-3 font-bold">{stats.name}</p>
            <Stats items={[
              ['Assigned to us', stats.total, '/department/complaints'],
              ['Awaiting our response', list.filter((c) => c.status === STATUS.ASSIGNED && !c.accepted).length],
              ['Delayed', stats.delayed],
              ['Performance score', stats.performance.score, '/department/performance'],
            ]} />
            <h2 className="mb-2">Needs action</h2>
            <ComplaintTable
              basePath="/department/complaints"
              empty="Nothing needs action."
              complaints={list.filter((c) => [STATUS.ASSIGNED, STATUS.REOPENED].includes(c.status))}
            />
          </>
        )}
      </Loadable>
    </>
  );
}
