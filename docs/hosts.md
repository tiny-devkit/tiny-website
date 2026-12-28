---
title: '引擎不依赖环境，'
highlight: '运行环境由宿主提供'
eyebrow: '宿主适配'
lede: >-
  tiny-devkit/tiny 是完全宿主无关的核心引擎；Web、iOS 与 Electron 桌面端宿主均位于独立仓库。@tiny-devkit/host-web（tiny-web）负责浏览器线程入口、端口、DOM 渲染树与 canvas handoff；@tiny-devkit/web-sdk 在其上提供开箱即用的 Web 嵌入封装；tiny-ios 提供根目录 TinyKit Swift Package、UniFFI HostCore、JSCore service、每页 WKWebView 与 Flutter Skyline 渲染面；tiny-devtool 则提供 CLI、Web 调试器与 Electron 混合 WebView + Skyline 桌面端开发者工具。
stats:
  - ['3', '端侧宿主仓库']
  - ['1', 'service 逻辑线程']
  - ['每页', 'render surface']
  - ['5', '核心注入能力']
pills:
  - ['内核不依赖宿主', 'good']
  - ['Web + iOS + Desktop', 'good']
  - ['WebView + Skyline', 'good']
  - ['严格 CSP 支持', 'good']
description: '小程序内核如何接入多端宿主：host-web、web-sdk、iOS TinyKit、Electron 混合桌面端宿主、注入能力和接入步骤。'
name: '宿主'
pageTitle: '宿主适配 · Tiny 小程序引擎'
order: 6
---

## 宿主分成几层 {#model kicker="宿主分层"}

把宿主当成一个包，很难看清边界。它其实由几层可替换的装配组成，分布在 `tiny` 核心仓与各端宿主仓库中。

| 层 | 入口与仓库 | 环境假设 | 职责 |
| --- | --- | --- | --- |
| 内核编排 | `WasmBrowserHost` / `HostCoreRuntime`（Rust `host-core`） | 适配器持有 WebView/iframe；HostCore 不依赖 DOM | 一条 service 连接、每页一条 render 连接、平台 handler、诊断通道和启动顺序 |
| 线程启动 | `bootServiceEntry` / `bootRenderEntry`（`tiny-web/host`） | service 需要 JS 全局；render 需要 `TreeRenderer` | service 加载 templates 并创建逻辑树；render 消费 tree flow/patch；canvas 和资源由宿主注入 |
| Web 宿主适配 | `@tiny-devkit/host-web`（`tiny-web`） | window、iframe/WebView、MessageChannel、document | iframe/WebView 线程入口、端口、DOM 渲染树、DOM canvas、资源 URL、页面生命周期 |
| 公开 Web SDK | `@tiny-devkit/web-sdk`（`tiny-web`） | 浏览器 / DOM | `mountTinyProgram`：程序生命周期、默认宿主 API、产物加载、能力清单、内嵌 service/render 线程文档（blob 或静态同源） |
| 公开 iOS SDK | `TinyKit` Swift Package（`tiny-ios`） | iOS 16+ / UIKit / SwiftUI | `TinyProgram` / `TinyProgramView`：UniFFI HostCore、JSCore service、每页 WKWebView、`SkylineRenderSurface`（Flutter）、原生同层输入与默认原生 chrome |
| 桌面端混合宿主 | `@tiny-devkit/devtool-desktop` + `embedder`（`tiny-devtool`） | Electron + `libflutter_engine` | WebView 页走独立 `WebContentsView`，Skyline 页走 `utilityProcess` + 无头 `flutter_embedder.h` → 双缓冲 `"TSFM"` 共享内存 → WebGL `<canvas>` |
| 内置组件 | `components/{behaviors,web,skyline}`（`tiny`） | 渲染器专属（DOM / Skyline） | WebView 与 Skyline 共享 behaviors；各自实现内置组件模板、状态类与默认样式 |
| 宿主 API | `@tiny-devkit/web-sdk` 默认实现 + `tiny-devtool/web` 覆盖 · `tiny-ios` native | 应用/平台自己的环境 | network、clipboard、toast、modal、storage 等 handler 由 SDK/应用/平台显式提供；未实现必须诚实返回 `<method>:fail`，不得伪造 `:ok` |

```text
应用外壳（接入方页面 / tiny-tests/host / tiny-devtool Web & Desktop / TinyHost）
              |
              v
宿主适配仓库（tiny-web · tiny-ios · tiny-devtool）
  Web:     @tiny-devkit/web-sdk -> @tiny-devkit/host-web -> WasmBrowserHost
  iOS:     TinyKit -> HostCoreRuntime (UniFFI) -> WKWebView / Flutter Skyline
  Desktop: @tiny-devkit/devtool-desktop -> WebContentsView / desktop-skyline-embedder
              |
              v  注入：connection · TreeRenderer · apiHost · canvas · resolveAssetUrl
tiny-devkit/tiny（纯核心引擎）
  packages/runtime · packages/api · packages/bridge · components/* · native/* · renderers/skyline-flutter
```

:::callout{title="浏览器只是其中一种适配"}
浏览器验收使用 `WasmBrowserHost`；runtime 单测通过内存 transport 启动 service/render 线程；iOS 与 Electron 桌面端则同时支持 WebView 与 Flutter Skyline 渲染。生产宿主全部由 Rust HostCore + 平台适配器驱动，不保留 JS-host fallback。
:::

## 内核不引用浏览器 API {#purity kicker="内核约束"}

这是宿主适配最重要的约束：内核只定义语义，环境能力全部由宿主注入。

:::::split
:::card{tag="四重静态守卫" title="pnpm check:all（在 tiny/）"}
- `check:core-boundaries`：禁止核心仓出现宿主/工具/站点/测试依赖或跨包 `../../..` 相对路径逃逸
- `check:runtime-purity`：从 `packages/runtime`、`packages/api` 和 `packages/wxs-runtime` 入口遍历依赖图，禁止 window、document、navigator、fetch、MessageChannel、HTMLCanvasElement 等宿主全局或 `@tiny-devkit/host-*` 导入
- `check:runtime-layers`：锁死 runtime 内部分层与 `@tiny-devkit/api` 禁止反向导入 runtime
- `check:skyline-layers`：锁死 `renderers/skyline-flutter` 6 层 Dart DAG 与 `native/skyline-core` 模块边界
:::

::::stack
:::card{tag="内核" title="tiny/packages/runtime"}
导出 service/render 线程入口、`TreeRenderer` 契约、tree protocol、诊断与 `glass-easel` 唯一重导出入口（`@tiny-devkit/runtime/glass-easel`）。宿主入口创建 `BridgeConnection`、组装 API 表和宿主能力，runtime 只接收 connection、API 表、artifacts/loader 与 `onPageRelease`。
:::

:::card{tag="Web 宿主" tone="violet" title="tiny-web（host + sdk）"}
`@tiny-devkit/host-web` 负责 iframe/WebView 线程入口、MessageChannel、DOM 渲染树、OffscreenCanvas handoff、资源 URL 规则和页面生命周期桥；`@tiny-devkit/web-sdk` 在其上封装 `mountTinyProgram` 与默认 Web 宿主 API。
:::

:::card{tag="内置组件" tone="violet" title="tiny/components/*"}
`@tiny-devkit/components-behaviors` 沉淀跨渲染器共享行为；`@tiny-devkit/components-web` 提供 39 个 WebView DOM 内置组件与样式；`@tiny-devkit/components-skyline` 提供 Skyline 组件定义与 UA 样式。
:::

:::card{tag="结果" title="真正的多端可移植性"}
原生宿主只要实现 `TreeRenderer`（或对接 `SkylineNativeBackend` + `native/skyline-ffi`）、Transport、canvas、资源解析和宿主 API，不需要假装自己是浏览器。
:::
::::
:::::

## 先交端口，再握手，最后启动页面 {#boot kicker="启动流程"}

浏览器宿主的启动顺序里有一个真实竞态：端口转移早于连接安装会丢消息。就绪消息就是为解决它加的。

:::sequence
| title | detail | code |
| --- | --- | --- |
| 创建 service 通道 | 宿主先创建 service 的 MessageChannel；render 连接由每页 connector 在页面创建时建立。 | createHostMessageChannelPair() |
| 启动 service iframe | service iframe 被隐藏（0×0、absolute、opacity 0），加载 service 线程文档（SDK 默认是内嵌 blob 文档，或严格 CSP 静态同源文档）。 | createThreadIframe(serviceUrl) |
| 等待 service 就绪 | 宿主监听 tiny-runtime-port-ready，只接受同源目标 iframe 的消息，最多等 15 秒。 | waitForThreadReady(iframe, 'service') |
| 转移 service 端口并握手 | 宿主把 port2 交给 service，service 安装 Transport 后完成 runtime.hello。 | postMessage({ type: 'tiny-runtime-port' }, origin, [port]) |
| service bootstrap | 导入 service.js，安装兼容全局，加载 templates/styles，创建 glass-easel 逻辑树和首屏页面，返回 pageId、initialData 和 componentSchemas。 | service.control('runtime', 'bootstrap') |
| 创建 render root | 宿主为页面创建 render iframe，render 入口调用 bootRenderEntry；它内部安装内置样式、等待端口并创建 createGlassRenderTree 和宿主内置组件（不加载用户 templates.js）。 | bootRenderEntry({ container, resolveAssetUrl }) |
| render 就绪，发送首屏 flow | render 收到 bootstrap 后返回 ready；宿主发 tree.ready，service 用逻辑树快照重发 tree.flow，render 挂载页面根。 | tree.ready → tree.flow |
| 触发 onReady | 宿主发 page.ready，service 触发页面 onReady 并广播 RUNTIME_STATE。 | service.control('page', 'ready', { pageId }) |
:::

:::::split
::::stack
:::card{tag="竞态" title="为什么线程要先装好连接"}
如果线程在安装 connection 之前就发 ready，宿主会立刻转移端口；端口消息到达时还没有监听器，第一帧就丢了。

因此端口监听封装在 `@tiny-devkit/host-web` 里：service 侧等 manifest 和 styles 就绪后才调用 `bootServiceEntry`；render 侧由 `bootRenderEntry` 先装 canvas responder，再监听端口。
:::

:::card{tag="超时" title="15 秒固定超时"}
iframe 超过 15 秒没有发 ready 会直接 reject，不会重试。产物很大或网络很慢时，要调整宿主实现，而不是改 runtime。
:::
::::

:::callout{title="SDK 已经封装了这段装配"}
`@tiny-devkit/web-sdk` 的 `mountTinyProgram` 负责创建 service/render 线程文档、初始化 HostCore wasm、组装默认宿主 API 并把程序跑起来：

```ts
import { mountTinyProgram } from '@tiny-devkit/web-sdk'

const program = await mountTinyProgram({
  container: document.getElementById('app')!,
  source: '/miniprogram',
})
```

若宿主页面禁止 `blob:` 或内联脚本，可把 SDK 生成的 `dist/threads/{service,render}.{html,js}` 部署到同源静态目录并改用静态线程模式：

```ts
await mountTinyProgram({
  container,
  source: '/miniprogram',
  threads: { baseUrl: '/tiny-threads' },
})
```

配置通过 URL fragment 传递，宿主 CSP 可保持 `script-src 'self'`（WebAssembly 仍需 `'wasm-unsafe-eval'`）和 `frame-src 'self'`；该路径由 `tiny-web` 的 `pnpm sdk:web:check` 在 Chromium/Firefox/WebKit 严格 CSP 下持续验证。
:::
:::::

## 线程只接收宿主显式传入的参数 {#threads kicker="线程参数"}

service 和 render 都不读取 URL，也不读取全局 manifest；所有输入都由宿主传入。

| `ServiceThreadOptions` | 用途 | 是否必需 |
| --- | --- | --- |
| `connection` | 宿主在 transport 上创建的 service 连接 | 是 |
| `manifest` | 页面、组件、样式、兼容输入和诊断 | 是 |
| `initialPath` | 首屏页面路径 | 是 |
| `loadArtifacts` | 在 bootstrap 时导入 `service.js`（以及按需加载分包 `service.<pkg>.js`） | 实际必需 |
| `loadTemplates` | 加载 `templates.js`，供 service 逻辑树求值 | 是 |
| `loadStyle` | 按 `outputPath` 返回样式文本，供逻辑树计算样式作用域 | 使用样式时必需 |
| `apiHost` | 宿主入口组装好的 `wx` 表（不透明） | 是（`bootServiceEntry` 默认组装） |
| `events` | `@tiny-devkit/api` 的 `GlobalEventHub`；宿主事件与内核事件共经此 sink | 否 |
| `appVisible` | 宿主初始可见性，决定启动时是否调用 `App.onShow`；默认 `true` | 否 |
| `launchOptions` | 宿主拥有的启动参数，原样传给 `App.onLaunch`/`onShow` 和 `getLaunchOptionsSync` | 否 |
| `onPageRelease` | 页面销毁后由宿主回收资源（canvas 节点等） | 否 |
| `maxPageStack` | 页面栈上限，默认 10 | 否 |

宿主平台事件通过 HostCore 的 `emitEvent` 进入 service（`event.global`）。浏览器已接 `visibilitychange`（`appShow`/`appHide`）和 online/offline（`networkStatusChange`），iOS 接 `scenePhase` 和 `NWPathMonitor`。

按 ADR-0035，WebView 侧 render 线程不再加载用户 `templates.js`；内置组件由渲染树工厂（Web 侧 `createGlassRenderTree`）直接调用 `@tiny-devkit/components-web` 创建，用户节点树由 service 经 `tree.flow` / `tree.patch` 的 `nodeOps` 驱动。

| `TreeThreadOptions` / `RenderEntryOptions` | 用途 | 是否必需 |
| --- | --- | --- |
| `connection` | 宿主在 render transport 上创建的连接 | `bootTreeThread` 必需 |
| `renderer` | 宿主 `TreeRenderer`：`mountServicePage` / `applyNodeOperations` / 组件壳定义 / `wxsModules` / `query` / `measure` / `inspectTree` | `bootTreeThread` 必需 |
| `prepare` | 内置样式安装后、宣告 ready 前执行的额外宿主设置 | 否 |
| `pageId` | 这个 render root 对应的页面 | 否 |
| `container` | Web 渲染树的 DOM 容器 | 否；默认 `#app`，再退回 `<body>` |
| `resolveAssetUrl` | Web 内置组件解析图片等资源 | 使用本地资源时必需 |
| `document` | 安装内置样式所用的 document | 否；默认当前 document |

## 宿主可以注入五类能力 {#injections kicker="注入能力"}

跨线程 API、同步宿主信息、渲染树、canvas handoff 和资源 URL 各有自己的入口。放错层，就会让内核偷偷依赖宿主。

::::split
:::card{tag="宿主" title="platform handlers：跨线程 API"}
HostCore 把 `api.*` 调用交给平台适配器；浏览器实现由 `@tiny-devkit/web-sdk` 提供默认集（可按 key 覆盖），iOS 在 `HostCoreRuntime.platformCall` 里处理。handler 签名 `HostApiHandlers`、`SystemInfo` 和 `StorageValues` 均由 `@tiny-devkit/api` 定义。

- `navigate.*` / `page.*`：HostCore 协调 service 和 render
- `storage.*`：宿主持久化（Web 内存/storage、iOS UserDefaults）
- `*Sync` 读取（`system.info`、`storage.*`）：由 `syncApiHandlers` 提供同步实现，经 `__TINY_HOST_BRIDGE__.sendSync` + `connection.callSync` 同步返回
- `network.*` / 媒体选择 / 文件系统 / 音频 / Socket / Worker / 传感器 / UI overlay：由具体宿主按能力注入
:::

:::card{tag="service" tone="violet" title="apiHost：宿主编排 API 表"}
内核不内置任何 `wx.*`。宿主入口创建 connection，拼出 `ApiContext`，用 `createApiHost(context, extensions)` 拿标准表并叠加设备事实，再把表交给 `ServiceThreadOptions.apiHost`：

- `getMenuButtonBoundingClientRect`
- `getPerformance`（now/mark/measure/observer）
- 其他依赖设备或宿主壳的同步 API

`@tiny-devkit/web-sdk` 与 `tiny-ios` 的 `startTinyService` 都按同一套契约组装 API 表。
:::
::::

::::split
:::card{tag="renderer" title="TreeRenderer / SkylineNativeBackend"}
WebView 侧注入 `TreeRenderer`（`createGlassRenderTree`）；Skyline 客户端（iOS / Electron 桌面端）对接 `SkylineNativeBackend`、`native/skyline-ffi` 与 `renderers/skyline-flutter`。
:::

:::card{tag="canvas" title="ServiceCanvasAdapter"}
api 通过 `createLegacyCanvasContext` / `acquireCanvasNode` 拿到同步 canvas 句柄；页面销毁时 runtime 调 `onPageRelease` 回收。浏览器走 OffscreenCanvas handoff；iOS 走 service 命令录制 + WKWebView 回放（`measureText` 走 CoreText 同步桥）。
:::

:::card{tag="资源" title="resolveAssetUrl"}
宿主把 app-root 资源映射成 URL；api 用于 canvas image，Web 渲染树用于内置组件图片。WXSS 的 `url()` 先由编译器归一化成 app-root 路径再走此 resolver；inline style 由 WebView 自身解析。
:::
::::

## 四种宿主形态对比 {#matrix kicker="宿主对比"}

区别不在 runtime 内核，而在谁提供运行环境、渲染后端与控制界面。

| 宿主 | 所属仓库 | 线程容器 | 渲染后端 | 控制方式 |
| --- | --- | --- | --- | --- |
| `tiny-tests/host` | `tiny-tests` | `@tiny-devkit/web-sdk` 内嵌线程 | `createGlassRenderTree`（WebView） | 无 UI，`window.__tinyRuntime` + Playwright |
| `tiny-devtool/web` | `tiny-devtool` | `@tiny-devkit/web-sdk` 内嵌线程 | `createGlassRenderTree`（WebView） | `DevtoolRuntimeClient` + React/Redux + `devtool-simulator` |
| `tiny-devtool/desktop` | `tiny-devtool` | Electron Main + `utilityProcess` | `WebContentsView`（WebView）+ 无头 `flutter_embedder.h` → TSFM 共享内存 → WebGL（Skyline） | `DesktopHybridRuntimePort` + React 面板 |
| `TinyKit` / `TinyHost` | `tiny-ios` | JavaScriptCore service + UniFFI HostCore | 每页 WKWebView + 同层 `NativeSameLayerHost`（WebView）；`SkylineRenderSurface` + FlutterEngine（Skyline） | SwiftUI Launcher（3 会话 LRU）+ 原生导航栏/胶囊/tabBar |
| runtime 单测 | `tiny` | 同进程内存 transport | headless `TreeRenderer` / `NodeOperationMirror` | 直接持有 `BridgeConnection` |

:::callout{title="iOS 与 Electron 桌面端均已落地双渲染模式"}
- **`tiny-ios`**：根目录即 `TinyKit` Swift Package（`Package.swift`），前端运行时包位于 `host/`（`@tiny-devkit/host-ios`）。WebView 页使用每页独立 WKWebView 与 `NativeSameLayerHost` 同层输入；Skyline 页通过 `SkylineRenderSurface` + `native/skyline-ffi` + `renderers/skyline-flutter` 以二进制 `RenderOp` v1 渲染；12 个 WebView fixtures 与 `parity-demo` 均已接入。
- **`tiny-devtool/desktop`**：Electron 混合桌面端调试器按页自动切换 WebView（`WebContentsView`）与 Skyline（`embedder/` N-API `.node` 动态加载上游 `libflutter_engine`，离屏光栅化写入双缓冲 `"TSFM"` 共享内存，由 Renderer `SkylineWebGLSurface` 合成上屏并支持 `DomHighLighter` 节点检查），由 `pnpm desktop:skyline:smoke` 端到端验证。
:::

## 接入一个新宿主需要做什么 {#new-host kicker="接入步骤"}

按顺序完成这些步骤，才能算真正跑通 Tiny。

:::sequence
| title | detail | code |
| --- | --- | --- |
| 加载并校验 manifest | 读取 schemaVersion=2、runtimeCompatibility 和产物路径。不要自己复制一份产物类型。 | |
| 创建 Transport | service 一条，每页 render 各一条；帧边界、非空 messages 和 JSON 安全由 Bridge 兜底，但传输必须保序。 | |
| 实现渲染后端 | WebView 宿主实现 TreeRenderer（Web 侧可直接用 createGlassRenderTree）；Skyline 原生宿主接入 native/skyline-ffi 与 renderers/skyline-flutter。 | |
| 启动线程并等待连接装好 | service 安装兼容全局、loadTemplates 和 loadArtifacts；render 创建 TreeRenderer（无需加载用户模板）；宿主拿到连接后完成 handshake，用 ready 避免丢帧。 | |
| 提供宿主信息 | 提供 systemInfo/storage 的异步与同步 handler；注入 __TINY_HOST_BRIDGE__（含 sendSync）并 connectHostBridge，拼出 ApiContext 交给 createApiHost 组装。 | |
| 实现导航和 tree.ready | navigate.to/back/redirectTo/reLaunch/switchTab 由 HostCore 协调 service 与 render；render bootstrap 后发 tree.ready，service 发送 tree.flow，最后 page.ready。 | |
| 接入诊断和控制 | 收集 diagnostic.*；按需暴露 inspectTree、page.show/hide 和关闭方法。 | |
| 定义关闭语义 | HostCore close 销毁页面 surface 并关闭 Bridge；平台适配器再清理 WebView/iframe/FlutterEngine 与容器资源。 | |
| 跑真实测试小程序 | 至少覆盖 tiny-tests 里的 demo、mini、Taro 3 或 parity-demo；确认端到端真实交互正常。 | |
| 跑核心仓边界与纯度守卫 | 确认核心仓库没有被引入任何宿主全局或跨仓依赖。 | pnpm --dir tiny check:all |
:::

## 当前宿主实现的已知边界 {#risks kicker="风险与边界"}

这些是生产化之前需要知道的事实，不是设计目标。

::::cards
:::card{tag="origin" tone="good" title="窗口消息限定同源"}
线程 ready、runtime port 和宿主事件只向同源 targetOrigin 发送；线程侧校验父窗口来源与 origin。当前线程文档仍必须与宿主页同源。
:::

:::card{tag="sandbox" tone="warn" title="iframe 没有 sandbox"}
Web 侧 service iframe 只是视觉上隐藏，没有 sandbox 属性，隔离依赖同源部署与线程资源可信，不是浏览器级沙盒边界。
:::

:::card{tag="csp" tone="good" title="严格 CSP 可托管线程"}
`threads.baseUrl` 使用静态同源线程文档和 URL fragment 配置，不需要内联脚本、`blob:` 或 `unsafe-eval`，已由 `pnpm sdk:web:check` 在三大浏览器引擎验证。
:::

:::card{tag="close" tone="warn" title="关闭连接不等于执行页面卸载"}
`HostCore.close()` 会销毁所有页面 surface 并关闭 Bridge，但不会补发小程序的 `onUnload`。需要业务级卸载时，由平台适配器在关闭前显式处理。
:::

:::card{tag="subpackage" tone="good" title="分包按需加载已落地，预下载策略待补"}
编译器已拆分 `service.<pkg>.js` 与共享 `chunks/`，运行时支持按需加载、`preloadRule` 预取和独立分包入口；按网络状态的智能预下载策略仍待宿主进一步完善。
:::

:::card{tag="ios" tone="warn" title="iOS 原生能力仍在补齐"}
iOS 宿主已跑通 WebView + Flutter Skyline、同层输入、UserDefaults、Canvas 2D 与 3 会话 LRU 保活；WebGL、部分原生媒体/文件 API handler 与真机自动化回归仍在继续补齐。
:::
::::

:::callout{title="继续阅读"}
看测试怎么覆盖这些宿主：[测试与验收](#/testing)；看问题对应的计划：[现状](#/status)。
:::
