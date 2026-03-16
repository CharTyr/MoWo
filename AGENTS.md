# Mowo Project Guidelines & Specifications

## 1. Repository Guidelines

### 1.1 Project Structure & Module Organization
`apps/web` contains the Vite + React client. Put UI in `src/components`, state in `src/store`, canvas logic in `src/engine`, and browser-side tests in `src/__tests__`. `apps/server` contains the Fastify API, WebSocket handlers, auth, room, and asset flows under `src/*`, with server tests in `src/__tests__`. `packages/common/src` holds shared Zod schemas and types used by both apps; treat `packages/common/dist` as generated output. Keep design references in `docs/`.

### 1.2 Build, Test, and Development Commands
Use `pnpm dev` to run all workspaces in parallel. Use `pnpm dev:web` for the client on `http://localhost:3000` and `pnpm dev:server` for the API on `http://localhost:4000`. Run `pnpm build`, `pnpm lint`, and `pnpm test` before opening a PR. For local services, start `docker compose up -d postgres redis minio`. Database changes in the server use `pnpm --filter @mowo/server db:generate` and `pnpm --filter @mowo/server db:migrate`.

### 1.3 Coding Style & Naming Conventions
TypeScript is `strict` across the workspace. Prettier enforces 2-space indentation, single quotes, semicolons, trailing commas, and a 100-character print width; ESLint warns on unused vars unless prefixed with `_` and discourages `any`. Use `PascalCase` for React components and engine classes such as `AvatarEditor.tsx` or `CanvasEngine.ts`, and `camelCase` for stores and utilities such as `authStore.ts` or `draftAutoSave.ts`. Edit source files, not generated `dist/` artifacts.

### 1.4 Testing Guidelines
Both `apps/web` and `apps/server` use Vitest. Keep tests in `src/__tests__` and name them `*.test.ts`, matching the feature under test, for example `presence.test.ts` or `auth-avatar.test.ts`. No repository-wide coverage threshold is configured, so feature changes should ship with focused unit or integration tests. Use `pnpm --filter @mowo/web test` or `pnpm --filter @mowo/server test` for targeted runs.

### 1.5 Commit & Pull Request Guidelines
Git history follows Conventional Commits with optional scopes, for example `feat(web): ...`, `fix: ...`, and `chore: ...`. Keep each commit scoped to one behavior or package. PRs should include a short summary, affected workspaces, commands run (`pnpm lint`, `pnpm test`, or package-specific equivalents), and screenshots or recordings for `apps/web` UI changes. Call out environment, schema, Redis, S3/MinIO, or migration impacts explicitly.

### 1.6 Security & Configuration Tips
Use `apps/server/.env.example` as the baseline for local configuration and keep real secrets out of version control. If you add an environment variable, update the example file in the same change. When modifying infrastructure-dependent code, verify Docker services, `CORS_ORIGIN`, and the web proxy configuration still align.

---

## 2. 系统架构与现状情况 (Current Architecture & Status)

当前项目采用 Monorepo 架构，所有核心规范以 `openspec/specs/` 中定义的 MVP 版本为准。

- **前端应用 (`apps/web`)**: 基于 Vite + React + TypeScript，状态管理使用 Zustand (`RoomStore`, `ToolStore` 等)。核心为 `src/engine` 中的混合渲染管道（Canvas Engine）。
- **服务端应用 (`apps/server`)**: 基于 Fastify + WebSocket + PostgreSQL + Redis + MinIO。
- **公共资源 (`packages/common`)**: 存放跨端共享的 Zod Schemas 和 TypeScript 类型定义。
- **数据存储**: Canvas 画板（Shapes、Behaviors、Portals）以 JSONB 快照（Snapshot）形式整体存储于 PostgreSQL `rooms` 表，非拆分关系型表，以优化读取和保存。

## 3. 核心业务规范与实现情况 (Core Domain Specs)

基于 MVP 实现，项目严格遵循以下业务逻辑和表现规范：

- **空间容器化 (Containerized Spaces)**：
  每个用户拥有一个独立的 4000x4000 坐标系 Canvas 房间。
- **手绘化身系统 (Avatar System - Mandatory)**：
  用户注册后**必须**绘制 64x64 的像素手绘化身，且无法跳过。化身严格限制最多 20 笔划、单笔划最多 500 个点，并在生成时强制持久化 3 帧微小位移坐标以实现永远存在的“抖动 (Wiggle)”动画。
- **双重模式 (Dual Modes)**：
  - **装修模式 (Edit Mode)**: 房间主人独享，可自由绘制形状、绑定行为。保存时通过 `draft_revision` 实现乐观锁，发布后成为不可变的访客快照版本。
  - **访客模式 (Visit Mode)**: 访客具有只读权和有限的交互权。访客无法绘制，但可以触发主人明确开启了 `guestTriggerable: true` 的预设交互行为。
- **Wiggle 抖动渲染引擎 (Hybrid Pipeline)**：
  Canvas 采用分层渲染，静止物体存入 OffscreenCanvas 缓存，只对进入视口 (R-Tree 空间索引计算) 的活跃物体执行动态层绘制。每一笔线条都会依据预设偏移数组 `[-2, -1, -1, 0, 1, 1, 2]` 生成 3 帧。引擎在 60Hz 的 requestAnimationFrame 循环中以 12 FPS 的频率切换帧以表现“手绘呼吸感”。
- **实时同步 (Real-time Presence)**：
  WebSocket (`/v1/ws`) 仅做会话鉴权。当前实时功能主要包含访客**在线状态**（Redis 频道维护，60s TTL）和**游标同步**（客户端最高 10Hz，服务端 100ms 批处理广播）。

## 4. 房间交互与行为系统 (Behavior Event Bus)

项目实现了一套将 Canvas 形状与交互事件绑定的系统。**注意：MVP 阶段所有 Action 均在纯客户端 (Client-side) 执行，不产生服务端副作用（即暂不存在跨屏幕的全局状态物理同步）。** 系统自带防抖（200ms）和执行深度限制（最大 5 级）。

| 触发器 (Trigger) | 触发条件 | 执行动作类型 (Action) | 示例效果描述 |
| :--- | :--- | :--- | :--- |
| `onClick` | 指针在物体上抬起 | `playSound` | 点击手绘钢琴，通过 Web Audio API 播放音效 |
| `onHover` | 指针悬停进入物体 | `showText` | 悬停在云朵上，本地浮现一排文本气泡 |
| `onDrop` | 将一个物体拖拽覆盖至目标上 | `incrementCounter` | 拖入储钱罐，增加本地 UI 计数器 |
| `onPassword` | 点击物体并输入匹配暗号 | `revealLayer` / `toggleVisibility` | 输入密码正确后，隐藏的特定 Tag 涂鸦层被显示 |
| **Portal 跳转** | 在预设区域点击 | `navigate` | 画布执行局部放大动画，随后拉取并加载目标用户的房间数据，实现无缝漫游 |
