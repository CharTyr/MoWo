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
    <div style={styles.bar}>
      {visitors.map((v) => (
        <VisitorBadge key={v.userId} visitor={v} />
      ))}
      <span style={styles.count}>{visitors.length}</span>
    </div>
  );
}

function VisitorBadge({ visitor }: { visitor: VisitorPresence }) {
  return (
    <div style={styles.badge} title={`${visitor.displayName} (@${visitor.handle})`}>
      {visitor.avatarPngUrl ? (
        <img src={visitor.avatarPngUrl} width={32} height={32} style={styles.avatar} alt={visitor.handle} />
      ) : (
        <div style={styles.placeholder}>
          {visitor.handle[0]?.toUpperCase() ?? '?'}
        </div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  bar: {
    position: 'fixed',
    top: 60,
    right: 12,
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: '4px 8px',
    background: '#fff',
    borderRadius: 20,
    boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
    zIndex: 80,
  },
  badge: { position: 'relative' },
  avatar: { borderRadius: '50%', display: 'block' },
  placeholder: {
    width: 32,
    height: 32,
    borderRadius: '50%',
    background: '#6B7280',
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 14,
    fontFamily: '"Patrick Hand", cursive, sans-serif',
  },
  count: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
    fontFamily: '"Patrick Hand", cursive, sans-serif',
  },
};
