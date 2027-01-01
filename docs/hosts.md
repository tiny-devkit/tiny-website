---
title: '引擎不依赖环境，'
highlight: '运行环境由宿主提供'
eyebrow: '宿主适配'
lede: >-
  `tiny-devkit/tiny` 是完全宿主无关的核心引擎（含组件无关的 `@tiny-devkit/renderer-webview` 与 `renderers/skyline-flutter`）；`tiny-devkit/tiny-host` 提供跨端统一的宿主组合层（`@tiny-devkit/host-kit`）与移动端通用胶水（`@tiny-devkit/host-native`）；Web、iOS、Android 与 Electron 桌面端宿主均位于独立仓库，按统一契约注入平台能力。`@tiny-devkit/host-web` 与 `@tiny-devkit/web-sdk`（`tiny-web`）提供浏览器线程、Transferable 零拷贝 `TSNO`、预热池与严格 CSP 嵌入；`tiny-ios` 与 `tiny-android` 仅依赖 `@tiny-devkit/host-native`，完整支持 WebView 与 Flutter Skyline 双渲染器及 Canvas 2D / WebGL 1.0。
stats:
  - ['4', '端侧宿主仓库']
  - ['1', 'service 逻辑线程']
  - ['每页', 'render surface']
  - ['5', '核心注入能力']
pills:
  - ['内核不依赖宿主', 'good']
  - ['Web + iOS + Android + Desktop', 'good']
  - ['WebView + Skyline', 'good']
  - ['严格 CSP + 预热池', 'good']
description: '小程序内核如何接入四端宿主：host-web、web-sdk、iOS TinyKit、Android TinyKit（V8 11.0 + Skyline）、Electron 混合桌面端宿主、注入能力和接入步骤。'
name: '宿主'
pageTitle: '宿主适配 · Tiny 小程序引擎'
order: 6
---

## 宿主分成几层 {#model kicker="宿主分层"}

把宿主当成一个包，很难看清边界。它其实由几层可替换的装配组成，分布在 `tiny` 核心仓与四端宿主仓库中。

| 层 | 入口与仓库 | 环境假设 | 职责 |
| --- | --- | --- | --- |
| 内核编排 | `WasmBrowserHost` / `HostCoreRuntime`（Rust `host-core`） | 适配器持有 WebView/iframe；HostCore 不依赖 DOM | 一条 service 连接、每页一条 render 连接、二进制 `TSNO` 透传、Perfetto `TraceCollector`、平台 handler、诊断通道与启动顺序 |
| 标准宿主组合层 | `@tiny-devkit/host-kit`（`tiny-host`） | `./service` 纯 JS（无 DOM）；`./webview` 需要 DOM | 跨端统一的 `bootHostService`（装配 bridge/api/runtime/GlobalEventHub）与 `bootHostWebView`（唯一组合 `renderer-webview` + `components-web` + 生命周期桥） |
| 移动端通用胶水 | `@tiny-devkit/host-native`（`tiny-host`） | JSCore / V8 + 原生 WebView / Skyline | 基于 `@tiny-devkit/host-kit` 提供 `startNativeService`、shims、Remote Canvas 2D / WebGL 1.0 录制与回放、`mountNativeWebViewPage`、预热池与共享 `./vite` preset |
| Web 宿主适配 | `@tiny-devkit/host-web`（`tiny-web`） | window、iframe/MessageChannel、document | 基于 `@tiny-devkit/host-kit` 提供 `WasmBrowserHost`、1 槽空白帧预热池、Transferable 零拷贝附件传输、OffscreenCanvas 与浏览器平台 API handlers |
| 公开 Web SDK | `@tiny-devkit/web-sdk`（`tiny-web`） | 浏览器 / DOM | `mountTinyProgram`：程序生命周期、默认宿主 API、产物加载、能力清单、内嵌或严格 CSP 静态同源线程 |
| 公开 iOS SDK | `TinyKit` Swift Package（`tiny-ios`） | iOS 16+ / UIKit / SwiftUI | `TinyProgram` / `TinyProgramView` + `RemoteProgramLoader`（Tiny Explorer）：UniFFI HostCore、JSCore service、每页 WKWebView 预热池、`SkylineRenderSurface`（Flutter）、WebView/Skyline WebGL 1.0、VisionKit 扫码与原生同层输入；JS 侧仅依赖 `@tiny-devkit/host-native` |
| 公开 Android SDK | `TinyKit` Android Library（`tiny-android`） | Android 8.1+ (API 27+) / Jetpack Compose | `TinyProgram` / `TinyProgramView` + Tiny Explorer：统一 `libtiny_host_core_ffi.so`（UniFFI + Skyline C ABI）、Google V8 11.0（JIT + Code Cache + C++ JNI）、`WebViewRenderPool` 预热池、`FlutterEngineGroup` Skyline Release AOT AAR、WebView/Skyline WebGL 1.0、CameraX+ZXing 扫码与 Spring 物理转场；JS 侧仅依赖 `@tiny-devkit/host-native` |
| 桌面端混合宿主 | `@tiny-devkit/devtool-desktop` + `embedder`（`tiny-devtool`） | Electron + `@tiny-devkit/host-native` + `FlutterEmbedder.framework` + `JavaScriptCore` | ADR-0039 Companion IDE：主进程跑 `host-core-wasm`，隐藏 Service `WebContents` + DOM Guest `<webview>` 预热池（WebView）与独立 `utilityProcess` 无头 `flutter_embedder.h` → `mmap` `"TSFM"` 共享内存 → WebGL `<canvas>`（Skyline） |
| 渲染器与内置组件 | `renderers/{webview,skyline-flutter}` · `components/{behaviors,web,skyline}`（`tiny`） | 渲染器与组件库平级解耦 | `renderer-webview` 经 `WebViewBuiltinComponentProvider` 注入组件；`components-skyline` 经 `BuiltinComponentProvider` 注入；图标统一对齐 `style: v1` WeUI |
| 宿主 API | `@tiny-devkit/web-sdk` · `tiny-ios` · `tiny-android` | 应用/平台自己的环境 | network、clipboard、toast、modal、storage 等 handler 由平台显式提供；未实现必须诚实返回 `<method>:fail`，不得伪造 `:ok` |

```text
应用外壳（接入方页面 / tiny-tests/host / tiny-devtool / iOS & Android Tiny Explorer）
              |
              v
平台宿主仓库（tiny-web · tiny-ios · tiny-android · tiny-devtool）
  Web:     @tiny-devkit/web-sdk -> @tiny-devkit/host-web -> WasmBrowserHost
  iOS:     TinyKit (SwiftPM) -> @tiny-devkit/host-ios (thin) + HostCoreRuntime (UniFFI)
  Android: TinyKit (Gradle)  -> @tiny-devkit/host-android (thin) + HostCoreRuntime (UniFFI JNA + V8 11.0)
  Desktop: @tiny-devkit/devtool-desktop -> @tiny-devkit/host-native (Guest <webview> + desktop-skyline-embedder)
              |
              v
标准宿主组合层（tiny-devkit/tiny-host）
  @tiny-devkit/host-kit    (bootHostService + bootHostWebView: 唯一组合 renderer-webview + components-web)
  @tiny-devkit/host-native (startNativeService + mountNativeWebViewPage + Remote Canvas/WebGL + vite preset)
              |
              v  注入：connection · TreeRenderer / SkylineNativeBackend · apiHost · canvas · resolveAssetUrl
tiny-devkit/tiny（纯核心引擎，渲染器与组件库平级解耦）
  packages/{runtime,api,bridge,...} · components/* · renderers/{webview,skyline-flutter} · native/*
```

:::callout{title="浏览器只是其中一种适配"}
Web 端使用 `WasmBrowserHost`；runtime 单测通过内存 transport 启动 service/render 线程；iOS、Android 与 Electron 桌面端同时支持 WebView 与 Flutter Skyline 渲染。全部生产宿主均由同一份 Rust HostCore + 平台适配器驱动，不保留 JS-host fallback。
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
导出 service/render 线程入口、`TreeRenderer` 契约、`TSNO` v1 编解码、组件 HMR 与 `glass-easel` 唯一重导出入口（`@tiny-devkit/runtime/glass-easel`）。宿主入口创建 `BridgeConnection`、组装 API 表和宿主能力，runtime 只接收 connection、API 表、artifacts/loader 与 `onPageRelease`。
:::

:::card{tag="Web 宿主" tone="violet" title="tiny-web（host + sdk）"}
`@tiny-devkit/host-web` 消费 `@tiny-devkit/host-kit`，专注浏览器平台实现：iframe/MessagePort、1 槽空白帧预热池、Transferable 零拷贝传输、`WasmBrowserHost`、OffscreenCanvas handoff 与浏览器平台 API handlers；`@tiny-devkit/web-sdk` 在其上封装 `mountTinyProgram`。
:::

:::card{tag="宿主组合与移动原生" tone="violet" title="tiny-host + tiny-ios / tiny-android"}
`tiny-host` 提供 `@tiny-devkit/host-kit`（统一装配）与 `@tiny-devkit/host-native`（shims、Remote Canvas 2D / WebGL 1.0、WebView 挂载与共享 Vite preset，带编译期与静态 Realm 隔离）；iOS 与 Android 前端包均只依赖 `@tiny-devkit/host-native`，原生侧通过 UniFFI 复用同一份 Rust HostCore 与 `native/skyline-ffi` + `renderers/skyline-flutter`。
:::

:::card{tag="结果" title="真正的多端可移植性"}
新宿主只要实现 `TreeRenderer`（或对接 `SkylineNativeBackend` + `native/skyline-ffi`）、Transport、canvas、资源解析和宿主 API，不需要假装自己是浏览器。
:::
::::
:::::

## 先交端口，再握手，最后启动页面 {#boot kicker="启动流程"}

浏览器宿主的启动顺序里有一个真实竞态：端口转移早于连接安装会丢消息。就绪消息就是为解决它加的；ADR-0037 在此基础上增加了 1 槽空白 PageFrame 预热池与 `CreatePage.stylePreload` 并行样式预加载，缩短导航到首帧渲染的耗时。

:::sequence
| title | detail | code |
| --- | --- | --- |
| 创建 service 通道并预热空白帧 | 宿主创建 service 的 MessageChannel，同时在空闲时预热 1 个已加载 render-entry 与内置样式的空白 render 帧（未绑定任何 pageId）。 | createHostMessageChannelPair() · FramePrewarmPool |
| 启动 service iframe | service iframe 被隐藏（0×0、absolute、opacity 0），加载 service 线程文档（SDK 默认是内嵌 blob 文档，或严格 CSP 静态同源文档）。 | createThreadIframe(serviceUrl) |
| 等待 service 就绪 | 宿主监听 tiny-runtime-port-ready，只接受同源目标 iframe 的消息，最多等 15 秒。 | waitForThreadReady(iframe, 'service') |
| 转移 service 端口并握手 | 宿主把 port2 交给 service，service 安装支持 Transferable 附件的 Transport 后完成 runtime.hello。 | postMessage({ type: 'tiny-runtime-port' }, origin, [port]) |
| service 并行 bootstrap | 导入 service.js，安装兼容全局，加载 templates/styles，构建首屏逻辑树并编码二进制 TSNO tree.flow，同时宿主认领空白预热帧并按 CreatePage.stylePreload 预加载样式。 | service.control('runtime', 'bootstrap') |
| 绑定 render root | 预热帧（或新建 render iframe）绑定 pageId 并初始化 createGlassRenderTree 和宿主内置组件（不加载用户 templates.js），空闲时异步补充下一个预热槽。 | bootRenderEntry({ container, resolveAssetUrl }) |
| render 就绪，应用首屏 TSNO | render 收到 bootstrap 后返回 ready；宿主发 tree.ready，service 投递首屏二进制 TSNO tree.flow，render 解码并挂载页面根。 | tree.ready → tree.flow (TSNO) |
| 触发 onReady | 宿主发 page.ready，service 触发页面 onReady 并广播 RUNTIME_STATE。 | service.control('page', 'ready', { pageId }) |
:::

:::::split
::::stack
:::card{tag="竞态与预热卫生" title="为什么只池化从未用过的空白帧"}
端口监听封装在 `@tiny-devkit/host-web` 里，确保 connection 装好再通知就绪，避免丢第一帧。

预热池只缓存从未绑定过业务页面的空白帧（销毁的业务页绝不回池），既拿到 O(1) 认领速度，又彻底杜绝定时器、监听器或全局样式污染。
:::

:::card{tag="超时" title="15 秒固定超时"}
iframe 超过 15 秒没有发 ready 会直接 reject，不会重试。产物很大或网络很慢时，要调整宿主实现，而不是改 runtime。
:::
::::

:::callout{title="SDK 已经封装了这段装配"}
`@tiny-devkit/web-sdk` 的 `mountTinyProgram` 负责创建 service/render 线程文档、预热池、初始化 HostCore wasm、组装默认宿主 API 并把程序跑起来：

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

宿主平台事件通过 HostCore 的 `emitEvent` 进入 service（`event.global`）。浏览器已接 `visibilitychange`（`appShow`/`appHide`）和 online/offline（`networkStatusChange`），iOS 接 `scenePhase` 与 `NWPathMonitor`，Android 接 Activity/Lifecycle 回调与系统网络状态。

按 ADR-0035、ADR-0037 与 ADR-0038，WebView 侧 render 线程不再加载用户 `templates.js`；组件无关的渲染树由 `tiny/renderers/webview` 提供，内置组件由 `@tiny-devkit/components-web` 的 `createWebBuiltinComponentProvider()` 经 `@tiny-devkit/host-kit/webview` 组合注入，用户节点树由 service 经 `tree.flow` / `tree.patch` 的二进制 `TSNO` 附件驱动。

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
HostCore 把 `api.*` 调用交给平台适配器；浏览器实现由 `@tiny-devkit/web-sdk` 提供默认集（可按 key 覆盖，149 个浏览器 handler），iOS 在 `HostCoreRuntime.platformCall` 中已落地 121 个原生 handler，Android 在 `HostCoreRuntime` 中接入 SharedPreferences / OkHttp / 文件系统等。handler 签名 `HostApiHandlers`、`SystemInfo` 和 `StorageValues` 均由 `@tiny-devkit/api` 定义。

- `navigate.*` / `page.*`：HostCore 协调 service 和 render
- `storage.*`：宿主持久化（Web storage、iOS UserDefaults、Android SharedPreferences）
- `*Sync` 读取（`system.info`、`storage.*`）：由 `syncApiHandlers` 提供同步实现，经 `__TINY_HOST_BRIDGE__.sendSync` + `connection.callSync` 同步返回
- `network.*` / 媒体选择 / 文件系统 / 音频 / Socket / Worker / 传感器 / UI overlay：由具体宿主按能力注入
:::

:::card{tag="service" tone="violet" title="apiHost：宿主编排 API 表"}
内核不内置任何 `wx.*`。宿主入口创建 connection，拼出 `ApiContext`，用 `createApiHost(context, extensions)` 拿标准表并叠加设备事实，再把表交给 `ServiceThreadOptions.apiHost`：

- `getMenuButtonBoundingClientRect`
- `getPerformance`（now/mark/measure/observer）
- 其他依赖设备或宿主壳的同步 API

`@tiny-devkit/web-sdk`、`tiny-ios` 与 `tiny-android` 都按同一套契约组装 API 表。
:::
::::

::::split
:::card{tag="renderer" title="TreeRenderer / SkylineNativeBackend"}
WebView 侧通过 `@tiny-devkit/host-kit/webview` 组合 `@tiny-devkit/renderer-webview` 与 `@tiny-devkit/components-web`；Skyline 客户端（iOS / Android / Electron 桌面端）对接 `SkylineNativeBackend.applyOperationsBinary`、`native/skyline-ffi` 与 `renderers/skyline-flutter`。
:::

:::card{tag="canvas" title="ServiceCanvasAdapter"}
api 通过 `createLegacyCanvasContext` / `acquireCanvasNode` 拿到同步 canvas 句柄（含 `requestAnimationFrame` / `cancelAnimationFrame`）；页面销毁时 runtime 调 `onPageRelease` 回收。浏览器走 OffscreenCanvas handoff；iOS/Android 复用 `@tiny-devkit/host-native` 的 Canvas 2D / WebGL 1.0 远程命令录制与回放（iOS `measureText` 走 CoreText 同步桥，Skyline WebGL 走原生 OpenGL ES / Accelerate vImage 呈现）。
:::

:::card{tag="资源" title="resolveAssetUrl"}
宿主把 app-root 资源映射成 URL；api 用于 canvas image，Web 渲染树用于内置组件图片。WXSS 的 `url()` 先由编译器归一化成 app-root 路径再走此 resolver；inline style 由 WebView 自身解析。
:::
::::

## 五种宿主形态对比 {#matrix kicker="宿主对比"}

区别不在 runtime 内核，而在谁提供运行环境、渲染后端与控制界面。

| 宿主 | 所属仓库 | 线程容器 | 渲染后端 | 控制方式 |
| --- | --- | --- | --- | --- |
| `tiny-tests/host` | `tiny-tests` | `@tiny-devkit/web-sdk` 内嵌线程 | `createGlassRenderTree`（WebView） | 无 UI，`window.__tinyRuntime` + Playwright |
| `tiny-devtool/web` | `tiny-devtool` | `@tiny-devkit/web-sdk` 内嵌线程 | `createGlassRenderTree`（WebView） | `DevtoolRuntimeClient` + React/Redux + Perfetto 工具栏 |
| `tiny-devtool/desktop` | `tiny-devtool` | Electron Main（`host-core-wasm`）+ Hidden Service `WebContents` + `utilityProcess` | Guest `<webview>` 预热池（WebView）+ 无头 `flutter_embedder.h` + `JavaScriptCore` Worklet → `mmap` `"TSFM"` → WebGL + Canvas 2D/WebGL 叠层（Skyline） | 多窗口工作台 + 内嵌 Chromium DevTools + WXML/AppData/Network/Storage/Trace/Sensor + `tiny open`/`tiny ide` |
| `TinyKit` / Tiny Explorer (iOS) | `tiny-ios` | JavaScriptCore service + UniFFI HostCore | 每页 WKWebView 预热池 + 同层 `NativeSameLayerHost`；`SkylineRenderSurface` + FlutterEngine | SwiftUI Launcher（3 会话 LRU）+ VisionKit 扫码 + 原生导航/胶囊 + 冷启录制 |
| `TinyKit` / Tiny Explorer (Android) | `tiny-android` | Google V8 11.0（JIT + Code Cache）+ UniFFI JNA（统一 `.so`） | 每页 Android WebView（`WebViewRenderPool` + 不可变缓存）；`SkylineRenderSurface`（`FlutterEngineGroup` + Release AOT AAR） | Compose Launcher（3 会话 LRU）+ CameraX+ZXing 扫码 + Spring 转场 + 冷启录制 |
| runtime 单测 | `tiny` | 同进程内存 transport | headless `TreeRenderer` / `NodeOperationMirror` | 直接持有 `BridgeConnection` |

:::callout{title="iOS、Android 与 Electron 桌面端三端均已落地双渲染与 Tiny Explorer"}
- **`tiny-ios`**：根目录即 `TinyKit` Swift Package（`Package.swift`），集成 VisionKit 扫码连接 `tiny dev --lan`、WS HMR、`RemoteProgramLoader` 与全链路冷启 Perfetto 录制；iPhone 14 Pro Max 真机实测 WebView 冷启约 `276 ms`，二级页 Skyline 打开 `48–59 ms`（约为 WebView `120–131 ms` 的 2.2–2.6 倍速）。
- **`tiny-android`**：`:tinykit` Android Library 集成 Google V8 11.0（Code Cache HIT 时 `service-engine.js` 执行仅 `28 ms`）、单槽 WebView 预热池（首帧 `62–105 ms`）、统一共享原生库 `libtiny_host_core_ffi.so`（同时导出 UniFFI HostCore 与 `tiny_skyline_*` C ABI）及 Flutter Release AOT AAR，完整 Release APK 体积约 `18.12 MB`。
- **`tiny-devtool/desktop`**：macOS-first Electron Companion IDE（ADR-0039），与 iOS/Android 复用同一套 `@tiny-devkit/host-native` 与 `host-core-wasm`，按页自动切换 DOM Guest `<webview>`（含拖拽惯性滚动、下拉刷新与 Cupertino 转场）与 `utilityProcess` 无头 Flutter Skyline（含 `JavaScriptCore` UI 线程 Worklet、`mmap` `"TSFM"` 零系统调用共享内存与 Canvas 2D/WebGL 叠层回放），并提供内嵌 Chromium DevTools、`WXML/AppData/Network/Storage/Trace/Sensor` 面板及 `tiny open` / `tiny ide` 自动化接口，由 `pnpm desktop:skyline:smoke` 端到端验证。
:::

## 接入一个新宿主需要做什么 {#new-host kicker="接入步骤"}

按顺序完成这些步骤，才能算真正跑通 Tiny。

:::sequence
| title | detail | code |
| --- | --- | --- |
| 加载并校验 manifest | 读取 schemaVersion=2、runtimeCompatibility 和产物路径。不要自己复制一份产物类型。 | |
| 创建 Transport | service 一条，每页 render 各一条；支持可选二进制 attachments，帧边界、非空 messages 和 JSON 安全由 Bridge 兜底，传输必须保序。 | |
| 实现渲染后端 | WebView 宿主实现 TreeRenderer（Web 侧可直接用 createGlassRenderTree）；Skyline 原生宿主接入 native/skyline-ffi（含 tiny_skyline_page_apply_ops_binary）与 renderers/skyline-flutter。 | |
| 启动线程并等待连接装好 | service 安装兼容全局、loadTemplates 和 loadArtifacts；render 创建 TreeRenderer（无需加载用户模板）；可选接入 1 槽空白帧预热池；宿主完成 handshake 并用 ready 避免丢帧。 | |
| 提供宿主信息 | 提供 systemInfo/storage 的异步与同步 handler；注入 __TINY_HOST_BRIDGE__（含 sendSync）并 connectHostBridge，拼出 ApiContext 交给 createApiHost 组装。 | |
| 实现导航和 tree.ready | navigate.to/back/redirectTo/reLaunch/switchTab 由 HostCore 协调 service 与 render；render bootstrap 后发 tree.ready，service 发送二进制 TSNO tree.flow，最后 page.ready。 | |
| 接入诊断、Perfetto 与控制 | 收集 diagnostic.* 与 traceSpans；按需暴露 inspectTree、runtime.hmrApply/hmrStyle、page.show/hide 和关闭方法。 | |
| 定义关闭语义 | HostCore close 销毁页面 surface 并关闭 Bridge；平台适配器再清理 WebView/iframe/FlutterEngine 与容器资源。 | |
| 跑真实测试小程序 | 至少覆盖 tiny-tests 里的 demo、taro3-todo、wechat-demo 或 parity-demo；确认端到端真实交互正常。 | |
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

:::card{tag="mobile" tone="warn" title="iOS / Android 原生平台 handler 仍在补齐"}
iOS 与 Android 均已打通 WebView / Skyline 双渲染器与 Canvas 2D / WebGL 1.0，并通过 `@tiny-devkit/host-native` 共享前端胶水；iOS 已落地 121 个原生宿主 handler（剩余 50 个集中在媒体/文件/语音/Worker 等），Android 原生平台 API handler 覆盖度正持续向 Web/iOS 对齐。
:::
::::

:::callout{title="继续阅读"}
看测试怎么覆盖这些宿主：[测试与验收](#/testing)；看问题对应的计划：[现状](#/status)。
:::
