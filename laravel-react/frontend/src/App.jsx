import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { Login, Register } from './pages/AuthPages.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Tugas from './pages/Tugas.jsx';
import TaskDetail from './pages/TaskDetail.jsx';
import Proyek from './pages/Proyek.jsx';
import ProyekDetail from './pages/ProyekDetail.jsx';
import Laporan from './pages/Laporan.jsx';
import Admin from './pages/Admin.jsx';

function Protected({ children, adminOnly = false }) {
  const { user, ready } = useAuth();
  if (!ready) return <p className="muted center">Memuat…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

function Routes_() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<Dashboard />} />
        <Route path="tugas" element={<Tugas />} />
        <Route path="tugas/:id" element={<TaskDetail />} />
        <Route path="proyek" element={<Proyek />} />
        <Route path="proyek/:id" element={<ProyekDetail />} />
        <Route path="laporan" element={<Laporan />} />
        <Route path="admin" element={<Protected adminOnly><Admin /></Protected>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <HashRouter>
          <Routes_ />
        </HashRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
