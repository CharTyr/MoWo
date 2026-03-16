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
    <div className="paper-texture" style={styles.page}>
      <div className="sketchy-card animate-paper-in" style={styles.card}>
        <h1 style={styles.title}>Join MoWo</h1>
        <form onSubmit={handleSubmit} style={styles.form}>
          <input placeholder="handle (e.g. alice_42)" value={handle} onChange={(e) => setHandle(e.target.value.toLowerCase())} style={styles.input} className="sketchy-border" />
          <input placeholder="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} style={styles.input} className="sketchy-border" />
          <input placeholder="password (10+ chars)" type="password" value={password} onChange={(e) => setPassword(e.target.value)} style={styles.input} className="sketchy-border" />
          <input placeholder="display name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} style={styles.input} className="sketchy-border" />
          {error && <p style={styles.error}>{error}</p>}
          <button type="submit" disabled={loading} style={styles.btn} className="sketchy-border">{loading ? 'Creating...' : 'Register'}</button>
        </form>
        <p style={styles.link}>Already have an account? <a href="/login" style={{color: 'var(--blueprint)'}}>Login</a></p>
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
    <div className="paper-texture" style={styles.page}>
      <div className="sketchy-card animate-paper-in" style={styles.card}>
        <h1 style={styles.title}>Welcome Back</h1>
        <form onSubmit={handleSubmit} style={styles.form}>
          <input placeholder="handle" value={handle} onChange={(e) => setHandle(e.target.value.toLowerCase())} style={styles.input} className="sketchy-border" />
          <input placeholder="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} style={styles.input} className="sketchy-border" />
          {error && <p style={styles.error}>{error}</p>}
          <button type="submit" disabled={loading} style={styles.btn} className="sketchy-border">{loading ? 'Logging in...' : 'Login'}</button>
        </form>
        <p style={styles.link}>No account? <a href="/register" style={{color: 'var(--blueprint)'}}>Register</a></p>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: { display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' },
  card: { width: 360, padding: 'var(--space-8)' },
  title: { textAlign: 'center', margin: '0 0 var(--space-6)', fontSize: 'var(--text-2xl)', fontFamily: 'var(--font-display)', color: 'var(--text-primary)', fontWeight: 800 },
  form: { display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' },
  input: { padding: 'var(--space-3) var(--space-4)', border: 'none', background: 'transparent', fontSize: 'var(--text-base)', fontFamily: 'var(--font-ui)', color: 'var(--text-primary)' },
  btn: { padding: 'var(--space-3)', background: 'var(--btn-fill)', color: 'var(--surface-secondary)', border: 'none', cursor: 'pointer', fontSize: 'var(--text-base)', fontFamily: 'var(--font-ui)', fontWeight: 600, borderRadius: 'var(--radius-md)', transition: 'background var(--dur-fast) var(--ease-out)' },
  error: { color: 'var(--error)', fontSize: 'var(--text-sm)', fontFamily: 'var(--font-ui)', margin: 0 },
  link: { textAlign: 'center', fontSize: 'var(--text-sm)', fontFamily: 'var(--font-ui)', color: 'var(--text-secondary)', marginTop: 'var(--space-4)' },
};
