# MoWo MVP — Design Document

## 1. System Architecture

```
                            ┌─────────────────┐
                            │   CloudFront     │
                            │  (CDN / Edge)    │
                            └────────┬────────┘
                                     │
                    ┌────────────────┼────────────────┐
                    │                │                │
             /v1/* & /v1/ws    Static Assets    S3 Assets
                    │                │                │
            ┌───────▼───────┐  ┌────▼────┐    ┌─────▼─────┐
            │  ALB (L7 LB)  │  │   S3    │    │    S3     │
            │  WebSocket OK │  │  (Web)  │    │ (Assets)  │
            └───────┬───────┘  └─────────┘    └───────────┘
                    │
           ┌────────▼────────┐
           │  ECS Fargate    │
           │  ┌────────────┐ │
           │  │  Fastify   │ │
           │  │  + ws lib  │ │
           │  └──────┬─────┘ │
           │         │       │
           └─────────┼───────┘
                     │
          ┌──────────┼──────────┐
          │          │          │
    ┌─────▼─────┐ ┌─▼────┐ ┌──▼───┐
    │ PostgreSQL│ │Redis │ │  S3  │
    │  (RDS)   │ │(EC)  │ │      │
    └──────────┘ └──────┘ └──────┘
```

## 2. Data Model

### 2.1 Room Snapshot (JSONB Document)

```typescript
interface RoomSnapshotV1 {
  schemaVersion: 1;
  bounds: { width: 4000; height: 4000 };
  shapes: ShapeV1[];
  behaviors: BehaviorV1[];
  portals: PortalV1[];
  assetRefs: AssetRefV1[];
}

// Avatar stored separately in users table, NOT in room snapshot
interface AvatarV1 {
  strokes: { id: string; points: number[][]; style: { strokeColor: string; strokeWidth: number } }[];
  wiggleFrames: Record<string, number[][][]>; // keyed by stroke id, always 3 frames
  frameSize: { width: 64; height: 64 };       // fixed for all users
  backgroundColor?: string;
}
```

Design decision: Shapes, behaviors, and portals stored as JSONB snapshot in PostgreSQL, NOT as normalized relational tables. Rationale:
- No need for server-side per-object queries
- Atomic read/write of entire room state
- Simpler backup/restore
- Freehand point arrays would cause extreme write amplification if normalized

### 2.2 Separation of Concerns

```
Shape (geometry + visual) ─── independent ──── Behavior (trigger + action)
         │                                              │
    shapeId reference ◄────────────── behaviorId.shapeId
         │
    Portal (navigation link to another room)
```

Behaviors are NOT embedded in Shape props. This allows:
- Multiple behaviors per shape
- Independent schema evolution
- Cleaner validation

### 2.3 Database Schema

PostgreSQL 16 with extensions: pgcrypto, citext.

**Tables**: users, user_sessions, rooms, room_versions, assets, room_asset_links, room_portals

Key constraints:
- `users 1:1 rooms` — one user = one room (enforced by unique index on rooms.owner_user_id)
- `rooms 1:N room_versions` — immutable published snapshots
- Draft stored in `rooms.draft_snapshot_json` with optimistic locking via `draft_revision`

### 2.4 Version Strategy

- Draft: single mutable JSONB column, overwritten on each save with revision check
- Published: immutable `room_versions` rows, max 20 retained (oldest pruned)
- Conflict resolution: `baseRevision` check on PUT /draft, 409 with server snapshot on mismatch

## 3. Authentication & Authorization

- **Algorithm**: Argon2id (memoryCost=19456KB, timeCost=2, parallelism=1)
- **Session**: Server-side opaque session (NOT JWT), stored as SHA-256 hash in DB
- **Cookie**: `__Host-mowo_session`, HttpOnly, Secure, SameSite=Lax, Max-Age=30d
- **CSRF**: Double-submit cookie pattern, required for POST/PUT/PATCH/DELETE
- **Rate limits**: register 5/15min/IP, login 10/15min/IP (freeze 10min after 5 fails)

Authorization matrix:
| Resource | Anonymous | Visitor (logged in) | Owner |
|----------|-----------|-------------------|-------|
| Published public room | READ | READ + presence | FULL |
| Published private room | - | - | FULL |
| Draft | - | - | FULL |
| WebSocket | - | JOIN + cursor | JOIN + cursor |

## 4. Real-time System

WebSocket endpoint: `/v1/ws` (session cookie auth only)

### 4.1 Connection Lifecycle

1. HTTP Upgrade → validate session → `hello.ack`
2. Client sends `room.join` within 5s (else 4408 close)
3. Server adds to Redis channel, returns `room.joined` + `presence.snapshot`
4. Cursor updates: client 10Hz max → server 100ms batch broadcast
5. Heartbeat: server ping every 25s, 2 missed pongs → disconnect + cleanup
6. Room switch: new `room.join` → leave old room → join new room
7. Owner publishes: Redis broadcast `room.published` → visitors refetch snapshot

### 4.2 Limits

- Max 3 connections per user
- Max 10 cursor updates/sec/connection
- Max 20 room joins/min/connection
- Max incoming message: 4096 bytes
- Presence TTL: 60s in Redis

## 5. Frontend Architecture

### 5.1 Project Structure

```
apps/
├── web/                    (Vite + React + TS)
│   └── src/
│       ├── components/     (React UI components)
│       ├── engine/         (Canvas rendering engine)
│       │   ├── CanvasEngine.ts
│       │   ├── WiggleSystem.ts
│       │   ├── HitTester.ts
│       │   └── Camera.ts
│       ├── behaviors/      (Event bus + action runner)
│       ├── hooks/          (Gestures, resize, etc.)
│       ├── store/          (Zustand slices)
│       └── types/          (Shared domain types)
├── server/                 (Fastify + TS)
packages/
└── common/                 (Shared Zod schemas, types)
```

### 5.2 Canvas Engine — Hybrid Rendering Pipeline

```
┌─────────────────────────────────────────────────────┐
│                  Main Canvas (visible)               │
│                                                      │
│  1. Clear canvas                                     │
│  2. Apply camera transform (affine matrix)           │
│  3. Draw STATIC LAYER (OffscreenCanvas bitmap cache) │
│     - Non-wiggling shapes, locked shapes             │
│     - Invalidated only on shape change               │
│  4. Draw DYNAMIC LAYER (per-frame)                   │
│     - Wiggling shapes: cycle activeFrameIndex 0-2    │
│     - Only shapes in viewport (R-tree culling)       │
│  5. Draw UI LAYER                                    │
│     - Selection bounds, handles, cursors             │
│                                                      │
│  Hit testing: R-tree spatial index + isPointInPath() │
└─────────────────────────────────────────────────────┘
```

### 5.3 Wiggle Animation

- **Frame generation**: At draw time, for each stroke generate 3 variants
- **Offset pool**: `[-2, -1, -1, 0, 1, 1, 2]` (Gaussian-like distribution)
- **Playback**: `requestAnimationFrame` at 60Hz, increment `frameCounter`, every 5th frame update `activeFrameIndex = frameCounter % 3`
- **Optimization**: Only redraw dynamic layer; static objects cached as bitmap

### 5.4 State Management (Zustand)

| Store | Fields |
|-------|--------|
| RoomStore | shapes: Map, behaviors: Map, portals: Map, roomMeta |
| ViewportStore | zoom, offset, bounds |
| ToolStore | activeTool, strokeColor, strokeWidth, wiggleEnabled |
| SelectionStore | selectedIds, isDragging, transformHandle |
| AuthStore | user, isAuthenticated, sessionLoading |
| PresenceStore | visitors, cursors |

### 5.5 Behavior Editor UI

- Select shape → SidePanel shows bound behaviors
- Add behavior: select Trigger (onClick/onHover/onDrop/onPassword) → select Action type → configure params
- Visual indicator: shapes with behaviors show sparkle icon in edit mode
- Runtime: client-side `BehaviorEngine` listens to canvas events, matches triggers, executes actions
- Safety: max 5 recursive triggers per interaction, 200ms cooldown debounce

### 5.6 Portal Navigation

1. User clicks portal shape in visit mode
2. Zoom-in CSS transition on canvas overlay (300ms)
3. Fetch target room metadata + snapshot
4. Replace RoomStore state
5. Reset camera to (0,0) or target position
6. Fade-out overlay (200ms)
7. Fallback: if target room unavailable, show toast + stay in current room

## 6. Performance Budget

| Metric | Target |
|--------|--------|
| Interaction FPS | 60 |
| Wiggle animation FPS | 12 |
| Max wiggling objects | 1000 |
| Max static objects | 5000 |
| Heap memory limit | 128 MB |
| Portal transition | < 2s |
| Snapshot max size | 2 MB |
| Freehand max points/shape | 2000 |

## 7. API Endpoints Summary

| Method | Route | Auth | Purpose |
|--------|-------|------|---------|
| POST | /v1/auth/register | public | Register + create default room |
| POST | /v1/auth/login | public | Login |
| GET | /v1/auth/session | optional | Check session |
| POST | /v1/auth/logout | session | Logout |
| GET | /v1/rooms/by-handle/:handle | public* | Get room by user handle |
| GET | /v1/rooms/:roomId | varies | Get room (published/draft) |
| PATCH | /v1/rooms/:roomId/metadata | owner | Update room metadata |
| PUT | /v1/rooms/:roomId/draft | owner | Save draft (optimistic lock) |
| POST | /v1/rooms/:roomId/publish | owner | Publish draft → version |
| POST | /v1/assets/upload-requests | owner | Get presigned S3 upload URL |
| POST | /v1/assets/:assetId/complete | owner | Confirm upload complete |
| WS | /v1/ws | session | Real-time presence + events |
