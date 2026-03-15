# MoWo MVP Proposal

## Summary

MoWo is a social creative platform built on the concept of hand-drawn interactive rooms. Users draw scenes, characters, and objects on a canvas, define interactive behaviors for those objects, and visit each other's rooms — forming a decentralized creative community described as an "interactive digital apartment."

The core inspiration is WigglyPaint's wiggly line animation, extended with an object behavior system (event bus), room-based navigation (portals), and social interaction features.

## Motivation

Current creative tools (Figma, Excalidraw, tldraw) focus on productivity and collaboration. There is no platform that combines:
- **Playful hand-drawn aesthetics** (wiggly animated lines)
- **User-defined interactivity** (objects with custom behaviors)
- **Social room navigation** (each account is a visitable space)

MoWo fills this gap as a "hand-drawn Notion" — where content is visual, interactive, and inherently social.

## Design

### Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                    MoWo Architecture                 │
│                                                         │
│  ┌─ Frontend (React + TypeScript) ───────────────────┐  │
│  │                                                    │  │
│  │  ┌─ Canvas Engine ──────────────────────────────┐  │  │
│  │  │  Hybrid Rendering:                           │  │  │
│  │  │  • Canvas 2D bitmap (drawing surface)        │  │  │
│  │  │  • Object records (selectable entities)      │  │  │
│  │  │  • Wiggle system (3-frame animation)         │  │  │
│  │  │  • Camera (pan/zoom, 4000×4000 bounds)       │  │  │
│  │  └──────────────────────────────────────────────┘  │  │
│  │                                                    │  │
│  │  ┌─ Behavior Engine ───────────────────────────┐   │  │
│  │  │  Client-side event bus:                      │  │  │
│  │  │  Trigger → Condition → Action                │  │  │
│  │  │  (onClick, onHover, onDrop, onPassword)      │  │  │
│  │  └──────────────────────────────────────────────┘  │  │
│  │                                                    │  │
│  │  ┌─ Room Manager ──────────────────────────────┐   │  │
│  │  │  • Edit mode (owner) / Visit mode (guest)   │  │  │
│  │  │  • Portal navigation between rooms          │  │  │
│  │  │  • Presence indicators                       │  │  │
│  │  └──────────────────────────────────────────────┘  │  │
│  └────────────────────────────────────────────────────┘  │
│                                                         │
│  ┌─ Backend (Node.js + TypeScript) ──────────────────┐  │
│  │  REST API: rooms, auth, metadata                   │  │
│  │  WebSocket: presence, state sync, portal events    │  │
│  │  Storage: PostgreSQL (meta) + S3/R2 (assets)       │  │
│  └────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

### Core Data Model

```typescript
// Room record
interface Room {
  id: string;
  ownerId: string;
  title: string;
  bounds: { width: number; height: number }; // max 4000×4000
  backgroundColor: string;
  isPublic: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Shape record (drawable object)
interface Shape {
  id: string;
  roomId: string;
  type: 'freehand' | 'rectangle' | 'ellipse' | 'text' | 'image';
  points?: number[][]; // for freehand strokes
  position: { x: number; y: number };
  size: { width: number; height: number };
  rotation: number;
  zIndex: number;
  style: {
    strokeColor: string;
    fillColor: string;
    strokeWidth: number;
    opacity: number;
    wiggle: boolean; // whether lines wobble
  };
  locked: boolean; // prevent guest interaction in edit mode
  meta: Record<string, unknown>;
}

// Behavior record (event binding, separate from shape)
interface Behavior {
  id: string;
  shapeId: string; // target shape
  trigger: 'onClick' | 'onHover' | 'onDrop' | 'onPassword';
  condition?: { password?: string };
  action: {
    type: 'playSound' | 'showText' | 'navigate' | 'incrementCounter'
        | 'revealLayer' | 'toggleVisibility';
    params: Record<string, unknown>;
  };
  cooldown: number; // ms between triggers
  enabled: boolean;
  guestTriggerable: boolean; // can visitors trigger this?
}

// Portal record
interface Portal {
  id: string;
  shapeId: string; // the drawn "door" shape
  targetRoomId: string;
  targetUserId: string;
  style: 'wiggle-intense' | 'glow' | 'pulse';
}

// Avatar record (user's hand-drawn character)
interface Avatar {
  userId: string;
  strokes: AvatarStroke[];           // freehand strokes within the frame
  frameSize: { width: 64; height: 64 }; // fixed for ALL users (world-space px)
  backgroundColor: string;           // optional fill behind the character
  updatedAt: Date;
}

interface AvatarStroke {
  id: string;
  points: number[][];               // freehand points, max 500 per stroke
  style: {
    strokeColor: string;
    strokeWidth: number;             // 1-6px range (limited for avatar scale)
  };
  wiggleFrames: number[][][];       // ALWAYS 3 frames, mandatory wiggle
}
```

### Wiggle Animation System

Based on WigglyPaint's core algorithm:

1. **At draw time**: For each stroke, generate 3 frame variants with weighted random offsets
2. **Offset pool**: `[-2, -1, -1, 0, 1, 1, 2]` — biased toward small values for natural feel
3. **Playback**: Cycle frames at ~12 FPS (every 5 system frames at 60Hz)
4. **Optimization**: Only wiggle objects in viewport; static objects cached as bitmap
5. **User control**: Per-object `wiggle: boolean` toggle

### Dual Mode System

- **Edit Mode** (owner only): Full drawing tools, object manipulation, behavior binding
- **Visit Mode** (guests): Read-only canvas, can trigger guest-enabled behaviors, see presence

### MVP Scope

| Feature | Priority | Description |
|---------|----------|-------------|
| Canvas Engine | P0 | Hybrid rendering, drawing tools, wiggle animation |
| Object System | P0 | Shape records, selection, move, resize, z-ordering |
| Behavior Engine | P0 | Event bus: trigger → action binding UI and runtime |
| Room System | P0 | Account = room, edit/visit modes, room persistence |
| **Avatar System** | **P0** | **Users must draw a self-portrait character in a fixed-size frame; avatar strokes are always wiggly** |
| Portal Navigation | P1 | Draw portals, link to other rooms, transition animation |
| Auth & Accounts | P0 | User registration, login, room ownership |
| Real-time Presence | P1 | Show online visitors with their hand-drawn avatars |

### Out of MVP Scope

- Multi-person co-editing (single author only)
- Drawing guestbook (visitor doodles)
- Time-fading visitor strokes
- Economy/counter system with server validation
- Mobile-optimized touch interface
- Offline editing with sync

## Technical Constraints

### Hard Constraints
- Frontend: React + TypeScript
- Backend: Node.js + TypeScript
- Rendering: Canvas 2D hybrid (bitmap + object records)
- Canvas bounds: 4000×4000px maximum
- Collaboration: Single author + multiple visitors
- Behavior execution: Client-side only (MVP)

### Identified Risks
1. **Behavior recursion**: Objects triggering each other in loops → mitigate with depth limit (max 5) and cooldown
2. **Wiggle performance**: 100+ animated objects → viewport culling + bitmap cache for off-screen objects
3. **Portal cold start**: Loading another room takes time → preload thumbnail + metadata
4. **Data growth**: Freehand strokes generate many points → Douglas-Peucker simplification at storage time

### Success Criteria
- [ ] Canvas drawing at 60 FPS interaction, 12 FPS wiggle animation
- [ ] Objects selectable, movable, with behavior binding
- [ ] Behavior triggers respond within 100ms
- [ ] Room-to-room portal navigation < 2s
- [ ] 10-20 concurrent visitors see presence indicators
- [ ] Room data persists across sessions

## Dependencies

### Frontend
- `react`, `react-dom` — UI framework
- `zustand` — Lightweight state management
- `@use-gesture/react` — Pan/zoom/pinch gesture handling
- `roughjs` — Hand-drawn aesthetic line generation (optional)
- `nanoid` — ID generation for shapes/behaviors

### Backend
- `fastify` or `hono` — HTTP server
- `ws` — WebSocket for real-time presence
- `drizzle-orm` — Database ORM
- `zod` — Runtime schema validation
- `nanoid` — ID generation

### Infrastructure
- PostgreSQL — Room metadata, user accounts, ACLs
- S3/R2 — Asset storage (images, sounds)
