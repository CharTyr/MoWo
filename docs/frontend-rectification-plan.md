# MoWo 前端设计整改方案 (Handover Document)

本方案基于对 `apps/web` 现状的审计结果，旨在将目前的“功能型原型”提升为符合 `docs/DESIGN_SYSTEM.md` 规范的“设计驱动型产品”。

## 1. 核心架构重整 (Style Infrastructure)

当前项目缺乏统一的样式变量，大量硬编码颜色与字体。必须首先建立样式基座。

### 1.1 样式文件结构
在 `apps/web/src/styles/` 下创建以下文件：
- `tokens.css`: 定义颜色 (Crayon Palette)、字体栈、间距和阴影。直接引用 `docs/DESIGN_SYSTEM.md` 第 10 节。
- `textures.css`: 实现纸质纹理 (Paper Texture) 与点阵网格 (Dot Grid)。需包含 `feTurbulence` 噪声滤镜。
- `animations.css`: 定义 `wiggle-subtle`, `wiggle-active`, `wiggle-intense` 关键帧。
- `sketchy.css`: 手绘边框工具类，使用非对称 `border-radius` 实现。

### 1.2 全局注入
在 `apps/web/src/main.tsx` 中按顺序引入：
```typescript
import './styles/tokens.css';
import './styles/textures.css';
import './styles/animations.css';
import './styles/sketchy.css';
import './index.css';
```

## 2. 视觉表现整改 (Visual Layer)

### 2.1 Zone A: UI 框架
- **AuthPages.tsx**: 
  - 背景从 `#f5f5f5` 改为 `var(--paper)`，应用纸质纹理。
  - 按钮主色从 `#4A90D9` 切换为 `var(--crayon-orange)` 或 `var(--crayon-blue)` (取决于语义)。
  - 字体：标题使用 `Fraunces` (或 `Caveat`)，表单标签使用 `Nunito`。
- **TopBar.tsx**: 
  - 背景使用 `var(--paper-alt)`，底部添加 2px `var(--ink-soft)` 手绘横线。
  - Logo 字体切换为 `Caveat`。

### 2.2 Zone B: 画布注入
- **RoomCanvas / AvatarEditor**:
  - 为画布容器添加 `.paper-texture` 和 `.dot-grid` 类。
  - 使用 SVG Filter 为画布上的形状边缘添加微小的位移偏移，模拟手绘感。

### 2.3 调色板修复
- **AvatarEditor.tsx**: 
  - 替换 `COLOR_OPTIONS`。目前的 iOS 标准色（如 #FF3B30）需全部替换为 `docs/DESIGN_SYSTEM.md` 2.1 节定义的“Crayon Box”色板（如 #D94F4F）。

## 3. 交互与动效整改 (Interaction)

### 3.1 Wiggle 系统增强
- **WiggleSystem.ts**: 
  - 目前已实现基础帧切换。需支持不同强度：
    - `SUBTLE`: 1-2px 位移，用于 UI 悬停。
    - `INTENSE`: 3-5px 位移，用于传送门 (Portal)。
- **入场动画**: 
  - 所有 Modal 和 SidePanel 弹出时，需应用 `paper-in` 动画（见 `docs/DESIGN_SYSTEM.md` 6.3）。

### 3.2 按钮反馈
- 全局 `button` 需在 `:hover` 时触发 `wiggle-subtle`。
- `:active` 时应用 `scale(0.98)`。

## 4. 待办组件清单 (Components to Fix)

| 组件路径 | 关键修复点 | 状态 |
| :--- | :--- | :--- |
| `src/components/AuthPages.tsx` | 颜色变量化、背景纹理、字体校正 | 🔴 待处理 |
| `src/components/AvatarEditor.tsx` | 调色板更新、画布纹理、UI 字体分离 | 🔴 待处理 |
| `src/components/RoomCanvas.tsx` | 网格背景、手绘滤镜注入 | 🔴 待处理 |
| `src/engine/WiggleSystem.ts` | 强度参数化、性能优化 | 🟡 进行中 |

## 下一位 Agent 的第一步建议

**直接创建 `apps/web/src/styles/tokens.css`。**

不要试图先去改逻辑。先将 `docs/DESIGN_SYSTEM.md` 中的所有 CSS 变量（Colors, Fonts, Spacing）搬运到 `tokens.css` 中，并在 `index.css` 的 `:root` 中生效。只有当 `var(--paper)` 和 `var(--crayon-blue)` 可用时，后续的 UI 重构才有意义。
