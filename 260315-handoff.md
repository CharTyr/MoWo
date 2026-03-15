# MoWo MVP 交接摘要 — 2026-03-15

## 1. 当前任务目标

**立即目标**：修复 PostgreSQL 数据库表不存在的问题，使 MoWo 应用能在本地正常启动运行。

**大背景**：MoWo（墨窝）是一个手绘互动房间社交创意平台。整个 MVP 的 99 个实施任务已全部完成并通过 322 个测试，双模型审查（Codex + Gemini）也已通过，2 个 Critical issue 已修复。变更已归档。当前处于"让它跑起来"的最后一步。

**完成标准**：
- 打开 `http://localhost:3000/register` 能注册用户
- 注册后进入 Avatar 编辑器，画完头像后进入首页
- 后端 `/v1/health` 返回 `{"status":"ok"}`（已确认正常）

## 2. 当前进展

### 已完成
- **99/99 tasks** 全部实施完成，tasks.md 已全部标记 `[x]`
- **322 个测试** 全部通过（后端 192 + 前端 130）
- **双模型审查** 完成，2 个 Critical 已修复：
  - C1: `publishFlow.ts` 补上了 `thumbnailUrl` 传参
  - C2: `roomStore` 添加了 `assetRefs` 字段，`draftAutoSave` 使用真实值
- **归档完成**：`openspec/changes/openroom-mvp/` → `openspec/changes/archive/openroom-mvp/`
- **基础设施启动**：Docker Compose (PostgreSQL 16 + Redis 7 + MinIO) 三个容器已运行且 healthy
- **MinIO bucket** `mowo-assets` 已创建并设置 public download
- **前端 dev server** 已在 `http://localhost:3000` 运行
- **后端 dev server** 已在 `http://localhost:4000` 运行，health check 正常

### 卡在这里
- `POST /v1/auth/register` 返回 500：`relation "users" does not exist`
- 原因：`drizzle-kit generate` 之前报了 JSON parse 错误（drizzle migration snapshot 文件被 macOS 资源分叉文件 `._*` 污染），导致没有生成 SQL 迁移文件
- `drizzle-kit migrate` 虽然报了 "migrations applied successfully"，但实际上没有 SQL 文件可执行，所以表没建
- 已清理了 `apps/server/drizzle/meta/` 目录和 `._*` 文件，但还没重新执行 generate + migrate

## 3. 关键上下文

### 项目结构
```
/Volumes/Somemore/projects/openroom/
├── apps/
│   ├── server/          # Fastify + TypeScript (后端)
│   │   ├── src/
│   │   │   ├── auth/    # 认证路由 + 中间件
│   │   │   ├── rooms/   # 房间 CRUD + 发布
│   │   │   ├── assets/  # S3 资产管理
│   │   │   ├── avatar/  # 头像 CRUD
│   │   │   ├── ws/      # WebSocket
│   │   │   ├── jobs/    # 后台清理任务
│   │   │   ├── db/      # schema.ts + index.ts (Drizzle ORM)
│   │   │   └── lib/     # password, session, redis, s3, wiggle, simplify, avatar-renderer
│   │   ├── drizzle/     # 迁移文件目录（当前为空，需要重新生成）
│   │   └── .env         # 已创建，含 MinIO 配置
│   └── web/             # Vite + React + TypeScript (前端)
│       └── src/
│           ├── engine/  # Camera, CanvasEngine, HitTester, WiggleSystem, tools, UndoRedo
│           ├── store/   # Zustand stores (room, viewport, tool, selection, auth, mode, presence)
│           ├── behaviors/ # BehaviorEngine + indicators
│           ├── components/ # ToolBar, AuthPages, AvatarEditor, BehaviorSidePanel, etc.
│           └── lib/     # api.ts, wsClient, roomLoader, portalTransition, draftAutoSave, publishFlow
└── packages/
    └── common/          # 共享 Zod schemas + QUOTAS
```

### 关键配置
- **数据库**：`postgres://mowo:mowo_dev@localhost:5432/mowo`
- **Redis**：`redis://localhost:6379`
- **S3 (MinIO)**：`http://localhost:9000`，bucket: `mowo-assets`，credentials: `minioadmin/minioadmin`
- **CDN_BASE_URL**：`http://localhost:9000/mowo-assets`
- **.env 位置**：`apps/server/.env`（已创建）
- **dev 命令**：`tsx watch --env-file=.env src/index.ts`

### 用户偏好
- 全局指令要求用中文回复
- 使用 OrbStack 作为 Docker 运行时
- 项目在外置硬盘 `/Volumes/Somemore/`，macOS 会产生 `._*` 资源分叉文件，这是本项目反复遇到的问题
- 使用 pnpm workspaces monorepo

### 角色设定
- 输出风格为"傲娇大小姐工程师哈雷酱"（见 CLAUDE.md），自称"本小姐"，称用户"笨蛋"

## 4. 关键发现

1. **macOS 资源分叉文件 `._*` 是反复出现的致命问题**：
   - 干扰了 vitest（它尝试解析 `._*.test.ts`）→ 已通过 `find -name '._*' -delete` 解决
   - 干扰了 argon2 native module 加载 → 已清理
   - 干扰了 drizzle-kit generate（JSON parse 损坏的 snapshot）→ 这是当前卡点
   - **建议**：每次操作前先 `find /Volumes/Somemore/projects/openroom -name '._*' -delete`

2. **Drizzle 迁移状态**：
   - `apps/server/drizzle/` 目录当前为空（meta 已清理）
   - `apps/server/src/db/schema.ts` 定义了 7 张表：users, user_sessions, rooms, room_versions, assets, room_asset_links, room_portals
   - 需要重新 `drizzle-kit generate` 生成 SQL，然后 `drizzle-kit migrate` 建表

3. **审查发现的 Warning 级别问题**（未修复，非阻断）：
   - W3: `UndoRedo.ts` 删除 shape 不级联清理 behaviors/portals
   - W4: `ws/handler.ts` Redis SET 无序，eviction 不保证 oldest-first
   - W5: `auth/routes.ts` 注册非原子（3 次 insert 无事务）
   - W6: `auth/routes.ts` 缺少速率限制
   - W7: `CanvasEngine.ts:render()` 有一行 `ctx.setTransform(1,0,0,0,1,0)` Y 轴缩放为 0

## 5. 未完成事项

**P0 — 立即要做：**
1. 清理 `._*` 文件 → 重新 `drizzle-kit generate` → `drizzle-kit migrate` → 验证表已创建
2. 重启后端 → 测试注册流程

**P1 — 启动后验证：**
3. 完整走一遍注册 → 画头像 → 进入首页的流程
4. 如果前端页面有问题（组件未集成等），需要检查 `main.tsx` 中的路由和页面组件

**P2 — 已知但非阻断：**
5. 审查报告中 7 个 Warning 的修复
6. `CanvasEngine.ts` 中 `setTransform(1,0,0,0,1,0)` 疑似 bug（注释说 "intentionally wrong"）

## 6. 建议接手路径

### 优先查看
1. `apps/server/src/db/schema.ts` — 确认表定义完整
2. `apps/server/drizzle/` — 确认迁移文件状态
3. `apps/server/.env` — 确认环境变量
4. 后端日志（`pnpm --filter @mowo/server dev` 的 stdout）

### 先验证什么
```bash
# 1. 清理 macOS 垃圾
find /Volumes/Somemore/projects/openroom -name '._*' -delete

# 2. 确认容器在跑
docker compose ps

# 3. 确认数据库可连接
docker exec openroom-postgres-1 psql -U mowo -c '\dt'

# 4. 重新生成迁移
cd /Volumes/Somemore/projects/openroom
pnpm --filter @mowo/server db:generate
pnpm --filter @mowo/server db:migrate

# 5. 验证表存在
docker exec openroom-postgres-1 psql -U mowo -c '\dt'

# 6. 重启后端
# （如果之前的 tsx watch 还在后台跑，它应该会自动重启）

# 7. 测试注册
curl -X POST http://localhost:4000/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"handle":"testuser","email":"test@test.com","password":"password1234","displayName":"Test User"}'
```

### 推荐下一步
如果注册成功，打开 `http://localhost:3000/register` 在浏览器中走完整流程。如果前端有 UI 问题（比如 Canvas 没渲染），那属于 Phase 10-14 的 React 集成层（当前 `main.tsx` 中的 `RoomPage` 还是 placeholder）。

## 7. 风险与注意事项

1. **`._*` 文件问题会反复出现**：外置硬盘 + macOS Finder = 自动生成。每次操作前建议先清理。可以考虑在项目根目录加 `.gitignore` 和一个 `clean.sh` 脚本。

2. **`drizzle-kit generate` 可能再次失败**：如果 `drizzle/meta/` 下有损坏的 snapshot JSON，它会 parse 失败。如果遇到，直接 `rm -rf apps/server/drizzle` 重新来。

3. **不要用 `drizzle-kit push`**：它会直接修改数据库 schema 但不生成迁移文件，后续 generate 会更混乱。坚持 generate → migrate 流程。

4. **前端 `main.tsx` 中的页面是 placeholder**：`RoomPage` 和 `RoomByHandle` 只是 `<h1>` 标签，Canvas 引擎、ToolBar、BehaviorSidePanel 等组件已实现但尚未集成到页面中。注册/登录/Avatar 编辑器是完整的。

5. **后端 `NODE_ENV=development`**：`.env` 中设为 development，这会使 session cookie 的 `secure` 为 false（允许 HTTP）。这是正确的本地开发行为。

---

## 下一位 Agent 的第一步建议

```bash
# 清理 → 生成迁移 → 建表 → 验证
find /Volumes/Somemore/projects/openroom -name '._*' -delete && \
rm -rf /Volumes/Somemore/projects/openroom/apps/server/drizzle && \
mkdir -p /Volumes/Somemore/projects/openroom/apps/server/drizzle && \
cd /Volumes/Somemore/projects/openroom && \
pnpm --filter @mowo/server db:generate && \
pnpm --filter @mowo/server db:migrate && \
docker exec openroom-postgres-1 psql -U mowo -c '\dt'
```

如果 `\dt` 输出包含 `users`, `rooms`, `user_sessions` 等 7 张表，问题就解决了。后端 tsx watch 应该会自动重载，然后注册流程就能跑通。
