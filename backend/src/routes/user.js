
// Signed-in account, reference data and notifications.
import { Router } from 'express';
import { z } from 'zod';
import { db, must } from '../supabase.js';

export const userRoutes = Router();

userRoutes.get('/auth/me', (req, res) => res.json(req.user));

userRoutes.patch('/profile', async (req, res) => {
  const body = z.object({
    name: z.string().trim().min(2, 'Enter your name.').max(100),
    phone: z.string().regex(/^(\d{10})?$/, 'Enter a 10-digit mobile number.'),
  }).parse(req.body);
  await must(db.from('profiles').update({ full_name: body.name, phone: body.phone || null }).eq('id', req.user.id));
  res.json({ ...req.user, ...body });
});

userRoutes.get('/categories', async (req, res) => {
  const [categories, mappings] = await Promise.all([
    must(db.from('issue_categories').select('*').eq('is_active', true).order('name')),
    must(db.from('department_categories').select('*').order('priority')),
  ]);
  res.json(categories.map((c) => ({
    id: c.id, name: c.name, deadlineDays: c.deadline_days,
    departmentIds: mappings.filter((m) => m.category_id === c.id).map((m) => m.department_id),
  })));
});

userRoutes.get('/departments', async (req, res) => {
  const rows = await must(db.from('departments').select('*').order('name'));
  res.json(rows.map((d) => ({ id: d.id, name: d.name, email: d.contact_email || '', active: d.is_active })));
});

userRoutes.get('/notifications', async (req, res) => {
  const rows = await must(db.from('notifications').select('*').eq('user_id', req.user.id).order('created_at', { ascending: false }).limit(100));
  res.json(rows.map((n) => ({ id: n.id, complaintId: n.complaint_id, message: n.message, at: n.created_at, read: Boolean(n.read_at) })));
});

userRoutes.post('/notifications/read', async (req, res) => {
  const { id } = z.object({ id: z.uuid().optional() }).parse(req.body ?? {});
  let query = db.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', req.user.id).is('read_at', null);
  if (id) query = query.eq('id', id);
  await must(query);
  res.status(204).end();
});
