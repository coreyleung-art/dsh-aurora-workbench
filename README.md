# Aurora Workbench（dsh-aurora-workbench）

DSH Web GUI 的自研 UI 插件（桌面端 `desktop` profile）。第一版目标：**可安装、可回退**，先把品牌视觉、工作台布局和多会话监控大屏的骨架装进真实 GUI，再按用户提供的设计迭代视觉。

## 这一版做了什么

| 区域 | 实现 | 挂载点 |
|---|---|---|
| 侧栏品牌 | Aurora logo mark + 字标 | `sidebar.brand.mark` / `sidebar.brand.name` |
| 空会话首屏 | 品牌首屏 logo + 首屏行快捷入口（监控大屏 / 工作台） | `conversation.hero.brand.mark` / `conversation.hero.options` |
| 全局品牌色 | 品牌主色、侧栏底色 token 覆盖（light/dark 成对） | `ctx.theme.overrideTokens` |
| 工作台面板 | 自定义首页布局：品牌带、KPI、最近会话、工作区/快捷操作右栏 | `main` key `workbench` + `sidebar.panellist` |
| 监控大屏 | 多会话网格，每会话一个窗口/格子，不切换侧栏；**交互模式下格子内显示该会话的实时对话流，底部只有一个聚合输入框，点格子或选 chip 决定消息发给哪个会话** | `main` key `monitor` + `sidebar.panellist` + session 子槽 `aurora.monitor.chat` |
| 文案 | 独立 locale 命名空间 `aurora`（zh/en 成对） | `ctx.locale.register` |

品牌是占位品牌 **AURORA / 极光**；用户提供真实设计后，按 `BRAND.md` 的替换清单换 artwork 与 palette 即可。

监控大屏有两种格子模式：**交互**（默认，每格嵌入官方 Conversation 的 embedded occurrence，显示实时对话；最多同时 4 个 live 格，超出回落概览）和**概览**（v1 状态卡，低开销）。交互模式下每格**不再显示各自的输入框**：输入聚合为一个 composer，点格子本身或选「发送到」chip 切换目标会话。composer 有两种形态：底部聚合栏，或**可拖拽浮窗**（可收成悬浮球，点球展开）。发送走该会话的官方 `inputActions`（`setDraft` + `submit`），附件走官方 draft/上传通道，`/斜杠命令` 走官方命令裁决。实现与风险记录见 `docs/monitor-plan.md` 第 10 节，开源选型见 `docs/oss-research.md`。

## 安装

从工作区目录安装（由 Host 的 Plugin Manager 执行，链接到 `desktop` profile）：

```
plugin_manager install_bundle
  target: C:\Users\YOUR_USERNAME\Documents\deepseek-harness\default-workspace\workbench-plugin
```

安装后 Host 行即时生效；浏览器端通常随 HMR 图更新加载，但实测首装/改代码后页面可能收不到新的客户端模块。此时把插件行 `enabled: false` → `enabled: true` 强制重组（或重启桌面端）；**仅刷新页面不够**。卸载：`plugin_manager remove_bundle target: dsh-aurora-workbench`。
回退时也可在 `desktop` profile 的 `cordis.patch.yml` 里禁用 `aurora-workbench` 行。

## 目录

```
workbench-plugin/
  package.json            # dsh.bundle + dsh.client(platform web) 清单
  cordis.patch.yml        # 插入 aurora-workbench 行
  index.js                # Host 半侧（空 apply）
  client.js               # 构建产物：由 src/ 片段拼接，勿手改
  build.mjs               # node build.mjs → client.js
  icon.svg                # Plugin Manager / 设置里的插件图标
  locale/{zh,en}.json     # 插件展示元信息（不会被激活也会读）
  src/
    CONTRACT.md           # 片段契约（扩展前先读）
    00-head.js            # 模块加载器头 + React 作用域
    10-helpers.js         # 面板共用 helper
    05-brand.js           # 品牌片段：logo/字标/首屏标识/导航图标/palette
    20-workbench.js       # 工作台面板
    30-monitor.js         # 监控大屏面板
    90-tail.js            # locale 合并、theme 覆盖、slot 注册
  assets/                 # 品牌 SVG 源文件（mark / hero / icon）
  BRAND.md                # 品牌规格与替换说明
docs/monitor-plan.md      # 监控大屏分阶段规划（v1 → 实时镜像 → 交互嵌入）
```

## 开发与迭代

```powershell
$node = 'C:\Users\YOUR_USERNAME\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
cd workbench-plugin
& $node build.mjs      # 拼接 src/* → client.js
& $node --check client.js
& $node tests\smoke.mjs  # 离线冒烟：加载 bundle、跑 apply、渲染全部注册组件
```

- 改面板：编辑对应片段后重新 `build.mjs`。
- **加载新代码的方式**：链接安装的 bundle 文件变化不会触发页面 HMR；改完 build 后执行
  `plugin_manager set_plugin target: include:aurora-workbench enabled: false`，再
  `enabled: true`（或重启桌面端），页面才会拿到新的 bundle revision。仅刷新页面不够。
- 覆盖官方品牌：`sidebar.brand.mark` / `sidebar.brand.name` 已被官方品牌包占用（priority 0），
  单槽位是「最低 priority 渲染」，所以本插件用 `priority: -1` 顶替它；不要删掉这个 priority。
- 换品牌：替换 `src/05-brand.js` 里的 SVG path 与 `palette`，同步更新 `assets/*.svg` 与 `icon.svg`，再 build。
- 不要引入 `@deepseek-ai/dsh-client-ui-primitives` 或任何 DSH Client 包；不要用 iframe；UI 颜色只用主题 token。
- 内置诊断：任一注册步骤抛错时，侧栏底部会出现 `Aurora init failed: <step>` 的小字，用于快速定位；正常时不会出现。

## 已知限制

- 浏览器窗口标题与 favicon 由构建时的 `DSH_CLIENT_TITLE` 等决定，slot 体系不覆盖；本插件只改页面内品牌面。
- 监控大屏「交互」模式依赖 DSH 内部契约（`conversation.content` Factory + `variant:'embedded'`、session 子槽 + `SessionProvider`、`sessions.retain`），rc 期可能变动；已内置能力探测与概览回退。详见 `docs/monitor-plan.md` §10.3。
- 官方明确「同一 Session 不支持同时挂载多个可编辑 root」：请勿在大屏的 live 格里再打开同一会话的右栏 chat；后续会加占用登记/聚焦模式。
- 聚合输入栏支持三种能力：**纯文本**、**附件**（图片走官方 data-URL 发送，普通文件走官方后台上传，发送前等待上传完成）、**/斜杠命令**（走官方命令裁决，无补全菜单；未知命令按普通消息发送）。发送仍走官方 `setDraft` + `submit`，运行中的会话按其 Enter 设置入队/插话。
- 大屏内点击文件会触发兜底：DSH 的右侧栏文件预览只在「对话占据主栏」时可用，所以插件会先切回该文件所属会话、等右栏可用后自动重放打开。若兜底仍失败，错误可能来自文件/系统本身（见 `docs/file-error-diagnosis.md` 的判别步骤）。
- 输入框有两种形态：底部聚合栏、可拖拽浮窗（可收成悬浮球，位置在本次面板会话内保持）。
- 格内默认输入框是通过 CSS 隐藏的（`[data-chain-overlay-fallback="conversation.composer"]`），该属性属内部契约；如上游重命名，格子会重新出现输入框（视觉回退，不会崩）。被隐藏的官方 composer 仍在挂载状态，每格一份 drop 监听——在页面其它区域拖入文件可能同时进入多个会话草稿；dock 自身的拖放已阻止冒泡。
- live 格上限 4（性能保守值）；超出显示概览卡。后续按实测调整或做可视区虚拟化。
- 工作台是新增主面板，不重排现有会话页三栏结构；若需要改动会话页本身布局，应在后续版本单独做。
- 视觉验证：安装后通过 slot 注册检查与页面人工确认；本会话无浏览器控制权，无法自动截图。
