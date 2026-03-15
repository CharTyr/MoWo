import { useSyncExternalStore } from 'react';
import { presenceStore, type VisitorPresence } from '../store/presenceStore';

function usePresence<T>(selector: (s: ReturnType<typeof presenceStore.getState>) => T): T {
  return useSyncExternalStore(presenceStore.subscribe, () => selector(presenceStore.getState()));
}

/** Presence bar showing visitor avatars (32×32) and count */
export function PresenceBar() {
  const visitors = usePresence((s) => s.visitors);

  if (visitors.length === 0) return null;

  return (
    <div className="sketchy-card animate-wiggle-subtle" style={styles.bar}>
      {visitors.map((v) => (
        <VisitorBadge key={v.userId} visitor={v} />
      ))}
      <span style={styles.count}>{visitors.length}</span>
    </div>
  );
}

function VisitorBadge({ visitor }: { visitor: VisitorPresence }) {
  return (
    <div style={styles.badge} title={`${visitor.displayName} (@${visitor.handle})`} className="animate-wiggle-subtle">
      {visitor.avatarPngUrl ? (
        <img src={visitor.avatarPngUrl} width={32} height={32} style={styles.avatar} alt={visitor.handle} className="sketchy-border" />
      ) : (
        <div style={styles.placeholder} className="sketchy-border">
          {visitor.handle[0]?.toUpperCase() ?? '?'}
        </div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  bar: {
    position: 'fixed',
    top: 20,
    right: 20,
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-2)',
    padding: 'var(--space-2) var(--space-4)',
    zIndex: 'var(--z-topbar)',
  },
  badge: { position: 'relative' },
  avatar: { borderRadius: '50%', display: 'block', border: '1.5px solid var(--ink)' },
  placeholder: {
    width: 32,
    height: 32,
    borderRadius: '50%',
    background: 'var(--ink-soft)',
    color: 'var(--paper)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 'var(--text-sm)',
    fontFamily: 'var(--font-body)',
  },
  count: {
    fontSize: 'var(--text-xs)',
    color: 'var(--ink-soft)',
    marginLeft: 'var(--space-1)',
    fontFamily: 'var(--font-ui)',
    fontWeight: 'bold',
  },
};
