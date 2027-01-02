import { CountBars, MonthlyTrend } from '../../components/Charts.jsx';
import { ScoreBreakdown } from '../../components/ScoreTable.jsx';
import { Loadable, PageHeader, Section } from '../../components/ui.jsx';
import { useApi } from '../../hooks/useApi.js';
import { api } from '../../services/api.js';

export default function Performance() {
  const state = useApi(() => api.departmentStats());
  return (
    <>
      <PageHeader title="Performance" crumbs={[['Dashboard', '/department']]} onRefresh={state.reload} />
      <Loadable state={state}>
        {(stats) => (
          <>
            <Section title={stats.name}><ScoreBreakdown performance={stats.performance} /></Section>
            <MonthlyTrend data={stats.monthly} />
            <CountBars title="Complaints by status" data={stats.byStatus} labelKey="status" />
          </>
        )}
      </Loadable>
    </>
  );
}
