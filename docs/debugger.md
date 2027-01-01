---
title: '不用安装，'
highlight: '在浏览器里调试真实运行时'
eyebrow: '在线调试器'
lede: >-
  这是 tiny-devtool Web 调试器（`tiny-devkit/tiny-devtool` 的 `web/` 包）的生产构建，会随网站一起发布。它通过 `@tiny-devkit/web-sdk` 启动 service 逻辑树和每页 render 树，加载 `tiny-tests` 里的真实编译产物，并提供应用列表、设备框、宿主导航、页面导航、生命周期控制、Console、Elements 与 Perfetto 录制工具栏；本地开发使用 `tiny dev` 即可启用增量 WS HMR、`--lan` 真机扫码预览（对接 iOS/Android Tiny Explorer）与标准 CDP 调试，也可用 Electron 桌面端同时调试 WebView 与 Skyline 页面。
stats:
  - ['11', '测试应用']
  - ['1', 'service iframe']
  - ['每页', 'render iframe']
  - ['3', '应用保活']
pills:
  - ['全部 WebView 测试应用', 'good']
  - ['宿主导航和 tabBar', 'good']
  - ['相对路径', 'good']
  - ['GitHub Pages', 'good']
description: '在浏览器里直接体验和调试真实的小程序运行时：11 个内置编译示例、双线程沙箱、跨仓构建流程与 Electron 桌面端调试器。'
name: '在线体验'
pageTitle: '在线体验与调试器 · Tiny 小程序引擎'
order: 7
---

## 直接打开调试器 {#live kicker="在线运行" nav="在线调试器"}

面板会列出 `tiny-tests`（`apps/` 与 `e2e/`）下的全部 11 个 WebView 测试应用。第一次打开时进入应用列表，点击应用后启动运行时，默认从它的首页开始。

本地开发项目时，`tiny dev <project>`（`@tiny-devkit/cli`）会启动同一套调试器的单项目模式：通过 `@tiny-devkit/compiler` 的 `createIncrementalCompiler` 与双向 WebSocket（`/__tiny_dev/ws`，已取代旧 SSE）实现样式/模板/逻辑三层保态 HMR；加上 `--lan` 会在终端打印局域网二维码供 iOS 与 Android **Tiny Explorer** 真机扫码热预览与上传 Perfetto Trace；同时暴露标准 CDP 端点（`/json/list`、`/json/version`、`/devtools/page/<id>`），支持用 Chrome DevTools / VS Code 分别挂载 Service 与 Render 线程调试。如需类微信 IDE 的桌面双渲染调试体验，可使用 `tiny-devtool/desktop` Companion IDE（`tiny open <project>` / `tiny ide <subcommand>`），同栈混合调试 WebView 与 Skyline 页面并内嵌真实 Chromium V8 DevTools。

:::embed{src="./devtool/index.html" title="Tiny 在线调试器" label="Tiny Runtime Debugger" badge="11 个测试应用" open="在新标签页打开 ↗"}
:::

:::callout{title="这里跑的是真实运行时"}
iframe 里的面板通过 `tiny-devtool/web/src/runtimeClient.ts` 的 `DevtoolRuntimeClient` 调用 `@tiny-devkit/web-sdk` 的 `mountTinyProgram`。SDK 读取 `./runtime/apps/<app>/generated` 下的 manifest、templates、styles 和 service.js，并启动内嵌的 service/render 线程；调试器只提供导航/页面类 API 覆盖和状态投影。Console 里的诊断、Elements 里的元素树、Lifecycle 里的时间线，都来自当前这次会话。
:::

## 调试器是网站构建的一部分 {#pipeline kicker="构建流程"}

`tiny-website` 仓库不硬编码跨仓源码路径，而是复用已安装的 `@tiny-devkit/cli` 内置的无 fixture 调试器外壳（`dist/devtool-ui`）与 `@tiny-devkit/compiler`，在构建时将 `TINY_TESTS_DIR` 下的测试应用编译并组装进站点产物。

:::flow
| step | title | detail | accent |
| --- | --- | --- | --- |
| 01 · 调试器 UI | @tiny-devkit/cli | 复用 cli/dist/devtool-ui（可由 TINY_DEVTOOL_UI_DIR 覆盖） | yes |
| 02 · 测试应用 | TINY_TESTS_DIR | 扫描 tiny-tests 的 apps/* 与 e2e/*（11 个 fixture） | |
| 03 · 编译 | @tiny-devkit/compiler | 编译 manifest · templates · styles · service 并剥离 source map | |
| 04 · 组装 | Vite publicDir | 写入 .cache/site-public/devtool → dist/devtool | |
| 05 · 嵌入 | 网站 iframe | ./devtool/index.html · 同源静态资源 | yes |
:::

:::::split
::::stack
:::card{tag="脚本" title="tiny-website/scripts/build-site-devtool.mjs"}
定位 `@tiny-devkit/cli` 内置的 `dist/devtool-ui`、扫描 `TINY_TESTS_DIR` 下的测试应用、用 `@tiny-devkit/compiler` 编译并写入 `apps.json`，最后复制到 Vite 的 `publicDir`（`.cache/site-public/devtool`）。需要更小产物时，可通过 `TINY_SITE_DEVTOOL_APPS=demo,taro3-todo` 只编译子集。
:::

:::card{tag="Vite" title="publicDir 指向 .cache"}
内嵌产物是构建输出，不进入 git。开发时 Vite 从 `.cache/site-public` 提供文件；构建时再原样复制到 `dist/devtool`。CI（`.github/workflows/pages.yml`）会在发布到 GitHub Pages 前校验 `TINY_REQUIRE_DEVTOOL=1`。
:::
::::

```bash
# 在 tiny-devkit/workspace 根目录一键构建并校验站点 + 内嵌调试器
pnpm site:build

# 在 tiny-website 仓库内单独执行
TINY_TESTS_DIR=../tiny-tests pnpm build:devtool   # 仅组装内嵌调试器
TINY_TESTS_DIR=../tiny-tests pnpm build:full      # 组装调试器 + 构建站点
TINY_REQUIRE_DEVTOOL=1 pnpm check                 # 校验页面与 dist/devtool/
pnpm preview                                      # 本地预览 dist/

# 只发布部分测试应用，方便本地快速验证
TINY_TESTS_DIR=../tiny-tests TINY_SITE_DEVTOOL_APPS=demo,taro3-todo pnpm build:full
```
:::::

## 面板只是 DevtoolRuntimeClient 的界面 {#host kicker="调试器宿主"}

React 不直接发送协议消息。它订阅 `DevtoolRuntimeClient` 投影出来的状态，再把用户操作变成 client 方法；client 通过 `@tiny-devkit/web-sdk` 启动和驱动宿主，设备壳与安全区几何由 `@tiny-devkit/devtool-simulator` 提供。

:::::split
::::stack
:::card{tag="RuntimePanel" title="控制器"}
读取 `./runtime/apps.json`，显示应用列表；点击应用后创建 `DevtoolRuntimeClient`，加载 manifest，启动运行时，并订阅状态。

最多同时保留 3 个应用会话，超出后关闭最早打开的应用。Reload 前会快照 `path/query/data/savedExitState/exitState` 并写入 sessionStorage；重启后首屏先拿到 `this.exitState`，再按原栈恢复 data。
:::

:::card{tag="PreviewStage" title="设备壳"}
由 `@tiny-devkit/devtool-simulator` 提供的 375×812 设备框、自动缩放、状态栏、默认导航栏和固定胶囊。页面设置 `navigationStyle: custom` 时不渲染宿主导航栏，但状态栏与胶囊仍覆盖在自绘导航页上。tabBar 由宿主绘制。
:::
::::

::::stack
:::card{tag="DevtoolToolbar" title="控制与性能录制区"}
应用选择、当前页面、页面栈和上限、Navigate、Inspect、Reload、Close app、Foreground/Background、Back、SwitchTab，以及 HostCore Perfetto Trace 启停录制与 Chrome Trace JSON 导出。
:::

:::card{tag="DebugPanel" title="观察区"}
Console 显示结构化诊断（最多保留 500 条），Elements 显示 `runtime.inspectTree` 投影出的组件树（折叠宿主 DOM 包装节点），Lifecycle 按顺序记录页面生命周期。
:::
::::
:::::

| 层 | 所在位置 | 职责 |
| --- | --- | --- |
| `DevtoolRuntimeClient` | `tiny-devtool/web/src/runtimeClient.ts` | 通过 `mountTinyProgram` 启动/重建会话，处理导航/前后台/Reload/Close、页面状态快照/恢复与 inspectTree |
| `@tiny-devkit/devtool-simulator` | `tiny-devtool/simulator` | 宿主无关设备参数、安全区 CSS、设备框、状态栏/导航栏/胶囊/tabBar 组件与 `SimulatorRuntimePort` 契约 |
| `@tiny-devkit/web-sdk` | `tiny-web/sdk` | 内嵌 service/render 线程、产物加载、默认 Web 宿主 API、页面渲染帧和 HostCore 会话 |
| `@tiny-devkit/devtool-desktop` | `tiny-devtool/desktop` | macOS-first Electron Companion IDE（ADR-0039）：启动器 + 多项目工作台，基于 `@tiny-devkit/host-native` 按页切换 DOM Guest `<webview>` 与无头 Flutter Skyline（`mmap` `"TSFM"` + `JavaScriptCore` Worklet），内置真 Chromium DevTools（Console/Sources/Memory）、小程序语义面板（WXML/AppData/Network/Storage/Trace/Sensor）及 `tiny open`/`tiny ide` CLI 自动化 |

## 桌面端 Companion IDE 与 `tiny-devtool` 架构 {#desktop-arch kicker="桌面端架构"}

`tiny-devtool` 统一承接命令行（`cli/`）、设备壳（`simulator/`）、纯静态 Web 调试器（`web/`）、Electron 桌面端 Companion IDE（`desktop/`）与无头 Skyline 嵌入器（`embedder/`）。桌面端采用多进程崩溃隔离架构：主进程仅跑纯 JS 与 `@tiny-devkit/host-core-wasm`（零 `.node` 插件），WebView 页运行于 DOM 内嵌 Guest `<webview>`，Skyline 原生代码隔离于独立 `utilityProcess`。

```text
tiny open / tiny ide (CLI 自动化) ──► DesktopAutomationServer (~/.tiny-devtool/desktop.json)
                                                │
┌───────────────────────────────────────────────▼───────────────────────────────────────────────┐
│ Electron Main Process（零 .node 原生插件，崩溃隔离）                                             │
│  DesktopProjectSession · WasmHostCore · createIncrementalCompiler · tinyapp://app/...         │
│  DesktopHostAdapters (免 CORS Network / Storage / wxfile://) · DesktopDevToolsDock            │
└───────┬───────────────────────────────────────┬───────────────────────────────────────┬───────┘
        │ IPC / Snapshot                        │ Bridge + V8 CDP                       │ Bridge / RPC
        ▼                                       ▼                                       ▼
┌──────────────────────────────┐  ┌─────────────────────────────┐  ┌─────────────────────────────┐
│ Workbench Window (React)     │  │ Hidden Service WebContents  │  │ Skyline utilityProcess      │
│ ├─ SimulatorStage + 胶囊菜单  │  │  @tiny-devkit/host-native   │  │  SkylineBridgeHandler       │
│ ├─ Guest <webview> Pool      │  │  glass-easel 权威逻辑树      │  │  Touch / Gesture / IME      │
│ │   (拖拽惯性/下拉/Cupertino) │  │  保留原始 .ts/.js SourceMap  │  │  tiny_desktop_skyline.node  │
│ ├─ SkylineWebGLSurface       │  │  0ms SystemInfo 内存快照     │  │  ├─ FlutterEmbedder         │
│ │   + SkylineCanvasOverlay   │  └──────────────┬──────────────┘  │  ├─ Rust skyline-core       │
│ ├─ WXML/AppData/Net/Storage  │                 │ Direct Mojo     │  └─ JSCore UI Worklets      │
│ └─ 内嵌 Chromium DevTools    │                 │ MessagePort     └──────────────┬──────────────┘
│    (Console/Sources/Memory)  │                 │ (binary TSNO)                  │ mmap(MAP_SHARED)
└──────────────▲───────────────┘                 └────────────────────────────────┤ "TSFM" RGBA
               └────────────── PersistentShmFrameReader + rAF texSubImage2D ──────┘
```

## 同一份构建，放在哪都能用 {#contracts kicker="路径约定"}

调试器里所有 URL 都相对当前文档解析。这样同一份构建可以放在根路径、`/devtool/`，也可以放在 GitHub Pages 的 `/tiny-website/devtool/` 下。

| 资源 | 解析方式 | 为什么这样处理 |
| --- | --- | --- |
| `runtime/apps.json` | 相对面板文档 fetch | GitHub Pages 会在路径前加 `/tiny-website/` |
| `runtime/apps/<app>/generated` | `new URL(..., location.href)` 后交给 SDK | 适配任意部署前缀；SDK 线程通过注入的 baseUrl 读取 |
| `nextHost.js` / CSS | Vite `base: "./"` | 生产产物必须可搬运；dev server 仍使用 `/` |

:::callout{title="iframe 必须同源"}
网站通过 `<iframe src="./devtool/index.html">` 嵌入调试器。面板和它创建的 blob 线程文档必须同源，才能用 `fetch` 读取生成产物，并用 `postMessage` 转移 MessagePort。因此不要给面板 iframe 加 sandbox，也不要把调试器拆到独立域名。
:::

## 在线版本也有边界 {#limits kicker="限制"}

它是完整的 Web 调试器静态构建，但仍然只是展示入口，不能替代本地开发流程。

::::cards{layout="three"}
:::card{title="WebView 测试应用"}
默认发布 `tiny-tests` 全部 11 个 WebView 测试应用，已移除 `.map` 产物；Skyline 页面需使用 `tiny-devtool/desktop`、`tiny-ios` 或 `tiny-android`（Tiny Explorer）体验。
:::

:::card{title="纯静态"}
没有服务端，也没有编译接口。产物在网站构建时生成，页面本身不会触发新的编译；本地开发请用 `tiny dev <project>`。
:::

:::card{title="需要 HTTP 服务"}
直接双击 `dist/index.html` 无法工作；请用 `pnpm preview` 或任意静态服务器打开。
:::
::::
