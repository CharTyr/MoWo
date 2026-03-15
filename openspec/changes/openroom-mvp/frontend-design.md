# MoWo MVP — Frontend Design System

> **Design Direction: "Cozy Atelier"** — Warm, polished tools frame a wild, hand-drawn canvas.
> The UI is the gallery wall; the canvas is the art.

---

## 1. Design Philosophy

### 1.1 The Duality Principle

MoWo's visual identity lives in the tension between two aesthetic zones:

```
┌─────────────────────────────────────────────────────────────┐
│  ZONE A: UI Chrome (toolbar, panels, buttons, modals)       │
│  ── Warm · Polished · Claude-like · Predictable ──          │
│  Fonts: Fraunces + Nunito                                   │
│  Borders: Rounded, regular (6-20px radius)                  │
│  Shadows: Soft warm blur                                    │
│  Texture: Clean cream surfaces                              │
│                                                             │
│  ┌───────────────────────────────────────────────────────┐  │
│  │  ZONE B: Canvas & In-Canvas Elements                  │  │
│  │  ── Raw · Wiggly · Hand-drawn · Expressive ──         │  │
│  │  Fonts: Caveat (display) + Patrick Hand (labels)      │  │
│  │  Borders: Sketchy, imperfect                          │  │
│  │  Shadows: Hard offset (comic-style)                   │  │
│  │  Texture: Warm grain noise (SVG feTurbulence on paper) │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                             │
│  The transition between zones should feel natural —          │
│  like picking up a well-crafted pencil to draw on paper.    │
└─────────────────────────────────────────────────────────────┘
```

### 1.2 Core Principles

| Principle | Zone A (UI Chrome) | Zone B (Canvas) |
|-----------|-------------------|-----------------|
| **Warmth** | Earth-toned, cream surfaces, soft glow | Warm paper texture, crayon colors |
| **Craft** | Refined, intentional, comfortable | Raw, imperfect, alive |
| **Clarity** | Clear hierarchy, generous spacing | User's creative freedom |
| **Texture** | Clean cream surfaces | Warm grain noise on paper |
| **Motion** | Subtle hover/focus transitions | Wiggle animations, 3-frame cycling |
| **Intimacy** | Approachable tool design | Personal room as creative space |

---

## 2. Color System

### 2.1 UI Chrome Palette (Zone A)

```css
:root {
  /* ── Background Layers ── */
  --bg-base:        #FAF6F1;   /* warm cream — main background */
  --bg-surface:     #FFFFFF;   /* white — cards, panels */
  --bg-elevated:    #FFF8F2;   /* warm white — elevated surfaces */
  --bg-subtle:      #F3EDE5;   /* warm gray — hover, subtle fill */

  /* ── Primary: Terracotta (Claude-inspired warmth) ── */
  --primary-50:     #FDF2EC;
  --primary-100:    #FAE0D2;
  --primary-200:    #F5C4A8;
  --primary-300:    #E8985A;   /* accent / hover */
  --primary-400:    #D4764E;   /* main interactive */
  --primary-500:    #C4633B;   /* pressed */
  --primary-600:    #A34E2D;   /* dark variant */

  /* ── Secondary: Sage Green (natural balance) ── */
  --secondary-300:  #6BAF96;
  --secondary-400:  #4A7B6F;   /* main */
  --secondary-500:  #3A6358;

  /* ── Neutral: Warm Grays ── */
  --neutral-100:    #F0EDE8;
  --neutral-200:    #E2DDD5;
  --neutral-300:    #CFC8BD;
  --neutral-400:    #A89E93;
  --neutral-500:    #7B7670;   /* secondary text */
  --neutral-600:    #5C574F;
  --neutral-700:    #3D3A35;
  --neutral-800:    #2D2B28;   /* primary text */

  /* ── Semantic ── */
  --success:        #5B8A72;
  --warning:        #D4A843;
  --error:          #C0504D;
  --info:           #5B7FA5;
}
```

### 2.2 Canvas Palette (Zone B) — Crayon Box

```css
:root {
  /* ── Canvas Background ── */
  --paper:          #FFF8F0;   /* warm notebook paper */
  --paper-alt:      #F5EDE3;   /* aged paper */
  --paper-deep:     #EDE4D8;   /* envelope color */

  /* ── Ink (canvas text/strokes) ── */
  --ink:            #2D2926;   /* dark brown ink */
  --ink-soft:       #6B5E54;   /* faded ink */
  --ink-faint:      #A69888;   /* very faint */

  /* ── Drawing Crayon Colors ── */
  --crayon-blue:    #4A90D9;
  --crayon-orange:  #E8873C;
  --crayon-pink:    #E06B8D;
  --crayon-green:   #5BAE7C;
  --crayon-yellow:  #F2C94C;
  --crayon-red:     #D94F4F;
  --crayon-purple:  #8B6FC0;

  /* ── Canvas Interaction ── */
  --canvas-dot:     #E2DDD5;                      /* grid dots */
  --canvas-select:  rgba(212, 118, 78, 0.15);     /* selection fill */
  --canvas-handle:  #D4764E;                       /* resize handles */
  --cursor-remote:  #4A7B6F;                       /* visitor cursor */
}
```

### 2.3 Drawing Palette Presets

Color picker swatches for canvas drawing tools:

```
Row 1 (basics):  #2D2926  #6B5E54  #A69888  #D4C8BC  #FFF8F0
Row 2 (warm):    #D94F4F  #E8873C  #F2C94C  #E06B8D  #C74B8A
Row 3 (cool):    #4A90D9  #5BAE7C  #8B6FC0  #4DB6AC  #5C7AEA
Row 4 (soft):    #F4A4B8  #F9D09B  #A8D8B9  #A4C4E8  #C4AAD8
```

### 2.4 Visitor Cursor Colors (auto-assigned)

```typescript
const CURSOR_COLORS = [
  '#D4764E', '#4A7B6F', '#5B7FA5', '#D4A843',
  '#8B6BA5', '#C0504D', '#4A8B7B', '#A5784A',
] as const;
```

### 2.5 Dark Mode

```css
[data-theme="dark"] {
  /* Zone A: Warm dark studio */
  --bg-base:        #1C1A17;
  --bg-surface:     #252320;
  --bg-elevated:    #2E2B27;
  --bg-subtle:      #353230;
  --neutral-800:    #E8E2DA;   /* text flipped */
  --neutral-500:    #8A847D;
  --primary-400:    #E8985A;   /* brighter in dark */

  /* Zone B: Chalkboard */
  --paper:          #2A3028;   /* deep green-gray blackboard */
  --paper-alt:      #343C32;
  --paper-deep:     #242B22;
  --ink:            #E8E2D8;   /* white chalk */
  --ink-soft:       #B8B0A4;
  --ink-faint:      #6B6560;
  --crayon-blue:    #6AACED;   /* brightened crayons */
  --crayon-orange:  #F0A05A;
  --crayon-green:   #78C896;
  --crayon-purple:  #A88BD8;
}
```

---

## 3. Typography

### 3.1 Font Stack

```css
:root {
  /* Zone A: UI Chrome */
  --font-display: 'Fraunces', 'Georgia', serif;       /* Headings, titles */
  --font-body:    'Nunito', 'Segoe UI', sans-serif;    /* UI labels, body */
  --font-mono:    'JetBrains Mono', monospace;          /* Counters, IDs */

  /* Zone B: Canvas & In-Canvas */
  --font-canvas-display: 'Caveat', 'Segoe Print', cursive;     /* Room titles on canvas */
  --font-canvas-body:    'Patrick Hand', cursive;               /* Canvas labels, tooltips */
  --font-canvas-ui:      'Nunito', system-ui, sans-serif;       /* Forms inside canvas panels */
}
```

**Font Rationale:**
- **Fraunces** — Organic variable serif with slight wonkiness. Warm and distinctive for UI headings. Not hand-drawn, but has character.
- **Nunito** — Rounded terminals give friendly, Claude-like approachability. Clean for all UI text.
- **Caveat** — True handwriting font. Used ONLY inside canvas context (room titles, decorative text shapes).
- **Patrick Hand** — Casual handwriting. Used for canvas-internal labels, behavior sparkle tooltips, visitor name tags.

### 3.2 Loading Strategy

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=Nunito:wght@400;600;700&family=Caveat:wght@400;600;700&family=Patrick+Hand&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
```

### 3.3 Type Scale

| Token | Size | Line Height | Weight | Zone | Usage |
|-------|------|-------------|--------|------|-------|
| `--text-xs` | 0.75rem (12px) | 1.5 | 400 | A | Captions, badges |
| `--text-sm` | 0.875rem (14px) | 1.5 | 400 | A | Secondary labels |
| `--text-base` | 1rem (16px) | 1.6 | 400 | A | Body text, UI default |
| `--text-md` | 1.125rem (18px) | 1.5 | 400/600 | A | Prominent body |
| `--text-lg` | 1.25rem (20px) | 1.4 | 600 | A | Section headers |
| `--text-xl` | 1.5rem (24px) | 1.3 | 600 | A | Page titles |
| `--text-2xl` | 2rem (32px) | 1.2 | 700 | A | Hero / display |
| `--text-3xl` | 2.5rem (40px) | 1.1 | 700 | B | Canvas splash text |

### 3.4 Usage Rules

- **Fraunces**: ≥ `text-lg` headings in UI chrome. Never for body text.
- **Nunito**: All UI labels, buttons, inputs, descriptions. Primary body font.
- **Caveat**: Only inside canvas zone — room titles in visit mode, decorative text shapes, empty state illustrations.
- **Patrick Hand**: In-canvas labels (visitor cursors, behavior tooltips, portal labels).
- **Chinese fallback**: `"PingFang SC", "Microsoft YaHei", sans-serif` appended to all stacks.

---

## 4. Spacing & Shape

### 4.1 Spacing Scale (4px base)

```css
:root {
  --space-1:    4px;
  --space-1.5:  6px;
  --space-2:    8px;
  --space-3:    12px;
  --space-4:    16px;
  --space-5:    20px;
  --space-6:    24px;
  --space-8:    32px;
  --space-10:   40px;
  --space-12:   48px;
  --space-16:   64px;
}
```

### 4.2 Border Radius

```css
:root {
  /* Zone A: UI Chrome — regular, warm roundness */
  --radius-sm:    6px;
  --radius-md:    10px;
  --radius-lg:    14px;
  --radius-xl:    20px;
  --radius-full:  9999px;

  /* Zone B: Canvas elements — sketchy imperfection */
  --radius-sketchy: 255px 15px 225px 15px / 15px 225px 15px 255px;
}
```

### 4.3 Shadows

```css
:root {
  /* Zone A: Soft warm blur (Claude-like) */
  --shadow-xs:    0 1px 2px rgba(45, 43, 40, 0.05);
  --shadow-sm:    0 1px 3px rgba(45, 43, 40, 0.08),
                  0 1px 2px rgba(45, 43, 40, 0.04);
  --shadow-md:    0 4px 6px rgba(45, 43, 40, 0.07),
                  0 2px 4px rgba(45, 43, 40, 0.04);
  --shadow-lg:    0 10px 15px rgba(45, 43, 40, 0.08),
                  0 4px 6px rgba(45, 43, 40, 0.04);
  --shadow-xl:    0 20px 25px rgba(45, 43, 40, 0.10),
                  0 8px 10px rgba(45, 43, 40, 0.05);
  --shadow-focus: 0 0 0 3px rgba(212, 118, 78, 0.25);
  --shadow-portal: 0 0 20px rgba(139, 111, 192, 0.3),
                   0 0 40px rgba(139, 111, 192, 0.1);

  /* Zone B: Hard offset (comic/hand-drawn) */
  --shadow-sketchy:    3px 3px 0 var(--ink-faint);
  --shadow-sketchy-lg: 5px 5px 0 var(--ink-faint);
}
```

### 4.4 Z-Index Scale

```css
:root {
  --z-canvas:   0;
  --z-toolbar:  100;
  --z-panel:    200;
  --z-topbar:   300;
  --z-tooltip:  400;
  --z-modal:    500;
  --z-toast:    600;
}
```

---

## 5. Component Library

### 5.1 Buttons (Zone A)

```
  Primary (filled terracotta)
  ┌──────────────┐
  │  Save Draft  │  bg: primary-400, text: white
  └──────────────┘  radius: md, shadow-xs
                    hover: lighten 8%, scale(1.01), shadow-sm, 150ms
                    active: darken 5%, scale(0.98), 80ms
                    focus-visible: shadow-focus

  Secondary (outline)
  ┌──────────────┐
  │   Cancel     │  border: 1.5px primary-300, text: primary-400
  └──────────────┘  hover: bg primary-50

  Ghost (text only)
  ┌──────────────┐
  │   Delete     │  no border, text: neutral-500
  └──────────────┘  hover: text neutral-700, bg neutral-100

  Tool Button (toolbar)
  ┌────┐
  │ ✏️ │  40×40, radius: md
  └────┘  rest: transparent
          hover: bg-subtle
          active: bg primary-50, icon primary-400
          transition: 120ms ease-out

  Sizes: sm(28h) / md(36h) / lg(44h)
  Font: Nunito, weight-600, tracking-wide
```

### 5.2 Inputs (Zone A)

```
  Label Text                         ← Nunito, text-sm, neutral-500
  ┌──────────────────────────────┐
  │  Placeholder text...         │   ← bg-surface, border: 1px neutral-200
  └──────────────────────────────┘     radius: md, h: 40px, padding: 0 12px

  Focus:                               border: primary-400, shadow-focus
  Error:                               border: error, helper text below
```

### 5.3 Cards (Zone A)

```
  ┌─────────────────────────────────┐
  │   ┌─────────────────────────┐   │  bg-surface
  │   │   Room Thumbnail        │   │  radius: lg
  │   │   (512×512, 1:1)        │   │  shadow-sm
  │   └─────────────────────────┘   │  border: 1px neutral-100
  │                                 │
  │   Sunny Rooftop Garden          │  Fraunces, text-lg, weight-600
  │   @sakura                       │  Nunito, text-sm, neutral-500
  │   🟢 3 online                   │  presence indicator
  └─────────────────────────────────┘

  Hover: shadow-md, translateY(-2px), 200ms ease-out-soft
```

### 5.4 Tooltips

```
  Zone A (UI chrome):
  ┌────────────────────────┐
  │ Click to add behavior  │  bg: neutral-800, text: white
  └────────┬───────────────┘  radius: sm, text-xs, Nunito
           ▼                  entrance: fade + scale(0.95→1), 150ms

  Zone B (canvas internal):
  ╭╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╮
  ╎  This is a pencil     ╎  bg: paper-deep, border: 1.5px ink-soft
  ╰╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╯  sketchy radius, Patrick Hand font
```

### 5.5 Modal / Dialog (Zone A)

```
  ┌───────────────────────────────────────────────┐
  │              overlay: neutral-900/40%          │
  │              backdrop-filter: blur(8px)        │
  │   ┌─────────────────────────────────────────┐ │
  │   │                                    [✕]  │ │  bg-surface
  │   │   Publish Room                          │ │  radius: xl
  │   │   ─────────────                         │ │  shadow-xl
  │   │                                         │ │  max-w: 480px
  │   │   Your room will be visible to          │ │  padding: space-8
  │   │   everyone. Ready to share?             │ │
  │   │                                         │ │  entrance: scale(0.95→1)
  │   │   ┌─────────────────────────────────┐   │ │  + fade, 200ms, ease-spring
  │   │   │     Thumbnail Preview           │   │ │
  │   │   └─────────────────────────────────┘   │ │
  │   │                                         │ │
  │   │   [  Cancel  ]       [ ✦ Publish ]      │ │
  │   └─────────────────────────────────────────┘ │
  └───────────────────────────────────────────────┘
```

### 5.6 Toast Notifications (Zone A)

```
  ┌───────────────────────────────────────────┐
  │  ✓  Draft saved successfully              │  bottom-center
  └───────────────────────────────────────────┘  bg-surface, shadow-lg
                                                 radius: lg, Nunito text-sm
  entrance: slide-up + fade, 300ms ease-out-back
  auto-dismiss: 4s with progress bar
```

### 5.7 Dropdown / Select (Zone A)

```
  Trigger:
  ┌──────────────────────────────┐
  │  Selected Option         [▾] │  bg-surface, border: 1px neutral-200
  └──────────────────────────────┘  radius: md, h: 40px
                                    focus: shadow-focus + border primary-400
  Menu (open):
  ┌──────────────────────────────┐
  │  Option A                    │  bg-surface, radius: md
  ├──────────────────────────────┤  shadow-lg, border: 1px neutral-100
  │  Option B          ← hover  │  max-h: 240px, overflow-y: auto
  ├──────────────────────────────┤
  │  Option C                    │  item h: 36px, padding: 0 space-3
  └──────────────────────────────┘  hover: bg-subtle
                                    selected: text primary-400 + checkmark
  Entrance: scale(0.95→1) + fade, 150ms ease-out-back
  Exit: fade, 100ms ease-in
  Keyboard: Arrow up/down to navigate, Enter to select, Escape to close
```

**Usage contexts:**
- Behavior editor: trigger type selector, action type selector
- Portal creation: target room search/select
- Room metadata: privacy setting

### 5.8 Slider (Zone A)

```
  Label: Stroke Width                    Value: 4px
  ┌──────────────●━━━━━━━━━━━━━━━━━━━━┐
  │              ◉ ← thumb             │  track h: 4px, radius-full
  └────────────────────────────────────┘  thumb: 16×16, radius-full
                                          bg: primary-400, shadow-sm
  Track left (filled):  primary-300      border: 2px bg-surface (ring)
  Track right (empty):  neutral-200
                                         hover: thumb scale(1.15)
  Continuous drag: update value in real-time
  Click on track: snap thumb to position
  Keyboard: ←/→ step, Shift+←/→ large step (10%)
```

**Variants:**

| Variant | Usage | Range | Step |
|---------|-------|-------|------|
| Stroke width | ToolBar | 1–20 px | 1 |
| Opacity | PropertyPanel | 0–100% | 1 |
| Volume | BehaviorEditor (playSound) | 0–100% | 1 |
| Zoom | ZoomControls | 10–500% | 10 |

### 5.9 Checkbox & Radio (Zone A)

```
  Checkbox:
  ┌────┐
  │ ✓  │  Label text        16×16, radius: sm (4px)
  └────┘                     border: 1.5px neutral-300
                             checked: bg primary-400, border primary-400
                             checkmark: white, 1.5px stroke
                             focus-visible: shadow-focus
                             transition: bg 150ms ease-out

  Radio:
  ( ● )  Label text          16×16, radius-full
                             border: 1.5px neutral-300
                             selected: border primary-400,
                               inner dot 8×8 primary-400
                             transition: 150ms ease-out
```

**Usage contexts:**
- `☐ Guest can trigger` — behavior editor
- `☐ Enable wiggle` — tool bar / property panel
- `( ) Public / ( ) Private` — room metadata

### 5.10 Form Validation (Zone A)

```
  Valid state:
  ┌──────────────────────────────┐
  │  sakura                   ✓  │  border: secondary-400 (green)
  └──────────────────────────────┘  checkmark icon: secondary-400

  Error state:
  ┌──────────────────────────────┐
  │  s                        ✕  │  border: error
  └──────────────────────────────┘  X icon: error
  ⚠ Handle must be 3-24 characters    text-xs, color: error
                                       icon + text, margin-top: space-1

  Rules:
  - Validate on blur (not on every keystroke)
  - Show success icon ONLY after previous error was corrected
  - Error message appears with fade-in (150ms)
  - Inline errors below field, not tooltip/popover
  - Multiple errors: show first relevant error only
```

### 5.11 Decorative Attachments (Zone A, selective)

Selective re-injection of v1.0 hand-drawn decorations.
Used ONLY on Room Cards and Empty State illustrations — NOT on panels or buttons.

```
  Pushpin (图钉):
  📌 ← top-left corner of Room Card
       SVG/emoji, rotate(-15deg), position: absolute
       Subtle shadow: 1px 1px 0 neutral-300

  Tape strip (胶带):
  ╱═══════╲  ← top edge of Empty State card
               SVG rect, 45deg rotation, opacity: 0.6
               Color: primary-100 (warm tint)

  Usage rules:
  - Room Card in Lobby grid: randomly assign pushpin OR tape (not both)
  - Rotation: random -2deg to 2deg per card (seeded by room ID for consistency)
  - Empty state illustrations: tape on top of guide card
  - SidePanel, TopBar, ToolBar: NO decorations (pure Zone A)
```

---

## 6. Canvas-Internal Elements (Zone B)

These elements live INSIDE the canvas and use the hand-drawn aesthetic:

### 6.1 Portal Shape

```
  ╔══════════════╗
  ║  ≋≋≋≋≋≋≋≋≋≋  ║  border: 3px crayon-purple, double frame
  ║  ≋ PORTAL ≋  ║  background: target room thumbnail + 20% purple overlay
  ║  ≋≋≋≋≋≋≋≋≋≋  ║  animation: wiggle-intense + shadow-portal pulse
  ╚══════════════╝  label: "@username's room" in Caveat font
                    hover: glow strengthens, show room name tooltip (Zone B style)
```

### 6.2 Behavior Indicator

```
  [shape]
        ✨ ← top-right corner sparkle icon
            visible in edit mode only
            hover: "2 behaviors" tooltip (Patrick Hand)
```

### 6.3 Visitor Cursor

```
    ↗ ← colored cursor arrow (assigned crayon color)
  "Alice" ← name label
            font: Patrick Hand, text-xs
            bg: assigned color at 20% opacity
            border-radius: sketchy style
            100ms interpolation for smooth movement
```

### 6.4 Text Bubble (showText action)

```
  ╭╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╮
  ╎  Hello world!    ╎  speech bubble shape
  ╰──────┬───────────╯  bg: paper, border: 1.5px ink-soft
         ▼              font: Patrick Hand
      [shape]           entrance: pop + fade, 300ms
                        auto-dismiss per duration param
```

### 6.5 Canvas Background — Noise Grain Texture

```css
/* Warm paper with grain noise — default canvas background */
.canvas-bg {
  background-color: var(--paper);
  position: relative;
}

/* Noise grain overlay via SVG feTurbulence (GPU-friendly, no image load) */
.canvas-bg::before {
  content: '';
  position: absolute;
  inset: 0;
  opacity: 0.4;
  mix-blend-mode: multiply;
  pointer-events: none;
  filter: url(#canvas-noise);
  z-index: 0;
}

/* Optional dot grid ON TOP of noise (toggle via user preference) */
.canvas-bg.with-grid::after {
  content: '';
  position: absolute;
  inset: 0;
  background-image: radial-gradient(
    circle, var(--canvas-dot) 0.8px, transparent 0.8px
  );
  background-size: 20px 20px;
  opacity: 0.3;
  pointer-events: none;
  z-index: 1;
}
```

**SVG Noise Filter (inline in HTML, zero network cost):**

```html
<svg width="0" height="0" style="position:absolute">
  <filter id="canvas-noise" x="0%" y="0%" width="100%" height="100%">
    <!-- Fine grain: high frequency, low contrast -->
    <feTurbulence type="fractalNoise"
      baseFrequency="0.65"
      numOctaves="4"
      stitchTiles="stitch"
      result="noise" />
    <!-- Map to warm paper tint -->
    <feColorMatrix type="saturate" values="0" in="noise" result="mono" />
    <feComponentTransfer in="mono" result="grain">
      <feFuncR type="linear" slope="0.12" intercept="0.44" />
      <feFuncG type="linear" slope="0.11" intercept="0.40" />
      <feFuncB type="linear" slope="0.10" intercept="0.36" />
      <feFuncA type="linear" slope="0.35" intercept="0" />
    </feComponentTransfer>
  </filter>
</svg>
```

**Noise 参数说明:**

| Parameter | Value | Effect |
|-----------|-------|--------|
| `baseFrequency` | 0.65 | 颗粒密度 — 越高越细腻 (0.4=粗粒, 0.8=极细) |
| `numOctaves` | 4 | 细节层次 — 更多层次 = 更自然的纸质感 |
| `slope` (RGB) | 0.10–0.12 | 噪点强度 — 低值 = 微妙, 高值 = 粗犷 |
| `intercept` (RGB) | 0.36–0.44 | 暖色偏移 — R>G>B 产生暖棕色调 |
| `opacity` | 0.4 | 整体透明度 — 不抢画笔主体 |

**Dark mode (chalkboard grain):**

```css
[data-theme="dark"] .canvas-bg::before {
  mix-blend-mode: screen;  /* invert blend for dark bg */
  opacity: 0.25;
  filter: url(#canvas-noise-dark);
}
```

```html
<filter id="canvas-noise-dark">
  <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="3" stitchTiles="stitch" />
  <feColorMatrix type="saturate" values="0" />
  <feComponentTransfer>
    <feFuncR type="linear" slope="0.08" intercept="0.08" />
    <feFuncG type="linear" slope="0.08" intercept="0.10" />
    <feFuncB type="linear" slope="0.07" intercept="0.06" />
    <feFuncA type="linear" slope="0.30" intercept="0" />
  </feComponentTransfer>
</filter>
```

**性能注意:** SVG feTurbulence 在首次渲染时有一定开销，但之后由 GPU 缓存。对于 4000×4000 画布，噪点层固定在视口大小 (`position: fixed`) 而非跟随画布滚动，避免重绘。

---

## 7. Page Layouts

### 7.1 Editor Layout (Owner — Edit Mode)

```
┌──────────────────────────────────────────────────────────────────┐
│  ┌─ TopBar (Zone A) ─────────────────────────────────────────┐  │
│  │  [≡]  "Sunny Rooftop"   [Draft ↻ Saving...]  [▲ Publish] │  │
│  │  menu  Fraunces, md       Nunito, sm, muted    primary btn│  │
│  └────────────────────────────────────────────────────────────┘  │
│   bg: bg-surface, shadow-sm, h: 48px                             │
│                                                                  │
│  ┌─ ToolBar (Zone A) ──┐  ┌─ Canvas (Zone B) ────────────────┐ │
│  │                      │  │                                   │ │
│  │  [ ◇ ] Select       │  │    ~~ grain noise on paper ~~    │ │
│  │  [ ✏ ] Pencil  ←act │  │                                   │ │
│  │  [ □ ] Rectangle    │  │     ╭~~~~~╮                       │ │
│  │  [ ○ ] Ellipse      │  │     │     │ ← wiggly user art    │ │
│  │  [ T ] Text         │  │     ╰~~~~~╯                       │ │
│  │  [ ◎ ] Portal       │  │                                   │ │
│  │  [ ⌫ ] Eraser       │  │           ╭──⊛──╮                │ │
│  │  ─────────          │  │           │portal│ ← purple glow  │ │
│  │  [● color] picker   │  │           ╰─────╯                │ │
│  │  [━ width] slider   │  │                                   │ │
│  │  [〰 wiggle] toggle │  │                                   │ │
│  │  [■ fill ] picker   │  │  ─ 100% ─ zoom (Zone A style)    │ │
│  │                      │  └───────────────────────────────────┘ │
│  │  w: 56px             │                                        │
│  │  bg: bg-surface      │  ┌─ SidePanel (Zone A, on select) ──┐ │
│  │  radius: lg          │  │                                   │ │
│  │  shadow: md          │  │  Shape Properties                │ │
│  │  left: space-4       │  │  Position: (120, 340)            │ │
│  │  top: 25%            │  │  Size: 200 × 150                 │ │
│  │                      │  │  Z-index: [▲] 5 [▼]             │ │
│  └──────────────────────┘  │                                   │ │
│                             │  Behaviors                       │ │
│                             │  ┌────────────────────────┐      │ │
│                             │  │ ⚡ onClick → playSound │      │ │
│                             │  │   🔊 boop.mp3         │      │ │
│                             │  └────────────────────────┘      │ │
│                             │  [ + Add Behavior ]              │ │
│                             │                                   │ │
│                             │  w: 280px, bg: bg-surface        │ │
│                             │  slide-in: 250ms ease-out-back   │ │
│                             └───────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
```

### 7.2 Visit Mode Layout (Guest)

```
┌──────────────────────────────────────────────────────────────────┐
│  ┌─ TopBar (Zone A, minimal) ────────────────────────────────┐  │
│  │  [←]  "Sunny Rooftop" by @sakura    👥 3 online   [🏠]   │  │
│  │  back   Fraunces                    presence      my room │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌─ Canvas (Zone B, full width) ─────────────────────────────┐  │
│  │                                                            │  │
│  │    ~~ interactive wiggly world ~~                         │  │
│  │                                                            │  │
│  │         ╭~~~~~╮                                           │  │
│  │    ↗    │ tap!│  ← guestTriggerable behaviors             │  │
│  │   cursor ╰~~~~~╯    have subtle warm glow                 │  │
│  │                                                            │  │
│  │              ╭──── ⊛ ────╮                                │  │
│  │              │  Portal!   │  ← wiggle-intense animation   │  │
│  │              ╰────────────╯                                │  │
│  │                                                            │  │
│  │    🔵 visitor-a                                            │  │
│  │         🟢 visitor-b                                       │  │
│  └────────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌─ Presence Bar (Zone A, floating bottom) ──────────────────┐  │
│  │  👥 sakura(owner)  visitor-a  visitor-b   +2 more         │  │
│  │     avatar pills, bg-surface, radius-full, shadow-md      │  │
│  └────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
```

### 7.3 Auth Pages (Login / Register)

```
┌──────────────────────────────────────────────────────────────────┐
│                                                                  │
│               bg: gradient(bg-base → primary-50)                 │
│               (warm, inviting backdrop)                          │
│                                                                  │
│          ┌───────────────────────────────────┐                   │
│          │                                   │  bg-surface       │
│          │     ╭~~ MoWo ~~╮              │  radius-xl        │
│          │     (Caveat font, wiggle CSS)     │  shadow-lg        │
│          │                                   │  max-w: 400px     │
│          │     Welcome back                  │  Fraunces, text-xl│
│          │                                   │                   │
│          │     Handle or Email               │  Nunito labels    │
│          │     ┌─────────────────────────┐   │                   │
│          │     │  @sakura                │   │  Zone A inputs    │
│          │     └─────────────────────────┘   │                   │
│          │                                   │                   │
│          │     Password                      │                   │
│          │     ┌─────────────────────────┐   │                   │
│          │     │  ••••••••••            👁│   │                   │
│          │     └─────────────────────────┘   │                   │
│          │                                   │                   │
│          │     ┌─────────────────────────┐   │                   │
│          │     │   Enter My Room  →      │   │  primary btn      │
│          │     └─────────────────────────┘   │                   │
│          │                                   │                   │
│          │     New here? Create your room    │  text link        │
│          └───────────────────────────────────┘                   │
│                                                                  │
│          (scattered wiggly doodle decorations                    │
│           around the card — Zone B elements                      │
│           floating on Zone A background)                         │
└──────────────────────────────────────────────────────────────────┘
```

### 7.4 Home / Lobby

```
┌──────────────────────────────────────────────────────────────────┐
│  ┌─ NavBar (Zone A) ────────────────────────────────────────┐   │
│  │  ╭~MoWo~╮    Explore    My Room    @sakura [avatar]  │   │
│  │  Caveat logo      Nunito links                           │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
│  ┌─ Hero (Zone A) ──────────────────────────────────────────┐   │
│  │   Your cozy corner of the internet.    Fraunces, text-2xl│   │
│  │   Draw. Play. Visit.                   Nunito, neutral-5 │   │
│  │   [ ✏️ Enter My Room ]  [ 🔍 Explore ]                   │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
│  ┌─ Room Grid ──────────────────────────────────────────────┐   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐               │   │
│  │  │ thumb    │  │ thumb    │  │ thumb    │  Zone A cards  │   │
│  │  ├──────────┤  ├──────────┤  ├──────────┤               │   │
│  │  │ Name     │  │ Name     │  │ Name     │               │   │
│  │  │ @handle  │  │ @handle  │  │ @handle  │               │   │
│  │  └──────────┘  └──────────┘  └──────────┘               │   │
│  │  grid: auto-fill, minmax(240px, 1fr), gap: space-6      │   │
│  └──────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────┘
```

---

## 8. Animation Language

### 8.1 Zone A Timing

```css
:root {
  --ease-out-soft:  cubic-bezier(0.25, 0.46, 0.45, 0.94);
  --ease-out-back:  cubic-bezier(0.34, 1.56, 0.64, 1);
  --ease-in-out:    cubic-bezier(0.65, 0, 0.35, 1);
  --ease-spring:    cubic-bezier(0.175, 0.885, 0.32, 1.275);
}
```

| Element | Duration | Easing | Trigger |
|---------|----------|--------|---------|
| Button hover | 150ms | ease-out-soft | mouseenter |
| Button active | 80ms | ease-out | mousedown |
| Panel slide | 250ms | ease-out-back | open/close |
| Modal enter | 200ms | ease-spring | mount |
| Modal exit | 150ms | ease-in-out | unmount |
| Toast enter | 300ms | ease-out-back | mount |
| Card hover | 200ms | ease-out-soft | mouseenter |
| Tool switch | 120ms | ease-out | click |

### 8.2 Zone B Animations

```css
/* Wiggle — subtle (hover feedback) */
@keyframes wiggle-subtle {
  0%, 100% { transform: rotate(0deg) translate(0, 0); }
  25% { transform: rotate(-0.5deg) translate(-0.5px, 0.5px); }
  50% { transform: rotate(0.3deg) translate(0.5px, -0.3px); }
  75% { transform: rotate(-0.3deg) translate(-0.3px, 0.3px); }
}

/* Wiggle — active (logo, decorative elements) */
@keyframes wiggle-active {
  0%, 100% { transform: rotate(0deg) translate(0, 0); }
  20% { transform: rotate(-1deg) translate(-1px, 0.5px); }
  40% { transform: rotate(0.8deg) translate(1px, -1px); }
  60% { transform: rotate(-0.6deg) translate(-0.5px, 1px); }
  80% { transform: rotate(0.4deg) translate(0.5px, -0.5px); }
}

/* Wiggle — intense (portals) */
@keyframes wiggle-intense {
  0%, 100% { transform: rotate(0) translate(0) scale(1); }
  15% { transform: rotate(-1.5deg) translate(-1.5px, 1px) scale(1.01); }
  30% { transform: rotate(1.2deg) translate(1px, -1.5px) scale(0.99); }
  50% { transform: rotate(-1deg) translate(-1px, 0.5px) scale(1.01); }
  70% { transform: rotate(0.8deg) translate(1.5px, -1px) scale(1); }
  85% { transform: rotate(-0.5deg) translate(-0.5px, 1px) scale(0.99); }
}

/* Pencil stroke reveal (SVG path drawing) */
@keyframes pencil-draw {
  from { stroke-dashoffset: var(--path-length); }
  to { stroke-dashoffset: 0; }
}
```

### 8.3 Portal Transition Sequence

```
1. Click portal (Zone B)
   └→ Ring pulse on portal shape (200ms)

2. Canvas overlay fade-in (150ms)
   └→ radial-gradient from click point, primary-400 tint, 0→0.8 opacity

3. Canvas zoom toward portal (300ms, ease-in-out)
   └→ CSS transform scale(1→3) centered on portal

4. Fetch target room (async, during animation)

5. Crossfade: old room → new room (200ms)

6. Zoom-out to normal (300ms, ease-out-back)
   └→ scale(3→1) with slight overshoot

7. Overlay fade-out (200ms)

   Total: ~800ms + network. Fallback: reverse zoom + toast on error.
```

### 8.4 Loading States

```
Canvas loading (Zone B style):
  ╭~~╮  ╭~~╮  ╭~~╮     3 wiggly circles, staggered bounce
  ╰~~╯  ╰~~╯  ╰~~╯     color: primary-300, Patrick Hand "Loading..."

Room card skeleton (Zone A style):
  ┌──────────────┐
  │ ░░░░░░░░░░░░ │     shimmer: left→right, 1.5s
  ├──────────────┤     bg: neutral-100, pulse: neutral-50
  │ ░░░░░░░░     │
  │ ░░░░         │
  └──────────────┘

Save indicator (Zone A, TopBar):
  "Saving..." (neutral-400) → pencil-icon spin → "Saved ✓" (success, fade 2s)
```

### 8.5 Reduced Motion

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
  /* Canvas wiggle FPS reduced to 4 (still alive, just calmer) */
}
```

---

## 9. Behavior Editor UI (Zone A Panel)

### 9.1 Behavior Card

```
  ┌─────────────────────────────────────────────┐
  │  ⚡ onClick                          [🗑]  │  Zone A card with
  │  ─────────────────────────────────────────  │  dashed border (subtle
  │                                             │  nod to hand-drawn)
  │  Action: Play Sound                        │
  │  ┌─────────────────────────────────────┐    │  bg: bg-elevated
  │  │  🔊 boop.mp3        ▶ Preview      │    │  radius: lg
  │  └─────────────────────────────────────┘    │  border: 1px dashed neutral-200
  │  Volume: ────●────────── 0.7               │
  │                                             │
  │  ☐ Guest can trigger                       │
  │  Cooldown: 200ms                           │
  └─────────────────────────────────────────────┘
```

### 9.2 Add Behavior Flow

```
  Step 1: Select Trigger
  ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌────────────┐
  │  👆 Click  │ │  🖐 Hover  │ │  📦 Drop   │ │  🔑 Pass   │
  └────────────┘ └────────────┘ └────────────┘ └────────────┘
  (horizontal pills, primary-50 bg on active, Nunito text)

  Step 2: Select Action
  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐
  │  🔊 Sound   │ │  💬 Text    │ │  🚪 Navigate│
  ├─────────────┤ ├─────────────┤ ├─────────────┤
  │  🔢 Counter │ │  👁 Reveal  │ │  👻 Toggle  │
  └─────────────┘ └─────────────┘ └─────────────┘
  (grid, Zone A cards, 200ms slide between steps)

  Step 3: Configure params (inline form, Zone A inputs)
```

---

## 10. Iconography

### 10.1 UI Chrome Icons (Zone A)

- **Library**: Phosphor Icons (Thin or Light variant)
- **Style**: 1.5px stroke, rounded caps, no fill
- **Size**: 20×20 viewBox, rendered at 20px
- **Color**: neutral-600 (rest) → neutral-800 (hover) → primary-400 (active)

| Icon | Phosphor Name | Usage |
|------|--------------|-------|
| Select | `CursorClick` | Selection tool |
| Pencil | `PencilSimple` | Freehand draw |
| Rectangle | `Square` | Rectangle tool |
| Ellipse | `Circle` | Ellipse tool |
| Text | `TextT` | Text tool |
| Portal | `Door` | Portal tool |
| Eraser | `Eraser` | Eraser tool |
| Behavior | `Lightning` | Behavior editor |
| Visitors | `Users` | Online presence |
| Save | `FloppyDisk` | Save draft |
| Publish | `PaperPlaneTilt` | Publish room |

### 10.2 Canvas-Internal Icons (Zone B)

Custom hand-drawn SVG icons for:
- MoWo logo (wiggly text + house outline)
- Portal icon (wiggly door/archway)
- Behavior sparkle (wiggly star burst)
- Empty state illustrations

---

## 11. Responsive Behavior

### 11.1 Breakpoints

```css
--bp-sm:  640px;   /* mobile landscape */
--bp-md:  768px;   /* tablet */
--bp-lg:  1024px;  /* desktop */
--bp-xl:  1280px;  /* wide desktop */
```

### 11.2 Adaptive Layout

| Viewport | ToolBar | SidePanel | Canvas | Presence |
|----------|---------|-----------|--------|----------|
| ≥ 1024px | Left vertical | Right slide | Center flex | Bottom float |
| 768–1023 | Bottom horizontal | Bottom sheet | Full width | Bottom overlay |
| < 768px | Bottom mini (4+more) | Full-screen sheet | Full viewport | Badge only |

### 11.3 Mobile Gestures

- Two-finger: pan. Pinch: zoom.
- Double-tap: zoom to shape.
- Long-press: context menu (replaces right-click).

---

## 12. Empty States & Onboarding (Zone A + B hybrid)

### 12.1 New Room

```
  ┌─────────────────────────────────────────────────┐
  │  Zone A card, centered on Zone B canvas          │
  │                                                  │
  │          ╭~~~~~╮                                 │  ← Zone B wiggly
  │          │  ✏️  │  ← pencil illustration          │    illustration
  │          ╰~~~~~╯    (CSS wiggle-active)           │
  │                                                  │
  │     This is your room!                           │  Fraunces, text-xl
  │     Start drawing to make it yours.              │  Nunito, neutral-500
  │                                                  │
  │     ┌─── Quick Tips ────────────────────────┐    │
  │     │ ✏️  Pick a tool and start drawing      │    │  Nunito, text-sm
  │     │ 〰  Enable wiggle for animated lines   │    │
  │     │ ⚡  Add behaviors for interactivity    │    │
  │     │ 🚪  Create portals to link rooms       │    │
  │     └────────────────────────────────────────┘    │
  │                                                  │
  │     [ Got it, let's draw! ]                      │  primary btn
  └─────────────────────────────────────────────────┘
```

---

## 13. Avatar System (Zone B, mandatory)

Every user MUST draw a hand-drawn character avatar. Avatars are always wiggly — this is the social heartbeat of MoWo.

### 13.1 Avatar Editor (Full-Screen Modal)

```
  ┌─────────────────────────────────────────────────────────┐
  │                                                         │
  │   Draw your character!              Fraunces, text-xl   │
  │   This is how others will see you.  Nunito, neutral-500 │
  │                                                         │
  │   ┌─────────────────────────────────────┐               │
  │   │                                     │               │
  │   │     64×64 canvas area              │  displayed at  │
  │   │     (Zone B: paper bg + grain)     │  256×256 (4x)  │
  │   │                                     │  for drawing   │
  │   │     dot-grid background            │  comfort        │
  │   │     freehand drawing only          │               │
  │   │                                     │               │
  │   └─────────────────────────────────────┘               │
  │                                                         │
  │   ● ● ● ● ● ● ●  ← crayon color picker (same palette) │
  │   [━━●━━━] width: 3px  (range: 1-6px)                  │
  │   [↶ undo]  [✕ clear]  Strokes: 5/20                   │
  │                                                         │
  │   Preview:                                              │
  │   ┌────────────┐                                        │
  │   │  ╭~~╮      │  ← live wiggle preview                │
  │   │  │♪ │      │    at actual sizes:                    │
  │   │  ╰~~╯      │    32×32 (presence bar)                │
  │   │  wiggly!   │    24×24 (cursor label)                │
  │   └────────────┘    shows how avatar looks in real use  │
  │                                                         │
  │   [ ✦ Save Avatar ]  (must have ≥1 stroke)  │
  │                                                         │
  │   No Skip — mandatory for all new users                 │
  │                                                         │
  └─────────────────────────────────────────────────────────┘

  Modal type: Zone A chrome (bg-surface, radius-xl, shadow-xl)
  Canvas inside: Zone B (paper bg, grain noise, dot grid)
  Cannot dismiss via overlay click or Escape — must Save or Skip
  Post-register: mandatory first encounter
  Re-edit: via user menu dropdown anytime
```

### 13.2 Avatar Display Sizes

| Context | Size | Wiggle | Zone | Notes |
|---------|------|--------|------|-------|
| Canvas presence (in room) | 64×64 | 12 FPS | B | Native size, full stroke render |
| Cursor label (in room) | 24×24 | 12 FPS | B | Downscaled on canvas |
| Presence bar (floating UI) | 32×32 | 12 FPS | A | Pre-rendered OffscreenCanvas |
| Room card (lobby grid) | 24×24 | 6 FPS | A | Bitmap cache, reduced rate |
| TopBar user menu | 28×28 | 12 FPS | A | Pre-rendered |
| Profile / Avatar Editor | 128×128 | 12 FPS | B | 2x upscale, `image-rendering: pixelated` |

### 13.3 Avatar in Presence Bar

```
  ┌─ Presence Bar (floating bottom, Zone A) ──────────────────┐
  │                                                            │
  │  ╭~~╮ ╭~~╮ ╭~~╮                                          │
  │  │🎨│ │♪ │ │⭐│  visitor-a  visitor-b  +2 more           │
  │  ╰~~╯ ╰~~╯ ╰~~╯                                          │
  │  ↑ wiggly avatars instead of generic colored dots          │
  │                                                            │
  │  Avatar stack: overlap by 6px when > 5 visitors            │
  │  Online indicator: 6px green dot, bottom-right of avatar   │
  │  Owner avatar: 2px primary-400 ring                        │
  └────────────────────────────────────────────────────────────┘
```

### 13.4 Avatar as Cursor (Visit Mode)

```
  Replaces the old colored-arrow cursor model:

      ╭~~╮
      │  │ ← wiggly avatar (24×24)
      ╰~~╯
    "Alice"  ← name label (Patrick Hand, text-xs)
              bg: assigned cursor color at 20%

  The avatar IS the cursor — no separate arrow icon.
  Movement: 100ms interpolation for smooth remote tracking.
  Own cursor: not shown (you see your system cursor).
```

### 13.5 Constraints Summary

| Constraint | Value | Enforced |
|------------|-------|----------|
| Frame size | 64×64 px, fixed for ALL users | Client + Server |
| Max strokes | 20 | Client (UI counter) + Server (validation) |
| Max points/stroke | 500 | Client (auto-simplify) + Server |
| Stroke width range | 1–6 px | Client (slider range) |
| Wiggle | ALWAYS ON, cannot disable | Server (auto-generate frames) |
| Payload max | 50 KB | Server (413 rejection) |
| Colors | Full crayon palette | Client (same picker as room tools) |

---

## 14. Accessibility

### 13.1 Color Contrast

| Combination | Ratio | Pass |
|-------------|-------|------|
| neutral-800 on bg-base | 12.5:1 | AAA |
| neutral-500 on bg-base | 4.8:1 | AA |
| primary-400 on bg-surface | 4.6:1 | AA |
| white on primary-400 | 4.5:1 | AA |
| ink on paper | 12.5:1 | AAA |
| ink-soft on paper | 5.8:1 | AA |

### 13.2 Focus & Keyboard

```css
:focus-visible {
  outline: none;
  box-shadow: var(--shadow-focus); /* Zone A */
}
/* or */
:focus-visible {
  outline: 3px dashed var(--crayon-blue); /* Zone B */
  outline-offset: 3px;
}
```

| Shortcut | Action |
|----------|--------|
| `V` | Select tool |
| `P` | Pencil tool |
| `R` | Rectangle tool |
| `O` | Ellipse tool |
| `E` | Eraser |
| `T` | Text tool |
| `Ctrl+S` | Save draft |
| `Ctrl+Z/Y` | Undo/Redo |
| `Space + drag` | Pan canvas |
| `Ctrl + scroll` | Zoom |
| `Escape` | Cancel / Close panel |

### 13.3 Screen Reader

- Tool buttons: `aria-label` + `aria-pressed` for active tool
- Canvas: `role="application"` + `aria-roledescription="drawing canvas"`
- Mode: `aria-live="polite"` for mode/save status changes
- Skip link: visible on focus, jumps to canvas

---

## 15. File Structure

```
apps/web/src/
├── styles/
│   ├── tokens.css            ← All CSS custom properties (Zone A + B)
│   ├── reset.css             ← Modern CSS reset
│   ├── typography.css        ← Font imports + type classes
│   ├── animations.css        ← Shared keyframes (wiggle, pencil-draw)
│   ├── textures.css          ← Paper texture, dot grid, noise (Zone B)
│   └── global.css            ← Entry point, imports all above
│
├── components/
│   ├── ui/                   ← Zone A: Generic UI primitives
│   │   ├── Button.tsx
│   │   ├── Input.tsx
│   │   ├── Card.tsx
│   │   ├── Modal.tsx
│   │   ├── Toast.tsx
│   │   ├── Tooltip.tsx
│   │   └── Spinner.tsx
│   │
│   ├── layout/               ← Zone A: Page structure
│   │   ├── TopBar.tsx
│   │   ├── NavBar.tsx
│   │   └── PageShell.tsx
│   │
│   ├── editor/               ← Zone A: Edit mode panels
│   │   ├── ToolBar.tsx
│   │   ├── SidePanel.tsx
│   │   ├── BehaviorEditor.tsx
│   │   ├── BehaviorCard.tsx
│   │   ├── ColorPicker.tsx
│   │   └── PropertyPanel.tsx
│   │
│   ├── room/                 ← Hybrid: Room-level
│   │   ├── RoomCanvas.tsx        ← Zone B container
│   │   ├── CanvasOverlay.tsx     ← Zone B: cursors, selection
│   │   ├── PortalTransition.tsx  ← Zone B: portal animation
│   │   ├── PresenceBar.tsx       ← Zone A: floating bar
│   │   ├── ZoomControls.tsx      ← Zone A: zoom UI
│   │   └── RoomCard.tsx          ← Zone A: explore grid
│   │
│   ├── auth/                 ← Zone A: Auth forms
│   │   ├── LoginForm.tsx
│   │   ├── RegisterForm.tsx
│   │   └── AuthLayout.tsx
│   │
│   └── empty/                ← Hybrid: Empty states
│       ├── NewRoomGuide.tsx
│       └── EmptyExplore.tsx
│
├── engine/                   ← Zone B: Canvas rendering (no React)
│   ├── CanvasEngine.ts
│   ├── Camera.ts
│   ├── WiggleSystem.ts
│   ├── HitTester.ts
│   ├── StaticLayer.ts
│   └── DynamicLayer.ts
│
├── behaviors/                ← Zone B: Behavior runtime
│   ├── BehaviorEngine.ts
│   ├── actions/              ← Individual action executors
│   └── safety.ts             ← Chain depth + cooldown
│
├── store/                    ← Zustand stores
│   ├── roomStore.ts
│   ├── viewportStore.ts
│   ├── toolStore.ts
│   ├── selectionStore.ts
│   ├── authStore.ts
│   └── presenceStore.ts
│
├── hooks/                    ← Custom React hooks
├── pages/                    ← Route pages
├── api/                      ← API client modules
├── types/                    ← Frontend-specific types
│
├── App.tsx
├── router.tsx
└── main.tsx
```

---

## 16. Zone Boundary Rules

The following table clarifies which aesthetic zone each element belongs to:

| Element | Zone | Font | Borders | Shadows |
|---------|------|------|---------|---------|
| TopBar | A | Fraunces + Nunito | radius-md | shadow-sm |
| ToolBar | A | Nunito | radius-lg | shadow-md |
| SidePanel | A | Nunito | radius-lg | shadow-lg |
| Buttons | A | Nunito | radius-md | shadow-xs |
| Inputs | A | Nunito | radius-md | shadow-focus |
| Modals | A | Fraunces + Nunito | radius-xl | shadow-xl |
| Toasts | A | Nunito | radius-lg | shadow-lg |
| Canvas surface | B | — | — | — |
| Portal shapes | B | Caveat | sketchy | shadow-portal |
| Visitor cursors | B | Patrick Hand | sketchy | — |
| Text bubbles | B | Patrick Hand | sketchy | shadow-sketchy |
| Behavior sparkle | B | Patrick Hand | — | — |
| MoWo logo | B | Caveat | — | wiggle-active |
| Avatar editor canvas | B in A | — | dot-grid + grain | — |
| Avatar in presence bar | B in A | — | radius-full clip | — |
| Avatar as cursor | B | Patrick Hand (label) | — | wiggle 12FPS |
| Auth page doodles | B | — | — | — |
| Room thumbnails | B→A | — | radius-md (card) | shadow-sm |
| Room cards (lobby) | A+decor | Nunito | radius-lg + pushpin/tape | shadow-sm |
| Empty state illust. | B in A | Caveat + wiggly SVG | — | — |

---

## 17. Logo Specification

### 16.1 Primary Logo — "墨窝 MoWo"

```
  Construction:

  ╭~~ 墨窝 MoWo ~~╮      Full logo (horizontal)
                          Font: Caveat, weight-700
                          Chinese "墨窝" + Latin "MoWo" side by side
                          Wiggle CSS animation (wiggle-active, 3s infinite)

  ╭~~╮
  │🏠│                    Icon mark (standalone)
  ╰~~╯                    Wiggly house outline, single-stroke SVG
                          Stroke: 2.5px, ink color
                          Fill: paper color (transparent in dark mode)
                          3-frame wiggle variant (same system as canvas shapes)
```

### 16.2 Logo Variants

| Variant | Usage | Min Width | Construction |
|---------|-------|-----------|-------------|
| Full (icon + text) | NavBar, Auth pages, landing | 120px | House icon + "墨窝 MoWo" text |
| Text only | TopBar (compact), footer | 80px | "MoWo" in Caveat, weight-700 |
| Icon only | Favicon, mobile tab bar, loading | 24px | House outline, 2.5px stroke |
| Splash | Loading screen, 404 page | 200px | Full logo + tagline below |

### 16.3 Clear Space & Sizing

```
  Clear space = 1x height of the icon on all sides

  ┌────────────────────────────────┐
  │                                │
  │    ╭~~╮ 墨窝 MoWo             │  ← min clear space = icon height
  │                                │
  └────────────────────────────────┘

  Minimum sizes:
  - Icon: 16×16 px (favicon) — simplified to single path, no wiggle
  - Text: 24px height minimum — below this, use icon only
  - Full: 32px height minimum
```

### 16.4 Color Usage

| Context | Icon Stroke | Text Color |
|---------|-------------|------------|
| On bg-base (light) | neutral-800 | neutral-800 |
| On bg-surface (light) | neutral-800 | neutral-800 |
| On primary-400 (button) | white | white |
| On dark mode bg | neutral-100 | neutral-100 |
| Monochrome (print) | black | black |

### 16.5 Favicon

```
  32×32 SVG favicon:
  - House outline only (simplified, no wiggle)
  - Stroke: 2.5px rounded
  - On transparent background
  - Export: favicon.svg (vector) + favicon-32.png + favicon-16.png
  - Apple touch icon: 180×180, house on bg-base circle
```

---

*Design System Version: 2.1.0 — Cozy Atelier (Fusion)*
*Zone A: Claude warmth · Zone B: Hand-drawn chaos*
*Last updated: 2026-03-15*
