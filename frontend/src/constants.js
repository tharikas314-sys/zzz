export const STATUS = {
  SUBMITTED: 'Submitted',
  REVIEW: 'Under Review',
  ASSIGNED: 'Assigned',
  PROGRESS: 'In Progress',
  SOLUTION: 'Resolution Submitted',
  RESOLVED: 'Resolved',
  REOPENED: 'Reopened',
};

export const STATUSES = Object.values(STATUS);

export const STATUS_COLOURS = {
  Submitted: '#475569',
  'Under Review': '#7c3aed',
  Assigned: '#1d4ed8',
  'In Progress': '#b45309',
  'Resolution Submitted': '#0f766e',
  Resolved: '#15803d',
  Reopened: '#b91c1c',
};

export const CHENNAI = [13.0604, 80.2496];

export const HOME = { citizen: '/citizen', department: '/department', admin: '/admin' };

export const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

export const formatDateTime = (value) =>
  value ? new Date(value).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
