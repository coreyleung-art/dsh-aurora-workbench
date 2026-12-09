# Aurora Workbench 客户端片段契约（v1）

这是一个手写的 DSH Web 客户端插件。`client.js` 由 `build.mjs` 把 `src/` 下的片段按序拼接生成，
所以每个片段都是**同一个闭包内的普通 JavaScript**，一起被 `window.__ModuleLoader__.load` 物化。
三个片段分别由不同的人编写；只改自己的文件，不要改 `client.js`（生成物）。

## 已经在该闭包作用域内的名字（片段可以直接用，不要重复声明）

- `React`（react 模块；已 `require('react')`）
- `h` = `React.createElement`
- `useState`, `useEffect`, `useMemo`, `useRef`, `useCallback`
- `NS` = `'aurora'`（locale 命名空间；`t(key, params)` 由 slot 注入到组件 props）
- `PARTS` = `{}`（片段挂载点）
- 共享 helper（见 `src/10-helpers.js`）：
  - `auroraClsx(...values)` → 拼接 className
  - `auroraFormatRelative(ms)` → “刚刚 / 3 分钟前 / 2 小时前 / 昨天 …”（用 Intl，自动跟随浏览器语言）
  - `auroraFormatClock(ms)` → “22:41” 本地时间
  - `auroraUseNow(intervalMs)` → 每 N ms 返回一次 `Date.now()`（组件里可用，内部已清理定时器）
  - `auroraSessionStatus(statusMap, id)` → `{ kind: 'running' | 'pending' | 'done' | 'idle', pendingKind?: string }`
  - `auroraWorkspaceOf(workspaceSnapshot, sessionId)` → workspace 记录或 `undefined`

## 片段文件格式（严格）

```js
PARTS.<name> = (() => {
  'use strict';
  // 私有常量必须带前缀：BR_ / WB_ / MON_，避免与其他片段撞名。
  // 只用普通 JS：没有 JSX，没有 import，没有 require。
  // React 元素一律 h('div', { className: ... }, ...)。

  function SomeComponent(props) { ... }

  return {
    // 导出见各片段说明
    zh: { 'some.key': '中文' },
    en: { 'some.key': 'English' },
  };
})();
```

- `zh` / `en` 的 key 必须一一对应，且 key 带片段前缀（`brand.` / `workbench.` / `monitor.` / `nav.`）。
- 片段文件单独用 `node --check src/<file>.js` 可以校验语法（`PARTS` 未定义不影响解析）。
- 组件内所有可见文字走 `t('key')`；数字/ID 直接格式化。
- 颜色只能使用 inspect 列出的主题 token（`var(--dsw-alias-...)`）：
  `--dsw-alias-bg-base` `--dsw-alias-bg-layer-1` `--dsw-alias-bg-layer-2` `--dsw-alias-bg-overlay`
  `--dsw-alias-border-l1` `--dsw-alias-border-l2` `--dsw-alias-brand-primary`
  `--dsw-alias-label-primary` `--dsw-alias-label-secondary`
  `--dsw-alias-state-error-primary` `--dsw-alias-state-idle-primary`
  `--dsw-alias-state-success-primary` `--dsw-alias-state-warn-primary`
  `--dsw-specific-sidebar-fill`
  品牌 artwork（logo / 图标）可以用自己的颜色。禁止写死 `#fff` 之类的 UI 颜色。
- 禁止 `require('@deepseek-ai/dsh-client-ui-primitives')` 或任何其他 DSH Client 包。
  自绘控件时复制必要行为，类名统一加自己的前缀（`aurora-...`）。
- 组件内样式用一个 `<style>` 元素作为根元素的第一个 child 渲染（`h('style', null, '...')`），
  卸载时 React 会一并移除。CSS 类名/动画名必须带前缀（`aurora-wb-` / `aurora-mon-` / `aurora-br-`）。
- 不要读写别人的 DOM、不要 append 到 `document.body`、不要 `document.head.appendChild`。
- 不使用 iframe。面板占满主区域（`height: 100%`，内部滚动）。

## main 面板组件收到的 props（注册时由 Lead 注入）

`main` keyed slot 把标准 props 展开给组件，另外我们从 `inject` 里合并以下字段：

- `t(key, params)`：locale 函数（命名空间 `aurora`）
- `brand`：`{ name, nameZh, taglineZh, taglineEn }`（`PARTS.brand.brand`）
- `openSession(sessionId)` → 打开会话（会切回 conversation 面板）
- `openPanel(panelId)` → 切到主面板（`'workbench'` / `'monitor'` / `'conversation'` / `'plugins'` / `'schedules'`）
- `newSession()` → 新建会话
- `openWorkspace(workspaceId)` → 打开工作区
- `retainSession(sessionId)` → `ctx.sessions.retain(sessionId, { source })`，返回 `SessionReference`（格内嵌入用；**用完必须 release**）
- `SessionProvider` / `renderSlot`：仅当该 `main` 注册声明了 session 作用域子槽时由标准 kit 注入。
  monitor 面板据此声明了 `aurora.monitor.chat`（`kind: single, scope: session`），
  在 `<SessionProvider session={reference}>` 内 `renderSlot('aurora.monitor.chat', {})` 即可把该会话的
  embedded Conversation 挂进任意格子（见 `MonitorChatStage` / `MonitorCellChat`）。
- 标准 hook（**每个组件必须只用 selector 形式**，避免整表订阅）：
  - `useSessions(selector)`：会话表快照。`s.ids: string[]`，`s.byId: Record<id, summary>`，
    `s.phase`。summary 字段：`id`、`title`、`displayTitle?`、`blank`、`cwd?`、`running`、
    `updatedAt`（毫秒时间戳）、`retainedBy`、`projectionValues?`。
  - `useSessionStatus(selector)`：`Map<id, status>`，status 字段：`running?`、`pendingInteraction?{kind}`、
    `completionUnread?`。
  - `useWorkspaces(selector)`：`{ phase, state, items[], archivedSessionIds[], pinnedSessionIds[] }`，
    item 字段：`workspaceId`、`path`、`title`、`sessionIds`、`createdAt`。
  - `usePanelInfo(selector)`：`{ activePanelId }`。

## 片段导出

### src/05-brand.js（brand 负责人）

```js
return {
  brand: { name: 'AURORA', nameZh: '极光', taglineZh: '…', taglineEn: '…' },
  palette: { '<--dsw-alias-token>': { light: '#..', dark: '#..' }, ... }, // 至少 brand-primary + sidebar-fill
  AuroraMark,        // function ({ size, className }) 侧栏 logo（正方形 viewBox，随 size）
  AuroraWordmark,    // function ({ size, className }) 品牌名文字/小尺寸字标
  AuroraHeroMark,    // function ({ size, className }) 空会话首屏 logo（可以带光晕/更大圆角）
  IconWorkbench,     // function ({ size, active }) 侧栏“工作台”图标
  IconMonitor,       // function ({ size, active }) 侧栏“监控大屏”图标
  zh: { ... },
  en: { ... },
};
```

### src/20-workbench.js（workbench 负责人）

```js
return { WorkbenchPanel, zh: { 'nav.workbench': '工作台', ... }, en: { ... } };
```

`WorkbenchPanel(props)` 是完整主面板页面，占满区域。

### src/30-monitor.js（monitor 负责人）

```js
return { MonitorPanel, zh: { 'nav.monitor': '监控大屏', ... }, en: { ... } };
```

`MonitorPanel(props)` 是完整主面板页面，占满区域；多会话网格由它自己实现。

## 配色/视觉基调（v1 占位品牌，后续可换）

“Aurora / 极光”：深空底色 + 青绿到紫罗兰的极光渐变，几何四格 logo 隐喻“多会话铺开”。
但 UI 容器必须使用主题 token，渐变只出现在 artwork（logo、首屏标识、卡片顶部细线）。
