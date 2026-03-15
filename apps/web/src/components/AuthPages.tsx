import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authStore } from '../store/authStore';

const HANDLE_REGEX = /^[a-z0-9_]{3,24}$/;

export function RegisterPage() {
  const navigate = useNavigate();
  const [handle, setHandle] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const validate = (): string | null => {
    if (!HANDLE_REGEX.test(handle)) return 'Handle: 3-24 lowercase letters, numbers, or underscore';
    if (!email.includes('@') || email.length > 254) return 'Invalid email';
    if (password.length < 10 || password.length > 128) return 'Password: 10-128 characters';
    if (displayName.length < 1 || displayName.length > 40) return 'Display name: 1-40 characters';
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validate();
    if (err) { setError(err); return; }

    setLoading(true);
    setError('');
    try {
      await authStore.getState().register({ handle, email, password, displayName });
      navigate('/avatar-editor', { replace: true });
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h1 style={styles.title}>Join MoWo</h1>
        <form onSubmit={handleSubmit} style={styles.form}>
          <input placeholder="handle (e.g. alice_42)" value={handle} onChange={(e) => setHandle(e.target.value.toLowerCase())} style={styles.input} />
          <input placeholder="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={styles.input} />
          <input placeholder="password (10+ chars)" type="password" value={password} onChange={(e) => setPassword(e.target.value)} style={styles.input} />
          <input placeholder="display name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} style={styles.input} />
          {error && <p style={styles.error}>{error}</p>}
          <button type="submit" disabled={loading} style={styles.btn}>{loading ? 'Creating...' : 'Register'}</button>
        </form>
        <p style={styles.link}>Already have an account? <a href="/login">Login</a></p>
      </div>
    </div>
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const [handle, setHandle] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handle || !password) { setError('Handle and password required'); return; }

    setLoading(true);
    setError('');
    try {
      await authStore.getState().login(handle, password);
      navigate('/', { replace: true });
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        <h1 style={styles.title}>Welcome Back</h1>
        <form onSubmit={handleSubmit} style={styles.form}>
          <input placeholder="handle" value={handle} onChange={(e) => setHandle(e.target.value.toLowerCase())} style={styles.input} />
          <input placeholder="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} style={styles.input} />
          {error && <p style={styles.error}>{error}</p>}
          <button type="submit" disabled={loading} style={styles.btn}>{loading ? 'Logging in...' : 'Login'}</button>
        </form>
        <p style={styles.link}>No account? <a href="/register">Register</a></p>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: { display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: '#f5f5f5', fontFamily: '"Patrick Hand", cursive, sans-serif' },
  card: { background: '#fff', padding: 32, borderRadius: 16, boxShadow: '0 4px 24px rgba(0,0,0,0.08)', width: 340 },
  title: { textAlign: 'center', margin: '0 0 20px', fontSize: 24 },
  form: { display: 'flex', flexDirection: 'column', gap: 10 },
  input: { padding: '8px 12px', borderRadius: 8, border: '1px solid #ddd', fontSize: 14, fontFamily: 'inherit' },
  btn: { padding: '10px', background: '#4A90D9', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 16, fontFamily: 'inherit' },
  error: { color: '#e44', fontSize: 13, margin: 0 },
  link: { textAlign: 'center', fontSize: 13, color: '#666', marginTop: 12 },
};
