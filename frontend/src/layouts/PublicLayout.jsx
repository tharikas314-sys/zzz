import { Globe, Home, LogIn, Map } from 'lucide-react';
import { HOME } from '../constants.js';
import { useAuth } from '../context/AuthContext.jsx';
import Shell from './Shell.jsx';

export default function PublicLayout() {
  const { user } = useAuth();
  const links = [
    ['/public', 'Public dashboard', Globe],
    ['/public/map', 'Public civic map', Map],
    user ? [HOME[user.role], 'My account', Home] : ['/login', 'Sign in', LogIn],
  ];
  return <Shell links={links} />;
}
