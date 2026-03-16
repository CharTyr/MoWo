# 交接摘要

## 1. 当前任务目标

当前任务仍然是收口 `apps/web` 里的房间编辑页和公开页交互，重点是两条线：

- 编辑页 `RoomPage` 的画布交互稳定性与可用性。
- 公开页 `/u/:handle` 的行为触发与提示气泡表现。

当前最直接的未收口点：

- 用户要求 `showText` 气泡必须显示在“目标元素正上方”，不能压在图形上。
- 气泡必须锚定到元素，平移画布时跟着移动，缩放时保持最低可读性。
- 公开页点击配置了 `onClick -> showText -> hello` 的元素，需要稳定生效。

完成标准：

- 编辑页主要交互可用，没有明显错位、拖影、遮挡。
- 公开页 `http://localhost:3000/u/char` 点击目标元素能触发 `hello`。
- `hello` 气泡显示在元素正上方且不遮挡图形。
- `pnpm --filter @mowo/web build` 和 `pnpm --filter @mowo/web test` 保持通过。

## 2. 当前进展

已经完成并落代码的内容：

- 修复了 `useVanillaStore` 造成的 `Maximum update depth exceeded`。
- `CanvasEngine` 已真正挂入 `RoomPage`，并修复了 DPR/高分屏导致的：
  - 画布只显示左上角一小块
  - 指针与实际命中位置错位
- 修复了静态离屏层清屏逻辑，解决平移/缩放时残影与拖影：
  - `apps/web/src/engine/CanvasEngine.ts`
- 全部工具改为走 client -> canvas/world 坐标换算，修了选择、橡皮、形状工具、访客行为命中的错位：
  - `apps/web/src/engine/tools.ts`
  - `apps/web/src/engine/CanvasEngine.ts`
  - `apps/web/src/behaviors/BehaviorEngine.ts`
- 已实现并基本可用：
  - 自由线实时预览
  - 矩形/椭圆拖拽预览
  - 框选预览
  - 多选拖动
  - 右下角缩放条
  - 画笔/橡皮大小跟随的自定义光标
  - 橡皮 `shape/brush` 双模式入口
  - 一键清空画布
  - 形状合并（当前是 group 模型）
- 修复了右侧 `BehaviorSidePanel` 遮挡画布，改成双栏布局：
  - `apps/web/src/pages/RoomPage.tsx`
  - `apps/web/src/components/BehaviorSidePanel.tsx`
- 修复了 `PresenceBar` 遮挡发布按钮和公开页按钮：
  - `apps/web/src/components/PresenceBar.tsx`
  - `apps/web/src/pages/RoomPage.tsx`
- 公开页开发路由已切到 `/u/:handle`，避免 Vite dev 的 `/@` 冲突：
  - `apps/web/src/main.tsx`
  - `apps/web/src/pages/HomePage.tsx`
  - `apps/web/src/pages/RoomPage.tsx`
- `showText` 已从固定 toast 改成画布内锚定气泡：
  - 现在会根据 `shapeId` 每次渲染重新计算屏幕坐标
  - 平移/缩放时会继续跟着元素
- 已修复发布链：发布前先 `flush` 自动保存，避免 behaviors 丢失：
  - `apps/web/src/pages/RoomPage.tsx`

验证情况：

- 多次执行 `pnpm --filter @mowo/web build` 通过。
- 多次执行 `pnpm --filter @mowo/web test` 通过，`130` tests passed。
- 最新一次对“继续拉大气泡安全距离”的修改后，我只重新跑了 `build`，还没有拿到用户回归结果。

## 3. 关键上下文

重要背景：

- 当前工作目录：`/Volumes/Somemore/projects/mowo`
- 本地前端：`http://localhost:3000`
- 本地后端：`http://localhost:4000`
- 用户主要在本地 dev 环境验证 `char` 的公开房间和一个编辑房间。

用户的明确要求：

- 所有回复都必须使用简体中文。
- 不要做 git 提交、分支、reset 等操作。
- `showText` 气泡必须出现在元素正上方，不要叠在图形上。
- 气泡需要和元素强锚定，移动画布时一起动，缩放时仍可读。
- 公开页点击元素必须真的有反应，不接受“看起来接上了”的状态。

已知约束：

- 必须用 `apply_patch` 编辑文件。
- 当前工作区可能是脏的，不要回滚用户已有改动。
- 本地 dev 环境不要用 `/@char` 做验证。

已做出的关键决定：

- 合并物件当前不是生成新 shape，而是给一组 shape 写相同 `meta.groupId`。
- 行为面板对 group 的行为编辑，当前会把同组行为同步写到每个成员 shape 上。
- UI 层对重复行为做聚合显示，但数据层仍然是多条 `BehaviorV1`。
- 开发环境公开页统一走 `/u/:handle`，例如 `http://localhost:3000/u/char`。

重要假设：

- 用户当前主要验证对象仍是 `char`。
- 之前确认过的房间 ID 是 `gc6AMYkG3XjxAuavceJro`。

## 4. 关键发现

1. `/@handle` 在 Vite dev 下不可靠

- `http://localhost:3000/@char` 会踩 Vite 内部保留前缀。
- 本地开发必须改用 `http://localhost:3000/u/char`。

2. 公开页“点击没反应”曾经不是点击链问题，而是 published snapshot 里根本没有 behaviors

- 我实际查过：
  - `curl -s "http://localhost:4000/v1/rooms/by-handle/char"`
- 返回里明确看到：
  - `"behaviors":[]`

3. behaviors 丢失的根因已经确认并修复

- `DraftAutoSaver` 是 5 秒防抖。
- 用户加完 behavior 立即点发布时，旧逻辑不会先 flush 最新草稿。
- 发布到公开页的是旧草稿，所以看起来像“公开页点击没反应”。
- 现在 `handlePublish()` 已先 `await autoSaverRef.current.flush()` 再发布。

4. 合并物件当前只是 group，不是真正的新实体

- `SelectTool`、`BehaviorSidePanel`、`BehaviorEngine` 都已做 group-aware 处理。
- 当前点击组内任意成员，理论上都应能查到该组的行为。
- 但数据层还是“同一组内多条重复 behavior”，这是临时折中方案，不是最终模型。

5. 气泡逻辑已从“固定屏幕 toast”升级为“按 shape 动态重算的锚定气泡”

- 当前会保存 `shapeId`，不是保存固定屏幕坐标。
- 每次 render 都基于当前 camera 和 shape bbox 算屏幕位置。
- 这意味着：
  - 平移画布时会跟着元素走
  - 缩放画布时也会继续锚定
  - 气泡本身保持屏幕空间尺寸，避免缩得不可读

6. 当前最接近用户最新反馈的点是“气泡仍然离元素太近”

- 最近一次我把 clearance 调到了更保守的一档。
- 目前公式位于 `apps/web/src/pages/RoomPage.tsx`，已比之前更高。
- 这次改完后只跑了 `build`，用户还没确认是否满意。

## 5. 未完成事项

按优先级排序：

1. 重新验证并继续微调 `showText` 气泡位置

- 需要确认它是否还会压在图形上。
- 需要确认平移/缩放过程中是否始终锚定正确。
- 如果还是近，继续调 `RoomPage.tsx` 里的 clearance 与定位策略。

2. 重新验证“编辑页加行为 -> 发布 -> 公开页点击”的整条链路

- 当前逻辑上已经补了 publish 前 flush。
- 但还缺用户基于最新代码的完整回归结果。

3. 如果公开页点击仍无效，先查公开快照，不要立刻继续改前端

- 先看 `snapshot.behaviors` 是否真的存在。
- 只有在 published snapshot 已经有 behavior 的前提下，才值得继续查前端点击链。

4. 评估是否要升级“合并物件”模型

- 当前 group 模型能工作，但行为数据重复，编辑体验也不干净。
- 如果用户继续围绕“合并物件行为”提出问题，建议考虑真正的 group-level behavior 模型。

5. 早前加过但尚未完成用户最终验收的功能

- 橡皮 `整条/笔刷` 双模式
- 一键清空画布
- 合并物件

## 6. 建议接手路径

优先查看文件：

- `apps/web/src/pages/RoomPage.tsx`
  - 画布挂载
  - 公开页与编辑页布局
  - 发布流程
  - 气泡锚定逻辑
  - PresenceBar 定位
  - `ResizeObserver`
- `apps/web/src/components/BehaviorSidePanel.tsx`
  - group 选择识别
  - 行为聚合展示
  - 组行为批量写入/删除
- `apps/web/src/behaviors/BehaviorEngine.ts`
  - 组内行为触发链
- `apps/web/src/engine/tools.ts`
  - group 选择、拖动、合并、橡皮
- `apps/web/src/lib/draftAutoSave.ts`
  - 自动保存和 flush 逻辑

建议先验证：

1. 打开编辑页：
   - `http://localhost:3000/room/gc6AMYkG3XjxAuavceJro`
2. 给目标元素添加：
   - `onClick -> showText -> hello`
3. 确认状态到 `Draft synced`
4. 点击发布
5. 打开公开页：
   - `http://localhost:3000/u/char`
6. 点击目标元素
7. 观察两件事：
   - `hello` 是否触发
   - 气泡是否仍然遮挡图形

必要时直接查已发布快照：

- `curl -s "http://localhost:4000/v1/rooms/by-handle/char"`
- 重点看 `snapshot.behaviors`

如果需要查本地端口状态，之前验证过：

- `3000` 是前端
- `4000` 是后端

## 7. 风险与注意事项

1. 不要再误判成“公开页点击事件没挂”

- 这个方向已经被证伪过一轮。
- 最大的真实问题曾经是 published snapshot 没有 behaviors。
- 如果不先看公开快照，很容易重复改前端而没有收益。

2. 不要再用 `/@char` 做本地验证

- 开发环境一律用 `/u/char`

3. 不要把“合并物件”当成单一 shape

- 当前只是 group。
- 同一组内会有多个 shape、多个重复 behaviors。
- 继续修任何 group 相关逻辑时都要带着这个前提。

4. 最近布局和画布尺寸相关逻辑动过很多

- 如果再次改动布局，优先回归：
  - `ResizeObserver`
  - `engine.resize()`
  - 指针命中是否错位
  - PresenceBar 是否遮挡按钮

5. 这些方向已经验证过，不建议再从头排查

- DPR 导致的画布只显示左上角：已修
- 静态离屏层残影/拖影：已修
- 右侧面板覆盖画布：已修
- 多选只能移动单个 shape：已修
- 发布前未 flush 草稿：已修

## 下一位 Agent 的第一步建议

先不要继续写代码。第一步先做一次真实回归：

- 编辑页重新给目标元素添加 `onClick -> showText -> hello`
- 等 `Draft synced`
- 点击发布
- 打开 `http://localhost:3000/u/char`
- 点击元素

如果公开页仍无反应，第一时间执行：

- `curl -s "http://localhost:4000/v1/rooms/by-handle/char"`

确认 `snapshot.behaviors` 是否已经出现在已发布快照里。  
只有在确认 published snapshot 已包含 behavior 之后，才继续查 `BehaviorEngine` 或气泡渲染；否则优先继续查发布链。
