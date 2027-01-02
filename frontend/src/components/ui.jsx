import { RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { STATUS_COLOURS } from '../constants.js';

export function PageHeader({ title, crumbs = [], onRefresh, children }) {
  return (
    <header className="mb-4">
      {crumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="mb-1 text-sm text-muted">
          <ol className="flex flex-wrap items-center gap-1">
            {crumbs.map(([label, to]) => (
              <li key={label}>
                <Link className="inline-flex min-h-11 items-center" to={to}>{label}</Link> <span aria-hidden="true">/</span>
              </li>
            ))}
            <li aria-current="page">{title}</li>
          </ol>
        </nav>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <h1>{title}</h1>
        <div className="flex flex-wrap gap-2">
          {onRefresh && (
            <button type="button" className="btn-outline" onClick={onRefresh}>
              <RefreshCw size={16} aria-hidden="true" /> Refresh
            </button>
          )}
          {children}
        </div>
      </div>
    </header>
  );
}

export function StatusBadge({ status }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-[2px] border bg-white px-2 py-0.5 text-xs font-bold whitespace-nowrap" style={{ borderColor: STATUS_COLOURS[status], color: STATUS_COLOURS[status] }}>
      <span className="size-2 rounded-full" style={{ background: STATUS_COLOURS[status] }} aria-hidden="true" />
      {status}
    </span>
  );
}

export function Alert({ type = 'info', children }) {
  const styles = {
    info: 'border-blue-800 bg-blue-50',
    error: 'border-red-800 bg-red-50',
    success: 'border-green-800 bg-green-50',
    warning: 'border-amber-700 bg-amber-50',
  };
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={`my-3 rounded-[3px] border border-l-4 px-3 py-2 text-sm ${styles[type]}`}>
      {children}
    </div>
  );
}

export const Message = ({ message }) => (message ? <Alert type={message.type}>{message.text}</Alert> : null);

export function Loadable({ state, children }) {
  if (state.loading) return <p role="status" className="p-4">Loading…</p>;
  if (state.error) return <Alert type="error">{state.error}</Alert>;
  return children(state.data);
}

export function Field({ label, error, hint, children }) {
  return (
    <label className="mb-3 block">
      <span className="mb-1 block text-sm font-bold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
      {error && <span role="alert" className="mt-1 block text-sm text-red-800">{error.message}</span>}
    </label>
  );
}

export function Stats({ items }) {
  return (
    <dl className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map(([label, value, to]) => (
        <div key={label} className="card">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="font-serif text-3xl font-bold text-navy">{value}</dd>
          {to && <dd><Link to={to} className="inline-flex min-h-11 items-center text-sm" aria-label={`View: ${label}`}>View</Link></dd>}
        </div>
      ))}
    </dl>
  );
}

export function Table({ columns, rows, empty = 'No records found.', rowKey = (row) => row.id }) {
  if (!rows.length) return <p className="card text-muted">{empty}</p>;
  return (
    <div className="md:overflow-x-auto">
      <table className="data-table">
        <thead>
          <tr>{columns.map(([label]) => <th key={label} scope="col">{label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map(([label, render]) => <td key={label} data-label={label}>{render(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const Section = ({ title, children }) => (
  <section className="card mb-4 min-w-0">
    <h2 className="mb-3">{title}</h2>
    {children}
  </section>
);
