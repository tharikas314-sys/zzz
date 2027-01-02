// Dashboards and administration: departments, users, settings and duplicate groups.
import { Router } from 'express';
import { z } from 'zod';
import { allow } from '../auth.js';
import { complaintQuery, fullView, publicView } from '../data.js';
import { HttpError } from '../errors.js';
import { allRows, departmentScores, isDelayed, isOpen, summarise } from '../stats.js';
import { db, must, rpc } from '../supabase.js';

export const adminRoutes = Router();
const admin = allow('admin');
const done = (res) => res.status(204).end();
const complaintId = z.string().regex(/^CL-\d{4}-\d{4,}$/);

adminRoutes.get('/stats/department', allow('department'), async (req, res) => {
  const rows = (await allRows()).filter((c) => c.department_id === req.user.departmentId);
  const [scores, department] = await Promise.all([
    departmentScores(),
    must(db.from('departments').select('name').eq('id', req.user.departmentId).single()),
  ]);
  const performance = scores.find((s) => s.id === req.user.departmentId);
  if (!performance) throw new HttpError(403, 'Your department has been deactivated.');
  res.json({ name: department.name, ...summarise(rows), performance });
});

adminRoutes.get('/stats/admin', admin, async (req, res) => {
  const [rows, updates, settings, categories, performance] = await Promise.all([
    must(complaintQuery()),
    must(db.from('complaint_updates').select('complaint_id').like('note', 'Assignment rejected%')),
    must(db.from('settings').select('*').single()),
    must(db.from('issue_categories').select('id, name').order('name')),
    departmentScores(),
  ]);
  const open = rows.filter(isOpen);
  const limit = settings.unaccepted_threshold_hours * 3600000;
  const rejected = new Set(updates.map((u) => u.complaint_id));
  const view = (list) => list.map((c) => fullView(c, req.user));
  res.json({
    ...summarise(rows),
    byCategory: categories.map((k) => ({ name: k.name, count: rows.filter((c) => c.category_id === k.id).length })),
    delayedList: view(open.filter(isDelayed)),
    unaccepted: view(open.filter((c) => c.status === 'Assigned' && !c.accepted_at && Date.now() - Date.parse(c.assigned_at) > limit)),
    rejected: view(open.filter((c) => c.status === 'Under Review' && rejected.has(c.id))),
    performance,
  });
});

// ---------- departments ----------
const departmentBody = z.object({
  name: z.string().trim().min(1, 'Enter a department name.').max(100),
  email: z.email('Enter a valid email.'),
  active: z.boolean().default(true),
});
const departmentRow = (b) => ({ name: b.name, contact_email: b.email, is_active: b.active });

adminRoutes.post('/departments', admin, async (req, res) => {
  await must(db.from('departments').insert(departmentRow(departmentBody.parse(req.body))));
  done(res);
});

adminRoutes.put('/departments/:id', admin, async (req, res) => {
  await must(db.from('departments').update(departmentRow(departmentBody.parse(req.body))).eq('id', z.uuid().parse(req.params.id)));
  done(res);
});

// ---------- users ----------
adminRoutes.get('/users', admin, async (req, res) => {
  const accounts = [];
  for (let page = 1; ; page += 1) {
    const { users } = await must(db.auth.admin.listUsers({ page, perPage: 200 }));
    accounts.push(...users);
    if (users.length < 200) break;
  }
  const emails = new Map(accounts.map((a) => [a.id, a.email]));
  const profiles = await must(db.from('profiles').select('*, department:departments(name)').order('full_name'));
  res.json(profiles.map((p) => ({
    id: p.id, name: p.full_name, email: emails.get(p.id) ?? '', phone: p.phone ?? '', role: p.role,
    active: p.is_active, department: p.department?.name ?? '',
  })));
});

adminRoutes.post('/users', admin, async (req, res) => {
  const body = z.object({
    name: z.string().trim().min(2, 'Enter a name.').max(100),
    email: z.email('Enter a valid email.'),
    password: z.string().min(8, 'Use at least 8 characters.').max(72),
    departmentId: z.uuid('Choose a department.'),
  }).parse(req.body);
  const { data, error } = await db.auth.admin.createUser({
    email: body.email, password: body.password, email_confirm: true, user_metadata: { full_name: body.name },
  });
  if (error) throw new HttpError(400, error.code === 'email_exists' ? 'This email is already registered.' : 'The account could not be created.');
  try {
    await must(db.from('profiles').update({ role: 'department', department_id: body.departmentId }).eq('id', data.user.id));
  } catch (failure) {
    await db.auth.admin.deleteUser(data.user.id); // do not leave a half-made account
    throw failure;
  }
  res.status(201).end();
});

adminRoutes.patch('/users/:id/active', admin, async (req, res) => {
  const id = z.uuid().parse(req.params.id);
  const { active } = z.object({ active: z.boolean() }).parse(req.body);
  if (id === req.user.id) throw new HttpError(400, 'You cannot deactivate your own account.');
  await must(db.from('profiles').update({ is_active: active }).eq('id', id));
  done(res);
});

// ---------- settings and category routing ----------
adminRoutes.get('/settings', admin, async (req, res) => {
  const s = await must(db.from('settings').select('*').single());
  res.json({ duplicateRadius: s.duplicate_radius_m, unacceptedHours: s.unaccepted_threshold_hours });
});

adminRoutes.put('/settings', admin, async (req, res) => {
  const body = z.object({
    duplicateRadius: z.coerce.number().int().min(10, 'Radius must be between 10 and 1000 metres.').max(1000, 'Radius must be between 10 and 1000 metres.'),
    unacceptedHours: z.coerce.number().int().min(1).max(720, 'Threshold must be between 1 and 720 hours.'),
  }).parse(req.body);
  await must(db.from('settings').update({ duplicate_radius_m: body.duplicateRadius, unaccepted_threshold_hours: body.unacceptedHours, updated_at: new Date().toISOString() }).eq('id', true));
  done(res);
});

adminRoutes.put('/categories/:id', admin, async (req, res) => {
  const body = z.object({
    departmentIds: z.array(z.uuid()).max(2),
    deadlineDays: z.coerce.number().int().min(1).max(90, 'Deadline must be between 1 and 90 days.'),
  }).parse(req.body);
  await rpc('wf_save_category', { p_actor: req.user.id, p_category: req.params.id, p_departments: body.departmentIds, p_days: body.deadlineDays });
  done(res);
});

// ---------- duplicate groups ----------
adminRoutes.get('/duplicates', admin, async (req, res) => {
  const [rows, suggestions, settings] = await Promise.all([
    must(complaintQuery().order('created_at')),
    rpc('duplicate_suggestions'),
    must(db.from('settings').select('duplicate_radius_m').single()),
  ]);
  const groups = {};
  rows.filter((c) => c.duplicate_group_id).forEach((c) => (groups[c.duplicate_group_id.slice(0, 8)] ??= []).push(fullView(c, req.user)));
  const byId = new Map(rows.map((c) => [c.id, c]));
  res.json({
    groups: Object.entries(groups).map(([id, items]) => ({ id, items })),
    suggestions: suggestions.map((s) => ({ a: publicView(byId.get(s.first_id)), b: publicView(byId.get(s.second_id)), distance: s.distance_m })),
    radius: settings.duplicate_radius_m,
  });
});

adminRoutes.post('/duplicates/link', admin, async (req, res) => {
  const { a, b } = z.object({ a: complaintId, b: complaintId }).parse(req.body);
  await rpc('wf_link', { p_actor: req.user.id, p_a: a, p_b: b });
  done(res);
});

adminRoutes.post('/duplicates/unlink', admin, async (req, res) => {
  const { id } = z.object({ id: complaintId }).parse(req.body);
  await rpc('wf_unlink', { p_actor: req.user.id, p_id: id });
  done(res);
});
