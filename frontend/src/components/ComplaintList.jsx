import { useState } from 'react';
import { Link } from 'react-router-dom';
import { STATUS, STATUSES, formatDate } from '../constants.js';
import { StatusBadge, Table } from './ui.jsx';

const isDelayed = (c) => c.status !== STATUS.RESOLVED && c.deadline && Date.parse(c.deadline) < Date.now();

export function ComplaintTable({ complaints, basePath, empty }) {
  return (
    <Table
      empty={empty}
      rows={complaints}
      columns={[
        ['ID', (c) => <Link className="inline-flex min-h-11 items-center font-bold whitespace-nowrap" to={`${basePath}/${c.id}`}>{c.id}</Link>],
        ['Category', (c) => c.category],
        ['Location', (c) => c.address],
        ['Status', (c) => <StatusBadge status={c.status} />],
        ['Department', (c) => c.department],
        ['Reported', (c) => formatDate(c.createdAt)],
        ['Deadline', (c) => (
          <>
            {formatDate(c.deadline)}
            {isDelayed(c) && <strong className="block text-red-800">Delayed</strong>}
          </>
        )],
      ]}
    />
  );
}

// Search and filter controls shared by the three complaint list pages.
export function FilteredComplaints({ complaints, basePath }) {
  const [filters, setFilters] = useState({ text: '', status: '', category: '', department: '', delayed: false });
  const set = (key) => (e) => setFilters({ ...filters, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const unique = (key) => [...new Set(complaints.map((c) => c[key]))].sort();

  const shown = complaints.filter((c) =>
    `${c.id} ${c.address} ${c.description}`.toLowerCase().includes(filters.text.toLowerCase()) &&
    (!filters.status || c.status === filters.status) &&
    (!filters.category || c.category === filters.category) &&
    (!filters.department || c.department === filters.department) &&
    (!filters.delayed || isDelayed(c)));

  const select = (key, label, options) => (
    <label className="text-sm font-bold">
      {label}
      <select className="input mt-1" value={filters[key]} onChange={set(key)}>
        <option value="">All</option>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  );

  return (
    <>
      <form className="card mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(e) => e.preventDefault()}>
        <label className="text-sm font-bold">
          Search
          <input className="input mt-1" type="search" value={filters.text} onChange={set('text')} placeholder="ID, place or text" />
        </label>
        {select('status', 'Status', STATUSES)}
        {select('category', 'Category', unique('category'))}
        {select('department', 'Department', unique('department'))}
        <label className="flex min-h-11 items-center gap-2 self-end text-sm font-bold">
          <input type="checkbox" className="size-5" checked={filters.delayed} onChange={set('delayed')} /> Delayed only
        </label>
      </form>
      <p className="mb-2 text-sm text-muted">{shown.length} of {complaints.length} complaints</p>
      <ComplaintTable complaints={shown} basePath={basePath} empty="No complaints match these filters." />
    </>
  );
}
