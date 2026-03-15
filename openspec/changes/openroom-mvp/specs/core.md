# MoWo MVP — Technical Specifications

## 1. Canvas Engine Spec

### 1.1 Coordinate System

- **World space**: 0,0 at top-left, extends to 4000×4000
- **Screen space**: Derived via camera affine matrix: `screenPos = worldPos * scale + offset`
- **Camera bounds**: offset clamped so viewport never exceeds ±500px beyond world bounds (allowing slight overscroll)
- **Zoom range**: 0.1x to 5.0x, default 1.0x

### 1.2 Shape Types

| Type | Storage | Rendering |
|------|---------|-----------|
| freehand | `points: number[][]` (max 2000 pts) | Canvas `lineTo` with line joins |
| rectangle | `position + size` | `strokeRect` / `fillRect` |
| ellipse | `position + size` | `ellipse()` arc |
| text | `position + content` | `fillText` with wrapping |
| image | `position + size + assetId` | `drawImage` from cached bitmap |

### 1.3 Wiggle Frame Generation

```typescript
const WIGGLE_OFFSETS = [-2, -1, -1, 0, 1, 1, 2];

function generateWiggleFrames(points: number[][]): number[][][] {
  const frames: number[][][] = [];
  for (let f = 0; f < 3; f++) {
    frames.push(points.map(([x, y]) => [
      x + WIGGLE_OFFSETS[Math.floor(Math.random() * 7)],
      y + WIGGLE_OFFSETS[Math.floor(Math.random() * 7)],
    ]));
  }
  return frames;
}
```

Frame generation happens ONCE when shape is created or loaded. Frames are stored in memory (not persisted). On room load, frames are regenerated from the same points (visual consistency not required across sessions — each load produces a fresh wiggle).

### 1.4 Hit Testing

- **Spatial index**: R-tree (via `rbush` library) for O(log n) bounding-box lookup
- **Fine testing**: Canvas `isPointInPath()` for freehand shapes
- **Selection priority**: Higher z-index shapes tested first
- **R-tree rebuild**: On shape add/remove/move, batch update R-tree

### 1.5 Drawing Tools

| Tool | Behavior | Output Shape |
|------|----------|-------------|
| Pencil | Freehand points on pointer move | `freehand` shape |
| Rectangle | Drag start → end | `rectangle` shape |
| Ellipse | Drag start → end | `ellipse` shape |
| Text | Click to place, inline edit | `text` shape |
| Eraser | Click shapes to delete | Removes shape |
| Select | Click/drag to select, handles for transform | Selection state |
| Portal | Draw rectangle, bind target room | `rectangle` + portal record |

## 2. Behavior System Spec

### 2.1 Event Types

| Trigger | Event Source | Condition |
|---------|-------------|-----------|
| onClick | pointerup on shape | none |
| onHover | pointerenter on shape | none |
| onDrop | shape dragged onto target | source shape overlaps target |
| onPassword | onClick + prompt | user input matches SHA-256 hash |

### 2.2 Action Types

| Action | Params | Effect |
|--------|--------|--------|
| playSound | `{ assetId: string, volume: 0-1 }` | Play audio via Web Audio API |
| showText | `{ text: string, duration: 3000 }` | Overlay text bubble near shape |
| navigate | `{ targetRoomId: string }` | Portal transition to target room |
| incrementCounter | `{ counterId: string, step: 1 }` | Increment local counter display |
| revealLayer | `{ layerTag: string }` | Show shapes with matching tag |
| toggleVisibility | `{ targetShapeId: string }` | Toggle shape visible/hidden |

### 2.3 Execution Safety

- **Max chain depth**: 5 recursive triggers per user interaction
- **Cooldown**: 200ms minimum between same-trigger activations
- **Guest access**: Only behaviors with `guestTriggerable: true` fire in visit mode
- **No server side-effects**: All actions execute client-side only (MVP)

## 3. Avatar System Spec

### 3.1 Avatar Canvas

Every user MUST draw a hand-drawn character avatar. This avatar is used everywhere as their visual identity.

| Parameter | Value | Rationale |
|-----------|-------|-----------|
| Frame size | 64×64 px (world-space) | Unified size prevents oversized avatars dominating rooms/presence |
| Drawing area | 60×60 px (2px padding) | Prevent strokes touching frame edge |
| Max strokes | 20 per avatar | Keep rendering lightweight |
| Max points/stroke | 500 | Prevent excessive detail that won't read at small sizes |
| Stroke width range | 1–6 px | Scaled for 64px frame; thicker = bolder character |
| Colors | Full crayon palette | Same palette as room drawing tools |
| Wiggle | **ALWAYS ON, cannot be disabled** | Core identity: every avatar is alive |
| Background | Optional fill color | Defaults to transparent |

### 3.2 Wiggle Enforcement

Avatar strokes use the same wiggle system as canvas shapes, but with mandatory application:

```typescript
// Avatar wiggle uses SAME offset pool but is ALWAYS enabled
const WIGGLE_OFFSETS = [-2, -1, -1, 0, 1, 1, 2];

// On avatar save, wiggle frames are generated server-side and stored
// This ensures consistency across all clients viewing the same avatar
function generateAvatarWiggleFrames(strokes: AvatarStroke[]): AvatarStroke[] {
  return strokes.map(stroke => ({
    ...stroke,
    wiggleFrames: generateWiggleFrames(stroke.points), // always 3 frames
  }));
}
```

Key difference from room shapes: avatar wiggle frames are **persisted** (not regenerated on load) to ensure visual consistency across all rooms where the avatar appears.

### 3.3 Avatar Rendering Contexts

| Context | Display Size | Wiggle FPS | Quality |
|---------|-------------|------------|---------|
| Room presence (on canvas) | 64×64 native | 12 FPS | Full stroke rendering |
| Visitor cursor label | 24×24 scaled | 12 FPS | Full (canvas downscale) |
| Presence bar (UI) | 32×32 | 12 FPS | Pre-rendered to OffscreenCanvas |
| Room card (lobby) | 24×24 | 6 FPS | Bitmap cache, reduced rate |
| TopBar user menu | 28×28 | 12 FPS | Pre-rendered |
| User profile | 128×128 upscaled | 12 FPS | Full (pixel-art upscale, no smoothing) |

### 3.4 Avatar Creation Flow

```
Register → Account Created → FORCED Avatar Editor (MUST draw, NO skip)
    ↓
Avatar Editor (full-screen modal, cannot dismiss):
  - User must save at least 1 stroke to proceed
  - Drawing at 256×256 display, coordinates mapped to 64×64: stored_xy = display_xy / 4
  - Wiggle preview at 32×32 and 24×24 (actual use sizes)
  - On save: PUT /v1/users/me/avatar → redirect to My Room
  - Re-edit: accessible from user menu dropdown anytime
```

### 3.5 Data Storage

- Avatar data stored in `users.avatar_json` column (JSONB)
- Max avatar payload: 50KB (enforced on save)
- Wiggle frames stored alongside strokes (pre-computed)
- Bitmap cache: 64×64 PNG snapshot stored in S3 for non-canvas contexts (emails, OpenGraph)

## 4. Room System Spec

### 3.1 Modes

| Mode | Who | Can Draw | Can Trigger Behaviors | Can See Cursors |
|------|-----|----------|----------------------|-----------------|
| Edit | Owner | Yes | Yes (all) | N/A |
| Visit | Logged-in guest | No | Yes (guest-enabled only) | Yes |
| Anonymous Visit | Not logged in | No | Yes (guest-enabled only) | No |

### 3.2 Room Lifecycle

```
Register → Default Room Created (empty, public)
    ↓
Edit Mode → Draw shapes, bind behaviors, add portals
    ↓
Save Draft → PUT /draft (optimistic lock, revision check)
    ↓
Publish → POST /publish (validate refs, create version, broadcast)
    ↓
Visitors access published version via handle URL
```

### 3.3 Portal Spec

- Portal is a visual shape (rectangle/custom drawing) + a Portal record
- Portal record stores: `targetRoomId`, `targetUserId`, `style`
- Styles: `wiggle-intense` (4x wiggle amplitude), `glow` (CSS glow filter), `pulse` (scale animation)
- On click in visit mode: fetch target room, transition animation, load
- On target unavailable: toast "Room unavailable", stay in current room

## 5. Authentication Spec

### 4.1 Registration

- Handle: `^[a-z0-9_]{3,24}$` (case-insensitive, stored lowercase)
- Email: standard email validation, max 254 chars, case-insensitive
- Password: min 10 chars, max 128 chars
- Display name: 1-40 chars
- Side effects: Creates user + default room + session (atomic transaction)

### 4.2 Session

- Cookie-based opaque session token (32 random bytes, base64url encoded)
- DB stores SHA-256 of token only
- Expiry: 30 days, sliding renewal every 24h
- Max 3 concurrent sessions per user
- CSRF: double-submit cookie, required for mutating requests

## 6. PBT (Property-Based Testing) Properties

### 5.1 Canvas Properties

| Property | Invariant | Falsification |
|----------|-----------|---------------|
| Shape bounds | All shape positions ∈ [0, 4000] | Generate random positions, assert clamped |
| Wiggle frame count | Every wiggle shape has exactly 3 frames | Create N shapes with wiggle=true, verify frame count |
| Z-index uniqueness | No two shapes share z-index in same room | Rapid create/delete cycles |
| Hit test consistency | Selected shape is always the topmost at click point | Random click points with overlapping shapes |
| Camera bounds | Viewport never shows >500px beyond world bounds | Rapid zoom+pan sequences |

### 5.2 Behavior Properties

| Property | Invariant | Falsification |
|----------|-----------|---------------|
| Chain depth limit | Behavior chain never exceeds 5 levels | Create circular trigger chains A→B→C→A |
| Cooldown enforcement | Same trigger fires max once per 200ms | Rapid-fire click events |
| Guest isolation | Guest cannot trigger non-guestTriggerable behaviors | Iterate all behaviors in visit mode |
| Action idempotency | toggleVisibility applied twice = original state | Toggle N times, verify even=original, odd=toggled |

### 5.3 Room Properties

| Property | Invariant | Falsification |
|----------|-----------|---------------|
| Draft revision monotonicity | draft_revision always increases | Concurrent save attempts from multiple tabs |
| Snapshot referential integrity | All behavior.shapeId exist in shapes[] | Delete shape, verify behaviors cleaned up |
| Published immutability | room_versions rows never change after creation | Read version, edit room, re-read version |
| Portal target validity | Published portals target published public rooms | Publish room A with portal to unpublished room B |
| Snapshot size bound | Serialized snapshot ≤ 2MB | Generate room with maximum shapes/points |

### 6.4 Avatar Properties

| Property | Invariant | Falsification |
|----------|-----------|---------------|
| Frame size invariant | All avatars render within 64×64 bounds | Draw strokes at extreme coordinates |
| Wiggle always on | Every avatar stroke has exactly 3 wiggle frames | Save avatar, verify all strokes have wiggleFrames.length === 3 |
| Stroke count limit | Avatar has max 20 strokes | Rapid draw loop to exceed 20 |
| Points per stroke limit | Each stroke has max 500 points | Draw extremely long single stroke |
| Payload size bound | Serialized avatar ≤ 50KB | Generate maximum strokes with maximum points |

### 6.5 Auth Properties

| Property | Invariant | Falsification |
|----------|-----------|---------------|
| Password never stored in plaintext | DB only has Argon2id hash | Register user, query password_hash column |
| Session token not in DB | DB stores SHA-256, not raw token | Compare cookie value to DB row |
| Rate limit enforcement | Register blocked after 5 attempts in 15min | Rapid registration loop |
| CSRF required | Mutating requests without CSRF token return 403 | POST without X-CSRF-Token header |
