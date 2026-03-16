import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback: (error: Error, reset: () => void) => ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  reset = () => this.setState({ error: null });

  render() {
    if (this.state.error) {
      return this.props.fallback(this.state.error, this.reset);
    }
    return this.props.children;
  }
}

/** Canvas error boundary: "Undo or Clear" recovery */
export function CanvasErrorFallback({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div style={styles.container}>
      <h2 style={styles.title}>Canvas Error</h2>
      <p style={styles.msg}>{error.message}</p>
      <div style={styles.actions}>
        <button onClick={reset} style={styles.btn}>Undo & Retry</button>
        <button onClick={() => { window.location.reload(); }} style={styles.btnSecondary}>Clear & Reload</button>
      </div>
    </div>
  );
}

/** UI Chrome error boundary: toast-style, keeps canvas alive */
export function UIErrorFallback({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div style={styles.toast}>
      <span>{error.message}</span>
      <button onClick={reset} style={styles.toastBtn}>Dismiss</button>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', fontFamily: '"DM Sans", system-ui, sans-serif' },
  title: { color: 'var(--error)' },
  msg: { color: 'var(--text-secondary)', fontSize: 'var(--text-sm)' },
  actions: { display: 'flex', gap: 'var(--space-2)' },
  btn: { padding: 'var(--space-2) var(--space-4)', background: 'var(--btn-fill)', color: 'var(--surface-secondary)', border: 'none', borderRadius: 'var(--radius-md)', cursor: 'pointer', fontFamily: '"DM Sans", system-ui, sans-serif' },
  btnSecondary: { padding: 'var(--space-2) var(--space-4)', background: 'var(--surface-deep)', color: 'var(--text-primary)', border: 'none', borderRadius: 'var(--radius-md)', cursor: 'pointer' },
  toast: { position: 'fixed', bottom: 'var(--space-4)', left: '50%', transform: 'translateX(-50%)', background: 'var(--error)', color: '#fff', padding: 'var(--space-2) var(--space-4)', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', gap: 'var(--space-2)', zIndex: 'var(--z-toast)', fontFamily: '"DM Sans", system-ui, sans-serif' },
  toastBtn: { background: 'rgba(255,255,255,0.2)', color: '#fff', border: 'none', borderRadius: 'var(--radius-sm)', padding: '2px var(--space-2)', cursor: 'pointer' },
};
