# Mowo - tldraw Refactor Specification

## 1. 核心目标 (Core Objectives)
将 Mowo 项目的混合渲染管线 (OffscreenCanvas + 原生 Canvas API) 整体迁移至 `@tldraw/tldraw` 引擎。
在利用 tldraw 成熟的平移缩放、选择、撤销重做等基础画布能力的同时，**必须严格保留 Mowo 独有的“手绘呼吸感” (Wiggle 抖动) 及核心的房间交互与双重模式业务逻辑**。

## 2. 架构映射与实现方案 (Architectural Mapping & Implementation)

### 2.1 Wiggle 抖动渲染引擎 (Hybrid Pipeline -> Custom Shape)
**原实现**: 
Canvas 分层渲染，活跃物体依据预设偏移数组 `[-2, -1, -1, 0, 1, 1, 2]` 生成 3 帧，并在 60Hz 的 requestAnimationFrame 循环中以 12 FPS 的频率切换帧，表现“手绘呼吸感”。单笔划最多 500 个点，最多 20 笔划。

**tldraw 方案**:
- **Custom Shape (`MowoDrawShape`)**: 定义专属的手绘形状。
- **预计算与持久化**: 在用户完成绘制 ( pointer up ) 时，利用 tldraw 的 API 计算并生成 3 帧的微小位移坐标数据，将其作为持久化属性保存在该 Shape 的 `props` 中。
- **渲染接管**: 在自定义 `ShapeUtil` 的 `component` 中接管渲染。
- **帧动画循环**: 使用自定义 Hook 或订阅内部 tick，以 12 FPS 的频率在预存的 3 帧路径数据之间循环切换渲染，避免实时计算开销。

### 2.2 双重模式 (Dual Modes)
**原实现**: 
房间主人独享装修模式（可自由绘制、绑定行为）；访客为只读权和有限交互权（触发预设行为）。

**tldraw 方案**:
- **装修模式 (Edit Mode)**:
  - 渲染完整的 tldraw UI 和工具栏。
  - 允许房主使用自定义的 Mowo 画笔工具、选择工具等。
  - 在侧边栏扩展配置面板，允许为选中的形状配置“交互行为 (Behaviors)”。
- **访客模式 (Visit Mode)**:
  - 设置 tldraw 组件属性 `isReadonly: true`（隐藏默认 UI，禁止修改）。
  - 通过在自定义形状 (`MowoDrawShape`) 的 `onPointerDown` / `onPointerUp` 事件中进行拦截，允许访客点击形状并触发动作，但不能移动或修改形状。

### 2.3 房间交互与行为系统 (Behavior Event Bus)
**原实现**: 
形状与交互事件绑定，纯客户端执行副作用，包含防抖和最大执行深度限制。支持 `onClick`, `onHover`, `onDrop`, `onPassword`, `Portal` 等触发器。

**tldraw 方案**:
- **数据结构扩展**: 在 `MowoDrawShape` 的 `props` 中增加 `behaviors` 字段，存储行为配置列表（例如：`[{ trigger: 'onClick', action: 'navigate', payload: 'user-b' }]`）。
- **事件拦截与分发**:
  - 当画布处于访客模式且形状配置了 `guestTriggerable: true` 时，在自定义 Shape 的 React 组件层拦截对应的指针事件（如 `onPointerUp` 映射为 `onClick`，`onPointerEnter` 映射为 `onHover`）。
  - 将事件分发至现有的 Client-side 行为总线执行副作用（播放音效、显示文本、路由跳转等）。

### 2.4 空间容器与存储优化 (Storage & State)
**原实现**: 
每个用户独立 4000x4000 坐标系，画布以 JSONB 快照整体存储于 PostgreSQL `rooms` 表。

**tldraw 方案**:
- **快照导出**: 依然采用全量快照存储机制，不拆分表。使用 tldraw 的 `store.getSnapshot()` 获取整个画布文档的 JSON 数据。
- **持久化同步**: 在装修模式保存时，将 tldraw 导出的 JSON 快照存入 DB，并保留 `draft_revision` 乐观锁机制。
- **边界限制**: 在 tldraw 初始化时配置相机边界或使用钩子限制画布平移范围在 4000x4000 区域内。

## 3. 重构执行路径 (Refactoring Path)
1. **基础组件搭建**: 在 `apps/web/src/components` 中引入并初始化基本的 `<Tldraw>` 组件。
2. **核心 Shape 实现**: 编写 `MowoDrawShape` 和对应的 `MowoDrawTool`，完整移植 12 FPS Wiggle 渲染逻辑。
3. **数据流打通**: 替换原有 `RoomStore` 中的 Canvas State，接入 tldraw store，实现与后端的 JSONB 快照加载和保存。
4. **模式与行为集成**: 实现 Edit/Visit 模式切换逻辑，并将现有的 Behavior Event Bus 与 tldraw 自定义 Shape 的事件对接。