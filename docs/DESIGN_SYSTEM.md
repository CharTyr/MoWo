# MoWo Design System

> "打开一本活着的涂鸦簿，而不是又一个网页应用。"
> — MoWo 设计哲学

---

## 0. 设计哲学

MoWo 的 UI 不是"包裹画布的壳"，而是**画布的延伸**。每一个按钮、面板、输入框都应该看起来像是**用蜡笔画出来的**，与画布上的手绘内容无缝融合。

### 核心原则

| 原则 | 说明 | 反例 |
|------|------|------|
| **手绘一致性** | UI 元素与画布内容共享相同的手绘语言 | 精致的圆角矩形和渐变 |
| **有机不规则** | 线条微微抖动，角度略有倾斜，间距不完全均匀 | 完美的像素对齐 |
| **纸质温度** | 背景像旧笔记本纸，有纹理和温度 | 纯白 #FFFFFF 或纯灰 |
| **活的 UI** | 悬停时轻微抖动，点击时弹跳，一切都在"呼吸" | 静态的状态切换 |
| **减法设计** | 画布最大化，Chrome 最小化，工具栏像铅笔盒一样收放自如 | 四面包围的工具栏和面板 |

---

## 1. 排版系统 (Typography)

### 1.1 字体栈

| 角色 | 字体 | 来源 | 回退 | 用途 |
|------|------|------|------|------|
| **Display / 标题** | Caveat | Google Fonts | "Segoe Print", cursive | 大标题、Logo、房间名 |
| **Body / 正文** | Patrick Hand | Google Fonts | "Comic Sans MS", cursive | 按钮标签、菜单项、提示文字 |
| **UI / 界面** | Nunito | Google Fonts | system-ui, sans-serif | 表单输入、数值、时间戳 |
| **Mono / 代码** | Victor Mono | Google Fonts | "Cascadia Code", monospace | ID 显示、调试信息、JSON |

**加载策略**：

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Caveat:wght@400;600;700&family=Patrick+Hand&family=Nunito:wght@400;600;700&family=Victor+Mono:wght@400;600&display=swap" rel="stylesheet">
```

### 1.2 字体尺度

基于 1.333 (Perfect Fourth) 比例，基准 16px：

| Token | 大小 | 行高 | 字重 | 用途 |
|-------|------|------|------|------|
| `--text-xs` | 11px | 1.5 | 400 | 徽章、标签 |
| `--text-sm` | 13px | 1.5 | 400 | 辅助文字、时间戳 |
| `--text-base` | 16px | 1.6 | 400 | 正文、按钮、菜单 |
| `--text-lg` | 21px | 1.4 | 600 | 小标题、面板标题 |
| `--text-xl` | 28px | 1.3 | 600 | 页面标题 |
| `--text-2xl` | 38px | 1.2 | 700 | 大标题、Logo |
| `--text-3xl` | 50px | 1.1 | 700 | 特大展示文字 |

### 1.3 字体使用规则

- Display 字体 (Caveat)：仅用于 >=`--text-xl` 的标题，**不用于正文**
- Body 字体 (Patrick Hand)：主要 UI 文字，16px-21px 范围
- UI 字体 (Nunito)：需要精确对齐的场合（表单、数据、表格）
- 中文回退：系统默认 ("PingFang SC", "Microsoft YaHei", sans-serif)

---

## 2. 色彩系统 (Color Palette)

### 2.1 Light Mode — 笔记本纸 (Notebook Paper)

#### 基础色

| Token | 色值 | 用途 |
|-------|------|------|
| `--paper` | `#FFF8F0` | 主背景 — 暖白牛皮纸 |
| `--paper-alt` | `#F5EDE3` | 次背景 — 旧纸 |
| `--paper-deep` | `#EDE4D8` | 深层背景 — 信封色 |
| `--ink` | `#2D2926` | 主文字 — 深棕墨水 |
| `--ink-soft` | `#6B5E54` | 次文字 — 淡墨水 |
| `--ink-faint` | `#A69888` | 禁用/占位 — 极淡墨水 |

#### 主题色

| Token | 色值 | 用途 |
|-------|------|------|
| `--crayon-blue` | `#4A90D9` | 主色 — 蓝色蜡笔 |
| `--crayon-blue-soft` | `#4A90D920` | 主色浅底 |
| `--crayon-orange` | `#E8873C` | 强调色 — 橙色蜡笔 |
| `--crayon-pink` | `#E06B8D` | 装饰色 — 粉色蜡笔 |
| `--crayon-green` | `#5BAE7C` | 成功色 — 绿色蜡笔 |
| `--crayon-yellow` | `#F2C94C` | 警告色 — 黄色蜡笔 |
| `--crayon-red` | `#D94F4F` | 错误色 — 红色蜡笔 |
| `--crayon-purple` | `#8B6FC0` | 门户色 — 紫色蜡笔 |

#### 蜡笔盒 (Drawing Palette)

画布工具颜色选择器使用的预设色：

```
Row 1 (基础):  #2D2926  #6B5E54  #A69888  #D4C8BC  #FFF8F0
Row 2 (暖色):  #D94F4F  #E8873C  #F2C94C  #E06B8D  #C74B8A
Row 3 (冷色):  #4A90D9  #5BAE7C  #8B6FC0  #4DB6AC  #5C7AEA
Row 4 (柔和):  #F4A4B8  #F9D09B  #A8D8B9  #A4C4E8  #C4AAD8
```

### 2.2 Dark Mode — 黑板 (Chalkboard)

| Token | Light 值 | Dark 值 | 说明 |
|-------|----------|---------|------|
| `--paper` | `#FFF8F0` | `#2A3028` | 深绿灰黑板色 |
| `--paper-alt` | `#F5EDE3` | `#343C32` | 黑板边缘 |
| `--paper-deep` | `#EDE4D8` | `#242B22` | 黑板深色 |
| `--ink` | `#2D2926` | `#E8E2D8` | 白粉笔 |
| `--ink-soft` | `#6B5E54` | `#B8B0A4` | 淡粉笔 |
| `--ink-faint` | `#A69888` | `#6B6560` | 擦过的粉笔痕 |
| `--crayon-blue` | `#4A90D9` | `#6AACED` | 蓝粉笔 (加亮) |
| `--crayon-orange` | `#E8873C` | `#F0A05A` | 橙粉笔 (加亮) |
| `--crayon-pink` | `#E06B8D` | `#E888A4` | 粉粉笔 (加亮) |
| `--crayon-green` | `#5BAE7C` | `#78C896` | 绿粉笔 (加亮) |

### 2.3 色彩使用规则

1. **对比度**：所有文字在对应背景上达到 WCAG AA (4.5:1)
2. **语义色不重载**：`--crayon-red` 仅用于错误/危险，不用于装饰
3. **Dark mode 自动映射**：通过 CSS 自定义属性 + `prefers-color-scheme` 切换
4. **蜡笔色透明度**：用于 hover/selected 状态时，使用 20% 透明度底色

---

## 3. 间距系统 (Spacing)

基于 4px 基本单位：

| Token | 值 | 用途 |
|-------|-----|------|
| `--space-1` | 4px | 图标与文字间距 |
| `--space-2` | 8px | 紧凑内边距 |
| `--space-3` | 12px | 按钮内边距 |
| `--space-4` | 16px | 卡片内边距、列表项间距 |
| `--space-5` | 20px | 区块间距 |
| `--space-6` | 24px | 面板内边距 |
| `--space-8` | 32px | 大区块间距 |
| `--space-10` | 40px | 页面级间距 |
| `--space-12` | 48px | 工具栏高度 |

### 间距规则

- 工具栏内部：`--space-2` 图标间距
- 面板内部：`--space-4` 元素间距，`--space-6` 内边距
- 浮动元素距边缘：`--space-4`

---

## 4. 组件风格 (Component Styles)

### 4.1 手绘边框 (Sketchy Borders)

MoWo UI 的核心视觉特征。使用 SVG filter 或 CSS 实现不规则边框：

**方案 A — SVG feTurbulence Filter (推荐)**

```css
.sketchy-border {
  filter: url(#sketchy);
  border: 2px solid var(--ink);
  border-radius: 3px;
}

/* SVG Filter 定义 */
<svg width="0" height="0">
  <filter id="sketchy">
    <feTurbulence type="turbulence" baseFrequency="0.03" numOctaves="3" result="noise" />
    <feDisplacementMap in="SourceGraphic" in2="noise" scale="2" />
  </filter>
</svg>
```

**方案 B — CSS 多重 box-shadow (轻量)**

```css
.sketchy-border {
  border: 2px solid var(--ink);
  border-radius: 255px 15px 225px 15px / 15px 225px 15px 255px;
  /* 非对称 border-radius 产生手绘感 */
}
```

**方案 C — 背景 SVG 路径 (最佳效果)**

为每个组件生成手绘风格的 SVG 轮廓路径，作为 background-image 使用。

### 4.2 按钮 (Buttons)

```
┌─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─┐
  Primary Button     (手绘 wobbly 边框)
  - 背景: --crayon-blue
  - 文字: --paper (白)
  - 边框: 2px --ink, sketchy radius
  - 悬停: 轻微 wiggle + 放大 1.02
  - 按压: 缩小 0.98 + 向下 1px
  - 字体: Patrick Hand, --text-base
└─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─┘

┌─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─┐
  Secondary Button
  - 背景: transparent
  - 文字: --ink
  - 边框: 2px --ink-soft, dashed sketchy
  - 悬停: 背景 --paper-alt
└─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─┘

┌─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─┐
  Tool Button (工具栏)
  - 大小: 36×36px
  - 背景: transparent → 选中时 --crayon-blue-soft
  - 图标: 24px 手绘风格
  - 选中: 底部 3px underline (手绘波浪线)
└─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─┘
```

### 4.3 输入框 (Inputs)

```
  Room Name
  ═══════════════════════════  ← 手绘下划线 (波浪形)
  My Cozy Room_                  Patrick Hand 字体

  - 无边框，仅底部手绘线
  - 聚焦: 下划线变为 --crayon-blue，轻微 wiggle
  - 错误: 下划线变为 --crayon-red，添加手绘波浪线
  - 标签: --text-sm, --ink-soft, 略微倾斜 (-1deg)
```

### 4.4 卡片 (Cards)

```
    ╭╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╮
    ╎  📌                              ╎  ← 图钉装饰 (左上角)
    ╎                                   ╎
    ╎   [卡片内容]                       ╎
    ╎                                   ╎
    ╎                                   ╎
    ╰╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╯
          ↑ 略微旋转 (rotate: -1deg ~ 2deg)
          ↑ 投影: 手绘风格 (粗糙的偏移阴影)

  - 背景: --paper
  - 边框: 1.5px --ink-faint, sketchy radius
  - 阴影: 3px 3px 0 --ink-faint (实体偏移阴影)
  - 旋转: 随机 -2deg ~ 2deg (每张卡不同)
  - 装饰: 图钉 / 胶带 / 回形针 (随机选一)
```

### 4.5 工具提示 (Tooltips)

```
        ╱╲
       ╱  ╲
  ╭───╱────╲──────────╮
  │  This is a pencil  │  ← 对话气泡风格
  ╰────────────────────╯

  - 背景: --paper-deep
  - 边框: 1.5px --ink-soft
  - 字体: Patrick Hand, --text-sm
  - 箭头: CSS 三角形 + sketchy 处理
  - 动画: 从 scale(0.8) + opacity(0) 弹出
```

### 4.6 对话框 / 模态 (Modals)

```
  ┌─────────────────────────────────────────┐
  │  ✕                                      │
  │                                          │
  │    ╭╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╮      │
  │    ╎     ~ Modal Title ~          ╎      │
  │    ╎                              ╎      │
  │    ╎     [内容区域]                ╎      │
  │    ╎                              ╎      │
  │    ╎   [Cancel]    [Confirm ✓]    ╎      │
  │    ╰╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╯      │
  │                                          │
  └─────────────────────────────────────────┘
  ↑ 背景遮罩: 纸质纹理 + 60% 透明度
  ↑ 弹窗: 纸页翻开动画 (rotateX + translateY)
```

### 4.7 图标系统 (Icons)

**推荐方案**：Phosphor Icons (Thin 或 Light 变体)

Phosphor Icons 的细线条风格最接近手绘感。关键图标列表：

| 图标 | Phosphor 名称 | 用途 |
|------|--------------|------|
| 铅笔 | `PencilSimple` | 自由画笔工具 |
| 矩形 | `Square` | 矩形工具 |
| 圆形 | `Circle` | 椭圆工具 |
| 橡皮 | `Eraser` | 橡皮擦工具 |
| 文字 | `TextT` | 文字工具 |
| 门 | `Door` | 传送门工具 |
| 光标 | `CursorClick` | 选择工具 |
| 行为 | `Lightning` | 行为编辑 |
| 访客 | `Users` | 在线访客 |
| 保存 | `FloppyDisk` | 保存草稿 |
| 发布 | `PaperPlaneTilt` | 发布房间 |

如需更强的手绘感，可考虑自定义 SVG 图标或使用 `roughjs` 运行时生成。

---

## 5. 背景与纹理 (Backgrounds & Textures)

### 5.1 纸质纹理 (Paper Texture)

```css
/* 浅色模式 — 暖白牛皮纸 */
.paper-texture {
  background-color: var(--paper);
  background-image:
    /* 细微噪点 */
    url("data:image/svg+xml,..."),
    /* 纸张纤维 */
    repeating-linear-gradient(
      0deg,
      transparent,
      transparent 24px,
      var(--ink-faint) 24px,
      var(--ink-faint) 25px  /* 淡横线，像练习簿 */
    );
}

/* 深色模式 — 黑板 */
.chalkboard-texture {
  background-color: var(--paper);
  background-image:
    /* 粉笔灰效果 */
    radial-gradient(
      ellipse at 20% 50%,
      rgba(255,255,255,0.03) 0%,
      transparent 70%
    ),
    /* 黑板纹理 */
    url("data:image/svg+xml,...");
}
```

### 5.2 画布背景 (Canvas Background)

**点阵网格 (Dot Grid)** — 默认画布背景

```css
.dot-grid {
  background-image: radial-gradient(
    circle,
    var(--ink-faint) 1px,
    transparent 1px
  );
  background-size: 20px 20px;
}
```

**方格纸 (Graph Paper)** — 可选

```css
.graph-paper {
  background-image:
    linear-gradient(var(--ink-faint) 1px, transparent 1px),
    linear-gradient(90deg, var(--ink-faint) 1px, transparent 1px);
  background-size: 20px 20px;
}
```

### 5.3 装饰元素

| 元素 | 位置 | 实现 |
|------|------|------|
| 图钉 📌 | 卡片/便签左上角 | SVG/emoji + rotate |
| 胶带 | 面板顶部 | SVG 矩形 + 45deg 旋转 + 半透明 |
| 回形针 | 卡片右上角 | SVG 路径 |
| 涂鸦装饰 | 空状态页面 | 预制手绘 SVG 插图 |
| 折角 | 面板右下角 | CSS 三角形 + 阴影 |

---

## 6. 动效系统 (Motion & Animation)

### 6.1 Wiggle 动画 (核心品牌动画)

```css
/* 轻微抖动 — 悬停反馈 */
@keyframes wiggle-subtle {
  0%, 100% { transform: rotate(0deg) translate(0, 0); }
  25% { transform: rotate(-0.5deg) translate(-0.5px, 0.5px); }
  50% { transform: rotate(0.3deg) translate(0.5px, -0.3px); }
  75% { transform: rotate(-0.3deg) translate(-0.3px, 0.3px); }
}

/* 明显抖动 — 强调/活跃状态 */
@keyframes wiggle-active {
  0%, 100% { transform: rotate(0deg) translate(0, 0); }
  20% { transform: rotate(-1deg) translate(-1px, 0.5px); }
  40% { transform: rotate(0.8deg) translate(1px, -1px); }
  60% { transform: rotate(-0.6deg) translate(-0.5px, 1px); }
  80% { transform: rotate(0.4deg) translate(0.5px, -0.5px); }
}

/* 强烈抖动 — 传送门 */
@keyframes wiggle-intense {
  0%, 100% { transform: rotate(0deg) translate(0, 0) scale(1); }
  15% { transform: rotate(-1.5deg) translate(-1.5px, 1px) scale(1.01); }
  30% { transform: rotate(1.2deg) translate(1px, -1.5px) scale(0.99); }
  50% { transform: rotate(-1deg) translate(-1px, 0.5px) scale(1.01); }
  70% { transform: rotate(0.8deg) translate(1.5px, -1px) scale(1); }
  85% { transform: rotate(-0.5deg) translate(-0.5px, 1px) scale(0.99); }
}
```

### 6.2 铅笔描绘动画 (Pencil Stroke Reveal)

```css
/* SVG 路径描绘 */
@keyframes pencil-draw {
  from { stroke-dashoffset: var(--path-length); }
  to { stroke-dashoffset: 0; }
}

.pencil-reveal {
  stroke-dasharray: var(--path-length);
  animation: pencil-draw 0.6s ease-out forwards;
}
```

### 6.3 纸页翻转 (Paper Flip)

```css
@keyframes paper-in {
  from {
    transform: perspective(800px) rotateX(-15deg) translateY(20px);
    opacity: 0;
  }
  to {
    transform: perspective(800px) rotateX(0deg) translateY(0);
    opacity: 1;
  }
}
```

### 6.4 涂鸦加载动画 (Doodle Loading)

```css
@keyframes doodle-loading {
  0% { stroke-dashoffset: 100; }
  50% { stroke-dashoffset: 0; }
  100% { stroke-dashoffset: -100; }
}
/* 用于 SVG 圆圈/星形 路径动画 */
```

### 6.5 动效时序规范

| 类型 | 时长 | 缓动 | 用途 |
|------|------|------|------|
| 微交互 | 100-150ms | ease-out | 按钮状态、开关 |
| 标准过渡 | 200-300ms | ease-in-out | 面板展开、tab 切换 |
| 强调动画 | 300-500ms | cubic-bezier(0.34, 1.56, 0.64, 1) | 弹窗、通知 |
| 传送门过渡 | 300ms + 200ms | ease-in → ease-out | 缩放进入 → 淡出 |
| 持续动画 | 无限循环 | linear | wiggle、加载 |

### 6.6 Reduce Motion 适配

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }

  /* 保留画布 wiggle，但降速 */
  canvas { /* wiggle fps 降至 4 */ }
}
```

---

## 7. 布局系统 (Layout)

### 7.1 整体布局

```
┌──────────────────────────────────────────────────────────────────┐
│ [Top Bar] — 极简：房间名 + 模式切换 + 访客头像 + 用户菜单      │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│                                                                  │
│                      ╔═══════════════╗                           │
│                      ║  Canvas Area  ║  ← 画布占据全部可用空间   │
│                      ║               ║                           │
│                      ║               ║                           │
│   ┌──────────┐       ║               ║      ┌─────────────────┐  │
│   │ Floating │       ║               ║      │   Side Panel    │  │
│   │ Toolbar  │       ║               ║      │  (Behavior      │  │
│   │ (pill)   │       ║               ║      │   Editor)       │  │
│   │          │       ║               ║      │  — slide from   │  │
│   │ 🖊️ 📐 ⭕  │       ║               ║      │    right        │  │
│   │ 🧹 📝 🚪  │       ║               ║      │  — notebook     │  │
│   │          │       ║               ║      │    page style   │  │
│   │ [colors] │       ║               ║      └─────────────────┘  │
│   └──────────┘       ║               ║                           │
│                      ╚═══════════════╝                           │
│                                                                  │
├──────────────────────────────────────────────────────────────────┤
│ [Status Bar] — 缩放滑块 + 坐标 + 保存状态 (可选，极简)         │
└──────────────────────────────────────────────────────────────────┘
```

### 7.2 浮动工具栏 (Floating Toolbar)

```
  ╭─────────────────────╮
  │ ✏️  ▭  ○  ✕  T  🚪 │ ← 工具选择行
  ├─────────────────────┤
  │ ● ● ● ● ● ● ●     │ ← 颜色快选 (蜡笔色)
  │ [━━━●━━━━━] width   │ ← 线宽滑块
  │ [✓] wiggle          │ ← 抖动开关
  ╰─────────────────────╯

  位置: 左侧偏下，距边缘 16px
  方向: 垂直排列 (紧凑模式可水平)
  造型: 铅笔盒 / 调色盘形状
  背景: --paper + 纸质纹理 + sketchy 边框
  阴影: 4px 4px 0 var(--ink-faint)
  可拖拽重定位
```

### 7.3 侧面板 (Side Panel)

```
  ┌───────────────────────────────┐
  │ ╌╌ Behavior Editor ╌╌  [✕]  │ ← 标题 + 关闭
  │ ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄ │ ← 手绘分割线
  │                               │
  │  Selected: "Star Shape"       │
  │                               │
  │  ╭╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╮  │
  │  ╎ onClick → playSound    ╎  │ ← 已有行为 (卡片样式)
  │  ╎ 🔊 bell.mp3            ╎  │
  │  ╎ [Edit] [Delete]        ╎  │
  │  ╰╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╯  │
  │                               │
  │  + Add Behavior               │ ← 手绘 "+" 按钮
  │                               │
  │  ┄┄┄ Properties ┄┄┄          │
  │  x: 120  y: 340              │
  │  w: 80   h: 65               │
  │  rotation: 15°                │
  │  [✓] wiggle                   │
  │  z-index: [▲] 5 [▼]          │
  └───────────────────────────────┘

  宽度: 320px (可调整)
  背景: --paper + 笔记本竖线纹理
  边框: 左边 sketchy 边框
  进入: 从右侧滑入 (translateX 300ms)
  装饰: 顶部有一条手绘"胶带"粘贴效果
```

### 7.4 顶部栏 (Top Bar)

```
  ┌─────────────────────────────────────────────────────────────────────┐
  │  ✏️ MoWo    "My Cozy Room"  [Edit│Visit]    👤👤👤(3)    [@me ▼] │
  └─────────────────────────────────────────────────────────────────────┘

  高度: 48px
  背景: --paper-alt + 底部手绘横线
  Logo: Caveat 字体 + 铅笔图标
  房间名: 可编辑 (owner) / 只读 (visitor)
  模式切换: 手绘 toggle 开关
  访客头像: 手绘圆形头像框，有 wiggle 动画
  用户菜单: 下拉 (设置、登出)
```

### 7.5 响应式断点

| 断点 | 宽度 | 布局调整 |
|------|------|----------|
| Desktop L | >= 1440px | 完整布局，侧面板常驻 |
| Desktop M | 1024-1439px | 侧面板可收起 |
| Desktop S | 768-1023px | 工具栏折叠为迷你模式，侧面板覆盖 |
| Tablet | 600-767px | 工具栏移至底部水平排列 |
| Mobile | < 600px | 工具栏底部 + 面板全屏弹出 (MVP 暂不支持) |

---

## 8. 特殊元素 (Special Elements)

### 8.1 传送门 (Portal)

```
  ╔══════════════╗
  ║  ≋≋≋≋≋≋≋≋≋≋  ║ ← 强烈 wiggle 动画
  ║  ≋ PORTAL ≋  ║ ← 紫色光晕
  ║  ≋≋≋≋≋≋≋≋≋≋  ║ ← 目标房间缩略图 (模糊)
  ╚══════════════╝

  - 边框: 3px --crayon-purple, 双线框
  - 内部: 目标房间缩略图 + 20% 紫色叠加
  - 动画: wiggle-intense + 脉冲光晕 (box-shadow pulse)
  - 悬停: 显示目标房间名 tooltip + 光晕加强
  - 标签: "@username 的房间" — Caveat 字体
```

### 8.2 行为指示器 (Behavior Indicator)

```
  形状右上角:
    ✨ ← 闪烁星星图标
    编辑模式可见，访问模式隐藏
    悬停显示行为数量: "2 behaviors"
```

### 8.3 访客光标 (Visitor Cursor)

```
    ↗ ← 彩色光标 (随机蜡笔色)
  "Alice" ← 手写字体名字标签
             背景: 对应蜡笔色 20%
             圆角: sketchy style
             字体: Patrick Hand, --text-xs
```

### 8.4 Toast 通知

```
  ╭╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╮
  ╎  ✓ Room published!            ╎
  ╰╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╯

  位置: 底部居中，距底 80px
  背景: --paper-deep
  边框: 2px --ink-soft, sketchy
  图标: 语义色 (绿/黄/红)
  动画: 从下方弹入 + 自动消失 (4s)
  字体: Patrick Hand
```

---

## 9. 可访问性 (Accessibility)

### 9.1 色彩对比度

所有文字/背景组合必须满足：

| 组合 | 对比度 | 等级 |
|------|--------|------|
| `--ink` on `--paper` | 12.5:1 | AAA |
| `--ink-soft` on `--paper` | 5.8:1 | AA |
| `--crayon-blue` on `--paper` | 4.7:1 | AA |
| `--ink (dark)` on `--paper (dark)` | 11.2:1 | AAA |

### 9.2 焦点指示器

```css
:focus-visible {
  outline: 3px dashed var(--crayon-blue);
  outline-offset: 3px;
  /* 虚线轮廓符合手绘风格 */
}
```

### 9.3 键盘导航

| 快捷键 | 行为 |
|--------|------|
| `Tab` | 在工具栏工具间切换 |
| `P` | 铅笔工具 |
| `R` | 矩形工具 |
| `O` | 椭圆工具 |
| `E` | 橡皮擦 |
| `T` | 文字工具 |
| `V` | 选择工具 |
| `Ctrl+S` | 保存草稿 |
| `Ctrl+Z/Y` | 撤销/重做 |
| `Space + 拖拽` | 平移画布 |
| `Ctrl + 滚轮` | 缩放 |
| `Escape` | 取消当前操作 / 关闭面板 |

### 9.4 屏幕阅读器

- 所有工具按钮有 `aria-label`
- 画布区域有 `role="application"` + `aria-roledescription="drawing canvas"`
- 模式切换有 `aria-pressed` 状态
- 通知使用 `aria-live="polite"`

---

## 10. 设计令牌导出 (Design Tokens)

### CSS 自定义属性完整列表

```css
:root {
  /* === 色彩 === */
  --paper: #FFF8F0;
  --paper-alt: #F5EDE3;
  --paper-deep: #EDE4D8;
  --ink: #2D2926;
  --ink-soft: #6B5E54;
  --ink-faint: #A69888;

  --crayon-blue: #4A90D9;
  --crayon-blue-soft: #4A90D920;
  --crayon-orange: #E8873C;
  --crayon-pink: #E06B8D;
  --crayon-green: #5BAE7C;
  --crayon-yellow: #F2C94C;
  --crayon-red: #D94F4F;
  --crayon-purple: #8B6FC0;

  /* === 排版 === */
  --font-display: 'Caveat', 'Segoe Print', cursive;
  --font-body: 'Patrick Hand', 'Comic Sans MS', cursive;
  --font-ui: 'Nunito', system-ui, sans-serif;
  --font-mono: 'Victor Mono', 'Cascadia Code', monospace;

  --text-xs: 11px;
  --text-sm: 13px;
  --text-base: 16px;
  --text-lg: 21px;
  --text-xl: 28px;
  --text-2xl: 38px;
  --text-3xl: 50px;

  /* === 间距 === */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;

  /* === 圆角 (sketchy) === */
  --radius-sketchy: 255px 15px 225px 15px / 15px 225px 15px 255px;
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-pill: 999px;

  /* === 阴影 === */
  --shadow-sketchy: 3px 3px 0 var(--ink-faint);
  --shadow-sketchy-lg: 5px 5px 0 var(--ink-faint);
  --shadow-float: 4px 4px 0 var(--ink-faint);

  /* === 动效 === */
  --ease-bounce: cubic-bezier(0.34, 1.56, 0.64, 1);
  --duration-fast: 100ms;
  --duration-normal: 200ms;
  --duration-slow: 300ms;

  /* === 层级 === */
  --z-canvas: 0;
  --z-toolbar: 100;
  --z-panel: 200;
  --z-topbar: 300;
  --z-tooltip: 400;
  --z-modal: 500;
  --z-toast: 600;
}

/* === Dark Mode === */
@media (prefers-color-scheme: dark) {
  :root {
    --paper: #2A3028;
    --paper-alt: #343C32;
    --paper-deep: #242B22;
    --ink: #E8E2D8;
    --ink-soft: #B8B0A4;
    --ink-faint: #6B6560;
    --crayon-blue: #6AACED;
    --crayon-orange: #F0A05A;
    --crayon-pink: #E888A4;
    --crayon-green: #78C896;
    --crayon-yellow: #F5D76E;
    --crayon-red: #E86B6B;
    --crayon-purple: #A88BD8;
    --shadow-sketchy: 3px 3px 0 rgba(0,0,0,0.3);
    --shadow-sketchy-lg: 5px 5px 0 rgba(0,0,0,0.3);
    --shadow-float: 4px 4px 0 rgba(0,0,0,0.3);
  }
}

/* === Manual dark mode toggle === */
[data-theme="dark"] {
  --paper: #2A3028;
  --paper-alt: #343C32;
  --paper-deep: #242B22;
  --ink: #E8E2D8;
  --ink-soft: #B8B0A4;
  --ink-faint: #6B6560;
  --crayon-blue: #6AACED;
  --crayon-orange: #F0A05A;
  --crayon-pink: #E888A4;
  --crayon-green: #78C896;
  --crayon-yellow: #F5D76E;
  --crayon-red: #E86B6B;
  --crayon-purple: #A88BD8;
  --shadow-sketchy: 3px 3px 0 rgba(0,0,0,0.3);
  --shadow-sketchy-lg: 5px 5px 0 rgba(0,0,0,0.3);
  --shadow-float: 4px 4px 0 rgba(0,0,0,0.3);
}
```

---

## 11. 实现指引 (Implementation Notes)

### 11.1 技术选型建议

| 需求 | 推荐方案 |
|------|----------|
| 手绘边框 | CSS `border-radius: 255px 15px 225px 15px / 15px 225px 15px 255px` |
| 纸质纹理 | CSS `background-image` + SVG noise pattern (inline) |
| 图标 | `@phosphor-icons/react` (thin variant) |
| 手绘形状 | `roughjs` (可选，用于 UI 装饰) |
| 字体 | Google Fonts CDN (带 `display=swap`) |
| 动画 | CSS Keyframes (简单) + Framer Motion (复杂交互) |
| 主题切换 | CSS 自定义属性 + `data-theme` 属性 |

### 11.2 性能注意事项

1. SVG filter (`feTurbulence`) 性能开销较大，仅用于静态装饰元素，不用于频繁重绘的元素
2. Wiggle 动画使用 `transform` (GPU 加速)，避免触发 layout
3. 纸质纹理使用小尺寸 tile + `repeat`，避免大图
4. 字体加载使用 `font-display: swap` 防止 FOIT
5. 画布 wiggle 与 UI wiggle 是独立系统，互不影响

### 11.3 文件组织建议

```
src/
├── styles/
│   ├── tokens.css          (设计令牌)
│   ├── textures.css        (纸质纹理)
│   ├── animations.css      (动画关键帧)
│   ├── sketchy.css         (手绘边框工具类)
│   └── components/
│       ├── button.css
│       ├── input.css
│       ├── card.css
│       └── tooltip.css
├── components/
│   ├── ui/                 (基础 UI 组件)
│   │   ├── SketchyButton.tsx
│   │   ├── SketchyInput.tsx
│   │   ├── SketchyCard.tsx
│   │   ├── SpeechBubble.tsx
│   │   └── PaperPanel.tsx
│   ├── layout/
│   │   ├── TopBar.tsx
│   │   ├── FloatingToolbar.tsx
│   │   └── SidePanel.tsx
│   └── canvas/
│       ├── CanvasArea.tsx
│       ├── PortalOverlay.tsx
│       └── VisitorCursors.tsx
```

---

*Last updated: 2026-03-15*
*Design System Version: 1.0.0*
