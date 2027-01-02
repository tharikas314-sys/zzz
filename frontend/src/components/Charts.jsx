import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Section } from './ui.jsx';

export function MonthlyTrend({ data }) {
  return (
    <Section title="Monthly trend">
      <div className="h-72" role="img" aria-label={data.map((d) => `${d.month}: ${d.Reported} reported, ${d.Resolved} resolved`).join('; ')}>
        <ResponsiveContainer>
          <LineChart data={data} margin={{ left: -20, right: 10 }}>
            <CartesianGrid stroke="#e5e7eb" />
            <XAxis dataKey="month" fontSize={12} />
            <YAxis allowDecimals={false} fontSize={12} />
            <Tooltip />
            <Legend />
            <Line dataKey="Reported" stroke="#0b2a55" strokeWidth={2} isAnimationActive={false} />
            <Line dataKey="Resolved" stroke="#15803d" strokeWidth={2} strokeDasharray="5 4" isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Section>
  );
}

export function CountBars({ title, data, labelKey = 'name' }) {
  return (
    <Section title={title}>
      <div className="h-72" role="img" aria-label={data.map((d) => `${d[labelKey]}: ${d.count}`).join('; ')}>
        <ResponsiveContainer>
          <BarChart data={data} layout="vertical" margin={{ right: 10 }}>
            <CartesianGrid stroke="#e5e7eb" />
            <XAxis type="number" allowDecimals={false} fontSize={12} />
            <YAxis type="category" dataKey={labelKey} width={130} fontSize={12} />
            <Tooltip />
            <Bar dataKey="count" name="Complaints" fill="#0b2a55" isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Section>
  );
}
