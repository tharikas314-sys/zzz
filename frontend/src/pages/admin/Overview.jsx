import { CountBars } from '../../components/Charts.jsx';
import { ComplaintTable } from '../../components/ComplaintList.jsx';
import { DepartmentScores } from '../../components/ScoreTable.jsx';
import { Loadable, PageHeader, Section, Stats } from '../../components/ui.jsx';
import { useApi } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

export default function Overview() {
  const state = useApi(() => api.adminStats());
  return (
    <>
      <PageHeader title="Admin overview" onRefresh={state.reload} />
      <Loadable state={state}>
        {(s) => (
          <>
            <Stats items={[
              ['All complaints', s.total, '/admin/complaints'],
              ['Open', s.open],
              ['Resolved', s.resolved],
              ['Delayed', s.delayed],
            ]} />
            {[['Delayed complaints', s.delayedList], ['Unaccepted beyond the threshold', s.unaccepted], ['Rejected assignments', s.rejected]].map(([title, list]) => (
              <Section key={title} title={`${title} (${list.length})`}>
                <ComplaintTable complaints={list} basePath="/admin/complaints" empty="None at present." />
              </Section>
            ))}
            <Section title="Department performance"><DepartmentScores departments={s.performance} /></Section>
            <CountBars title="Complaints by category" data={s.byCategory} />
          </>
        )}
      </Loadable>
    </>
  );
}
