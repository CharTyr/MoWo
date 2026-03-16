# MoWo Design System v2 — Workshop Manual

> "翻开一本活着的创意手册。"

---

## 设计哲学

**从 "Paper & Crayon" 到 "Workshop Manual"**

融合两大灵感源：
- **Kiln Studio** — 温暖、大胆、角色驱动的编辑排版
- **Making Software** — 蓝图技术手册、等宽注释、工程网格

核心隐喻：MoWo 是一本精装创意工坊手册。封面(首页)温暖亲切，内页(画布)是蓝图工作台。

### 双模式

| 模式 | 场景 | 灵感 | 特征 |
|------|------|------|------|
| **Cover Mode** | 首页、落地页、Auth | Kiln | 巨大衬线标题 + 角色插画 + 极简导航 |
| **Workshop Mode** | 画布、房间编辑 | Making Software | 蓝图网格 + FIG-标签 + 等宽坐标 |

---

## 字体系统

| 角色 | 字体 | 用途 | 权重 |
|------|------|------|------|
| **Display** | Fraunces | Logo、英雄标题、页面标题 | 700–900 |
| **Body** | Source Serif 4 | 正文、描述、说明 | 400–600 |
| **UI** | DM Sans | 按钮、表单、导航、控件 | 400–700 |
| **Mono** | JetBrains Mono | 图注、坐标、进度、代码 | 300–600 |
| **Hand** | Caveat | **仅画布内**手绘文本 | 400–700 |

```html
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,100..900&family=Source+Serif+4:opsz,wght@8..60,200..900&family=DM+Sans:opsz,wght@9..40,100..1000&family=JetBrains+Mono:wght@100..800&family=Caveat:wght@400..700&display=swap" rel="stylesheet">
```

### CSS 变量

```css
--font-display: 'Fraunces', Georgia, serif;
--font-body: 'Source Serif 4', Georgia, serif;
--font-ui: 'DM Sans', system-ui, sans-serif;
--font-mono: 'JetBrains Mono', monospace;
--font-hand: 'Caveat', cursive;
```

---

## 色彩系统

### Surfaces

| Token | Hex | 用途 |
|-------|-----|------|
| `--surface-primary` | `#F5F0E8` | 主背景（暖奶油） |
| `--surface-secondary` | `#FAF8F4` | 画布背景、面板底 |
| `--surface-deep` | `#EBE4D8` | 分隔、hover 态 |
| `--surface-white` | `#FFFFFF` | 卡片、输入框 |
| `--surface-dark` | `#1C1917` | 暗模式、反转 |

### Text

| Token | Hex | 用途 |
|-------|-----|------|
| `--text-primary` | `#1C1917` | 主文本 |
| `--text-secondary` | `#57534E` | 次要文本 |
| `--text-tertiary` | `#A8A29E` | 禁用/提示 |
| `--text-inverse` | `#FAF8F4` | 暗底上文本 |

### Blueprint（蓝图功能色）

| Token | Hex | 用途 |
|-------|-----|------|
| `--blueprint` | `#2563EB` | 主蓝色 |
| `--blueprint-deep` | `#1D4ED8` | hover/active |
| `--blueprint-light` | `#93C5FD` | 浅标注 |
| `--blueprint-tint` | `rgba(37,99,235,0.06)` | 背景淡染 |
| `--blueprint-line` | `rgba(37,99,235,0.15)` | 网格线 |

### Characters（角色色，源自 Kiln）

| Token | Hex | 用途 |
|-------|-----|------|
| `--char-green` | `#6AB89D` | 绿色角色/Avatar |
| `--char-coral` | `#F0B4A8` | 珊瑚色角色 |
| `--char-amber` | `#F0A468` | 琥珀色角色 |

### Crayons（画笔色板）

保留 8 色用于画布绘图工具：
`#E54D4D` `#F0853C` `#F2C94C` `#4CAF6F` `#4A90D9` `#8B6FC0` `#E06B8D` `#4DB6AC`

---

## 间距 & 圆角

### 间距（4px 基准）

```
--space-1: 4px   --space-2: 8px   --space-3: 12px  --space-4: 16px
--space-5: 20px  --space-6: 24px  --space-8: 32px  --space-10: 40px
--space-12: 48px --space-16: 64px --space-20: 80px --space-24: 96px
```

### 圆角（告别有机抖动边框）

```
--radius-sm: 4px      细微圆角
--radius-md: 8px      标准（按钮、输入框）
--radius-lg: 12px     卡片
--radius-xl: 16px     面板
--radius-2xl: 24px    大容器
--radius-full: 999px  胶囊
```

---

## 阴影

```css
--shadow-sm: 0 1px 2px rgba(28,25,23,0.06);
--shadow-md: 0 4px 8px -2px rgba(28,25,23,0.08);
--shadow-lg: 0 12px 24px -4px rgba(28,25,23,0.10);
--shadow-card: 0 1px 3px rgba(28,25,23,0.04), 0 6px 16px -4px rgba(28,25,23,0.06);
--shadow-blueprint: 0 0 0 1px var(--blueprint-line), 0 4px 12px rgba(37,99,235,0.08);
```

---

## 动效

```css
--ease-out: cubic-bezier(0.16, 1, 0.3, 1);
--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
--dur-fast: 200ms;
--dur-normal: 300ms;
```

### 关键动画

| 名称 | 用途 | 描述 |
|------|------|------|
| `fadeUp` | 页面入场 | 从下方 24px 渐现 |
| `float` | 角色呼吸 | 上下 10px 缓动循环 |
| `breathe` | 画布元素 | scale 1→1.005 微缩放 |
| `spring` | 按钮/交互 | ease-spring 弹性回弹 |

---

## 组件规范

### 按钮

| 变体 | 背景 | 文字 | 边框 | 场景 |
|------|------|------|------|------|
| Primary | `--text-primary` | `--surface-primary` | 无 | 主要操作 |
| Secondary | `--surface-white` | `--text-primary` | 1.5px solid | 次要操作 |
| Blueprint | `--blueprint` | white | 无 | 蓝图/技术操作 |
| Ghost | transparent | `--text-secondary` | 无 | 取消/弱操作 |

### 卡片

| 变体 | 特征 | 场景 |
|------|------|------|
| Standard | 白底 + card shadow + radius-xl | 内容展示 |
| Blueprint | 白底 + 蓝图边框 + FIG 标签 | 工坊模式面板 |
| Character | 角色色底 | 角色/Avatar 展示 |

### 标签

| 变体 | 样式 | 场景 |
|------|------|------|
| Default | 深奶油底 + 灰文字 | 通用 |
| Blueprint | 蓝底淡染 + 蓝文字 + 蓝边 | 技术/状态 |
| Success | 绿底淡染 | 在线 |
| Error | 红底淡染 | 离线 |

---

## 蓝图网格（Workshop Mode）

```css
background-image:
  linear-gradient(var(--blueprint-line) 1px, transparent 1px),
  linear-gradient(90deg, var(--blueprint-line) 1px, transparent 1px),
  linear-gradient(var(--blueprint-tint) 1px, transparent 1px),
  linear-gradient(90deg, var(--blueprint-tint) 1px, transparent 1px);
background-size: 80px 80px, 80px 80px, 20px 20px, 20px 20px;
```

### 图注标签样式

```
[●]——— FIG-001 · SHAPE NAME
```

- 字体：JetBrains Mono, 11px, uppercase
- 颜色：`--blueprint`
- 连接线：1px `--blueprint-line-strong`

---

## Z-Index 层级

```
--z-canvas: 0
--z-toolbar: 100
--z-panel: 200
--z-topbar: 300
--z-tooltip: 400
--z-modal: 500
--z-toast: 600
```

---

## 视觉原型

查看 `docs/design-v2-prototype.html` — 在浏览器中打开即可预览完整设计系统。

---

*MoWo Design System v2 — Workshop Manual*
*[FIG-END]*
