---
title: '多仓解耦完成，'
highlight: '双渲染与生态能力持续补齐'
eyebrow: '现状'
lede: >-
  核心引擎与各端宿主已完成 7 仓库拆分，service 单权威树 + 无模板渲染镜像（ADR-0035）、Rust + Flutter Skyline 渲染管线（ADR-0036）、277 项微信 3.17.5 范围内 API、Web SDK、iOS TinyKit 与 Electron 混合桌面端调试器都已跑通；接下来重点补齐 iOS 原生 API/WebGL、桌面端 GPU 离屏后端、Android Skyline 宿主、视觉回归与性能基线。下面的判断都按当前代码与测试实测给出。
pills:
  - ['7 仓库解耦', 'good']
  - ['内核零宿主依赖', 'good']
  - ['ADR-0035 权威树', 'good']
  - ['ADR-0036 Skyline', 'good']
  - ['API 范围覆盖 79.4%', 'good']
  - ['Web + iOS + Desktop', 'good']
  - ['性能未量化', 'warn']
description: 'Tiny 小程序引擎的现状：已跑通的能力、微信 3.17.5 API 覆盖度、ADR-0036 Skyline 进展、宿主缺口、下一步规划与设计约束。'
name: '现状'
pageTitle: '现状 · Tiny 小程序引擎'
order: 9
---

## 逐项看现在做到哪一步 {#maturity kicker="成熟度"}

“可用”表示有自动化测试、能在真实测试小程序里跑起来，并不代表和微信全部细节 100% 一致。

| 领域 | 状态 | 当前情况和边界 |
| --- | --- | --- |
| 仓库与边界 | :pill[已解耦]{tone="good"} | 按职责拆分为 `tiny-devkit` 组织下 7 个独立仓库（`workspace` / `tiny` / `tiny-web` / `tiny-ios` / `tiny-devtool` / `tiny-tests` / `tiny-website`）；`tiny` 包含 14 个可发布核心包、6 个 Rust crate 与 `renderers/skyline-flutter`，由 `pnpm check:all` 静态守卫。 |
| 编译核心 | :pill[可用]{tone="good"} | `@tiny-devkit/compiler` 已从 CLI 抽离至核心仓：支持 pages/components/subPackages、`miniprogram_npm`、可配置兼容输入、WXML→ProcGen、WXSS 作用域 + Skyline `.fpcssb` 二进制样式（`@tiny-devkit/skyline-css-wasm`）、分包 `service.<pkg>.js` 与共享 `chunks/`、`preloadRule`、`componentPlaceholder`、`theme.json` 与可选 TS 类型检查；当前仍是全量构建。 |
| WXS | :pill[可用]{tone="good"} | 编译期 AST 转换、模块表、动态 WXS 绑定（`addWxsBinding`/`removeWxsBinding`）、descriptor、`change:prop` 和 rpx 750；按微信 3.17.5 glass-easel 实测语义，模板表达式 WXS 跑在 service 线程，事件 handler 与 `change:prop` 跑在 render 独立 `wxsRuntime`，两侧模块状态隔离。 |
| service runtime | :pill[可用]{tone="good"} | App/Page/Component、页面栈、5 个路由 API、14 项页面生命周期、7 项应用生命周期、`setData`、behaviors/observers/relations/generics/definitionFilter/pureDataPattern/traits、ADR-0035 权威树与 `NodeOperationLedger` 增量 `nodeOps`、分包按需加载与独立分包入口；`App()` 注册无副作用，前后台事件归宿主 `event.global`。 |
| WebView 渲染树 | :pill[可用]{tone="good"} | 宿主无模板 `TreeRenderer`（Web/iOS 复用 `@tiny-devkit/host-web` 的 `createGlassRenderTree`）：消费 `nodeOps` 构建真实内置组件、无模板组件壳、slot 投影、shadow root、样式、布局、DOM、独立 WXS handler runtime、query、measure、IntersectionObserver 与 `inspectTree`。 |
| Skyline 渲染 | :pill[已落地（P0/P1）]{tone="good"} | ADR-0036 Phases 0–4 已完成：`native/skyline-core` + `native/skyline-ffi` 纯 C ABI + 跨端 `renderers/skyline-flutter` 持久 `RenderSkylineBox` 树（二进制 `RenderOp` v1、`ui.ParagraphBuilder` 统一测字、Sliver 滚动、`GestureArena`、单引擎路由栈、Worklet），已接入 iOS `SkylineRenderSurface` 与 Electron 桌面端无头 Embedder；早期 DisplayList JSON / `MethodChannel` 已删除。 |
| Bridge 协议 | :pill[可用]{tone="good"} | 7 个在用消息域；信封与帧、纯 JS 连接、全局 `__TINY_HOST_BRIDGE__`（`send`/`sendSync`/`onFrame`）、握手、超时、批处理、JSON 校验；Skyline 渲染热路径另走纯 C ABI 二进制 `RenderOp` v1。 |
| Web 宿主与 SDK | :pill[可用（0.x）]{tone="good"} | `@tiny-devkit/host-web` + `@tiny-devkit/web-sdk`（`tiny-web`）：提供 `mountTinyProgram`、默认 Web 宿主 API、能力清单、内嵌 blob 线程与严格 CSP 静态同源线程（`threads.baseUrl`），已通过 Chromium/Firefox/WebKit `pnpm sdk:web:check`。 |
| iOS 宿主 | :pill[可用]{tone="good"} | `tiny-ios` 根目录即 `TinyKit` Swift Package（`TinyProgram` / `TinyProgramView`）+ `TinyHost` + `@tiny-devkit/host-ios`：UniFFI Rust HostCore、JSCore service、每页 WKWebView（含同层 `NativeSameLayerHost` 输入）与 Flutter `SkylineRenderSurface`、UserDefaults、Canvas 2D 回放、3 会话 LRU 保活；12 个 WebView fixture 与 `parity-demo` 均已验证，真机签名安装已跑通。 |
| 开发者工具 | :pill[Web + 桌面端]{tone="good"} | `tiny-devtool` 提供 `@tiny-devkit/cli`（`tiny build` / `tiny dev`）、Web 调试器（多应用/3 会话保活/Console/Lifecycle/Elements/Reload 快照）与 Electron 混合桌面端调试器（`WebContentsView` + 无头 Flutter Skyline TSFM 共享内存 WebGL 合成 + `DomHighLighter`）。 |
| 内置组件 | :pill[较完整]{tone="good"} | 共享行为沉淀在 `@tiny-devkit/components-behaviors`；WebView 39 个标签在 `@tiny-devkit/components-web` 全部落地（`parity-demo` 覆盖 30 组原子用例）；Skyline 组件定义与 UA 样式在 `@tiny-devkit/components-skyline`。video/audio/map/web-view 在浏览器侧仍是近似，editor/广告/直播/开放能力等约 20 个平台组件未支持。 |
| 微信 3.17.5 API | :pill[范围 79.4%]{tone="good"} | 按 `pnpm api:coverage`：微信 3.17.5 全部 499 个 API 中 349 个在范围内，已实现 **277 个（79.4%）**，语义加权 **72.5%**（A 135 / B 113 / C 24 + 5 项宿主扩展）。网络 18/18、缓存 14/14、画布 5/5、文件 4/4、WXML 2/2、Worker 1/1 全部到位；`wechat-demo` 154 个独立调用仅缺 15 个范围内 API。 |
| 性能与稳定 | :pill[未量化]{tone="warn"} | 启动耗时、首屏、setData 体积、内存与长时运行仍缺少统一基准与 CI 回归门槛。 |
| 测试与对拍 | :pill[全面覆盖]{tone="good"} | **970 个单元测试**（892 JS/TS + 78 Rust）、**97 个浏览器步骤**、12 个 WebView fixtures + `parity-demo`、微信 3.17.5 16 检查点 1:1 trace 对拍、button 44 组样式矩阵、iOS 模拟器与 Electron Skyline smoke。 |

## 现在最影响使用的问题 {#gaps kicker="主要缺口"}

按影响面排序，区分“范围外能力”与“当前需要继续补齐的缺口”：

::::cards
:::card{tag="iOS API" tone="warn" title="iOS 原生平台 handler 与 WebGL 仍待补齐"}
`@tiny-devkit/web-sdk` 已提供大部分浏览器侧默认 API（网络、缓存、文件、媒体选择、音频、Worker、Socket、传感器等）；iOS `HostCoreRuntime` 目前完整覆盖 storage/system/navigation/Canvas 2D，媒体/文件/原生扩展 API 与 WebGL 仍需补齐原生 handler。
:::

:::card{tag="组件" tone="warn" title="平台近似组件与未支持组件"}
39 个 WebView 标签已注册；video/map/audio/web-view 在浏览器侧仍是近似实现，editor、广告、直播、开放能力等约 20 个组件未实现，已有组件的 open-type 真实平台能力与无障碍细节仍需完善。
:::

:::card{tag="API" tone="warn" title="72 个范围内剩余 API 与真实账号体系"}
微信 3.17.5 范围内还余 72 个 API（主要集中在设备 22、界面 15、路由 14、媒体 10）；支付、开放接口、AI、广告、聊天工具及真实微信登录授权明确在当前宿主能力范围之外，需由接入方按业务通过 `api.handlers` 注入。
:::

:::card{tag="Skyline" tone="warn" title="Skyline P2 项尚未收尾"}
ADR-0036 的核心与双端落地已完成，但桌面端 GPU/Metal 离屏后端、Android 宿主与跨平台截图对拍 CI 仍待后续迭代。
:::

:::card{tag="组件语义" tone="warn" title="chaining API 与其余 wx:// behavior"}
generics、definitionFilter、pureDataPattern、trait behaviors、componentPlaceholder 与 6 个 `wx://` behavior 已接入；chaining API 与其余内置 behavior 尚未实现。
:::

:::card{tag="动画" tone="warn" title="wx.createAnimation 多 step 时序"}
`this.animate` / `clearAnimate` 已走 Web Animations API，支持多 step 和 scroll-driven 时序；`wx.createAnimation` 的 `bindtransitionend` 与复杂多 step 回调仍有简化。
:::

:::card{tag="页面" tone="warn" title="跨会话持久化与智能预下载"}
分包按需加载、`preloadRule` 与独立分包入口已就位；跨浏览器会话或原生冷启动时的退出状态落盘策略，以及按网络条件的预下载策略仍由具体宿主决定。
:::

:::card{tag="性能" tone="warn" title="没有性能基线与视觉回归"}
启动、首屏、setData 批量耗时、大列表内存与跨端视觉截图 diff 尚未接入量化门槛。
:::
::::

## 接下来先做什么 {#roadmap kicker="下一步"}

基于当前已落地的多仓结构与 ADR-0035 / ADR-0036 成果，下一阶段的优先级聚焦在工程深化与多端补齐：

::::stack
:::card{tag="P0" title="补齐 iOS 原生 API handler 与 WebGL"}
完善 `tiny-ios` 在媒体选择、本地文件、网络/Socket、模态交互与 WebGL 上的原生实现，缩小 iOS 宿主与 Web SDK 的平台 handler 差距。
:::

:::card{tag="P0" title="补齐剩余范围内 API 与近似组件"}
逐批清零微信 3.17.5 范围内剩余 72 个 API（重点路由/界面/媒体/设备），并提升 video/map/audio/web-view 与表单/焦点语义的还原度。
:::

:::card{tag="P1" title="Skyline P2：桌面 GPU 后端、Android 宿主与对拍 CI"}
为 `tiny-devtool/embedder` 引入 GPU/Metal 离屏纹理路径，基于同一份 `native/skyline-ffi` + `renderers/skyline-flutter` 扩展 Android 宿主，并把 `parity-demo` 跨端截图对比纳入自动化流程。
:::

:::card{tag="P1" title="宿主加固与编译增量缓存"}
评估浏览器 iframe sandbox 与能力协商机制，明确 close 卸载语义；为 `@tiny-devkit/compiler` 引入文件级增量依赖图与缓存，缩短大型项目 `tiny dev` 重建耗时。
:::

:::card{tag="P2" title="性能基线与长时稳定性"}
建立启动耗时、首屏渲染、大列表 `nodeOps` 吞吐、内存占用与长时运行基准，把回归阈值纳入 CI 门禁。
:::
::::

## 这些约束不能破 {#invariants kicker="设计约束"}

路线可以调整，但下面的约束一旦破了，多仓解耦、多端复用与自动化测试会一起失效。

::::cards
:::card{title="核心仓零宿主与下游依赖"}
`tiny-devkit/tiny` 严禁依赖任何宿主、SDK、CLI、测试或站点；`pnpm check:all`（含 `check:core-boundaries` / `check:runtime-purity` / `check:runtime-layers` / `check:skyline-layers`）是 CI 硬门槛。
:::

:::card{title="禁止跨包硬编码相对路径"}
任何包的源码与测试都禁止通过 `../../..` 访问其他包源码或兄弟仓库；跨仓交互统一走 workspace 包名、`package.json` exports 或显式环境变量（`TINY_CORE_DIR` / `TINY_TESTS_DIR`）。
:::

:::card{title="不保留 legacy fallback"}
架构替换后直接删除旧实现，不保留回退开关或第二套路径（如 ADR-0035 无模板镜像替换双模板求值、ADR-0036 二进制 `RenderOp` v1 替换 DisplayList JSON）。
:::

:::card{title="所有宿主共用一个 manifest 与 glass-easel 入口"}
全部宿主只读 `@tiny-devkit/manifest`；下游只从 `@tiny-devkit/runtime/glass-easel` 导入 `glass-easel`，不再重复声明依赖。
:::

:::card{title="环境能力靠边界注入"}
API 表由宿主组装后传入 `ServiceThreadOptions.apiHost`，canvas 与资源只进 `ApiContext`，同步调用走 `__TINY_HOST_BRIDGE__.sendSync`，全局事件走 `GlobalEventHub`。
:::

:::card{title="验收必须跑真实应用"}
核心链路要用真实双线程、真实小程序编译产物、微信 3.17.5 1:1 对拍与多端宿主验收，不只靠 mock。
:::
::::

## 按依赖顺序继续看 {#next kicker="继续阅读"}

如果要改代码，建议先看边界，再看产物，最后看运行、协议与宿主。

::::cards{layout="three"}
:::card{tag="架构" title="先看整体边界"}
7 仓库拓扑、纯内核约束、ADR-0035 与 ADR-0036、启动流程和消息转发。

[架构总览 →](#/architecture)
:::

:::card{tag="编译" title="再看产物"}
`@tiny-devkit/compiler` 如何将 WXML、WXSS、TS、分包与 Skyline `.fpcssb` 编译为 manifest。

[编译流程 →](#/compiler)
:::

:::card{tag="运行时" title="然后看执行"}
双线程权威树、组件语义、WXS、内置组件分层、样式隔离和 canvas 注入。

[运行时内核 →](#/runtime)
:::

:::card{tag="协议" title="协议是通信边界"}
Bridge v1 消息格式、错误处理、tree 域与 Skyline C ABI 边界。

[Bridge 协议 →](#/protocol)
:::

:::card{tag="宿主" title="宿主负责接入环境"}
`tiny-web`、`tiny-ios` 与 `tiny-devtool` 桌面端混合宿主的注入与接入步骤。

[宿主适配 →](#/hosts)
:::

:::card{tag="测试" title="以实测数据为准"}
970 个 JS/TS + Rust 单元测试、97 个浏览器步骤、微信 3.17.5 16 检查点 1:1 对拍与多端 Skyline smoke。

[测试与验收 →](#/testing)
:::
::::

:::callout{title="相关仓库"}
[tiny-devkit 组织](https://github.com/tiny-devkit) · [tiny 核心引擎](https://github.com/tiny-devkit/tiny) · [workspace 元工作区](https://github.com/tiny-devkit/workspace) · [架构决策记录 (ADR)](https://github.com/tiny-devkit/tiny/tree/next/docs/adr)
:::
