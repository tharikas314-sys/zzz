// Reads complaints and turns database rows into the shapes the screens expect.
import { db, must } from './supabase.js';

const COLUMNS =
  '*, category:issue_categories(name), department:departments(name), reporter:profiles!complaints_citizen_id_fkey(full_name, phone), supports:complaint_supports(user_id)';

export const complaintQuery = () => db.from('complaints').select(COLUMNS);

// The only fields other citizens may see.
export const publicView = (c) => ({
  id: c.id,
  categoryId: c.category_id,
  category: c.category.name,
  status: c.status,
  address: c.address,
  lat: c.latitude,
  lng: c.longitude,
  createdAt: c.created_at,
  department: c.department?.name ?? 'Not assigned',
  supportCount: c.supports.length,
});

export const fullView = (c, user) => ({
  ...publicView(c),
  description: c.description,
  accuracy: c.accuracy_m,
  capturedAt: c.captured_at,
  deadline: c.original_deadline,
  expectedDate: c.expected_date,
  departmentId: c.department_id,
  accepted: Boolean(c.accepted_at),
  assignedAt: c.assigned_at,
  groupId: c.duplicate_group_id?.slice(0, 8) ?? null,
  reporter:
    user.role === 'admin'
      ? { name: c.reporter.full_name, phone: c.reporter.phone }
      : { name: c.reporter.full_name },
  isOwner: c.citizen_id === user.id,
  hasSupported: c.supports.some((s) => s.user_id === user.id),
});

export async function listFor(user) {
  const newest = (q) => q.order('created_at', { ascending: false });
  if (user.role === 'admin') return (await must(newest(complaintQuery()))).map((c) => fullView(c, user));
  if (user.role === 'department') {
    return (await must(newest(complaintQuery().eq('department_id', user.departmentId)))).map((c) => fullView(c, user));
  }
  const own = await must(complaintQuery().eq('citizen_id', user.id));
  const supported = await must(db.from('complaint_supports').select('complaint_id').eq('user_id', user.id));
  const others = supported.length ? await must(complaintQuery().in('id', supported.map((s) => s.complaint_id))) : [];
  return [
    ...own.map((c) => fullView(c, user)),
    ...others.map((c) => ({ ...publicView(c), description: '', isOwner: false })),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
