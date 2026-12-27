import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { errorText } from '../hooks.js';
import logoParamadina from '../assets/logo-paramadina.png';

export function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(form.email, form.password);
      navigate('/');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <form className="card auth-card stack" onSubmit={submit} noValidate>
        <img src={logoParamadina} alt="Universitas Paramadina" className="auth-logo-img" />
        <div className="center">
          <h1>Masuk ke KontribusiKu</h1>
          <p className="muted small" style={{ margin: '4px 0 0' }}>Workspace kolaborasi &amp; kontribusi tim.</p>
        </div>
        <label className="field">
          <span>Email</span>
          <input type="email" autoComplete="username" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </label>
        <label className="field">
          <span>Password</span>
          <input type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary block" disabled={busy}>Masuk</button>
        <p className="muted small center" style={{ margin: 0 }}>Belum punya akun? <Link to="/register">Daftar</Link></p>
      </form>
    </div>
  );
}

export function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', password_confirmation: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) return setError('Password minimal 8 karakter.');
    setBusy(true);
    try {
      await register(form);
      navigate('/');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <form className="card auth-card stack" onSubmit={submit} noValidate>
        <img src={logoParamadina} alt="Universitas Paramadina" className="auth-logo-img" />
        <div className="center">
          <h1>Buat akun</h1>
          <p className="muted small" style={{ margin: '4px 0 0' }}>Mulai kelola proyek timmu dengan rapi.</p>
        </div>
        <label className="field"><span>Nama</span><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="field"><span>Email</span><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
        <label className="field"><span>Password</span><input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
        <label className="field"><span>Ulangi password</span><input type="password" value={form.password_confirmation} onChange={(e) => setForm({ ...form, password_confirmation: e.target.value })} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary block" disabled={busy}>Daftar</button>
        <p className="muted small center" style={{ margin: 0 }}>Sudah punya akun? <Link to="/login">Masuk</Link></p>
      </form>
    </div>
  );
}
