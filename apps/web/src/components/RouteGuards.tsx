import { useSyncExternalStore, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { authStore, isAvatarEmpty } from '../store/authStore';

function useAuth() {
  return useSyncExternalStore(authStore.subscribe, () => authStore.getState());
}

/** Requires authentication. Redirects to /login if not. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated, sessionLoading } = useAuth();
  if (sessionLoading) return <LoadingSpinner />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

/** Redirects authenticated users away from auth pages */
export function RedirectIfAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated, sessionLoading } = useAuth();
  if (sessionLoading) return <LoadingSpinner />;
  if (isAuthenticated) return <Navigate to="/" replace />;
  return <>{children}</>;
}

/** Requires avatar to be drawn. Redirects to editor if empty. */
export function RequireAvatar({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, sessionLoading } = useAuth();
  if (sessionLoading) return <LoadingSpinner />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (isAvatarEmpty(user)) return <Navigate to="/avatar-editor" replace />;
  return <>{children}</>;
}

function LoadingSpinner() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', fontFamily: '"Patrick Hand", cursive, sans-serif' }}>
      <p>Loading...</p>
    </div>
  );
}
