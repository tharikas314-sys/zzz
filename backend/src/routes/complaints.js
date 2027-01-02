// Complaint listing, creation and the whole workflow.
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { allow } from '../auth.js';
import { complaintQuery, fullView, listFor, publicView } from '../data.js';
import { HttpError } from '../errors.js';
import { db, must, rpc } from '../supabase.js';
import { photos, signedUrls, withPhotos } from '../uploads.js';

export const complaintRoutes = Router();

const complaintId = z.string().regex(/^CL-\d{4}-\d{4,}$/, 'Invalid complaint ID.');
const idOf = (req) => complaintId.parse(req.params.id);
const done = (res) => res.status(204).end();

complaintRoutes.get('/complaints', async (req, res) => res.json(await listFor(req.user)));

complaintRoutes.get('/complaints/nearby', allow('citizen', 'admin'), async (req, res) => {
  const q = z.object({
    lat: z.coerce.number().min(-90).max(90),
    lng: z.coerce.number().min(-180).max(180),
    categoryId: z.string().max(30).optional(),
    radius: z.coerce.number().int().min(10).max(20000).optional(),
  }).parse(req.query);
  const near = await rpc('nearby_complaints', { lat: q.lat, lng: q.lng, category: q.categoryId ?? null, radius: q.radius ?? null });
  if (!near.length) return res.json([]);
  const rows = await must(complaintQuery().in('id', near.map((n) => n.id)));
  return res.json(near.map((n) => ({ ...publicView(rows.find((r) => r.id === n.id)), distance: n.distance_m })));
});

complaintRoutes.get('/complaints/:id', async (req, res) => {
  const id = idOf(req);
  const { user } = req;
  const row = await must(complaintQuery().eq('id', id).maybeSingle());
  if (!row) throw new HttpError(404, 'Complaint not found.');
  if (user.role === 'department' && row.department_id !== user.departmentId) {
    throw new HttpError(403, 'This complaint is not assigned to your department.');
  }
  if (user.role === 'citizen' && row.citizen_id !== user.id) {
    return res.json({ ...publicView(row), isOwner: false, hasSupported: row.supports.some((s) => s.user_id === user.id), restricted: true });
  }

  const child = (table, order) => must(db.from(table).select('*').eq('complaint_id', id).order(order));
  const [images, history, updates, attempts] = await Promise.all([
    child('complaint_images', 'position'),
    child('complaint_status_history', 'created_at'),
    child('complaint_updates', 'created_at'),
    child('resolution_verifications', 'attempt_no'),
  ]);
  const urls = await signedUrls(images.map((i) => i.storage_path));
  const urlsOf = (verificationId) => images.filter((i) => i.verification_id === verificationId).map((i) => urls[i.storage_path]);
  const submitterIds = attempts.map((a) => a.submitted_by).filter(Boolean);
  const submitters = submitterIds.length ? await must(db.from('profiles').select('id, full_name').in('id', submitterIds)) : [];

  return res.json({
    ...fullView(row, user),
    images: urlsOf(null),
    history: history.map((h) => ({ status: h.status, at: h.created_at, actor: h.actor_name, note: h.note })),
    updates: updates.map((u) => ({ at: u.created_at, actor: u.actor_name, note: u.note })),
    resolutions: attempts.map((a) => ({
      at: a.submitted_at, by: submitters.find((s) => s.id === a.submitted_by)?.full_name ?? 'Department',
      note: a.note, photos: urlsOf(a.id), decision: a.decision, rating: a.rating, reason: a.reason, decidedAt: a.decided_at,
    })),
  });
});

const submissionLimit = rateLimit({
  windowMs: 60 * 60000, limit: 20, keyGenerator: (req) => req.user.id, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many submission attempts. Please try again later.' },
});

complaintRoutes.post('/complaints', allow('citizen'), submissionLimit, photos, async (req, res) => {
  const body = z.object({
    categoryId: z.string().min(1, 'Choose a category.').max(30),
    description: z.string().trim().min(10, 'Describe the problem in at least 10 characters.').max(1000),
    address: z.string().trim().min(1).max(500),
    lat: z.coerce.number('Choose the location on the map.').min(-90).max(90),
    lng: z.coerce.number('Choose the location on the map.').min(-180).max(180),
    accuracy: z.coerce.number().min(0).max(100000).optional(),
    capturedAt: z.iso.datetime().optional(),
  }).parse(req.body);
  const id = await withPhotos(req.files, (paths) =>
    rpc('wf_create_complaint', {
      p_actor: req.user.id, p_category: body.categoryId, p_description: body.description, p_address: body.address,
      p_lat: body.lat, p_lng: body.lng, p_accuracy: body.accuracy ?? null, p_captured_at: body.capturedAt ?? null, p_paths: paths,
    }));
  res.status(201).json({ id });
});

complaintRoutes.post('/complaints/:id/support', allow('citizen'), async (req, res) => {
  await rpc('wf_support', { p_actor: req.user.id, p_id: idOf(req) });
  done(res);
});

complaintRoutes.post('/complaints/:id/review', allow('admin'), async (req, res) => {
  await rpc('wf_review', { p_actor: req.user.id, p_id: idOf(req) });
  done(res);
});

// Used for both assignment and reassignment.
complaintRoutes.post('/complaints/:id/assign', allow('admin'), async (req, res) => {
  const { departmentId } = z.object({ departmentId: z.uuid('Choose a department.') }).parse(req.body);
  await rpc('wf_assign', { p_actor: req.user.id, p_id: idOf(req), p_department: departmentId });
  done(res);
});

// Department accepts or rejects an assignment.
complaintRoutes.post('/complaints/:id/respond', allow('department'), async (req, res) => {
  const body = z.object({ accept: z.boolean(), reason: z.string().max(500).default('') }).parse(req.body);
  await rpc('wf_respond', { p_actor: req.user.id, p_id: idOf(req), p_accept: body.accept, p_reason: body.reason });
  done(res);
});

complaintRoutes.post('/complaints/:id/progress', allow('department'), async (req, res) => {
  const body = z.object({
    action: z.enum(['start', 'note', 'date']),
    note: z.string().max(1000).optional(),
    expectedDate: z.iso.date('Choose a date.').optional().or(z.literal('')),
  }).parse(req.body);
  await rpc('wf_progress', { p_actor: req.user.id, p_id: idOf(req), p_action: body.action, p_note: body.note ?? null, p_date: body.expectedDate || null });
  done(res);
});

complaintRoutes.post('/complaints/:id/resolution', allow('department'), photos, async (req, res) => {
  const id = idOf(req);
  const { note } = z.object({ note: z.string().trim().min(1, 'Describe the work done.').max(1000) }).parse(req.body);
  await withPhotos(req.files, (paths) => rpc('wf_resolution', { p_actor: req.user.id, p_id: id, p_note: note, p_paths: paths }));
  done(res);
});

// Citizen confirms the fix, or rejects it, which reopens the complaint.
complaintRoutes.post('/complaints/:id/verify', allow('citizen'), async (req, res) => {
  const body = z.object({
    confirm: z.boolean(),
    rating: z.coerce.number().int().min(0).max(5).optional(),
    reason: z.string().max(1000).optional(),
  }).parse(req.body);
  await rpc('wf_verify', { p_actor: req.user.id, p_id: idOf(req), p_confirm: body.confirm, p_rating: body.rating || null, p_reason: body.reason ?? null });
  done(res);
});
