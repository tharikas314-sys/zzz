// Demo "backend": the same rules the Express API will enforce in Phase 3.
// These checks run in the browser, so they are NOT real security.
import { STATUS as S } from '../constants.js';
import { getDb, saveDb } from './store.js';
import { performance, statistics } from './metrics.js';

const now = () => new Date().toISOString();
const DAY = 86400000;

const fail = (message) => {
  throw new Error(message);
};

function need(user, ...roles) {
  if (!user || !roles.includes(user.role)) fail('You do not have permission to do this.');
}

export function distanceMetres(a, b) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

const find = (id) => getDb().complaints.find((c) => c.id === id) || fail('Complaint not found.');
const categoryName = (id) => getDb().categories.find((k) => k.id === id)?.name ?? id;
const departmentName = (id) => getDb().departments.find((d) => d.id === id)?.name ?? 'Not assigned';

// Only these fields may ever be shown to the public or to other citizens.
const publicView = (c) => ({
  id: c.id,
  category: categoryName(c.categoryId),
  categoryId: c.categoryId,
  status: c.status,
  address: c.address,
  lat: c.lat,
  lng: c.lng,
  createdAt: c.createdAt,
  department: departmentName(c.departmentId),
  supportCount: c.supporters.length,
});

function fullView(c, user) {
  const reporter = getDb().users.find((u) => u.id === c.citizenId);
  const { supporters, ...rest } = c;
  return {
    ...rest,
    ...publicView(c),
    reporter: user.role === 'admin' ? { name: reporter.name, phone: reporter.phone, email: reporter.email } : { name: reporter.name },
    isOwner: c.citizenId === user.id,
    hasSupported: supporters.includes(user.id),
  };
}

function notify(userId, complaintId, message) {
  getDb().notifications.unshift({ id: `n${Date.now()}${Math.random().toString(36).slice(2, 6)}`, userId, complaintId, message, at: now(), read: false });
}

function setStatus(c, status, actor, note) {
  c.status = status;
  c.history.push({ status, at: now(), actor, note });
  notify(c.citizenId, c.id, `${c.id} is now "${status}".`);
}

const addUpdate = (c, actor, note) => c.updates.push({ at: now(), actor, note });

// All unresolved complaints in the same duplicate group move together.
const groupOf = (c) => (c.groupId ? getDb().complaints.filter((o) => o.groupId === c.groupId && o.status !== S.RESOLVED) : [c]);

function notifyDepartment(departmentId, complaintId, message) {
  getDb().users.filter((u) => u.departmentId === departmentId).forEach((u) => notify(u.id, complaintId, message));
}

// Deterministic: the first active mapped department (primary first).
function route(categoryId) {
  const db = getDb();
  const category = db.categories.find((k) => k.id === categoryId);
  return category.departmentIds.find((id) => db.departments.find((d) => d.id === id)?.active) || null;
}

function nearby({ lat, lng, categoryId, radius }) {
  const db = getDb();
  return db.complaints
    .filter((c) => c.status !== S.RESOLVED && (!categoryId || c.categoryId === categoryId))
    .map((c) => ({ ...publicView(c), distance: Math.round(distanceMetres({ lat, lng }, c)) }))
    .filter((c) => c.distance <= (radius ?? db.settings.duplicateRadius))
    .sort((a, b) => a.distance - b.distance);
}

export const server = {
  // ---------- public ----------
  publicStats() {
    const db = getDb();
    return {
      ...statistics(db),
      departments: db.departments.filter((d) => d.active).map((d) => ({ id: d.id, name: d.name, ...performance(db.complaints.filter((c) => c.departmentId === d.id)) })),
    };
  },
  publicComplaints: () => getDb().complaints.map(publicView),
  categories: () => getDb().categories,
  departments: () => getDb().departments,

  // ---------- complaints ----------
  listComplaints(user) {
    need(user, 'citizen', 'department', 'admin');
    const mine = {
      citizen: (c) => c.citizenId === user.id || c.supporters.includes(user.id),
      department: (c) => c.departmentId === user.departmentId,
      admin: () => true,
    }[user.role];
    return getDb()
      .complaints.filter(mine)
      // Citizens never receive private details of complaints they only support.
      .map((c) => (user.role === 'citizen' && c.citizenId !== user.id ? { ...publicView(c), description: '', isOwner: false } : fullView(c, user)))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  getComplaint(user, id) {
    need(user, 'citizen', 'department', 'admin');
    const c = find(id);
    if (user.role === 'department' && c.departmentId !== user.departmentId) fail('This complaint is not assigned to your department.');
    if (user.role === 'citizen' && c.citizenId !== user.id) {
      return { ...publicView(c), isOwner: false, hasSupported: c.supporters.includes(user.id), restricted: true };
    }
    return fullView(c, user);
  },

  nearbyComplaints(user, query) {
    need(user, 'citizen', 'admin');
    return nearby(query);
  },

  createComplaint(user, input) {
    need(user, 'citizen');
    const db = getDb();
    const description = input.description.trim();
    const category = db.categories.find((k) => k.id === input.categoryId) || fail('Choose a category.');
    if (description.length < 10) fail('Describe the problem in at least 10 characters.');
    if (!Number.isFinite(input.lat) || !Number.isFinite(input.lng)) fail('Choose the location on the map.');
    if (!input.images.length) fail('Add at least one photograph.');
    const mine = db.complaints.filter((c) => c.citizenId === user.id);
    if (mine.some((c) => c.categoryId === input.categoryId && c.description === description && distanceMetres(c, input) < 50)) {
      fail('You have already submitted this complaint.');
    }
    if (mine.filter((c) => Date.now() - Date.parse(c.createdAt) < 3600000).length >= 5) fail('Limit reached: 5 complaints per hour.');

    const complaint = {
      ...input,
      description,
      id: `CL-${new Date().getFullYear()}-${String(db.nextSequence).padStart(4, '0')}`,
      citizenId: user.id,
      createdAt: now(),
      deadline: new Date(Date.now() + category.deadlineDays * DAY).toISOString(),
      expectedDate: null,
      departmentId: null,
      status: S.SUBMITTED,
      accepted: false,
      assignedAt: null,
      groupId: null,
      supporters: [],
      history: [{ status: S.SUBMITTED, at: now(), actor: user.name, note: 'Complaint registered' }],
      updates: [],
      resolutions: [],
    };
    db.nextSequence += 1;
    db.complaints.push(complaint);
    const departmentId = route(input.categoryId);
    if (departmentId) {
      complaint.departmentId = departmentId;
      complaint.assignedAt = now();
      setStatus(complaint, S.ASSIGNED, 'System', `Routed to ${departmentName(departmentId)}`);
      notifyDepartment(departmentId, complaint.id, `${complaint.id} has been assigned to you.`);
    } else {
      setStatus(complaint, S.REVIEW, 'System', 'No department is mapped to this category');
    }
    saveDb();
    return { id: complaint.id };
  },

  support(user, id) {
    need(user, 'citizen');
    const c = find(id);
    if (c.citizenId === user.id) fail('You reported this complaint yourself.');
    if (c.status === S.RESOLVED) fail('This complaint is already resolved.');
    if (c.supporters.includes(user.id)) fail('You have already supported this complaint.');
    c.supporters.push(user.id);
    saveDb();
  },

  // ---------- administrator ----------
  markUnderReview(user, id) {
    need(user, 'admin');
    const c = find(id);
    if (c.status !== S.SUBMITTED) fail('Only new complaints can be moved to review.');
    setStatus(c, S.REVIEW, user.name, 'Being reviewed by the administrator');
    saveDb();
  },

  assign(user, id, departmentId) {
    need(user, 'admin');
    const c = find(id);
    if (c.status === S.RESOLVED) fail('Resolved complaints cannot be reassigned.');
    const department = getDb().departments.find((d) => d.id === departmentId && d.active) || fail('Choose an active department.');
    if (c.departmentId === departmentId) fail('Already assigned to this department.');
    groupOf(c).forEach((item) => {
      const verb = item.departmentId ? 'Reassigned' : 'Assigned';
      item.departmentId = departmentId;
      item.accepted = false;
      item.assignedAt = now();
      item.expectedDate = null;
      addUpdate(item, user.name, `${verb} to ${department.name}`);
      setStatus(item, S.ASSIGNED, user.name, `${verb} to ${department.name}`);
      notifyDepartment(departmentId, item.id, `${item.id} has been assigned to you.`);
    });
    saveDb();
  },

  // ---------- department ----------
  respond(user, id, accept, reason = '') {
    need(user, 'department');
    const c = find(id);
    if (c.departmentId !== user.departmentId) fail('Not assigned to your department.');
    if (c.status !== S.ASSIGNED || c.accepted) fail('This assignment has already been answered.');
    if (!accept && reason.trim().length < 5) fail('Give a reason for rejecting.');
    groupOf(c)
      .filter((item) => item.departmentId === user.departmentId && item.status === S.ASSIGNED && !item.accepted)
      .forEach((item) => {
        if (accept) {
          item.accepted = true;
          addUpdate(item, user.name, 'Assignment accepted');
        } else {
          addUpdate(item, user.name, `Assignment rejected: ${reason.trim()}`);
          item.departmentId = null;
          setStatus(item, S.REVIEW, user.name, `Assignment rejected: ${reason.trim()}`);
        }
      });
    saveDb();
  },

  progress(user, id, { action, note, expectedDate }) {
    need(user, 'department');
    const c = find(id);
    if (c.departmentId !== user.departmentId) fail('Not assigned to your department.');
    if (!c.accepted || c.status === S.RESOLVED) fail('Accept the assignment first.');
    if (action === 'start') {
      if (![S.ASSIGNED, S.REOPENED].includes(c.status)) fail('Work cannot be started now.');
      setStatus(c, S.PROGRESS, user.name, 'Work started');
    }
    if (action === 'note') {
      if (!note?.trim()) fail('Write a progress note.');
      addUpdate(c, user.name, note.trim());
      notify(c.citizenId, c.id, `${c.id}: new progress note from the department.`);
    }
    if (action === 'date') {
      if (!expectedDate) fail('Choose a date.');
      c.expectedDate = expectedDate;
      addUpdate(c, user.name, `Expected completion date set to ${expectedDate}`);
    }
    saveDb();
  },

  submitResolution(user, id, { note, photos }) {
    need(user, 'department');
    const c = find(id);
    if (c.departmentId !== user.departmentId) fail('Not assigned to your department.');
    if (c.status !== S.PROGRESS) fail('Start work before submitting a resolution.');
    if (!photos.length) fail('Upload at least one photograph of the completed work.');
    if (!note.trim()) fail('Describe the work done.');
    c.resolutions.push({ at: now(), by: user.name, note: note.trim(), photos, decision: null, rating: null, reason: null, decidedAt: null });
    setStatus(c, S.SOLUTION, user.name, 'Submitted for citizen verification');
    saveDb();
  },

  // ---------- citizen verification ----------
  verify(user, id, { confirm, rating, reason }) {
    need(user, 'citizen');
    const c = find(id);
    if (c.citizenId !== user.id) fail('Only the person who reported this can verify it.');
    if (c.status !== S.SOLUTION) fail('There is no resolution waiting for verification.');
    const latest = c.resolutions.at(-1);
    if (confirm) {
      if (!rating) fail('Give a rating from 1 to 5.');
      Object.assign(latest, { decision: 'confirmed', rating: Number(rating), decidedAt: now() });
      setStatus(c, S.RESOLVED, user.name, 'Citizen confirmed the resolution');
    } else {
      if (!reason || reason.trim().length < 5) fail('Explain why the problem is not solved.');
      Object.assign(latest, { decision: 'rejected', reason: reason.trim(), decidedAt: now() });
      setStatus(c, S.REOPENED, user.name, reason.trim());
    }
    notifyDepartment(c.departmentId, c.id, `${c.id}: citizen ${confirm ? 'confirmed' : 'rejected'} the resolution.`);
    saveDb();
  },

  // ---------- dashboards ----------
  departmentStats(user) {
    need(user, 'department');
    const db = getDb();
    const list = db.complaints.filter((c) => c.departmentId === user.departmentId);
    return { name: departmentName(user.departmentId), ...statistics(db, list), performance: performance(list) };
  },

  adminStats(user) {
    need(user, 'admin');
    const db = getDb();
    const open = db.complaints.filter((c) => c.status !== S.RESOLVED);
    const limit = db.settings.unacceptedHours * 3600000;
    const view = (list) => list.map((c) => fullView(c, user));
    return {
      ...statistics(db),
      delayedList: view(open.filter((c) => Date.parse(c.deadline) < Date.now())),
      unaccepted: view(open.filter((c) => c.status === S.ASSIGNED && !c.accepted && Date.now() - Date.parse(c.assignedAt) > limit)),
      rejected: view(open.filter((c) => c.status === S.REVIEW && c.updates.some((u) => u.note.startsWith('Assignment rejected')))),
      performance: db.departments.map((d) => ({ id: d.id, name: d.name, ...performance(db.complaints.filter((c) => c.departmentId === d.id)) })),
    };
  },

  // ---------- departments, users, settings ----------
  saveDepartment(user, { id, name, email, active }) {
    need(user, 'admin');
    const db = getDb();
    if (!name?.trim()) fail('Enter a department name.');
    if (db.departments.some((d) => d.id !== id && d.name.toLowerCase() === name.trim().toLowerCase())) fail('A department with this name exists.');
    const existing = db.departments.find((d) => d.id === id);
    if (existing) Object.assign(existing, { name: name.trim(), email, active });
    else db.departments.push({ id: `d${Date.now()}`, name: name.trim(), email, active: true });
    saveDb();
  },

  listUsers(user) {
    need(user, 'admin');
    return getDb().users.map(({ password, ...safe }) => ({ ...safe, department: safe.departmentId ? departmentName(safe.departmentId) : '' }));
  },

  setUserActive(user, id, active) {
    need(user, 'admin');
    if (id === user.id) fail('You cannot deactivate your own account.');
    getDb().users.find((u) => u.id === id).active = active;
    saveDb();
  },

  createDepartmentUser(user, { name, email, password, departmentId }) {
    need(user, 'admin');
    const db = getDb();
    const address = email.trim().toLowerCase();
    if (db.users.some((u) => u.email === address)) fail('This email is already registered.');
    db.users.push({ id: `u${Date.now()}`, name, email: address, password, departmentId, phone: '', role: 'department', active: true });
    saveDb();
  },

  getSettings(user) {
    need(user, 'admin');
    return getDb().settings;
  },

  saveSettings(user, { duplicateRadius, unacceptedHours }) {
    need(user, 'admin');
    const radius = Number(duplicateRadius);
    const hours = Number(unacceptedHours);
    if (!(radius >= 10 && radius <= 1000)) fail('Radius must be between 10 and 1000 metres.');
    if (!(hours >= 1 && hours <= 720)) fail('Threshold must be between 1 and 720 hours.');
    getDb().settings = { duplicateRadius: radius, unacceptedHours: hours };
    saveDb();
  },

  saveCategory(user, id, { departmentIds, deadlineDays }) {
    need(user, 'admin');
    const days = Number(deadlineDays);
    if (!(days >= 1 && days <= 90)) fail('Deadline must be between 1 and 90 days.');
    // Changing this affects new complaints only; original deadlines are kept.
    Object.assign(getDb().categories.find((k) => k.id === id), { departmentIds, deadlineDays: days });
    saveDb();
  },

  // ---------- duplicate groups ----------
  duplicateData(user) {
    need(user, 'admin');
    const db = getDb();
    const groups = {};
    db.complaints.filter((c) => c.groupId).forEach((c) => (groups[c.groupId] ??= []).push(fullView(c, user)));
    const suggestions = [];
    const open = db.complaints.filter((c) => c.status !== S.RESOLVED);
    open.forEach((a, i) =>
      open.slice(i + 1).forEach((b) => {
        const distance = Math.round(distanceMetres(a, b));
        if (a.categoryId === b.categoryId && distance <= db.settings.duplicateRadius && !(a.groupId && a.groupId === b.groupId)) {
          suggestions.push({ a: publicView(a), b: publicView(b), distance });
        }
      }),
    );
    return { groups: Object.entries(groups).map(([id, items]) => ({ id, items })), suggestions, radius: db.settings.duplicateRadius };
  },

  linkComplaints(user, idA, idB) {
    need(user, 'admin');
    const a = find(idA);
    const b = find(idB);
    const groupId = a.groupId || b.groupId || `G${Date.now()}`;
    const oldGroups = [a.groupId, b.groupId].filter(Boolean);
    const members = getDb().complaints.filter((c) => c === a || c === b || oldGroups.includes(c.groupId));
    // The oldest open complaint that has a department leads the group.
    const lead = [...members].sort((x, y) => x.createdAt.localeCompare(y.createdAt)).find((c) => c.departmentId && c.status !== S.RESOLVED);
    members.forEach((c) => {
      c.groupId = groupId;
      addUpdate(c, user.name, `Linked to duplicate group ${groupId}`);
      if (lead && c.status !== S.RESOLVED && c.departmentId !== lead.departmentId) {
        c.departmentId = lead.departmentId;
        c.accepted = false;
        c.assignedAt = now();
        setStatus(c, S.ASSIGNED, user.name, `Moved with duplicate group to ${departmentName(lead.departmentId)}`);
      }
    });
    saveDb();
  },

  unlinkComplaint(user, id) {
    need(user, 'admin');
    const c = find(id);
    const groupId = c.groupId;
    addUpdate(c, user.name, `Removed from duplicate group ${groupId}`);
    c.groupId = null;
    const rest = getDb().complaints.filter((o) => o.groupId === groupId);
    if (rest.length === 1) rest[0].groupId = null;
    saveDb();
  },

  // ---------- notifications ----------
  notifications: (user) => getDb().notifications.filter((n) => n.userId === user?.id).sort((a, b) => b.at.localeCompare(a.at)),

  markRead(user, id) {
    getDb().notifications.filter((n) => n.userId === user.id && (!id || n.id === id)).forEach((n) => (n.read = true));
    saveDb();
  },
};
