import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authStore } from '../store/authStore';
import { toast } from '../store/toastStore';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Card } from './ui/Card';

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
      toast.success('注册成功！');
      navigate('/avatar-editor', { replace: true });
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : 'Registration failed';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="paper-texture flex items-center justify-center min-h-screen p-4">
      <Card className="animate-paper-in">
        <h1 className="text-2xl font-bold text-center mb-2 font-display">Join MoWo</h1>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input 
            placeholder="handle (e.g. alice_42)" 
            value={handle} 
            onChange={(e) => setHandle(e.target.value.toLowerCase())} 
            disabled={loading}
          />
          <Input 
            placeholder="email" 
            type="email" 
            value={email} 
            onChange={(e) => setEmail(e.target.value)} 
            disabled={loading}
          />
          <Input 
            placeholder="password (10+ chars)" 
            type="password" 
            value={password} 
            onChange={(e) => setPassword(e.target.value)} 
            disabled={loading}
          />
          <Input 
            placeholder="display name" 
            value={displayName} 
            onChange={(e) => setDisplayName(e.target.value)} 
            disabled={loading}
          />
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Button type="submit" isLoading={loading} loadingText="Creating...">
            Register
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-[var(--text-secondary)]">
          Already have an account? <Link to="/login" className="text-[var(--blueprint)] font-medium hover:underline">Login</Link>
        </p>
      </Card>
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
      toast.success('登录成功！');
      navigate('/', { replace: true });
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : 'Login failed';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="paper-texture flex items-center justify-center min-h-screen p-4">
      <Card className="animate-paper-in">
        <h1 className="text-2xl font-bold text-center mb-2 font-display">Welcome Back</h1>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input 
            placeholder="handle" 
            value={handle} 
            onChange={(e) => setHandle(e.target.value.toLowerCase())} 
            disabled={loading}
          />
          <Input 
            placeholder="password" 
            type="password" 
            value={password} 
            onChange={(e) => setPassword(e.target.value)} 
            disabled={loading}
          />
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Button type="submit" isLoading={loading} loadingText="Logging in...">
            Login
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-[var(--text-secondary)]">
          No account? <Link to="/register" className="text-[var(--blueprint)] font-medium hover:underline">Register</Link>
        </p>
      </Card>
    </div>
  );
}
