// Creates the demonstration accounts and complaints. Safe to run again: existing rows are left alone.
// Runs on your machine only, because it uses the SECRET key. DEMONSTRATION PROJECTS ONLY.
import { createHash } from 'node:crypto';
import { deflateSync, crc32 } from 'node:zlib';
import { createClient } from '@supabase/supabase-js';
import { createSeed } from './demo-data.js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('Fill in SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in supabase/.env');
if (key.startsWith('sb_publishable_')) throw new Error('That is the PUBLISHABLE key. This script needs the SECRET key (sb_secret_...).');

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const demo = createSeed();

async function must(label, request) {
  const { data, error } = await request;
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
}

// The same input always gives the same ID, which is what makes re-running safe.
function uuid(text) {
  const h = createHash('sha1').update(`civicloop:${text}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

// A plain coloured PNG used as a placeholder photograph.
function placeholderPng([r, g, b]) {
  const width = 640;
  const height = 420;
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array(width).fill([r, g, b]).flat())]);
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(Array(height).fill(row)))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const insertMissing = (table, rows, onConflict = 'id') =>
  rows.length ? must(table, db.from(table).upsert(rows, { onConflict, ignoreDuplicates: true })) : null;

async function seedDepartments() {
  await insertMissing('departments', demo.departments.map((d) => ({ name: d.name, contact_email: d.email })), 'name');
  const saved = await must('departments', db.from('departments').select('id, name'));
  const ids = Object.fromEntries(demo.departments.map((d) => [d.id, saved.find((s) => s.name === d.name).id]));
  await insertMissing(
    'department_categories',
    demo.categories.flatMap((c) => c.departmentIds.map((d, i) => ({ category_id: c.id, department_id: ids[d], priority: i + 1 }))),
    'category_id,department_id',
  );
  return ids;
}

async function seedUsers(departmentIds) {
  const existing = [];
  for (let page = 1; ; page += 1) {
    const { users } = await must('list users', db.auth.admin.listUsers({ page, perPage: 200 }));
    existing.push(...users);
    if (users.length < 200) break;
  }
  const ids = {};
  const names = {};
  for (const u of demo.users) {
    let account = existing.find((e) => e.email === u.email);
    if (!account) {
      const created = await must(`create ${u.email}`, db.auth.admin.createUser({
        email: u.email, password: u.password, email_confirm: true,
        user_metadata: { full_name: u.name, phone: u.phone },
      }));
      account = created.user;
    }
    ids[u.id] = account.id;
    names[u.name] = account.id;
    await must(`profile ${u.email}`, db.from('profiles').update({
      full_name: u.name,
      role: u.role,
      department_id: u.departmentId ? departmentIds[u.departmentId] : null,
      is_active: true,
    }).eq('id', account.id));
  }
  return { ids, names };
}

async function seedComplaints(departmentIds, users) {
  // Oldest first, so that complaint numbers rise with the date.
  const ordered = [...demo.complaints].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const seedKey = (c) => `demo-${c.id.slice(-4)}`;
  const present = await must('complaints', db.from('complaints').select('seed_key').not('seed_key', 'is', null));
  const have = new Set(present.map((p) => p.seed_key));
  const groupId = (g) => (g ? uuid(`group-${g}`) : null);
  const confirmed = (c) => c.resolutions.find((r) => r.decision === 'confirmed');

  const missing = ordered.filter((c) => !have.has(seedKey(c))).map((c) => ({
    seed_key: seedKey(c),
    category_id: c.categoryId,
    description: c.description,
    address: c.address,
    location: `SRID=4326;POINT(${c.lng} ${c.lat})`, // longitude comes first
    accuracy_m: c.accuracy,
    captured_at: c.capturedAt,
    citizen_id: users.ids[c.citizenId],
    department_id: c.departmentId ? departmentIds[c.departmentId] : null,
    status: c.status,
    assigned_at: c.assignedAt,
    accepted_at: c.accepted ? c.assignedAt : null,
    duplicate_group_id: groupId(c.groupId),
    original_deadline: c.deadline,
    resolved_at: confirmed(c)?.decidedAt ?? null,
    created_at: c.createdAt,
  }));
  if (missing.length) await must('insert complaints', db.from('complaints').insert(missing));

  const saved = await must('complaints', db.from('complaints').select('id, seed_key').not('seed_key', 'is', null));
  const idOf = Object.fromEntries(saved.map((s) => [s.seed_key, s.id]));

  const images = [];
  const verifications = [];
  const history = [];
  const updates = [];
  const supports = [];
  const notifications = [];
  const files = [];
  const before = placeholderPng([156, 163, 175]);
  const after = placeholderPng([134, 170, 143]);

  for (const c of ordered) {
    const k = seedKey(c);
    const id = idOf[k];
    const addImage = (kind, n, verificationId, body) => {
      const path = `${id}/${kind}/${k}-${n}.png`;
      files.push([path, body]);
      images.push({ id: uuid(`${k}-image-${kind}-${n}`), complaint_id: id, kind, verification_id: verificationId, storage_path: path, position: 1 });
    };
    addImage('report', 0, null, before);

    c.resolutions.forEach((r, i) => {
      const verificationId = uuid(`${k}-resolution-${i}`);
      verifications.push({
        id: verificationId, complaint_id: id, attempt_no: i + 1, submitted_by: users.names[r.by] ?? null,
        note: r.note, submitted_at: r.at, decision: r.decision, rating: r.rating, reason: r.reason,
        decided_by: r.decision ? users.ids[c.citizenId] : null, decided_at: r.decidedAt,
      });
      addImage('resolution', i + 1, verificationId, after);
    });
    c.history.forEach((h, i) => history.push({
      id: uuid(`${k}-history-${i}`), complaint_id: id, status: h.status,
      department_id: h.status === 'Submitted' ? null : departmentIds[c.departmentId] ?? null,
      actor_id: users.names[h.actor] ?? null, actor_name: h.actor, note: h.note, created_at: h.at,
    }));
    c.updates.forEach((u, i) => updates.push({
      id: uuid(`${k}-update-${i}`), complaint_id: id,
      actor_id: users.names[u.actor] ?? null, actor_name: u.actor, note: u.note, created_at: u.at,
    }));
    c.supporters.forEach((s) => supports.push({ complaint_id: id, user_id: users.ids[s] }));
    if (c.status === 'Resolution Submitted') {
      notifications.push({
        id: uuid(`${k}-notification`), user_id: users.ids[c.citizenId], complaint_id: id,
        message: `${id}: resolution submitted. Please verify.`, created_at: c.resolutions[0].at,
      });
    }
  }

  for (const [path, body] of files) {
    await must(`upload ${path}`, db.storage.from('complaint-photos').upload(path, body, { contentType: 'image/png', upsert: true }));
  }
  await insertMissing('resolution_verifications', verifications);
  await insertMissing('complaint_images', images);
  await insertMissing('complaint_status_history', history);
  await insertMissing('complaint_updates', updates);
  await insertMissing('complaint_supports', supports, 'complaint_id,user_id');
  await insertMissing('notifications', notifications);
  return { added: missing.length, total: saved.length, photos: files.length };
}

const departmentIds = await seedDepartments();
console.log('Departments ready');
const users = await seedUsers(departmentIds);
console.log(`Accounts ready: ${Object.keys(users.ids).length} (password demo1234, demonstration only)`);
const result = await seedComplaints(departmentIds, users);
console.log(`Complaints ready: ${result.total} (${result.added} added now), photos: ${result.photos}`);
