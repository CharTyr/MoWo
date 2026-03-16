import { useEffect, useState, startTransition } from 'react';
import { Link } from 'react-router-dom';
import { fetchRoomByHandle } from '../lib/api';
import { useVanillaStore } from '../lib/useVanillaStore';
import { authStore } from '../store/authStore';

interface RoomLookupState {
  roomId: string | null;
  loading: boolean;
  error: string;
}

export function HomePage() {
  const user = useVanillaStore(authStore, (state) => state.user);
  const cachedRoomId = useVanillaStore(authStore, (state) => state.roomId);
  const [roomState, setRoomState] = useState<RoomLookupState>({
    roomId: cachedRoomId,
    loading: !cachedRoomId,
    error: '',
  });

  useEffect(() => {
    if (!user?.handle || cachedRoomId) return;

    let cancelled = false;

    (async () => {
      try {
        const data = await fetchRoomByHandle(user.handle);
        if (cancelled) return;

        startTransition(() => {
          setRoomState({
            roomId: (data.room.id as string) ?? null,
            loading: false,
            error: '',
          });
        });
      } catch (error) {
        if (cancelled) return;
        startTransition(() => {
          setRoomState({
            roomId: null,
            loading: false,
            error: error instanceof Error ? error.message : 'Failed to resolve room',
          });
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [cachedRoomId, user?.handle]);

  return (
    <main style={styles.page} className="paper-texture">
      <div style={styles.heroGlow} />
      <div style={styles.blueprintVeil} />
      <BlueprintSquid />

      <header style={styles.nav}>
        <span style={styles.pill}>@{user?.handle ?? 'mowo'}</span>
        <span style={styles.pill}>Workshop Manual</span>
        <span style={styles.pill}>v2.0</span>
      </header>

      <section style={styles.hero}>
        <div style={styles.heroCopy}>
          <p style={styles.kicker}>[FIG-001] Creator Landing</p>
          <h1 style={styles.title}>MoWo</h1>
          <p style={styles.tagline}>翻开一本活着的创意手册</p>
          <p style={styles.description}>
            把房间当作工坊，把图形当作零件，把行为和传送门当作装配说明。
            这里不是又一个白板，而是一张会呼吸的蓝图。
          </p>

          <div style={styles.actions}>
            {roomState.roomId ? (
              <Link to={`/room/${roomState.roomId}`} style={styles.primaryAction}>
                进入工坊
              </Link>
            ) : (
              <button style={styles.primaryActionDisabled} disabled>
                {roomState.loading ? '定位房间中…' : '房间未就绪'}
              </button>
            )}
            <Link to={`/u/${user?.handle ?? ''}`} style={styles.secondaryAction}>
              公开房间
            </Link>
            <Link to="/avatar-edit" style={styles.ghostAction}>
              重画头像
            </Link>
          </div>

          {roomState.error ? <p style={styles.error}>{roomState.error}</p> : null}
        </div>

        <div style={styles.heroPanel} className="sketchy-card">
          <div style={styles.figHeader}>
            <span style={styles.figLabel}>[FIG-002]</span>
            <span style={styles.figLine} />
            <span style={styles.figTitle}>Workshop Brief</span>
          </div>

          <div style={styles.stats}>
            <StatItem label="身份" value={user?.displayName ?? 'Unknown'} />
            <StatItem label="Handle" value={`@${user?.handle ?? 'unknown'}`} />
            <StatItem
              label="入口"
              value={roomState.roomId ? `/room/${roomState.roomId}` : 'resolving'}
            />
          </div>

          <div style={styles.notes}>
            <div style={styles.noteCard}>
              <span style={styles.noteIndex}>01</span>
              <p style={styles.noteText}>先进入工坊，开始在蓝图网格上画出第一个部件。</p>
            </div>
            <div style={styles.noteCard}>
              <span style={styles.noteIndex}>02</span>
              <p style={styles.noteText}>为选中的图形添加行为，让画面具备点击、悬停与跳转能力。</p>
            </div>
            <div style={styles.noteCard}>
              <span style={styles.noteIndex}>03</span>
              <p style={styles.noteText}>发布后把 `/u/handle` 分享出去，让访客进入你的房间。</p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

function StatItem({ label, value }: { label: string; value: string }) {
  return (
    <div style={styles.statRow}>
      <span style={styles.statLabel}>{label}</span>
      <span style={styles.statValue}>{value}</span>
    </div>
  );
}

function BlueprintSquid() {
  return (
    <div style={styles.squid}>
      <svg viewBox="0 0 420 720" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="#2563EB">
        <path d="M128,95 C85,45 65,85 108,155" strokeWidth="1.8" />
        <path d="M292,95 C335,45 355,85 312,155" strokeWidth="1.8" />
        <path d="M210,28 C295,28 330,105 330,195 C330,300 312,360 295,390 C272,420 248,430 210,430 C172,430 148,420 125,390 C108,360 90,300 90,195 C90,105 125,28 210,28Z" strokeWidth="1.8" />
        <path d="M210,60 L210,410" strokeWidth="0.8" strokeDasharray="6,6" opacity="0.35" />
        <path d="M120,180 C155,170 265,170 300,180" strokeWidth="0.6" strokeDasharray="4,4" opacity="0.3" />
        <path d="M110,260 C155,250 265,250 310,260" strokeWidth="0.6" strokeDasharray="4,4" opacity="0.3" />
        <path d="M118,340 C160,330 260,330 302,340" strokeWidth="0.6" strokeDasharray="4,4" opacity="0.3" />
        <ellipse cx="162" cy="235" rx="28" ry="30" strokeWidth="1.8" />
        <ellipse cx="258" cy="235" rx="28" ry="30" strokeWidth="1.8" />
        <circle cx="166" cy="233" r="11" fill="#2563EB" fillOpacity="0.12" strokeWidth="1" />
        <circle cx="262" cy="233" r="11" fill="#2563EB" fillOpacity="0.12" strokeWidth="1" />
        <path d="M145,430 C122,485 108,550 105,610 C103,645 100,675 96,710" strokeWidth="1.6" />
        <path d="M165,435 C150,498 140,560 138,625 C136,660 135,690 134,720" strokeWidth="1.5" />
        <path d="M185,438 C178,505 174,570 172,635 C171,670 171,700 170,720" strokeWidth="1.4" />
        <path d="M210,440 C210,510 210,575 210,640 C210,675 210,700 210,720" strokeWidth="1.3" />
        <path d="M235,438 C242,505 246,570 248,635 C249,670 249,700 250,720" strokeWidth="1.4" />
        <path d="M255,435 C270,498 280,560 282,625 C284,660 285,690 286,720" strokeWidth="1.5" />
        <path d="M275,430 C298,485 312,550 315,610 C317,645 320,675 324,710" strokeWidth="1.6" />
        <path d="M130,428 C95,470 58,540 42,610 C30,660 24,695 20,720" strokeWidth="1.8" strokeDasharray="8,4" />
        <path d="M290,428 C325,470 362,540 378,610 C390,660 396,695 400,720" strokeWidth="1.8" strokeDasharray="8,4" />
      </svg>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    position: 'relative',
    minHeight: '100vh',
    overflow: 'hidden',
    padding: 'var(--space-6)',
    background:
      'radial-gradient(circle at top right, rgba(37, 99, 235, 0.12), transparent 32%), var(--surface-primary)',
  },
  heroGlow: {
    position: 'absolute',
    inset: '8% auto auto 58%',
    width: 420,
    height: 420,
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(37,99,235,0.12), transparent 68%)',
    filter: 'blur(24px)',
    pointerEvents: 'none',
  },
  blueprintVeil: {
    position: 'absolute',
    inset: 0,
    backgroundImage:
      'linear-gradient(var(--blueprint-line) 1px, transparent 1px), linear-gradient(90deg, var(--blueprint-line) 1px, transparent 1px)',
    backgroundSize: '120px 120px',
    maskImage: 'linear-gradient(to bottom, rgba(0,0,0,0.14), transparent 70%)',
    pointerEvents: 'none',
  },
  nav: {
    position: 'relative',
    zIndex: 2,
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 'var(--space-3)',
  },
  pill: {
    padding: '6px 12px',
    borderRadius: 'var(--radius-full)',
    border: '1px solid var(--blueprint-line)',
    background: 'rgba(255,255,255,0.72)',
    color: 'var(--blueprint)',
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--text-xs)',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    boxShadow: 'var(--shadow-blueprint)',
  },
  hero: {
    position: 'relative',
    zIndex: 2,
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1.25fr) minmax(320px, 480px)',
    gap: 'var(--space-8)',
    alignItems: 'start',
    minHeight: 'calc(100vh - 96px)',
    paddingTop: '6vh',
  },
  heroCopy: {
    maxWidth: 720,
    paddingTop: '4vh',
  },
  kicker: {
    marginBottom: 'var(--space-3)',
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--text-xs)',
    letterSpacing: '0.14em',
    textTransform: 'uppercase',
    color: 'var(--blueprint)',
  },
  title: {
    fontSize: 'clamp(7rem, 40vw, 22rem)',
    lineHeight: 0.86,
    letterSpacing: '-0.06em',
    fontWeight: 900,
    margin: 0,
  },
  tagline: {
    marginTop: 'var(--space-3)',
    fontSize: 'var(--text-xl)',
    color: 'var(--text-secondary)',
    fontFamily: 'var(--font-body)',
  },
  description: {
    marginTop: 'var(--space-6)',
    maxWidth: 540,
    fontSize: '1.08rem',
    color: 'var(--text-secondary)',
    lineHeight: 1.8,
  },
  actions: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 'var(--space-3)',
    marginTop: 'var(--space-8)',
  },
  primaryAction: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 180,
    padding: '14px 22px',
    borderRadius: 'var(--radius-full)',
    background: 'var(--btn-fill)',
    color: 'var(--text-inverse)',
    fontFamily: 'var(--font-ui)',
    fontWeight: 700,
    textDecoration: 'none',
    boxShadow: 'var(--shadow-card)',
  },
  primaryActionDisabled: {
    minWidth: 180,
    padding: '14px 22px',
    borderRadius: 'var(--radius-full)',
    background: 'var(--surface-deep)',
    color: 'var(--text-tertiary)',
    border: 'none',
    fontFamily: 'var(--font-ui)',
    fontWeight: 700,
  },
  secondaryAction: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 160,
    padding: '14px 20px',
    borderRadius: 'var(--radius-full)',
    background: 'var(--blueprint-tint)',
    color: 'var(--blueprint)',
    border: '1px solid var(--blueprint-line)',
    fontFamily: 'var(--font-ui)',
    fontWeight: 700,
    textDecoration: 'none',
  },
  ghostAction: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 140,
    padding: '14px 20px',
    borderRadius: 'var(--radius-full)',
    color: 'var(--text-primary)',
    border: '1px solid var(--surface-deep)',
    background: 'rgba(255,255,255,0.65)',
    fontFamily: 'var(--font-ui)',
    fontWeight: 600,
    textDecoration: 'none',
  },
  error: {
    marginTop: 'var(--space-4)',
    color: 'var(--error)',
    fontFamily: 'var(--font-ui)',
    fontSize: 'var(--text-sm)',
  },
  heroPanel: {
    position: 'relative',
    overflow: 'hidden',
    padding: 'var(--space-6)',
    marginTop: '14vh',
    background:
      'linear-gradient(180deg, rgba(255,255,255,0.92), rgba(250,248,244,0.95))',
    border: '1px solid var(--blueprint-line)',
    boxShadow: 'var(--shadow-blueprint)',
  },
  figHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-2)',
    marginBottom: 'var(--space-5)',
  },
  figLabel: {
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--text-xs)',
    color: 'var(--blueprint)',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
  figLine: {
    flex: 1,
    height: 1,
    background: 'var(--blueprint-line-strong)',
  },
  figTitle: {
    fontFamily: 'var(--font-ui)',
    fontSize: 'var(--text-sm)',
    fontWeight: 700,
    color: 'var(--text-secondary)',
  },
  stats: {
    display: 'grid',
    gap: 'var(--space-3)',
  },
  statRow: {
    display: 'grid',
    gridTemplateColumns: '84px 1fr',
    gap: 'var(--space-3)',
    alignItems: 'center',
  },
  statLabel: {
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--text-xs)',
    color: 'var(--blueprint)',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
  },
  statValue: {
    color: 'var(--text-primary)',
    fontFamily: 'var(--font-ui)',
    fontWeight: 600,
    wordBreak: 'break-all',
  },
  notes: {
    display: 'grid',
    gap: 'var(--space-3)',
    marginTop: 'var(--space-6)',
  },
  noteCard: {
    display: 'grid',
    gridTemplateColumns: '32px 1fr',
    gap: 'var(--space-3)',
    padding: 'var(--space-3)',
    borderRadius: 'var(--radius-lg)',
    border: '1px dashed var(--blueprint-line-strong)',
    background: 'rgba(255,255,255,0.65)',
  },
  noteIndex: {
    display: 'inline-flex',
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '50%',
    background: 'var(--blueprint-tint)',
    color: 'var(--blueprint)',
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--text-xs)',
    fontWeight: 700,
  },
  noteText: {
    color: 'var(--text-secondary)',
    lineHeight: 1.7,
  },
  squid: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 'min(46vw, 520px)',
    transform: 'translate(-4%, -46%)',
    opacity: 0.06,
    pointerEvents: 'none',
  },
};
