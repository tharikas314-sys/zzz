import { Table } from './ui.jsx';

export function ScoreBreakdown({ performance }) {
  return (
    <>
      <p className="mb-3">
        <span className="font-serif text-4xl font-bold text-navy">{performance.score}</span> out of 100
      </p>
      <Table
        rowKey={(m) => m.label}
        rows={performance.metrics}
        columns={[
          ['Metric', (m) => m.label],
          ['Calculation', (m) => m.formula],
          ['Value', (m) => `${m.value}%`],
          ['Weight', (m) => `${m.weight}%`],
          ['Points', (m) => ((m.value * m.weight) / 100).toFixed(1)],
        ]}
      />
    </>
  );
}

export function DepartmentScores({ departments }) {
  return (
    <Table
      rows={departments}
      columns={[
        ['Department', (d) => d.name],
        ['Complaints', (d) => d.total],
        ['Resolved', (d) => d.resolved],
        ...['On-time', 'Resolution rate', 'Low reopen', 'Satisfaction'].map((label, i) => [label, (d) => `${d.metrics[i].value}%`]),
        ['Score', (d) => <strong>{d.score}</strong>],
      ]}
    />
  );
}
