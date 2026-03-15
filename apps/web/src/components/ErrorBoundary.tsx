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
  container: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', fontFamily: '"Patrick Hand", cursive, sans-serif' },
  title: { color: '#e44' },
  msg: { color: '#666', fontSize: 14 },
  actions: { display: 'flex', gap: 8 },
  btn: { padding: '8px 16px', background: '#4A90D9', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer' },
  btnSecondary: { padding: '8px 16px', background: '#eee', color: '#333', border: 'none', borderRadius: 8, cursor: 'pointer' },
  toast: { position: 'fixed', bottom: 16, left: '50%', transform: 'translateX(-50%)', background: '#e44', color: '#fff', padding: '8px 16px', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 8, zIndex: 300, fontFamily: '"Patrick Hand", cursive, sans-serif' },
  toastBtn: { background: 'rgba(255,255,255,0.2)', color: '#fff', border: 'none', borderRadius: 4, padding: '2px 8px', cursor: 'pointer' },
};
