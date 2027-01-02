import { lazy } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { HOME } from './constants.js';
import { useAuth } from './context/AuthContext.jsx';
import AdminLayout from './layouts/AdminLayout.jsx';
import AuthLayout from './layouts/AuthLayout.jsx';
import CitizenLayout from './layouts/CitizenLayout.jsx';
import DepartmentLayout from './layouts/DepartmentLayout.jsx';
import PublicLayout from './layouts/PublicLayout.jsx';

const Login = lazy(() => import('./pages/auth/Login.jsx'));
const Register = lazy(() => import('./pages/auth/Register.jsx'));

const CitizenDashboard = lazy(() => import('./pages/citizen/Dashboard.jsx'));
const ReportIssue = lazy(() => import('./pages/citizen/ReportIssue.jsx'));
const MyComplaints = lazy(() => import('./pages/citizen/MyComplaints.jsx'));
const CitizenComplaint = lazy(() => import('./pages/citizen/ComplaintDetails.jsx'));
const NearbyMap = lazy(() => import('./pages/citizen/NearbyMap.jsx'));
const Notifications = lazy(() => import('./pages/citizen/Notifications.jsx'));
const Profile = lazy(() => import('./pages/citizen/Profile.jsx'));

const DepartmentDashboard = lazy(() => import('./pages/department/Dashboard.jsx'));
const DepartmentComplaints = lazy(() => import('./pages/department/Complaints.jsx'));
const DepartmentComplaint = lazy(() => import('./pages/department/ComplaintDetails.jsx'));
const DepartmentPerformance = lazy(() => import('./pages/department/Performance.jsx'));

const AdminOverview = lazy(() => import('./pages/admin/Overview.jsx'));
const ManageComplaints = lazy(() => import('./pages/admin/ManageComplaints.jsx'));
const AdminComplaint = lazy(() => import('./pages/admin/ComplaintDetails.jsx'));
const ManageDepartments = lazy(() => import('./pages/admin/ManageDepartments.jsx'));
const ManageUsers = lazy(() => import('./pages/admin/ManageUsers.jsx'));
const DuplicateGroups = lazy(() => import('./pages/admin/DuplicateGroups.jsx'));
const Settings = lazy(() => import('./pages/admin/Settings.jsx'));

const PublicDashboard = lazy(() => import('./pages/public/PublicDashboard.jsx'));
const PublicMap = lazy(() => import('./pages/public/PublicMap.jsx'));

function Start() {
  const { user } = useAuth();
  return <Navigate to={user ? HOME[user.role] : '/public'} replace />;
}

function NotFound() {
  return (
    <main className="p-8">
      <h1 className="mb-4">Page not found</h1>
      <Link to="/" className="btn">Go to home</Link>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Start />} />

      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      <Route element={<ProtectedRoute role="citizen" />}>
        <Route element={<CitizenLayout />}>
          <Route path="/citizen" element={<CitizenDashboard />} />
          <Route path="/citizen/report" element={<ReportIssue />} />
          <Route path="/citizen/complaints" element={<MyComplaints />} />
          <Route path="/citizen/complaints/:id" element={<CitizenComplaint />} />
          <Route path="/citizen/map" element={<NearbyMap />} />
          <Route path="/citizen/notifications" element={<Notifications />} />
          <Route path="/citizen/profile" element={<Profile />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="department" />}>
        <Route element={<DepartmentLayout />}>
          <Route path="/department" element={<DepartmentDashboard />} />
          <Route path="/department/complaints" element={<DepartmentComplaints />} />
          <Route path="/department/complaints/:id" element={<DepartmentComplaint />} />
          <Route path="/department/performance" element={<DepartmentPerformance />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute role="admin" />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<AdminOverview />} />
          <Route path="/admin/complaints" element={<ManageComplaints />} />
          <Route path="/admin/complaints/:id" element={<AdminComplaint />} />
          <Route path="/admin/departments" element={<ManageDepartments />} />
          <Route path="/admin/users" element={<ManageUsers />} />
          <Route path="/admin/duplicates" element={<DuplicateGroups />} />
          <Route path="/admin/settings" element={<Settings />} />
        </Route>
      </Route>

      <Route element={<PublicLayout />}>
        <Route path="/public" element={<PublicDashboard />} />
        <Route path="/public/map" element={<PublicMap />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
