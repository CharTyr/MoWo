# MoWo 前端设计系统 v2 迁移 — 交接摘要

> 交接时间: 2026-03-16
> 项目根目录: `/Volumes/Somemore/projects/mowo`

---

## 1. 当前任务目标

**推翻重做 MoWo 前端设计系统**，从 v1 "Paper & Crayon"（蜡笔涂鸦簿）迁移到 v2 "Workshop Manual"（创意工坊手册）。

灵感来源：
- **Kiln Studio** — 温暖大胆的编辑排版 + 角色插画（首页风格）
- **Making Software** (makingsoftware.com) — 蓝图线稿 + 等宽技术注释 + 工程网格（画布/工坊风格）

**预期产出：**
1. ✅ 设计系统原型 HTML（`docs/design-v2-prototype.html`）
2. ✅ 设计规范文档（`docs/DESIGN_SYSTEM_V2.md`）
3. ✅ CSS token/样式层全部重写
4. ✅ 现有组件样式迁移到 v2 令牌
5. ❌ **功能页面实装**（HomePage、RoomPage、RoomByHandle 目前仍是占位符，需要接入 CanvasEngine 和完整 UI）

**完成标准：** 用户期望注册→画头像→进入房间后能看到完整的画布工作台（带工具栏、在线用户、蓝图网格背景），而不是空白占位符。

---

## 2. 当前进展

### 已完成 ✅

#### 设计系统基础层
- `apps/web/index.html` — Google Fonts 替换为 Fraunces / Source Serif 4 / DM Sans / JetBrains Mono / Caveat
- `apps/web/src/styles/tokens.css` — 完全重写，新增 v2 令牌（`--surface-*`, `--text-*`, `--blueprint-*`, `--btn-*`），保留 v1 向后兼容别名（`--paper` → `var(--surface-primary)` 等）
- `apps/web/src/styles/textures.css` — 简化纸质纹理，新增 `.blueprint-grid` 蓝图网格类
- `apps/web/src/styles/animations.css` — 新增 fadeUp/breathe/float/slideIn，保留 wiggle 系列（画布行为用），`paper-in` 重映射到 `fade-up`
- `apps/web/src/styles/sketchy.css` — `.sketchy-border`/`.sketchy-card` 重映射为精致圆角+柔和阴影，新增 `.card-blueprint`/`.tag-*`/`.fig-label` 组件类
- `apps/web/src/index.css` — 新基础样式（字体、链接色改 blueprint 蓝、滚动条、选区高亮）

#### 组件样式迁移
- `AuthPages.tsx` — 按钮 btn-fill 中间调、字体 font-ui、链接色 blueprint
- `ToolBar.tsx` — 激活态 blueprint-tint、标签 font-mono、色板 Row 1 更新
- `PresenceBar.tsx` — 头像边框/占位符/计数全部 v2 令牌
- `BehaviorSidePanel.tsx` — 16 个硬编码值全部替换为设计令牌（这个文件原来完全没用 token）
- `ErrorBoundary.tsx` — 字体/颜色/按钮 v2 令牌
- `main.tsx` + `RouteGuards.tsx` — 字体 Patrick Hand → DM Sans

#### Canvas 引擎硬编码清理
- `CanvasEngine.ts` — 所有 `#FFF8F0`→`#F5F0E8`、`#2D2926`→`#1C1917`、`Patrick Hand`→`DM Sans`
- `ShapeRenderer.ts` — 文本形状字体 Patrick Hand → Caveat（画布内手绘文本保留手写体）
- `AvatarEditor.tsx` — 色板 Row 1 + 背景色更新
- **验证：** `grep '#FFF8F0\|#2D2926\|Patrick Hand'` 在 `apps/web/src` 下返回 0 结果

#### Bug 修复（附带发现并修复）
- `apps/server/src/lib/session.ts` — `__Host-` cookie 前缀在 HTTP localhost 下被浏览器拒绝，开发环境改用无前缀 cookie name + `secure: false` + 在 `.env` 追加 `NODE_ENV=development`
- `apps/web/src/lib/api.ts` — CSRF token 读取正则从 `__Host-mowo_csrf` 改为 `(?:__Host-)?mowo_csrf` 兼容两种环境

#### 设计产出物
- `docs/design-v2-prototype.html` — 可视化原型（含蓝图鱿鱼 SVG、色彩系统、排版系统、组件展示、工坊模式预览）
- `docs/DESIGN_SYSTEM_V2.md` — 完整设计规范文档

### 未完成 ❌
- **RoomPage / RoomByHandle / HomePage 仍为占位符** — 这是用户最后的不满点
- CanvasEngine 已存在完整的渲染管线，但从未被 React 组件挂载过
- 所有 store（roomStore, toolStore, selectionStore, viewportStore, presenceStore, modeStore）已存在，但没有被页面组件消费

---

## 3. 关键上下文

### 背景
MoWo（墨窝）是一个协作涂鸦画布应用。用户创建房间 → 在画布上绘制图形 → 为图形添加行为（点击播放声音、显示文字、传送门等）→ 通过 handle 分享房间让访客互动。

### 用户明确要求
- 首页 "MoWo" 标题要占 3/5 屏（已在 prototype 实现，但 React 首页还是占位符）
- 按钮不要纯黑纯白，用中间调（`--btn-fill: #57534E`）
- 画布背景要蓝图工程网格风格（Making Software 参考）
- **用户最后的要求：功能页面必须全部做完，画布必须可用**

### 技术栈
- React 18 + React Router + Zustand (vanilla store) + Vite 8
- Canvas 2D 渲染引擎（非 WebGL）：`CanvasEngine` 类，requestAnimationFrame 循环
- 后端：Fastify + PostgreSQL + Redis + MinIO (S3)
- 包管理：pnpm monorepo（`apps/web`, `apps/server`, `packages/common`）

### 关键架构决定
- 所有 store 使用 `zustand/vanilla` 的 `createStore`，非 React hook 版本。组件通过 `useSyncExternalStore` 消费
- CanvasEngine 是纯命令式类，不是 React 组件。需要通过 `useRef<HTMLCanvasElement>` + `useEffect` 挂载
- CanvasEngine 接收 `getState: () => EngineState` 回调，每帧从 store 读取 shapes/selectedIds/visitorAvatars

### 运行环境
- Docker (OrbStack): `docker compose up -d` 启动 PostgreSQL + Redis + MinIO
- 后端: `cd apps/server && npx tsx watch --env-file=.env src/index.ts` → localhost:4000
- 前端: `cd apps/web && npx vite` → localhost:3000
- `.env` 已追加 `NODE_ENV=development`（重要，否则 cookie 不工作）

---

## 4. 关键发现

1. **`main.tsx` 中的 RoomPage/RoomByHandle/HomePage 都是单行 div 占位符**，从未接入任何引擎或 store。这不是设计迁移造成的，是项目原始状态。

2. **CanvasEngine 渲染管线完整**：双缓冲（OffscreenCanvas 静态层 + 动态层）、viewport culling、wiggle 动画系统、选择框/拖拽手柄、访客头像渲染。但没有 InputHandler 或事件处理的独立模块——需要搜索确认鼠标/触摸事件如何连接。

3. **CanvasEngine 的网格绘制**（`CanvasEngine.ts` 第 141-157 行）目前是点阵网格（dot grid），颜色硬编码 `#A6988840`。应替换为蓝图网格以匹配 v2 设计。

4. **BehaviorSidePanel 的 zIndex 原来硬编码为 90**（现已改为 `var(--z-panel)` = 200），可能影响层级关系。

5. **CSRF 三重验证**：header === cookie === session.csrfSecret。前端在 `api.ts` 的 `getCsrfToken()` 读取 cookie，所有 mutating 请求自动附加 `X-CSRF-Token` header。register 和 login 路由豁免 CSRF 检查。

6. **Canvas 网格背景色**在 `CanvasEngine.ts` 第 149 行仍然是旧的 `#A6988840`，需要更新为 v2 蓝图网格色。

---

## 5. 未完成事项（按优先级）

### P0 — 用户阻塞项
1. **实装 RoomPage 组件** — 挂载 CanvasEngine + ToolBar + PresenceBar + BehaviorSidePanel，接入 roomStore/toolStore/selectionStore/viewportStore/presenceStore
2. **实装 HomePage 组件** — 使用 v2 Workshop Manual 设计（蓝图鱿鱼背景 + Fraunces 大标题 + 进入房间入口）
3. **实装 RoomByHandle 组件** — 访客模式，只读画布 + PresenceBar

### P1 — 应该同步处理
4. **CanvasEngine 网格背景更新** — 把 dot grid 替换为蓝图网格（`CanvasEngine.ts` 第 141-157 行，`#A6988840` → 蓝图蓝线）
5. **查找/创建 InputHandler** — 鼠标事件（绘制、选择、拖拽、缩放）如何连接到 CanvasEngine。可能需要搜索 `mousedown|pointerdown|wheel` 事件绑定
6. **WebSocket 连接** — `presenceStore` 和实时协作如何工作。检查 `apps/web/src` 下是否有 WebSocket client

### P2 — 后续优化
7. **CanvasEngine 选择框颜色** — 第 213 行 `#4A90D9` 应改为 `#2563EB`（blueprint 蓝）
8. **暗黑模式适配** — CanvasEngine 中所有硬编码颜色在暗黑模式下不会自动切换
9. **设计原型的 MoWo 标题** — 用户要求占 3/5 屏，`clamp(7rem,48vh,48vh)` 已设置但需用户确认满意度

---

## 6. 建议接手路径

### 优先查看的文件
1. `apps/web/src/main.tsx` — 路由结构 + 三个占位符组件（第 15-25 行）
2. `apps/web/src/engine/CanvasEngine.ts` — 完整渲染引擎，理解 `EngineState` 接口
3. `apps/web/src/store/roomStore.ts` — 房间数据管理（shapes, behaviors, portals）
4. `apps/web/src/store/toolStore.ts` — 工具状态
5. `apps/web/src/components/ToolBar.tsx` — 已完成 v2 迁移的工具栏
6. `apps/web/src/lib/api.ts` — 所有 API 函数（loadRoom, saveDraft 等）
7. `apps/web/src/engine/` 目录下所有文件 — Camera.ts, HitTester.ts, WiggleSystem.ts, ShapeRenderer.ts, UndoRedo.ts

### 应先验证什么
1. `docker compose ps` 确认 PostgreSQL/Redis/MinIO 在运行
2. 后端 `lsof -i :4000` 确认在监听
3. 浏览器访问 `http://localhost:3000/register` 注册新账号，确认 session cookie 正常（无 `__Host-` 前缀）
4. 注册后跳转到 `/avatar-editor`，完成头像后跳转到 `/` — 目前显示 "MoWo — 墨窝" 一行文字

### 推荐的下一步动作
1. 搜索 `apps/web/src` 下所有 store 和 engine 模块，理解数据流
2. 创建 `RoomPage` React 组件：`useRef<HTMLCanvasElement>` + `useEffect` 中实例化 `CanvasEngine`，传入从 store 读取的 `getState`
3. 在 RoomPage 中组合 ToolBar + PresenceBar + BehaviorSidePanel
4. 创建 HomePage 组件（参考 `docs/design-v2-prototype.html` 的 hero section）
5. 更新 CanvasEngine 网格为蓝图风格

---

## 7. 风险与注意事项

### 容易误判
- **不要以为 CanvasEngine 没写好** — 渲染管线完整（双缓冲、viewport culling、wiggle 动画），只是没被 React 挂载
- **不要重写 store** — 所有 store 已存在且逻辑完备，只需消费
- **不要再动 CSS token** — v2 迁移已完成且已验证零残留旧值，不需要再改样式层

### 已验证的路径（不建议重复）
- `grep '#FFF8F0\|#2D2926\|Patrick Hand'` 在 src 下已确认 0 结果
- `__Host-` cookie 问题已修复（session.ts + api.ts）
- `.env` 已追加 `NODE_ENV=development`
- TypeScript 类型检查有 5 个预先存在的错误（与设计迁移无关），都在 `__tests__/` 和 `BehaviorEngine.ts` / `authStore.ts` 中

### 注意事项
- CanvasEngine 构造器需要 `HTMLCanvasElement`，必须在 React `useEffect` 中（DOM 挂载后）创建
- `useSyncExternalStore` 是项目中消费 zustand vanilla store 的标准模式，不要改用 `useStore` hook
- 画布的鼠标/触摸事件处理逻辑可能分散在多个文件中，需要全面搜索 `addEventListener|onPointer|onMouse|onWheel`
- 后端启动命令必须从 `apps/server` 目录执行（`--env-file=.env` 是相对路径），或者用 `--env-file=apps/server/.env`
- Docker 使用 OrbStack，不是 Docker Desktop — 确保 OrbStack 已启动

---

## 下一位 Agent 的第一步建议

```bash
# 1. 确认基础设施
docker compose ps
lsof -i :3000
lsof -i :4000

# 2. 搜索画布挂载和事件处理的线索
rg -n "addEventListener|onPointer|onMouse|onWheel|canvas" apps/web/src/ --type ts --type tsx
rg -n "CanvasEngine" apps/web/src/ --type ts --type tsx

# 3. 读取所有 store，理解可用数据
cat apps/web/src/store/roomStore.ts
cat apps/web/src/store/toolStore.ts
cat apps/web/src/store/selectionStore.ts
cat apps/web/src/store/viewportStore.ts
cat apps/web/src/store/presenceStore.ts
cat apps/web/src/store/modeStore.ts

# 4. 读取 API 层
cat apps/web/src/lib/api.ts

# 5. 读取引擎模块
ls apps/web/src/engine/
```

然后开始实装 `RoomPage` 组件 — 这是用户最急需看到的成果。参考 `docs/design-v2-prototype.html` 中 `[FIG-005] Workshop Mode` section 的画布布局：蓝图网格背景 + 左下角浮动工具栏 + 右上角在线用户 + 右侧行为面板。
