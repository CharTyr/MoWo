# MoWo MVP — Implementation Tasks

> Phase ordering follows dependency resolution (Codex analysis 2026-03-15).
> Backend phases reordered to ensure S3 → Avatar bitmap, Redis → Publish/Presence.

---

## Phase 1: Project Scaffolding

- [x] 1.1 Initialize monorepo with pnpm workspaces: `apps/web`, `apps/server`, `packages/common`
- [x] 1.2 Configure Vite + React + TypeScript for `apps/web` with path aliases
- [x] 1.3 Configure Fastify + TypeScript for `apps/server` with nodemon dev setup
- [x] 1.4 Set up `packages/common` with shared Zod schemas and TypeScript types (RoomSnapshotV1, ShapeV1, BehaviorV1, PortalV1, AssetRefV1, AvatarV1)
- [x] 1.5 Configure ESLint + Prettier for monorepo with consistent rules
- [x] 1.6 Set up Docker Compose for local dev: PostgreSQL 16 + Redis 7
- [x] 1.7 Configure Drizzle ORM with PostgreSQL connection and initial migration (users, user_sessions, rooms, room_versions, assets, room_asset_links, room_portals tables)

## Phase 2: Authentication Backend

- [x] 2.1 Implement POST /v1/auth/register: Argon2id hashing (memoryCost=19456KB, timeCost=2, parallelism=1), atomic user+room+session creation, initialize avatar_json with empty strokes
- [x] 2.2 Implement Argon2 concurrency semaphore: max 4 concurrent hash operations per instance, queue or 503 beyond limit
- [x] 2.3 Implement POST /v1/auth/login: credential verification, session creation, rate limiting (10/15min per IP+handle combo, freeze 10min after 5 consecutive fails per handle, success clears counter)
- [x] 2.4 Implement GET /v1/auth/session: session validation from `__Host-mowo_session` cookie (HttpOnly, Secure, SameSite=Lax, Max-Age=30d)
- [x] 2.5 Implement POST /v1/auth/logout: session revocation, cookie clearing
- [x] 2.6 Implement CSRF middleware: double-submit cookie `__Host-mowo_csrf` (32 random bytes, base64url), X-CSRF-Token header validation for POST/PUT/PATCH/DELETE, token bound to session ID, rotated on login
- [x] 2.7 Implement session middleware: cookie parsing, SHA-256 lookup, sliding renewal (24h threshold), max 3 concurrent sessions (evict oldest on new login)
- [x] 2.8 Write auth integration tests: register atomicity, login/logout, session expiry, rate limiting (IP+handle combo), CSRF binding, session eviction on 4th login

## Phase 3: Room Draft CRUD Backend

- [x] 3.1 Implement RoomSnapshotV1 Zod schema with structural quotas: maxShapes=500, maxBehaviors=200, maxPortals=50, maxTotalPoints=100000, maxAssetRefs=100 (beyond 2MB total limit)
- [x] 3.2 Implement GET /v1/rooms/by-handle/:handle: published room lookup by user handle, return { room, presenceSummary: { visitorCount, isOwnerOnline } }
- [x] 3.3 Implement GET /v1/rooms/:roomId: published (public/auth check) or draft (owner-only), ETag header for caching, gzip response for >100KB
- [x] 3.4 Implement PATCH /v1/rooms/:roomId/metadata: title (1-80 chars), description (0-500 chars), backgroundColor (hex), isPublic (bool), guestInteractionsEnabled (bool, default true)
- [x] 3.5 Implement PUT /v1/rooms/:roomId/draft: CAS update (WHERE room_id=? AND draft_revision=?), Douglas-Peucker simplification (epsilon=1.5, max 2000 pts/shape), 2MB size limit, referential integrity validation (behavior.shapeId, portal.shapeId, toggleVisibility.targetShapeId, playSound.assetId all must exist), MUST return canonical snapshot + newRevision in response
- [x] 3.6 Write room draft tests: CAS concurrent save (only one wins), 409 returns server snapshot + currentRevision, structural quota enforcement, referential integrity rejection

## Phase 4: Asset Management Backend

- [x] 4.1 Configure S3 client with bucket layout: `avatars/{userId}/avatar-{timestamp}.png`, `rooms/{roomId}/assets/{assetId}/{filename}`, `rooms/{roomId}/versions/{versionNo}/thumb-512.png`
- [x] 4.2 Implement POST /v1/assets/upload-requests: presigned PUT URL (15min expiry), mime whitelist (image: png/jpeg/webp/gif, audio: mp3/ogg/wav, thumbnail: png), size limits (image≤10MB, audio≤8MB, thumbnail≤1MB)
- [x] 4.3 Implement POST /v1/assets/:assetId/complete: mark asset ready, validate (image: max 4096×4096px, audio: max 30s duration)
- [x] 4.4 Implement resolvedAssets assembly in room GET: signed URLs for private rooms (1h expiry), direct URLs for public rooms
- [x] 4.5 Write asset management tests: upload flow, mime rejection, dimension/duration validation

## Phase 5: Redis & WebSocket Backbone

- [x] 5.1 Configure Redis connection pool, presence HASH/SET schema, pub/sub channel naming (`room:{roomId}:events`)
- [x] 5.2 Implement /v1/ws upgrade handler: session cookie validation, connectionId generation, hello.ack message
- [x] 5.3 Implement connection limits via Redis atomic counter: max 3 WS per user (evict oldest connection with 4409 close code + reason), max incoming message 4096 bytes
- [x] 5.4 Implement heartbeat: server ping every 25s, disconnect after 2 missed pongs
- [x] 5.5 Implement WS message routing framework: typed message dispatch, error handling, backpressure (disconnect slow consumers after 30s buffer)
- [x] 5.6 Write WebSocket backbone tests: connect/auth, connection eviction, heartbeat timeout, backpressure

## Phase 6: Avatar CRUD Backend

- [x] 6.1 Add `avatar_json JSONB` column to users table (migration), default: `{ strokes: [], frameSize: { width: 64, height: 64 } }`
- [x] 6.2 Implement PUT /v1/users/me/avatar: validate AvatarV1 schema (max 20 strokes, max 500 pts/stroke, frame 64×64, strokeWidth 1-6), server-side wiggle frame generation (3 frames per stroke), 50KB limit on input payload (pre-wiggle), store with wiggle frames
- [x] 6.3 Implement GET /v1/users/:userId/avatar: return avatar data with pre-computed wiggle frames
- [x] 6.4 Implement GET /v1/users/me: return user profile including avatar, handle, displayName
- [x] 6.5 Write avatar system tests: save/load, frame size enforcement, stroke limits, wiggle frame count=3, payload size limit, color whitelist validation

## Phase 7: Avatar Bitmap Cache (depends: Phase 4 S3)

- [x] 7.1 Implement avatar PNG snapshot: on avatar save, render 64×64 PNG server-side (via node-canvas or sharp), upload to S3 at `avatars/{userId}/avatar-{timestamp}.png`
- [x] 7.2 Store avatar PNG URL in users.avatar_png_url column, return in user profile API
- [x] 7.3 Write avatar bitmap tests: PNG generation, S3 upload, URL update, fallback for empty avatar

## Phase 8: Publish & Versioning Backend (depends: Phase 4 S3, Phase 5 Redis)

- [x] 8.1 Implement POST /v1/rooms/:roomId/publish: SELECT...FOR UPDATE on room row, verify baseRevision matches current draft, validate all snapshot refs (shapes, behaviors, portals, assets all cross-reference correctly), verify thumbnail ready (reject with 422 + retry hint if not)
- [x] 8.2 Implement room_version creation: insert immutable snapshot, increment version number, update room_portals materialized table (portal targets must be public published rooms; self-links allowed)
- [x] 8.3 Implement version pruning INSIDE publish transaction: if versions > 20, delete oldest, cascade room_portals/room_asset_links
- [x] 8.4 Implement room.published broadcast: Redis pub/sub event with { roomId, versionNo, publishedAt }, visitors receive notification to refetch
- [x] 8.5 Write publish tests: publish atomicity, version pruning, portal target validation (public/published check), self-link OK, private target rejection, broadcast delivery

## Phase 9: Presence & Cursor Backend (depends: Phase 5 WS)

- [x] 9.1 Implement room.join flow: Redis HSET presence with TTL 60s, return presence.snapshot (list of { userId, handle, displayName, avatarData }) + room.joined ack, 5s join timeout
- [x] 9.2 Implement cursor.update: 10Hz per-connection throttle, 100ms batch broadcast via Redis pub/sub
- [x] 9.3 Implement presence.joined/left events: Redis broadcast on join/disconnect, 60s TTL cleanup for ghost presences
- [x] 9.4 Implement room switch: atomic leave-old + join-new via room.join with viaPortalId
- [x] 9.5 Implement rate limits: max 20 room joins/min/connection, max 10 cursor updates/sec/connection
- [x] 9.6 Write presence tests: join/leave, cursor broadcast, room switch, ghost cleanup, rate limiting

---

## Phase 10: Canvas Engine Frontend

- [x] 10.1 Implement Camera class: affine transform matrix, pan (pointer drag), zoom (wheel/pinch), bounded clamping (world 4000×4000 + 500px overscroll), zoom range 0.1x-5.0x
- [x] 10.2 Implement CanvasEngine as non-React class: double-buffered canvas, requestAnimationFrame loop, consume Zustand state via store.getState() (imperative, not React props), frame-start atomic snapshot to prevent state tearing
- [x] 10.3 Implement static layer: OffscreenCanvas bitmap cache for non-wiggling shapes, dirty-region invalidation on shape change
- [x] 10.4 Implement dynamic layer: wiggling shapes only, R-tree viewport culling (rbush), 12 FPS frame cycling (frameCounter % 3)
- [x] 10.5 Implement UI layer: selection bounds, resize/rotate handles, remote visitor avatars (24×24 wiggly, pre-rendered bitmap cycling)
- [x] 10.6 Implement HitTester: R-tree spatial index, bounding-box pre-filter, isPointInPath for freehand, z-index priority ordering
- [x] 10.7 Implement WiggleSystem: frame generation from WIGGLE_OFFSETS[-2,-1,-1,0,1,1,2], 3 frame variants per shape, memory-only (regenerated on load)
- [x] 10.8 Write canvas engine unit tests: coordinate transforms, hit testing accuracy, wiggle frame generation, culling correctness, state tearing prevention

## Phase 11: Drawing Tools + Undo/Redo Frontend

- [x] 11.1 Implement Undo/Redo system: Command Pattern (delta-based), max 50 steps, commands: AddShape, DeleteShape, MoveShape, ResizeShape, ChangeStyle, AddBehavior, DeleteBehavior, ReorderZ. Each command stores forward delta + reverse delta. Ctrl+Z undo, Ctrl+Y/Ctrl+Shift+Z redo.
- [x] 11.2 Implement Pencil tool: pointer event capture, point collection on pointermove, Douglas-Peucker simplification on pointerup, create freehand shape, push AddShape command
- [x] 11.3 Implement Rectangle tool: drag start→end, create rectangle shape with position+size
- [x] 11.4 Implement Ellipse tool: drag start→end, create ellipse shape
- [x] 11.5 Implement Text tool: click to place, inline contenteditable overlay, create text shape on blur
- [x] 11.6 Implement Eraser tool: click to select and delete shape, push DeleteShape command
- [x] 11.7 Implement Select tool: click to select, shift-click multi-select, drag to move, handles for resize, z-index reordering, all via MoveShape/ResizeShape/ReorderZ commands
- [x] 11.8 Implement ToolBar component: tool buttons, stroke color picker, stroke width slider, wiggle toggle, fill color
- [x] 11.9 Implement Zustand stores: RoomStore (shapes/behaviors/portals), ViewportStore (zoom/offset), ToolStore (activeTool/colors), SelectionStore (selectedIds/isDragging)
- [x] 11.10 Implement IndexedDB draft cache: auto-save current draft to IndexedDB every 3s (idb-keyval), restore on page reload if server draft is older, clear on successful server save
- [x] 11.11 Write drawing tools tests: shape creation, selection, transformation, undo/redo (50-step limit, command correctness)

## Phase 12: Behavior System Frontend

- [x] 12.1 Implement BehaviorEngine: event listener registration on canvas, trigger matching against shape behaviors, action dispatch
- [x] 12.2 Implement action executors: playSound (Web Audio API), showText (overlay bubble), navigate (portal trigger), incrementCounter (local state), revealLayer (shape visibility), toggleVisibility
- [x] 12.3 Implement safety mechanisms: chain depth counter (max 5), cooldown tracker (200ms per trigger), guest mode filtering
- [x] 12.4 Implement SidePanel behavior editor UI: trigger selector (dropdown), action type picker (grid), parameter forms (sliders, inputs), behavior list per shape
- [x] 12.5 Implement visual indicators: sparkle icon on shapes with behaviors (edit mode), portal glow/pulse animation
- [x] 12.6 Write behavior system tests: trigger matching, action execution, chain depth limit, cooldown enforcement, guest isolation

## Phase 13: Room Navigation Frontend

- [x] 13.1 Implement room loading: fetch room data from API, populate RoomStore, regenerate wiggle frames, IndexedDB cache check
- [x] 13.2 Implement edit/visit mode toggle: owner gets edit tools, visitors get interaction-only mode
- [x] 13.3 Implement portal creation tool: draw rectangle, select target room from search/handle input, create portal record
- [x] 13.4 Implement portal transition: zoom-in CSS animation (300ms) → show wiggly loading spinner inside portal if fetch >500ms → fetch target room → replace state → fade-out (200ms), fallback toast on error
- [x] 13.5 Implement draft auto-save: debounced PUT /draft every 5s after last change, on 409 conflict show diff UI with "Accept server / Keep mine" options, update IndexedDB cache on save
- [x] 13.6 Implement publish flow UI: generate 512×512 thumbnail from canvas, upload thumbnail, call publish API (with baseRevision), success notification
- [x] 13.7 Implement speculative portal preload: on cursor hover over portal shape >500ms, prefetch target room metadata + thumbnail
- [x] 13.8 Write room navigation tests: portal transition, draft save/conflict resolution, publish flow, preload

## Phase 14: Auth Frontend + Avatar Editor + Routing

- [x] 14.1 Implement auth pages: Register form (handle: ^[a-z0-9_]{3,24}$, email: standard + max 254, password: 10-128 chars, displayName: 1-40 chars), Login form
- [x] 14.2 Implement Avatar Editor: full-screen mandatory modal with 64×64 drawing canvas (displayed at 256×256, coordinate mapping: display_xy / 4 = stored_xy), freehand-only, color picker (crayon palette), stroke width slider (1-6px), undo (command pattern, max 20), clear all, stroke counter (N/20)
- [x] 14.3 Implement avatar wiggle preview: live preview alongside editor at 32×32 and 24×24 actual sizes, 12 FPS wiggle, shows how avatar looks in real use
- [x] 14.4 Implement avatar save flow: validate constraints (max 20 strokes, max 500 pts/stroke), PUT /v1/users/me/avatar, update AuthStore with avatar data
- [x] 14.5 Implement post-registration flow: Register → forced Avatar Editor (NO skip, must save at least 1 stroke) → redirect to My Room
- [x] 14.6 Implement avatar re-edit: accessible from user menu dropdown, same editor as 14.2
- [x] 14.7 Implement AuthStore: session check on app load, login/register/logout actions, avatar data, auth state persistence
- [x] 14.8 Implement React Router setup: `/` (home/lobby), `/@:handle` (room by handle), `/room/:roomId` (room by ID), `/login`, `/register`
- [x] 14.9 Implement route guards: redirect to login for owner-only routes, redirect to room for authenticated users on auth pages, redirect to avatar editor if avatar empty
- [x] 14.10 Implement separate Error Boundaries: one for CanvasEngine (crash → show "Undo or Clear" recovery UI), one for UI Chrome (crash → show error toast, keep canvas alive)
- [x] 14.11 Write auth + avatar frontend tests: form validation, avatar forced flow (no skip), coordinate mapping 256→64, session persistence, route guards

## Phase 15: Presence Frontend

- [x] 15.1 Implement WebSocket client: connection management, auto-reconnect with exponential backoff (1s/2s/4s/8s max), version check on reconnect (compare room versionNo, refetch if stale)
- [x] 15.2 Implement presence display: visitor hand-drawn avatars (32×32, wiggly at 12 FPS via pre-rendered OffscreenCanvas bitmap cycling, NOT live canvas rendering), visitor count badge, owner ring indicator
- [x] 15.3 Implement cursor rendering: remote visitor wiggly avatar (24×24) as cursor replacement + name label (Patrick Hand), 100ms position interpolation
- [x] 15.4 Implement room.published handler: on notification with versionNo, compare with current, refetch if newer, atomic state replacement
- [x] 15.5 Write presence tests: connect/disconnect, avatar bitmap rendering in presence bar, cursor sync, room.published version-aware refresh

## Phase 16: Background Jobs & Cleanup

- [x] 16.1 Implement pending assets cleanup: daily job, delete assets with status=pending older than 24h from DB and S3
- [x] 16.2 Implement orphan assets cleanup: daily job, delete ready assets not referenced by any room_asset_links for 7+ days
- [x] 16.3 Implement expired sessions cleanup: hourly job, delete expired/revoked sessions older than 24h

## Phase 17: Integration & Polish

- [x] 17.1 End-to-end test: register → draw avatar (forced) → create room → draw shapes with wiggle → add behaviors → undo/redo → save draft → publish → visit via handle → trigger behaviors → portal navigate
- [x] 17.2 Performance test: 1000 wiggling objects + 20 wiggly visitor avatars rendering at 12 FPS, heap <128MB
- [x] 17.3 Mobile responsive: viewport meta tag, touch gesture support via @use-gesture/react, responsive toolbar layout
- [x] 17.4 Error handling: separate error boundaries (Canvas vs UI Chrome), API error toast notifications, WebSocket reconnection UI with version check
- [x] 17.5 Loading states: room loading skeleton, portal transition wiggly spinner, draft saving indicator, avatar editor loading
