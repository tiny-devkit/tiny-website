---
layout: 'home'
title: '从编译器到宿主'
highlight: '看清小程序引擎的每一层'
eyebrow: 'Tiny 引擎内部 · Bridge v1 · ADR-0035 / 0036'
lede: >-
  Tiny 是一个基于 glass-easel 的宿主无关小程序引擎。它采用「单权威树 + 无模板渲染镜像」架构（ADR-0035）：service 线程的 glass-easel 树是用户页面与组件 WXML 的唯一权威树，宿主 render 线程作为无用户模板的节点镜像承载内置组件与渲染后端，两者通过组件壳定义、节点操作流（`nodeOps`）和 `tree.event` 同步；面向原生与桌面端的 Skyline 渲染器则通过 Rust `skyline-core`、纯 C ABI（`skyline-ffi`）与跨端 Flutter 持久 `RenderObject` 树（ADR-0036）运行。核心引擎与各端宿主已按职责拆分为 `tiny-devkit` 组织下的独立仓库。
actions:
  - ['先看整体架构', '#/architecture', 'primary']
  - ['打开在线调试器', '#/debugger', 'ghost']
  - ['了解宿主适配', '#/hosts', 'ghost']
  - ['阅读 Bridge 协议', '#/protocol', 'ghost']
  - ['GitHub 组织 ↗', 'https://github.com/tiny-devkit', 'ghost']
stats:
  - ['7', '生态仓库']
  - ['14', '核心包']
  - ['970', '单元测试']
  - ['97', '浏览器步骤']
description: 'Tiny 是一个基于 glass-easel 的小程序引擎：编译 WXML/WXSS/TS，service 与 render 双线程运行，支持 WebView 与 Flutter Skyline，核心内核完全宿主无关。'
name: '概览'
pageTitle: 'Tiny 小程序引擎：编译、双线程运行时与多端宿主'
order: 1
---

## 一次编译，产出运行所需的全部产物 {kicker="整体流程"}

编译器只负责生成产物，宿主负责提供运行环境，运行时负责执行小程序语义。三者通过 manifest 和 Bridge 协议衔接，不共享隐式全局状态。

:::flow
| step | title | detail | accent |
| --- | --- | --- | --- |
| 01 · 源码 | 小程序源码 | app.json · WXML · WXSS · JS/TS · WXS | yes |
| 02 · 编译 | @tiny-devkit/compiler | ProcGen · 作用域 CSS · .fpcssb · service bundle | |
| 03 · 产物 | manifest.json | @tiny-devkit/manifest · schemaVersion 2 | |
| 04 · 启动 | 宿主装配 | tiny-web / tiny-ios / tiny-devtool | yes |
| 05 · 运行 | service + render | 权威逻辑树 · WebView 镜像 / Flutter Skyline | |
| 06 · 观察 | DevTools | Web & Electron 桌面端 · 控制 · 诊断 · 元素树 | |
:::

:::callout{title="各层分工"}
service 在权威的 glass-easel 树里执行用户页面/组件 WXML 模板、组件语义、observer、relations 和事件回调，并产出节点操作流（`nodeOps`）；WebView 侧 render 线程不再加载或求值用户模板，只在宿主渲染树里镜像节点、创建真实内置组件、执行 WXS handler、处理布局、样式和 DOM；Skyline 页面则通过 Rust `skyline-core` + `skyline-ffi` + `renderers/skyline-flutter` 直接驱动 Flutter 持久 `RenderObject` 树。iframe、MessagePort、DOM canvas、资源 URL 和调试器界面全部留在独立宿主仓库中。
:::

## 四类接口，连接编译、运行和调试 {kicker="接口约定"}

改动之前，先分清改的是产物格式、消息协议、线程启动参数，还是宿主注入的能力。

::::cards
:::card{tag="packages/manifest" title="产物格式"}
编译器、运行时、宿主和调试器共用 `@tiny-devkit/manifest` 及相关类型，包括页面、组件、样式、Skyline `.fpcssb`、资源和编译诊断。

[看编译流程和 manifest →](#/compiler)
:::

:::card{tag="packages/bridge" tone="violet" title="消息协议"}
`@tiny-devkit/bridge` 定义消息信封、帧、调用与回复、同步调用、事件批处理、超时和 JSON 可序列化校验。

[看 Bridge v1 →](#/protocol)
:::

:::card{tag="packages/runtime" title="线程启动参数"}
`bootServiceThread` 接收宿主创建的 connection、manifest、`loadTemplates`、`loadStyle`、API 表和 `onPageRelease`；render 线程由宿主创建 connection 后交给 `bootTreeThread` + `TreeRenderer`，消费逻辑树发来的 flow 和 patch。内核本身零宿主全局依赖。

[看宿主如何启动线程 →](#/hosts)
:::

:::card{tag="tiny-web · tiny-ios" tone="violet" title="宿主注入的能力"}
宿主入口创建 connection，拼出 `ApiContext` 后交给 `createApiHost`（标准集来自 `@tiny-devkit/api`）；`apiExtensions` 补充设备信息，`apiHandlers` / `syncApiHandlers` 处理跨线程与同步 API；canvas、资源 URL 和内置组件分别由宿主接入。

[看宿主注入方式 →](#/hosts)
:::
::::

## 想改哪一层，就从哪一页开始 {kicker="按模块阅读"}

每一页都从实际代码出发，说明这一层做什么、和相邻层怎么衔接。

::::cards{layout="three"}
:::card{tag="architecture" title="系统分层与仓库边界"}
7 个生态仓库的分工、纯内核边界、单权威树 + 节点镜像、Skyline 架构，以及一次启动如何串起来。

[进入架构总览 →](#/architecture)
:::

:::card{tag="compiler" title="从源码到 manifest"}
入口发现、兼容输入配置、WXML 到 ProcGen、WXSS 作用域与 Skyline `.fpcssb`、TS 转译、分包拆分和产物目录。

[进入编译流程 →](#/compiler)
:::

:::card{tag="runtime" title="双线程如何协作"}
页面栈、兼容全局、setData、observer、事件、组件语义、service 权威树、增量 `nodeOps`、WXS 和 tree 协议。

[进入运行时内核 →](#/runtime)
:::

:::card{tag="protocol" title="跨线程消息怎么走"}
消息格式、握手、传输、批处理、错误码、JSON 校验、tree 域与完整消息列表。

[进入 Bridge 协议 →](#/protocol)
:::

:::card{tag="hosts" title="如何接入运行环境"}
内核纯度守卫、Web 宿主与 SDK、iOS `TinyKit`、Electron 桌面端混合宿主，以及新宿主的接入步骤。

[进入宿主适配 →](#/hosts)
:::

:::card{tag="testing" title="靠真实小程序验证"}
970 个单元测试（892 JS/TS + 78 Rust）、97 个浏览器步骤、12 个 WebView 测试小程序与 `parity-demo` 双渲染基准。

[进入测试与验收 →](#/testing)
:::
::::

## 在浏览器里试用调试器 {kicker="在线调试器"}

不用克隆仓库。页面里嵌的是 `tiny-devtool` Web 调试器的生产构建，加载 `tiny-tests` 下真实编译产物，Console、Lifecycle 和 Elements 都来自当前会话。

::::split
:::card{tag="在线" title="Tiny Runtime Debugger"}
默认应用列表、最近 3 个应用保活、页面导航、前后台切换、Reload/Close app、诊断和元素树都可以直接操作。

:button[打开在线调试器]{href="#/debugger" variant="primary"}
:::

:::card{tag="构建时生成" title="跟站点一起发布"}
构建 `tiny-website` 时会复用 `@tiny-devkit/cli` 内置的 `dist/devtool-ui` 并通过 `@tiny-devkit/compiler` 编译 `tiny-tests` 下的全部 fixture，输出到 `dist/devtool/`，页面通过同源 iframe 嵌入。

[查看接入方式 →](#/debugger)
:::
::::

## service 跑权威树，宿主做节点镜像 {kicker="运行时结构"}

service 是用户页面/组件 WXML 与业务状态的唯一权威树，render 线程由宿主持有无用户模板的节点镜像与内置组件树；两侧通过 `tree.flow` 首屏同步、`tree.patch` 增量 `nodeOps` 更新、`tree.event` 回传事件，页面和组件状态始终在 service。

::::split
:::card{tag="service 线程" title="小程序逻辑和平台 API"}
- App / Page / Component / Behavior 注册，按路径 hint 与 manifest 绑定
- 页面栈、路由、分包按需加载和 onLoad → onShow → onReady
- glass-easel 权威树、用户 WXML 模板求值、WXS 表达式求值，以及通过 backend ledger 产出初始/增量 `nodeOps`
- Behaviors、observers、relations、generics、selectComponent 等组件语义
- 事件按共享 service 节点 id 回到逻辑树，用带类型的 dataset 沿 glass-easel 树分发
- 通过宿主 canvas 适配器使用 2D/WebGL 和 selector query
:::

:::card{tag="render 线程" tone="violet" title="宿主渲染树（WebView / Skyline）"}
- WebView：每页一个 render root，由 `@tiny-devkit/host-web` 的 `createGlassRenderTree` 创建，挂载 `@tiny-devkit/components-web` 的 39 个内置组件
- 消费 `tree.flow` / `tree.patch` 的 `nodeOps`、组件壳定义与 `wxsModules`，不加载也不求值用户模板，不执行 app methods / observers / relations
- 在 render 侧独立 `wxsRuntime` 上直接执行 WXS 事件 handler 与 `change:prop`；普通事件带共享节点 id / `targetId`、name、宿主归一化的 detail 和几何回传
- Skyline：iOS 与 Electron 桌面端通过 `native/skyline-core` + `native/skyline-ffi` 经二进制 `RenderOp` v1 驱动 `renderers/skyline-flutter` 持久 `RenderObject` 树
- 元素树导出、canvas 测量、DOM 查询和 IntersectionObserver
:::
::::

:::callout{title="权威树与渲染镜像各司其职"}
service 不创建真实 DOM，也不加载 Web 内置组件；render 不加载用户模板，也不执行小程序方法、observer 或 relations。所有 service 可见节点（页根、组件、元素、文本）均使用共享 service 节点 id，既适配 WebView 通道镜像，也支撑原生/桌面 Skyline 渲染链路。
:::

## 同一套内核，适配多端宿主 {kicker="宿主对比"}

Web 宿主与 Web 调试器共用 `WasmBrowserHost`（Rust HostCore + wasm）；iOS 通过 UniFFI 驱动同一个 Rust HostCore（WebView 页用 WKWebView，Skyline 页用 Flutter）；Electron 桌面端提供 WebView + Skyline 混合调试宿主。

| 宿主 | 所在仓库 | 通信与渲染后端 | 控制方式 |
| --- | --- | --- | --- |
| `@tiny-devkit/host-web` | `tiny-web` | MessageChannel + iframe/WebView + `createGlassRenderTree` | `WasmBrowserHost`、`bootServiceEntry` / `bootRenderEntry` |
| `@tiny-devkit/web-sdk` | `tiny-web` | 内嵌 service + 每页 render 线程（blob 或严格 CSP 静态文档） | `mountTinyProgram`、`program.capabilities` |
| `tiny-tests/host` | `tiny-tests` | `@tiny-devkit/web-sdk` 无 UI 浏览器测试宿主 | `window.__tinyRuntime` + Playwright |
| `tiny-devtool/web` | `tiny-devtool` | `@tiny-devkit/web-sdk` + 设备壳模拟器 | `DevtoolRuntimeClient` + React/Redux |
| `tiny-devtool/desktop` | `tiny-devtool` | Electron `WebContentsView`（WebView）+ 无头 Flutter Embedder 共享内存 WebGL（Skyline） | `DesktopHybridRuntimePort` + `utilityProcess` |
| `TinyKit` / `TinyHost` | `tiny-ios` | JSCore + UniFFI RustHostCore + 每页 WKWebView / Flutter `SkylineRenderSurface` | `HostCoreRuntime` + SwiftUI 原生 chrome |
| runtime 单测 | `tiny` | `createInMemoryTransportPair()` + headless `TreeRenderer` | 直接持有 service / render 连接 |

:::callout{title="新宿主从 HostCore 接进来"}
宿主只需要实现平台适配：service transport、每页 render surface、WebView/Skyline/JS engine 和 host API。页面栈、路由和 Bridge 会话由 Rust HostCore 负责；浏览器适配器是 `WasmBrowserHost`，iOS 适配器是 `HostCoreRuntime`。[看完整接入步骤 →](#/hosts)
:::

## 这些能力都有自动化测试 {kicker="测试覆盖"}

970 个单元测试（892 JS/TS + 78 Rust）与 97 个浏览器步骤覆盖编译、协议、核心运行时、组件语义与多端宿主链路。

::::cards{layout="three"}
:::card{title="真实示例小程序"}
todos、add-todo、组件语义页、ECharts 柱状图、子包页面、组件插槽、import/include/template 和 animation。
:::

:::card{title="Taro 3 与 weapp-vite"}
Taro 3 预构建产物（webpackJsonp、外部 WXS、递归模板、Enter 提交）与 weapp-vite / Wevu 产物编译及 iOS smoke。
:::

:::card{title="微信 3.17.5 1:1 对拍"}
`wechat-parity` 16 个检查点与真实微信 3.17.5 glass-easel 逐字对拍，另含 button 44 组样式矩阵与 `parity-demo` 双渲染基准。
:::

:::card{title="组件语义与样式隔离"}
Behavior 合并、observers、relations、generics、definitionFilter、pureDataPattern、selectComponent、styleIsolation 和 externalClasses。
:::

:::card{title="API 覆盖与画廊"}
微信 3.17.5 范围内 349 个 API 已实现 277 个（79.4%，语义加权 72.5%）；`api-probe` 14 页 200+ 用例覆盖 Web 与 iOS。
:::

:::card{title="纯核与分层静态守卫"}
`pnpm check:all` 校验核心仓库边界、内核无宿主全局、runtime/api 单向分层与 Skyline 6 层 Dart/Rust 边界。
:::
::::

:::callout{title="也要看清没有覆盖的部分"}
当前测试覆盖核心链路、组件语义、兼容输入、内部命名、样式隔离、12 个 WebView 测试小程序及 Skyline 端到端 smoke。开放接口/支付/真实账号体系、部分原生 iOS API、跨会话冷启动恢复、视觉回归和性能基线仍未完成，[现状页会逐项说明](#/status)。
:::

## 从源码跑到调试器 {kicker="快速开始"}

需要 Node.js 24+、pnpm 12+，以及 Rust + `wasm32-unknown-unknown` + `wasm-pack` + `wasm-bindgen-cli`。跨仓联调推荐使用 [`tiny-devkit/workspace`](https://github.com/tiny-devkit/workspace) 一键拉取并链接全部 6 个代码仓库：

::::::split
:::::group
```bash
# 1. 拉取 meta-workspace 并一键克隆、链接全部仓库
git clone git@github.com:tiny-devkit/workspace.git tiny-devkit
cd tiny-devkit
pnpm bootstrap

# 2. 按顺序构建 core -> web -> ios -> devtool
pnpm build:all

# 3. 核心静态守卫、JS/TS 与 Rust 单元测试（在 tiny/）
pnpm --dir tiny check:all
pnpm test:core
pnpm --dir tiny host-core:test

# 4. 浏览器端到端验收（在 tiny-tests/）
pnpm --dir tiny-tests accept:browser

# 5. 构建并校验文档站点 + 内嵌调试器
pnpm site:build
```

::::actions
:button[打开 tiny-devkit 组织]{href="https://github.com/tiny-devkit" variant="primary"}
:button[查看测试矩阵]{href="#/testing" variant="ghost"}
::::
:::::

:::::stack
::::card{tag="当前状态" title="多仓拆分完成，WebView 与 Skyline 双链路就位"}
纯核心引擎、Web SDK、iOS `TinyKit`、Web/Electron 桌面端 DevTools、验收套件与文档站点均已独立成仓；WebView 3.17.5 对拍、277 项范围内 API 与 ADR-0036 Skyline 渲染管线均已跑通。

:::pill-row
:pill[7 仓库解耦]{tone="good"} :pill[内核零宿主依赖]{tone="good"} :pill[ADR-0035 权威树]{tone="good"} :pill[ADR-0036 Skyline]{tone="good"} :pill[API 79.4%]{tone="good"} :pill[性能未量化]{tone="warn"}
:::
::::

::::card{title="接下来"}
继续补齐原生 iOS API 与 WebGL、桌面端 GPU 离屏后端、Android Skyline 宿主、视觉回归与性能基线。

[查看完整现状和计划 →](#/status)
::::
:::::
::::::
