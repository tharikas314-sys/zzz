import { Bell, FilePlus2, Globe, Home, List, Map, User } from 'lucide-react';
import Shell from './Shell.jsx';

const links = [
  ['/citizen', 'Dashboard', Home],
  ['/citizen/report', 'Report an issue', FilePlus2],
  ['/citizen/complaints', 'My complaints', List],
  ['/citizen/map', 'Nearby issues', Map],
  ['/citizen/notifications', 'Notifications', Bell],
  ['/citizen/profile', 'Profile', User],
  ['/public', 'Public dashboard', Globe],
];

const bottom = [
  ['/citizen', 'Home', Home],
  ['/citizen/complaints', 'Mine', List],
  ['/citizen/report', 'Report', FilePlus2],
  ['/citizen/map', 'Map', Map],
  ['/citizen/notifications', 'Alerts', Bell],
];

export default function CitizenLayout() {
  return <Shell links={links} bottomLinks={bottom} />;
}
