import { BarChart3, Globe, Home, List } from 'lucide-react';
import Shell from './Shell.jsx';

const links = [
  ['/department', 'Dashboard', Home],
  ['/department/complaints', 'Complaints', List],
  ['/department/performance', 'Performance', BarChart3],
  ['/public', 'Public dashboard', Globe],
];

export default function DepartmentLayout() {
  return <Shell links={links} />;
}
