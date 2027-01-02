// Dashboard numbers. Performance scores come from the department_performance() database function.
import { must, db, rpc } from './supabase.js';

const STATUSES = ['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolution Submitted', 'Resolved', 'Reopened'];
const ZONE = 'Asia/Kolkata';

const monthKey = (value) => new Date(value).toLocaleDateString('en-CA', { timeZone: ZONE }).slice(0, 7);
const monthLabel = (key) => new Date(`${key}-15T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });

function lastSixMonths() {
  const [year, month] = monthKey(Date.now()).split('-').map(Number);
  return Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(year, month - 6 + i, 15)).toISOString().slice(0, 7));
}

export const isOpen = (c) => c.status !== 'Resolved';
export const isDelayed = (c) => isOpen(c) && Date.parse(c.original_deadline) < Date.now();

// rows: database complaint rows. Returns totals, status counts and the monthly trend.
export function summarise(rows) {
  return {
    total: rows.length,
    open: rows.filter(isOpen).length,
    resolved: rows.filter((c) => !isOpen(c)).length,
    delayed: rows.filter(isDelayed).length,
    byStatus: STATUSES.map((status) => ({ status, count: rows.filter((c) => c.status === status).length })),
    monthly: lastSixMonths().map((key) => ({
      month: monthLabel(key),
      Reported: rows.filter((c) => monthKey(c.created_at) === key).length,
      Resolved: rows.filter((c) => c.resolved_at && monthKey(c.resolved_at) === key).length,
    })),
  };
}

export async function departmentScores() {
  const rows = await rpc('department_performance');
  return rows.map((r) => {
    const metric = (label, weight, value, hasData, formula) => ({
      label, weight, value: Number(value), formula: hasData ? formula : 'No data yet, so 75 is used',
    });
    return {
      id: r.department_id,
      name: r.department,
      total: r.total,
      resolved: r.resolved,
      score: Number(r.score),
      metrics: [
        metric('On-time resolution', 35, r.on_time_pct, r.due, `${r.on_time} on time out of ${r.due} due or resolved`),
        metric('Resolution rate', 25, r.resolution_pct, r.total, `${r.resolved} resolved out of ${r.total}`),
        metric('Low reopen rate', 20, r.low_reopen_pct, r.with_evidence, `${r.reopened} reopened out of ${r.with_evidence} with evidence`),
        metric('Citizen satisfaction', 20, r.satisfaction_pct, r.ratings, `${r.ratings} ratings, total ${r.rating_sum} of ${r.ratings * 5}`),
      ],
    };
  });
}

export async function publicStatistics() {
  const [s, departments] = await Promise.all([rpc('public_statistics'), departmentScores()]);
  return {
    total: s.total,
    resolved: s.resolved,
    open: s.open,
    delayed: s.delayed,
    averageDays: s.average_days,
    byCategory: s.by_category,
    monthly: s.monthly.map((m) => ({ month: monthLabel(m.month), Reported: m.reported, Resolved: m.resolved })),
    departments,
  };
}

export const allRows = () => must(db.from('complaints').select('status, created_at, resolved_at, original_deadline, category_id, department_id'));
