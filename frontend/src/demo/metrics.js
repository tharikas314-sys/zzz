import { STATUS as S } from '../constants.js';

const NO_DATA = 75;
const DAY = 86400000;

function metric(label, weight, good, total, formula) {
  const value = total ? (good / total) * 100 : NO_DATA;
  return { label, weight, value: Math.round(value * 10) / 10, formula: total ? formula : 'No data yet, so 75 is used' };
}

const confirmed = (c) => c.resolutions.find((r) => r.decision === 'confirmed');

export function performance(complaints) {
  const now = Date.now();
  const resolved = complaints.filter((c) => c.status === S.RESOLVED);
  // A complaint can be judged for timeliness once it is resolved or its deadline has passed.
  const due = complaints.filter((c) => c.status === S.RESOLVED || Date.parse(c.deadline) < now);
  const onTime = due.filter((c) => c.status === S.RESOLVED && Date.parse(confirmed(c)?.at) <= Date.parse(c.deadline));
  const submitted = complaints.filter((c) => c.resolutions.length);
  const reopened = submitted.filter((c) => c.resolutions.some((r) => r.decision === 'rejected'));
  const ratings = complaints.flatMap((c) => c.resolutions.map((r) => r.rating).filter(Boolean));
  const ratingSum = ratings.reduce((a, b) => a + b, 0);

  const metrics = [
    metric('On-time resolution', 35, onTime.length, due.length, `${onTime.length} on time out of ${due.length} due or resolved`),
    metric('Resolution rate', 25, resolved.length, complaints.length, `${resolved.length} resolved out of ${complaints.length}`),
    metric('Low reopen rate', 20, submitted.length - reopened.length, submitted.length, `${reopened.length} reopened out of ${submitted.length} with evidence`),
    metric('Citizen satisfaction', 20, ratingSum / 5, ratings.length, `${ratings.length} ratings, total ${ratingSum} of ${ratings.length * 5}`),
  ];
  const score = Math.round(metrics.reduce((sum, m) => sum + (m.value * m.weight) / 100, 0) * 10) / 10;
  return { score, metrics, total: complaints.length, resolved: resolved.length };
}

export function statistics(db, complaints = db.complaints) {
  const resolved = complaints.filter((c) => c.status === S.RESOLVED);
  const days = resolved.map((c) => (Date.parse(confirmed(c)?.at) - Date.parse(c.createdAt)) / DAY);

  const monthly = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    const same = (value) => new Date(value).getMonth() === d.getMonth() && new Date(value).getFullYear() === d.getFullYear();
    monthly.push({
      month: d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
      Reported: complaints.filter((c) => same(c.createdAt)).length,
      Resolved: resolved.filter((c) => same(confirmed(c)?.decidedAt)).length,
    });
  }

  return {
    total: complaints.length,
    resolved: resolved.length,
    open: complaints.length - resolved.length,
    delayed: complaints.filter((c) => c.status !== S.RESOLVED && Date.parse(c.deadline) < Date.now()).length,
    averageDays: days.length ? Math.round((days.reduce((a, b) => a + b, 0) / days.length) * 10) / 10 : null,
    byStatus: Object.values(S).map((status) => ({ status, count: complaints.filter((c) => c.status === status).length })),
    byCategory: db.categories.map((k) => ({ name: k.name, count: complaints.filter((c) => c.categoryId === k.id).length })),
    monthly,
  };
}
