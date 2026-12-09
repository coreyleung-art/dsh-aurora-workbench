# AURORA / 极光 —— Aurora Workbench 品牌规格（v1 占位版）

> 状态：**占位品牌**。用户真实设计到位后按本文末尾的「替换清单」整体替换。
> 适用范围：`workbench-plugin` 客户端片段 `src/05-brand.js`、`assets/*.svg`、`icon.svg`。
> 契约：所有片段格式与颜色规则以 [`src/CONTRACT.md`](src/CONTRACT.md) 为准。

---

## 1. Logo 概念：Orbit Grid / 极光轨道

```text
        ╭──────────╮          ← 倾斜轨道（tilt -33°）
   ┌────┴───┐  ┌───┴────┐
   │ pane 1 │  │ pane 2 │      2x2 圆角窗格 = 并行会话
   ├────────┼──┼────────┤
   │ pane 3 │  │ pane 4 │      ● 轨道主轴两端的极光火花
   └────────┴──┴────────┘
        ╰──────────╯
```

- **2×2 窗格**：四个 9.6×9.6、圆角 2.8 的窗格，隐喻工作台上同时铺开的多个会话。
  窗格间留 3.2 单位的十字缝，是最小尺寸下仍能分辨四格的关键。
- **倾斜轨道**：一个 15.8×10.6、旋转 -33° 的椭圆环从窗格后方穿过，隐喻「指挥台」在
  多会话之上调度；椭圆刻意比窗格外扩，让轨道在四角露出来，16px 时轮廓仍然可读。
- **极光火花**：轨道长轴两端各一枚圆点——右上角为品牌青（`brand-primary`），
  左下角为紫罗兰。两点与渐变方向形成冷暖呼应，也是「aurora」的落点。
- **渐变**：青绿 → 紫罗兰，从窗格左下扫到右上。**渐变只出现在 artwork**（logo、首屏
  mark、插件图标、字标下划线），UI 容器一律使用主题 token。

### 几何规格（viewBox `0 0 32 32`）

| 元素 | 数值 |
|---|---|
| 窗格 | `x/y = 4.8 / 17.6`，`9.6 × 9.6`，`rx = 2.8` |
| 轨道椭圆 | `cx/cy = 16`，`rx = 15.8`，`ry = 10.6`，`rotate(-33 16 16)`，`stroke-width = 1.7` |
| 品牌青火花 | `(29.2, 7.4)`，`r = 1.8`，填充 `var(--dsw-alias-brand-primary)` |
| 紫罗兰火花 | `(2.8, 24.6)`，`r = 1.15`，填充 `#7C5CFF` |
| 首屏 halo | 径向渐变圆 `r = 15.6`，品牌色 `0.30 → 0.10 → 0` |

首屏 `AuroraHeroMark` 与侧栏 `AuroraMark` **共用同一套几何**（`BRMarkArt`），唯一差别是
hero 在窗格后面加一层极光 halo；所以 logo 在 24px 侧栏和 34px 首屏不会变形。

---

## 2. 精确色值

### 2.1 主题 token 覆盖（light / dark 成对）

只覆盖 CONTRACT 允许列表中的两个 token（`ctx.theme.overrideTokens`）：

| Token | Light | Dark | 用途 |
|---|---|---|---|
| `--dsw-alias-brand-primary` | `#0E7C6B` | `#5EEAD4` | 品牌主色：焦点环、选中态、监控大屏的强调文字/圆点、logo 渐变的青端 |
| `--dsw-specific-sidebar-fill` | `#F6FAF9` | `#161D1F` | 侧栏列与 Windows 标题栏底色（极轻的青灰倾向） |

选择理由：

- 浅色 `#0E7C6B` 在白色/浅侧栏 `#F6FAF9` 上对比度 **5.10 / 4.85:1**，作为 10–12px
  的强调文字和细边框都足够；深色 `#5EEAD4` 在 `#161D1F` 上 **11.54:1**。
- 侧栏底色只做「一点点极光」：浅色 `#F6FAF9` 近白微青，深色 `#161D1F` 比 base 略冷略亮，
  不改变 DSH 原有的层级关系。
- 不覆盖 `bg-*` / `border-*` / `label-*`，以免与用户既有主题冲突。

### 2.2 Artwork 固定色（不属于 UI 主题色）

| 名称 | 色值 | 说明 |
|---|---|---|
| Aurora Teal（浅色端） | `var(--dsw-alias-brand-primary)` | 渐变起点直接引用 token，自动跟随 light/dark |
| Aurora Violet | `#7C5CFF` | 渐变终点 / 左下火花（占位） |
| 独立 SVG 的深色端 | `#5EEAD4` | `assets/*.svg` 内用 `prefers-color-scheme: dark` 切换 |
| 插件图标底色 | `#0B1719 → #0D161D → #121225` | 128px 圆角方形深空底 |
| 插件图标渐变 | `#5EEAD4 → #A78BFA` | 深底上的亮极光，16–32px 仍清晰 |

渐变方向：`userSpaceOnUse` 从 `(4.8, 26.4)` 到 `(27.4, 5.4)`（左下 → 右上）。

---

## 3. 字标（AuroraWordmark）

- 侧栏字标是二级 lockup：`AURORA` + 一条极光渐变细线。
- `AURORA`：**16px / 600 / letter-spacing 0.17em**，全大写，继承 UI 字体栈
  （`font-family: inherit`，**不引入任何外部字体**）；颜色用 `--dsw-alias-label-primary`，
  深/浅主题自动适配。
- 下划线：`21 × 2.1px` 圆角细线，`linear-gradient(90deg, var(--dsw-alias-brand-primary), #7C5CFF)`；
  它是 artwork，允许使用渐变。
- 中文名「极光」不塞进字标；由 `brand` 对象 / `brand.tagline` 在面板里按语境使用：
  - zh：`多会话并行指挥台`
  - en：`A multi-session command deck`

---

## 4. 导航图标（IconWorkbench / IconMonitor）

- 均为 24 viewBox、`stroke: currentColor`、`stroke-width: 1.6`、圆角端点，16/18px 可用。
- `IconWorkbench`：带左栏和两行内容的工作区布局；`active` 时整体切到
  `var(--dsw-alias-brand-primary)` 并点亮左栏圆点。
- `IconMonitor`：屏幕 + 极光脉冲线 + 支架；`active` 时同样切到品牌色并点亮右上角状态点。
- 图标不用渐变（渐变只留给 artwork），颜色全部走 `currentColor` / `brand-primary` token。

---

## 5. 文件映射

| 文件 | 内容 | 与片段的关系 |
|---|---|---|
| `src/05-brand.js` | `brand` / `palette` / 三个 logo 组件 / 两个导航图标 / zh+en 词典 | 唯一运行时来源 |
| `assets/mark.svg` | 32×32 侧栏 mark 源文件 | 与 `AuroraMark` 同几何；用 `prefers-color-scheme` 切换深色端 |
| `assets/mark-hero.svg` | 64×64 首屏 mark 源文件（含 halo） | 与 `AuroraHeroMark` 同几何 |
| `assets/icon.svg` | 128×128 插件展示图标（深空圆角底 + 亮极光 mark） | 与片段同形的应用图标 |
| `icon.svg` | `assets/icon.svg` 的副本 | Plugin Manager / 设置页显示；≤256×256、合法 SVG、<256 KiB |

> 片段里的 `zh` / `en` 目前各 1 个 key：`brand.tagline`（两边 key 集合完全一致）。
> 字标 `AURORA` 是品牌专名，不参与本地化。

---

## 6. 浅色 / 深色与 16px 可读性验证

已用 headless Chromium 渲染实际片段输出（React `h` 桩）与三份 SVG 源文件：

- 尺寸：**16 / 18 / 24 / 34 / 64px** 在浅色 `#F9FAFB` 与深色 `#1B1B1C` 背景上逐档检查；
  16px 下四格窗格与轨道外轮廓均能辨认，导航图标在 16/18px 下笔画清楚。
- 颜色：浅色主题用 `#0E7C6B` 端，深色主题自动切到 `#5EEAD4` 端；对比度按 WCAG 相对亮度计算：
  `#0E7C6B` vs `#F6FAF9` = **4.85:1**，`#5EEAD4` vs `#161D1F` = **11.54:1**。
- 首屏 halo 在浅色下是淡青雾、深色下是极光晕；不承载信息，纯装饰。
- 自动化检查：`node --check src/05-brand.js` 通过；zh/en key 集合一致；组件均可渲染且无
  `NaN` / `undefined` 属性。

---

## 7. 替换成用户真实设计时的清单

1. **Artwork**：替换 `src/05-brand.js` 中 `BR_TILES`、`BR_ORBIT`、`BR_SPARK_*` 与 `BRMarkArt`
   里的 SVG 元素；保持 viewBox `0 0 32 32` 与「16px 仍可辨」的笔画下限。
2. **品牌对象**：改 `brand.name` / `nameZh` / `taglineZh` / `taglineEn`，同步 `brand.tagline`
   的 zh/en 文案；保证两边 key 集合一致。
3. **Palette**：只改两个 token 的 `{ light, dark }` 值（key 名不变）；不要新增不在
   CONTRACT 允许列表中的 token。
4. **资产**：同步重画 `assets/mark.svg`、`assets/mark-hero.svg`、`assets/icon.svg`，然后把
   `assets/icon.svg` 复制为 `workbench-plugin/icon.svg`（≤256 见方、合法 SVG、<256 KiB）。
5. **字标**：在 `AuroraWordmark` 中替换文字、字重、字距下划线；仍不得引用外部字体 / 网络字体。
6. **图标**：替换 `IconWorkbench` / `IconMonitor` 的 path；保持 24 viewBox、`currentColor`、
   `active` 颜色走 `brand-primary`。
7. **自检**：
   - `node --check workbench-plugin/src/05-brand.js`
   - 逐档检查 16 / 18 / 24 / 34 / 64px 与浅色/深色主题
   - 确认 palette 只有允许 token、渐变只出现在 artwork、没有 base64 / 外链 / 外部字体
8. **构建**：由 Lead 在 `workbench-plugin` 运行 `node build.mjs` 重新生成 `client.js`
   （**不要手改生成物**），刷新 GUI 验证；本片段不接触 `package.json`、`cordis.patch.yml`、
   `00-head.js`、`10-helpers.js`、`90-tail.js` 或其他两个片段。

### 已知占位风险

- 轨道 + 火花的「轨道器」造型是占位方向；用户真实品牌若强调字标或更简洁的几何，可能需要
  整体替换 mark。
- `--dsw-alias-brand-primary` 同时被监控大屏用作强调色；真实品牌色若饱和度更高，需要重新核对
  10–12px 文字与细边框的对比度（特别是浅色主题）。
- 16px 下轨道环约 0.85px，在 1x 屏上偏细但可辨；若目标环境以 1x 为主，可把 `stroke-width`
  提到 1.9–2.0，并同步三份 SVG。
