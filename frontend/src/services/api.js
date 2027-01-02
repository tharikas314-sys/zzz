// Every page reads and writes data through this file only.
// Phase 3 replaces each line with a call to the Express API; pages will not change.
import { server } from '../demo/server.js';
import { resetDb, subscribe } from '../demo/store.js';
import { auth } from './auth.js';

// Behave like a network call: asynchronous, and returns copies of the data.
const run = async (fn) => {
  await new Promise((resolve) => setTimeout(resolve, 80));
  const result = fn();
  return result === undefined ? result : structuredClone(result);
};
const asUser = (name) => (...args) => run(() => server[name](auth.currentUser(), ...args));
const open = (name) => (...args) => run(() => server[name](...args));

export const api = {
  publicStats: open('publicStats'),
  publicComplaints: open('publicComplaints'),
  categories: open('categories'),
  departments: open('departments'),
  listComplaints: asUser('listComplaints'),
  getComplaint: asUser('getComplaint'),
  nearbyComplaints: asUser('nearbyComplaints'),
  createComplaint: asUser('createComplaint'),
  support: asUser('support'),
  markUnderReview: asUser('markUnderReview'),
  assign: asUser('assign'),
  respond: asUser('respond'),
  progress: asUser('progress'),
  submitResolution: asUser('submitResolution'),
  verify: asUser('verify'),
  departmentStats: asUser('departmentStats'),
  adminStats: asUser('adminStats'),
  saveDepartment: asUser('saveDepartment'),
  listUsers: asUser('listUsers'),
  setUserActive: asUser('setUserActive'),
  createDepartmentUser: asUser('createDepartmentUser'),
  getSettings: asUser('getSettings'),
  saveSettings: asUser('saveSettings'),
  saveCategory: asUser('saveCategory'),
  duplicateData: asUser('duplicateData'),
  linkComplaints: asUser('linkComplaints'),
  unlinkComplaint: asUser('unlinkComplaint'),
  notifications: asUser('notifications'),
  markRead: asUser('markRead'),
  resetDemo: () => run(resetDb),
  subscribe,
};
