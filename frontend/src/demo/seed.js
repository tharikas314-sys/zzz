// Demonstration data only. Dates are relative to "now" so the demo never looks stale.
import { STATUS as S } from '../constants.js';

const HOUR = 3600000;
const DAY = 24 * HOUR;

export function demoPhoto(label) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420"><rect width="640" height="420" fill="#e5e7eb"/><text x="320" y="200" font-family="Arial" font-size="28" text-anchor="middle" fill="#374151">Demo photograph</text><text x="320" y="245" font-family="Arial" font-size="22" text-anchor="middle" fill="#374151">${label}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const departments = [
  { id: 'd1', name: 'Roads Department', email: 'roads@civicloop.demo', active: true },
  { id: 'd2', name: 'Solid Waste Management', email: 'waste@civicloop.demo', active: true },
  { id: 'd3', name: 'Water Supply and Drainage', email: 'water@civicloop.demo', active: true },
  { id: 'd4', name: 'Street Lighting Department', email: 'lights@civicloop.demo', active: true },
];

const categories = [
  { id: 'road', name: 'Road damage', departmentIds: ['d1'], deadlineDays: 10 },
  { id: 'garbage', name: 'Garbage accumulation', departmentIds: ['d2'], deadlineDays: 3 },
  { id: 'water', name: 'Water leakage', departmentIds: ['d3'], deadlineDays: 4 },
  { id: 'drain', name: 'Drainage problems', departmentIds: ['d3'], deadlineDays: 5 },
  { id: 'light', name: 'Streetlight problems', departmentIds: ['d4'], deadlineDays: 5 },
  { id: 'other', name: 'Other civic issues', departmentIds: [], deadlineDays: 7 },
];

const citizenNames = ['Priya', 'Arjun', 'Meena', 'Karthik', 'Fatima'];

const AREAS = {
  tnagar: ['Usman Road, T. Nagar', 13.0418, 80.2341],
  adyar: ['LB Road, Adyar', 13.0012, 80.2565],
  velachery: ['100 Feet Road, Velachery', 12.9815, 80.218],
  annanagar: ['2nd Avenue, Anna Nagar', 13.085, 80.2101],
  mylapore: ['Kutchery Road, Mylapore', 13.0338, 80.2676],
  tambaram: ['GST Road, Tambaram', 12.9249, 80.1],
  porur: ['Arcot Road, Porur', 13.0382, 80.1565],
  perambur: ['Paper Mills Road, Perambur', 13.121, 80.2326],
  guindy: ['Race Course Road, Guindy', 13.0067, 80.2206],
  triplicane: ['Triplicane High Road', 13.0588, 80.2756],
  omr: ['OMR, Sholinganallur', 12.901, 80.2279],
  ashok: ['4th Avenue, Ashok Nagar', 13.035, 80.2121],
};

// [category, area, days ago, status, citizen 0-4, description, extras]
const rows = [
  ['road', 'tnagar', 170, S.RESOLVED, 0, 'Deep pothole near the bus stop.', { took: 7, rating: 5 }],
  ['garbage', 'adyar', 160, S.RESOLVED, 1, 'Bins overflowing onto the footpath.', { took: 2, rating: 4 }],
  ['water', 'velachery', 150, S.RESOLVED, 2, 'Pipe leaking continuously at the street corner.', { took: 6, rating: 3 }],
  ['light', 'annanagar', 142, S.RESOLVED, 3, 'Three streetlights not working.', { took: 4, rating: 5 }],
  ['drain', 'mylapore', 135, S.RESOLVED, 4, 'Storm drain blocked and water stagnating.', { took: 9, rating: 3, reopened: true }],
  ['road', 'tambaram', 120, S.RESOLVED, 1, 'Road surface broken after utility digging.', { took: 15, rating: 2, reopened: true }],
  ['garbage', 'porur', 110, S.RESOLVED, 2, 'Construction waste dumped beside the school.', { took: 3, rating: 4 }],
  ['light', 'perambur', 100, S.RESOLVED, 0, 'Streetlight stays on all day.', { took: 3, rating: 4 }],
  ['water', 'guindy', 88, S.RESOLVED, 3, 'Drinking water line leaking.', { took: 3, rating: 5 }],
  ['road', 'omr', 75, S.RESOLVED, 4, 'Uneven speed breaker without markings.', { took: 8, rating: 4 }],
  ['garbage', 'triplicane', 64, S.RESOLVED, 0, 'Garbage not collected for several days.', { took: 6, rating: 2 }],
  ['drain', 'ashok', 52, S.RESOLVED, 1, 'Sewage overflowing from a manhole.', { took: 4, rating: 4 }],
  ['road', 'velachery', 40, S.PROGRESS, 2, 'Large potholes across both lanes.', { accepted: true }],
  ['road', 'velachery', 38, S.PROGRESS, 3, 'Potholes causing two-wheeler skids.', { accepted: true, group: 'G1', near: true }],
  ['road', 'velachery', 36, S.PROGRESS, 4, 'Same damaged stretch, worse after rain.', { accepted: true, group: 'G1', near: true }],
  ['garbage', 'tnagar', 2, S.ASSIGNED, 1, 'Market waste piling up on the roadside.', {}],
  ['garbage', 'tnagar', 1, S.ASSIGNED, 2, 'Foul smell from uncollected market waste.', { near: true }],
  ['water', 'adyar', 6, S.SOLUTION, 0, 'Water leaking from a valve chamber.', { accepted: true }],
  ['light', 'mylapore', 8, S.SOLUTION, 3, 'Dark stretch near the temple tank.', { accepted: true }],
  ['light', 'annanagar', 9, S.PROGRESS, 4, 'Pole light flickering and buzzing.', { accepted: true }],
  ['drain', 'perambur', 7, S.ASSIGNED, 2, 'Roadside drain cover missing.', {}],
  ['road', 'guindy', 5, S.ASSIGNED, 0, 'Footpath slabs broken near the station.', { accepted: true }],
  ['other', 'porur', 4, S.REVIEW, 1, 'Fallen tree branch blocking the walkway.', {}],
  ['other', 'omr', 1, S.SUBMITTED, 3, 'Damaged public bench in the park.', {}],
  ['garbage', 'ashok', 12, S.REOPENED, 4, 'Waste cleared only partly.', { accepted: true }],
  ['water', 'triplicane', 20, S.REOPENED, 0, 'Leak started again after repair.', { accepted: true }],
  ['drain', 'omr', 3, S.REVIEW, 2, 'Water logging at the service lane.', { rejected: true }],
  ['light', 'tambaram', 14, S.PROGRESS, 1, 'Entire row of lights is out.', { accepted: true }],
  ['road', 'porur', 1, S.ASSIGNED, 3, 'Road cave-in forming near the junction.', {}],
];

export function createSeed() {
  const now = Date.now();
  const iso = (time) => new Date(Math.min(time, now)).toISOString();

  const users = [
    ...citizenNames.map((name, i) => ({ id: `c${i + 1}`, name, email: `${name.toLowerCase()}@civicloop.demo`, phone: `98400000${10 + i}`, role: 'citizen', active: true })),
    ...departments.map((d, i) => ({ id: `u-d${i + 1}`, name: `${d.name} Officer`, email: d.email, phone: '', role: 'department', departmentId: d.id, active: true })),
    { id: 'a1', name: 'City Administrator', email: 'admin@civicloop.demo', phone: '', role: 'admin', active: true },
  ].map((u) => ({ ...u, password: 'demo1234' }));

  const notifications = [];

  const complaints = rows.map(([categoryId, areaKey, ago, status, c, description, x], index) => {
    const category = categories.find((k) => k.id === categoryId);
    const [address, lat, lng] = AREAS[areaKey];
    const created = now - ago * DAY - 2 * HOUR;
    const citizen = users[c];
    const departmentId = x.rejected ? null : category.departmentIds[0] || null;
    const dept = departments.find((d) => d.id === (departmentId || category.departmentIds[0]));
    const officer = dept ? `${dept.name} Officer` : 'City Administrator';
    const year = new Date(created).getFullYear();
    const offset = x.near ? 0.00025 * ((index % 2) + 1) : 0;

    const complaint = {
      id: `CL-${year}-${String(index + 1).padStart(4, '0')}`,
      categoryId,
      description,
      address,
      lat: lat + offset,
      lng: lng + offset,
      accuracy: 8 + (index % 20),
      capturedAt: iso(created),
      createdAt: iso(created),
      deadline: new Date(created + category.deadlineDays * DAY).toISOString(),
      expectedDate: null,
      citizenId: citizen.id,
      departmentId: status === S.SUBMITTED ? null : departmentId,
      status,
      accepted: Boolean(x.accepted || status === S.RESOLVED),
      assignedAt: departmentId ? iso(created + 5 * 60000) : null,
      groupId: x.group || null,
      images: [demoPhoto(category.name)],
      supporters: citizenNames.map((_, i) => `c${i + 1}`).filter((id, i) => id !== citizen.id && (i + index) % 4 === 0),
      history: [{ status: S.SUBMITTED, at: iso(created), actor: citizen.name, note: 'Complaint registered' }],
      updates: [],
      resolutions: [],
    };

    const log = (newStatus, time, actor, note) => complaint.history.push({ status: newStatus, at: iso(time), actor, note });
    const event = (text, time, actor) => complaint.updates.push({ at: iso(time), actor, note: text });
    const resolution = (time, decision, rating, reason) =>
      complaint.resolutions.push({
        at: iso(time), by: officer, note: 'Work completed at the site.', photos: [demoPhoto('After repair')],
        decision, rating, reason, decidedAt: decision ? iso(time + 0.5 * DAY) : null,
      });

    if (status === S.SUBMITTED) return complaint;
    if (x.rejected) {
      log(S.ASSIGNED, created + 5 * 60000, 'System', `Routed to ${dept.name}`);
      log(S.REVIEW, created + 0.3 * DAY, officer, 'Assignment rejected: location belongs to the highway authority.');
      event('Assignment rejected: location belongs to the highway authority.', created + 0.3 * DAY, officer);
      return complaint;
    }
    if (!departmentId) {
      log(S.REVIEW, created + 5 * 60000, 'System', 'No department is mapped to this category');
      return complaint;
    }
    log(S.ASSIGNED, created + 5 * 60000, 'System', `Routed to ${dept.name}`);
    if (complaint.accepted) event('Assignment accepted', created + 0.1 * DAY, officer);
    if (status === S.ASSIGNED) return complaint;

    log(S.PROGRESS, created + 0.2 * DAY, officer, 'Work started');
    event('Field team has inspected the site.', created + 0.25 * DAY, officer);

    if (status === S.SOLUTION) {
      const at = created + Math.min(ago * 0.8, category.deadlineDays - 1) * DAY;
      resolution(at, null, null, null);
      log(S.SOLUTION, at, officer, 'Submitted for citizen verification');
    }
    if (status === S.REOPENED) {
      const at = created + 3 * DAY;
      resolution(at, 'rejected', null, 'The problem is still visible at the site.');
      log(S.SOLUTION, at, officer, 'Submitted for citizen verification');
      log(S.REOPENED, at + 0.5 * DAY, citizen.name, 'The problem is still visible at the site.');
    }
    if (status === S.RESOLVED) {
      if (x.reopened) {
        const first = created + (x.took / 2) * DAY;
        resolution(first, 'rejected', null, 'Only partly fixed.');
        log(S.SOLUTION, first, officer, 'Submitted for citizen verification');
        log(S.REOPENED, first + 0.5 * DAY, citizen.name, 'Only partly fixed.');
        log(S.PROGRESS, first + 0.7 * DAY, officer, 'Work restarted');
      }
      const at = created + x.took * DAY;
      resolution(at, 'confirmed', x.rating, null);
      log(S.SOLUTION, at, officer, 'Submitted for citizen verification');
      log(S.RESOLVED, at + 0.5 * DAY, citizen.name, 'Citizen confirmed the resolution');
    }
    return complaint;
  });

  complaints
    .filter((c) => c.status === S.SOLUTION)
    .forEach((c, i) => notifications.push({ id: `n${i + 1}`, userId: c.citizenId, complaintId: c.id, message: `${c.id}: resolution submitted. Please verify.`, at: c.resolutions[0].at, read: false }));

  return {
    version: 1,
    users,
    departments: structuredClone(departments),
    categories: structuredClone(categories),
    complaints,
    notifications,
    settings: { duplicateRadius: 100, unacceptedHours: 48 },
    nextSequence: rows.length + 1,
  };
}
