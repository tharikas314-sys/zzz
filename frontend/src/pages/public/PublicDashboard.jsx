import { Link } from 'react-router-dom';
import { CountBars, MonthlyTrend } from '../../components/Charts.jsx';
import { DepartmentScores } from '../../components/ScoreTable.jsx';
import { Loadable, PageHeader, Section, Stats } from '../../components/ui.jsx';
import { useApi } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

export default function PublicDashboard() {
  const state = useApi(() => api.publicStats());
  return (
    <>
      <PageHeader title="Chennai civic accountability" onRefresh={state.reload}>
        <Link className="btn" to="/public/map">View map</Link>
      </PageHeader>
      <p className="mb-3 text-sm text-muted">Demonstration data. Not an official government service.</p>
      <Loadable state={state}>
        {(s) => (
          <>
            <Stats items={[
              ['Complaints reported', s.total],
              ['Resolved', s.resolved],
              ['Open', s.open],
              ['Average resolution time', s.averageDays == null ? '—' : `${s.averageDays} days`],
            ]} />
            <div className="grid gap-x-4 lg:grid-cols-2">
              <MonthlyTrend data={s.monthly} />
              <CountBars title="Category distribution" data={s.byCategory} />
            </div>
            <Section title="Department performance">
              <DepartmentScores departments={s.departments} />
              <p className="mt-2 text-xs text-muted">Score = on-time 35% + resolution rate 25% + low reopen rate 20% + satisfaction 20%. A metric with no data counts as 75.</p>
            </Section>
          </>
        )}
      </Loadable>
    </>
  );
}
