import { Building2, Copy, Globe, Home, List, Settings, Users } from 'lucide-react';
import Shell from './Shell.jsx';

const links = [
  ['/admin', 'Overview', Home],
  ['/admin/complaints', 'Complaints', List],
  ['/admin/departments', 'Departments', Building2],
  ['/admin/users', 'Users', Users],
  ['/admin/duplicates', 'Duplicate groups', Copy],
  ['/admin/settings', 'Settings', Settings],
  ['/public', 'Public dashboard', Globe],
];

export default function AdminLayout() {
  return <Shell links={links} />;
}
