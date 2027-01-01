---
title: '用真实小程序验收，'
highlight: '不只跑单元测试'
eyebrow: '测试与验收'
lede: >-
  Tiny 的验收体系按 9 仓库边界分层：核心仓 `tiny` 跑四重静态架构守卫、735 个 JS/TS 单测与 98 个 Rust 单测；宿主组合仓 `tiny-host` 跑 Realm 隔离守卫与 5 个组合单测；各平台宿主仓跑自己的单测与端到端 smoke（严格 CSP Web SDK、`tiny dev` WS HMR/CDP、Electron Companion IDE Hybrid、iOS 模拟器与 Android 真机）；`tiny-tests` 编译 11 个真实 WebView 小程序与 `parity-demo` 双渲染基准（含 Canvas 2D & WebGL 1.0），在 Chromium 中执行 85 个真实交互步骤并与微信开发者工具 1:1 对拍，同时在 iOS 与 Android 真机上留档了全链路 Perfetto 与冷启动性能基线。
stats:
  - ['1,039', '单元测试（多语言）']
  - ['85', '浏览器步骤']
  - ['12', '测试小程序']
  - ['5', '静态架构守卫']
description: '小程序引擎的测试与验收体系：五重静态守卫、1,039 个跨仓库单元测试、85 个浏览器步骤、11 个 WebView fixture + parity-demo、微信对拍与 iOS/Android/Desktop 专项验收及真机性能基线。'
name: '测试'
pageTitle: '测试与验收 · Tiny 小程序引擎'
order: 8
---

## 分仓验证，各守边界 {#gate kicker="验收分层"}

拆分为 9 个仓库后，不再用一条单体巨石脚本包办所有端。每个仓库各自在 CI 中独立守住自己的门禁，同时在 `tiny-devkit/workspace` 提供跨仓聚合命令：

| 仓库 | 核心验证命令 | 验证内容 |
| --- | --- | --- |
| `tiny` | `pnpm lint && pnpm build && pnpm check:all && pnpm test && pnpm host-core:test && pnpm release:pack` | Biome 检查、15 个核心包（含 `renderer-webview` 与 WASM）构建、4 项静态守卫（含渲染器与组件解耦校验）、735 个 JS/TS 单测、98 个 Rust 单测（含 TSNO 黄金字节对拍、结构化属性失效与 TraceCollector）与 15 包 tarball 打包 |
| `tiny-host` | `pnpm build && pnpm check:all && pnpm test` | `@tiny-devkit/host-kit` 与 `@tiny-devkit/host-native` 分域编译（Service 无 DOM）、Realm 隔离与组合边界守卫及 5 个组合单测 |
| `tiny-web` | `pnpm build && pnpm test && pnpm sdk:web:check` | 119 个单测（`host-web` 108 + `web-sdk` 11）与 Chromium/Firefox/WebKit 严格 CSP 静态线程 smoke |
| `tiny-devtool` | `pnpm build && pnpm test && pnpm tiny:dev:check && pnpm desktop:skyline:smoke` | 41 个单测（含 WS HMR / CDP / 桌面端共享内存与混合协议单测）、`tiny dev` 热更新 smoke、Electron Companion IDE + `FlutterEmbedder` Hybrid（WebView ↔ Skyline）离屏渲染与命中测试 smoke |
| `tiny-ios` | `pnpm build:host && pnpm ios:tinykit:test && pnpm ios:sim` | `@tiny-devkit/host-ios` 构建、17 个 TinyKit SwiftPM 单测、11 个 WebView fixture + `parity-demo` 模拟器 smoke、截图与真机 Perfetto 基线 |
| `tiny-android` | `pnpm build:host && pnpm android:test && pnpm android:device` | `@tiny-devkit/host-android` 构建、6 个 `:tinykit` JVM 单元测试、V8 11.0 / WebView 预热池 / Flutter Skyline AAR 真机 APK 验证与基准留档 |
| `tiny-tests` | `pnpm check && pnpm accept:browser` | 平台基线/API 画廊/parity-demo 静态检查、并发编译全部 11 个 WebView fixture 与 Chromium 端到端验收 |
| `tiny-website` | `pnpm test && pnpm build:full && pnpm check` | 18 个 Markdown 契约单测、内嵌调试器组装、静态预渲染与死链/base/AI 产物校验 |

:::callout{title="四重核心静态守卫（tiny: pnpm check:all）"}
1. `check:core-boundaries`：确保核心仓零宿主/工具/站点/测试目录或依赖，禁止跨包硬编码相对路径。
2. `check:runtime-purity`：遍历 `runtime` / `api` / `wxs-runtime` 依赖图，严禁宿主全局与 `@tiny-devkit/host-*`。
3. `check:runtime-layers`：强制 runtime 内部分层与 `@tiny-devkit/api` 单向边界（不导入 runtime）。
4. `check:skyline-layers`：校验 `renderers/skyline-flutter` 6 层 Dart DAG 与 `native/skyline-core` 模块边界。
:::

## 85 个浏览器步骤怎么分配 {#flows kicker="浏览器流程"}

`tiny-tests/scripts/gate/accept-browser.mjs` 并发编译全部 11 个 WebView fixture 到 `tiny-tests/host/generated/apps/<id>/generated`，启动无 UI 测试宿主并在单个 Chromium 内并行跑完 4 段核心流程；传入 `TINY_DEVTOOL_URL` 时同步运行第 5 段调试器流程，共 85 步真实点击、输入、导航与断言：

| 流程 | 测试小程序 | 步数 | 验证内容 |
| --- | --- | --- | --- |
| P0 demo | `tiny-tests/e2e/demo` | 36 | 双线程启动、内置组件、按钮矩阵、样式作用域、事件、导航、EventChannel、storage、WXS 事件、滚动锁、`onPageScroll`、canvas 诊断、组件语义、virtualHost、零 console error |
| Taro 3 | `tiny-tests/apps/taro3-todo` | 7 | Redux todos、输入 + Enter、勾选、筛选、清空、零错误 |
| WeChat demo | `tiny-tests/apps/wechat-demo` | 13 | 组件索引、button 页、aria、text、swiper autoplay、radio、storage API 页、navigator、WXS 拖拽、Canvas 2D/WebGL、零错误 |
| API probe | `tiny-tests/e2e/api-probe` | 10 | 确定性 API（storage/batch/fs/offscreen/worker）、请求/下载、媒体选择、音频、扫码诚实失败、map context、零错误 |
| 调试器（按需） | `tiny-devtool/web` | 19 | 默认列表和启动、状态投影、元素树、导航/返回、逐个预览测试应用、内置/自定义 tabBar 切换、3 应用 LRU 保活、页面栈上限、Reload/Close app、零错误 |

::::split
:::card{title="检查哪些内容"}
- 页面对象：`window.__tinyRuntime` 的 pageStack 和 diagnostics
- DOM：class、属性、文本、计算样式和 canvas 像素
- 交互：真实 click、fill、Enter 按键与文件选择器
- 副作用：storage 写入、toast 调用、导航 query
- 异常：console error 和预期内的 warning
:::

:::card{title="失败时能查"}
Playwright 失败时会保存截图，并输出 `currentStep`、页面错误和 console 错误。测试宿主暴露 `__tinyRuntime`，可以直接读取诊断和页面状态。
:::
::::

## 1,039 个单元测试（918 JS/TS + 98 Rust + 17 Swift + 6 Kotlin） {#units kicker="单元测试"}

核心仓与各宿主仓各自运行自己的 Vitest / `node:test` / `cargo test` / SwiftPM / Gradle JVM 套件，单测不 mock 掉整个引擎，而是真实建立内存连接、执行握手、验证 `TSNO` v1 黄金字节一致性并挂载权威树与 `NodeOperationMirror`。

| 仓库 / 包 | 测试数 | 覆盖重点 |
| --- | --- | --- |
| `tiny` · `@tiny-devkit/manifest` | 5 | 固定引擎命名、builtin tags、Skyline 配置与 WXS 保留名 |
| `tiny` · `@tiny-devkit/css-units` | 4 | rpx 750、vw 舍入、无 rpx 文本保持 |
| `tiny` · `@tiny-devkit/bridge` | 16 | 信封校验、二进制 `attachments` 帧、`TraceContext`、握手、超时、批处理、诊断插队与 `callSync` |
| `tiny` · `@tiny-devkit/wxs-runtime` | 16 | 模块加载、循环依赖、相对 require、constructor、globals、页级 runtime 状态隔离 |
| `tiny` · `@tiny-devkit/template-compiler` | 49 | WXS transform、模块表、动态事件、`change:prop`、`mut-bind`、import/include、ProcGen 签名与 stringify |
| `tiny` · `@tiny-devkit/stylesheet-compiler` | 36 | class/tag 前缀、rpx/calc、`@import`、`@layer`、`:host` 低优先级、`hostAttribute` 与 keyframes |
| `tiny` · `@tiny-devkit/compiler` | 37 | manifest 全产物、兼容输入、TS/typecheck、分包与 `chunks/`、npm 构建、Workers、Skyline `.fpcssb` 与增量 HMR 依赖图 |
| `tiny` · `@tiny-devkit/runtime` | 214 | 权威逻辑树、二进制 `TSNO` v1 编解码与负载预算、三层组件 HMR、host 优先 `ready`、behaviors/observers/relations/generics/traits/externalClasses、路由生命周期、WXS 与动画 |
| `tiny` · `@tiny-devkit/api` | 193 | 微信 API 表：storage、request、导航与 EventChannel、fs、媒体/音频/视频、Worker、Worklet、`canIUse` 三类 schema、`GlobalEventHub` 与 canvas |
| `tiny` · `@tiny-devkit/renderer-webview` | 42 | 组件无关 DOM 渲染树、事件合成器、组件命令白名单与 `WebViewBuiltinComponentProvider` 契约 |
| `tiny` · `@tiny-devkit/components-web` | 117 | 39 个内置组件行为与渲染树集成、共享 behaviors、WeUI v1 图标与 `canIUse` 属性清单防漂移守卫 |
| `tiny` · `@tiny-devkit/components-skyline` | 6 | Skyline 内置组件定义、状态类与默认 UA 样式 |
| `tiny` · Rust workspace（`native/Cargo.toml`） | 98 | `host-core` 状态机/golden 帧/`TraceCollector`、`skyline-core` 样式/结构化属性失效/增量文本布局/动画/Worklet/`TSNO` 解码/`RenderOp` v1 与 `skyline-ffi` |
| `tiny-host` · `@tiny-devkit/host-kit` | 5 | `bootHostService`、`bootHostWebView`、`createWebViewRenderEntry` / `createWebViewRenderTree` 标准组合与默认时钟 |
| `tiny-web` · `@tiny-devkit/host-web` | 108 | 浏览器平台适配：Transferable 零拷贝 `TSNO`、空白帧预热池、OffscreenCanvas、媒体/文件系统/音频/传感器/Socket/Worker/扫码与 WXS dispatch |
| `tiny-web` · `@tiny-devkit/web-sdk` | 11 | 产物加载、能力推导、安全区处理与严格 CSP 线程配置序列化 |
| `tiny-devtool` · `@tiny-devkit/cli` | 6 | `tiny build` / `tiny dev` 命令行、WS HMR 与 CDP 服务端单测 |
| `tiny-devtool` · `@tiny-devkit/devtool-simulator` | 11 | 模拟器设备模型与安全区样式 |
| `tiny-devtool` · `devtool` | 18 | 元素树投影、页面栈快照合并与导航 chrome |
| `tiny-devtool` · `@tiny-devkit/devtool-desktop` | 6 | 桌面端混合端口、`mmap` TSFM 共享内存读取与 Skyline 二进制渲染协议测试 |
| `tiny-website` · `@tiny-devkit/website` | 18 | Markdown 解析器与站点文档契约测试（`node:test`） |
| `tiny-ios` · `TinyKitTests`（SwiftPM） | 17 | iOS `TinyKit` 协议、宿主模型与运行时测试 |
| `tiny-android` · `:tinykit`（Gradle JVM） | 6 | Android `HostCoreSession`、Skyline、LRU 会话池与 `ExplorerTarget` 单元测试 |

## iOS、Android 与桌面端专项验收及真机基线 {#ios kicker="多端验收与性能基线"}

依赖原生 SDK（Xcode Simulator / Android SDK + NDK / Flutter Engine / Electron）的验收在各自仓库单独执行：

```bash
# iOS 宿主（在 tiny-ios/）
TINY_CORE_DIR=../tiny pnpm ios:host-core        # 构建 UniFFI XCFramework + Swift 绑定
TINY_CORE_DIR=../tiny pnpm ios:flutter          # 构建 Skyline Flutter Debug/Release xcframework
TINY_TESTS_DIR=../tiny-tests pnpm ios:assets    # 构建 @tiny-devkit/host-ios + 编译全部 fixture
pnpm ios:tinykit:test                           # 运行 17 个 TinyKit SwiftPM 测试
TINY_TESTS_DIR=../tiny-tests pnpm ios:sim       # 逐 fixture 模拟器 smoke 与截图（.artifacts/）

# Android 宿主（在 tiny-android/）
pnpm build:host                                 # 构建 @tiny-devkit/host-android
TINY_CORE_DIR=../tiny pnpm android:host-core    # 编译 libtiny_host_core_ffi.so + UniFFI Kotlin
pnpm android:v8                                 # 编译 V8 11.0 Android JNI 桥
TINY_CORE_DIR=../tiny pnpm android:flutter      # 构建 Flutter Skyline Release AOT AAR
pnpm android:test                               # 运行 6 个 :tinykit JVM 单元测试
node scripts/device.mjs --release               # 构建 18.12 MB Release APK 并安装真机验证

# 桌面端 Skyline（在 tiny-devtool/）
TINY_CORE_DIR=../tiny pnpm build:embedder       # 编译无头 Flutter Embedder N-API addon
TINY_CORE_DIR=../tiny TINY_TESTS_DIR=../tiny-tests pnpm desktop:skyline:smoke
```

### 真机性能实测基线（ADR-0037）

::::split
:::card{tag="iOS · iPhone 14 Pro Max" title="全链路 Perfetto 实测（parity-demo 61 页）"}
- `tiny-ios/docs/perf-baseline.md` 留档完整 4 泳道 Trace（2,827 条事件，0 丢帧）
- WebView 首页冷启到首屏落屏约 **276 ms**（`dom.mountServicePage` 2,989 ops 耗时 20 ms）
- 二级页打开对比：WebView **~120–131 ms**（`host.pageBoot` 87–94 ms） vs Skyline **~48–59 ms**（`host.pageBoot` 16–26 ms，提速 **2.2–2.6 倍**）
- 二进制管线耗时：`tsno.encode` 均值 **0.36 ms**、`tsno.decode` **0.35 ms**、Rust `skyline.apply_ops_binary` **0.06 ms**、`skyline.render_commit` 均值 **0.72 ms**（P50 0.54 ms）
:::

:::card{tag="Android · OPPO R11s" tone="violet" title="V8 11.0 + 预热池 + Skyline Release AOT"}
- `tiny-android/docs/benchmarks.md` 留档 Snapdragon 660 真机演进数据（Release APK **18.12 MB**，较早期 Debug 缩减 9 倍）
- Google V8 11.0 逻辑层初始化 + `service-engine.js`：V8 Code Cache HIT **77–79 ms**（`eval 28 ms`，较早期 QuickJS 提速约 **13×**）
- WebView 命中单槽预热池首帧 **~62–105 ms**（预热补槽 68–94 ms）
- Flutter Skyline Release AOT 引擎附着就绪 **133 ms**（0 报错）
:::
::::

## 12 个测试小程序（11 WebView + 1 双渲染基准） {#fixtures kicker="测试小程序"}

`tiny-tests` 包含 11 个 WebView 验收小程序（`apps/` 7 个社区/官方示例 + `e2e/` 4 个自建验收工程）以及 1 个双渲染基准工程 `parity-demo/`。

11 个 WebView fixture 的 `app.json` 均强制声明 `renderer: "webview"`、`componentFramework: "glass-easel"` 和 `glassEaselWebview: true`，`project.config.json` 统一对齐基准基础库版本与 `setting.useGlassEaselForWxml: true`，由 `pnpm check:fixture-platform` 静态守卫。

| Fixture | 位置与形态 | 覆盖内容 | 验收入口 |
| --- | --- | --- | --- |
| `demo` | `e2e/` · 14 页 + 12 组件 | P0 内置组件、样式作用域、导航、storage、滚动、WXS、canvas、按钮矩阵、Behavior/observers/relations、styleIsolation、externalClasses、virtualHost | 浏览器 + iOS |
| `taro3-todo` | `apps/` · 1 页（Taro 3 预构建） | webpackJsonp、外部 WXS、递归模板、循环 usingComponents、Enter 提交与 Redux todos | 浏览器 + iOS |
| `wechat-demo` | `apps/` · 4 主包页 + 2 分包（125 页） | 微信官方组件/API 示例子集（内置 tabBar、154 个独立 API 调用，仅 15 个范围内缺失） | 浏览器 + iOS + `parity:probe` |
| `custom-tab` | `e2e/` · 2 tab 页 | 自定义 tabBar 页级 `tabFrame`、`getTabBar()` 与 tab 切换 | 调试器 + iOS |
| `wechat-parity` | `e2e/` · 5 页 + 3 组件 | 微信 glass-easel 16 检查点 1:1 trace 对拍 + button 44 组样式矩阵 | `parity:wechat:*` |
| `echarts` | `apps/` · 22 页 | ECharts Canvas 2D 数据可视化参考示例 | 编译 + iOS |
| `vant` | `apps/` · 13 页 | Vant Weapp dashboard/button/calendar/cascader 等组件库页面 | 调试器 + iOS |
| `weui` | `apps/` · 54 页 | WeUI 表单/按钮与示例页 | 调试器 + iOS |
| `api-probe` | `e2e/` · 14 页 + worker | 200+ 个 API 画廊用例（由 `pnpm check:gallery` 防止落后于 API 表） | 浏览器 + iOS |
| `weapp-vite` | `apps/` · 2 页 | weapp-vite + Wevu（Vue SFC）产物 | 编译 + iOS |
| `weapp-vite-native` | `apps/` · 2 页 | weapp-vite 原生模板产物（rolldown CJS chunk） | 编译 + iOS |
| `parity-demo` | `parity-demo/` · 63 页（31 组原子用例） | 覆盖全部 39 个内置组件标签与 Canvas 2D / WebGL 1.0 的 WebView + Skyline 双渲染对拍基准（由 `pnpm check:parity-demo` 校验） | `check:parity-demo` + iOS + Android + Desktop Skyline |

## 微信 1:1 对拍与 API 覆盖度 {#parity kicker="对拍基准"}

- **行为 1:1 对拍（`pnpm parity:wechat:compare`）**：在真实微信开发者工具（`glassEaselWebview: true`、`useGlassEaselForWxml: true`）与 Tiny 测试宿主间对拍 16 个检查点（A 首屏、双组件 property 更新、WXS 事件、B 导航、返回 A、reLaunch、模板与 slot 子组件创建/销毁、keyed `wx:for` 重排 `moved`、host → shadow → light `ready` 顺序及 relation 回调），默认路径 16/16 逐字一致。
- **样式矩阵对拍（`pnpm parity:wechat:button`）**：对比微信模拟器与 Tiny 渲染帧在 button 44 种 `type/plain/disabled/mini/loading/hover` 组合下的 `getComputedStyle`。
- **API 覆盖度报告（`pnpm --dir tiny api:coverage`）**：统计微信全部 499 个 API（排除 150 个支付/开放接口/AI/广告/聊天工具等，范围内 349 个）：当前已实现 **277 个（79.4%）**，语义加权覆盖 **72.5%**（A 级 135 / B 级 113 / C 级 24 + 5 项宿主扩展）；宿主侧已声明 142 个平台 handler（host-core 16 / browser 149 / iOS 121）。

## 常用命令 {#commands kicker="命令与环境变量"}

在 `tiny-devkit/workspace` 根目录或各子仓执行：

:::::split
```bash
# workspace 根目录聚合命令
pnpm build:all          # 按顺序构建 core -> host -> web -> ios -> android -> devtool
pnpm test:core          # tiny 核心仓 733 个 JS/TS 单元测试
pnpm test:host          # tiny-host 5 个组合单测（pnpm check:host 跑 Realm 隔离守卫）
pnpm test:web           # tiny-web 119 个单元测试
pnpm test:devtool       # tiny-devtool 40 个单元测试
pnpm test:website       # tiny-website 18 个解析契约单测
pnpm tests:check        # fixture 平台 / API 画廊 / parity-demo 检查
pnpm tests:compile      # 编译 tiny-tests 全部 11 个 WebView fixture
pnpm site:build         # 构建并校验文档站点 + 内嵌调试器

# 核心仓专项检查（在 tiny/）
pnpm check:all          # 4 项静态边界/纯度/分层守卫
pnpm host-core:test     # 87 个 Rust workspace 单元测试
pnpm api:coverage       # 微信 API 覆盖度统计

# 端到端浏览器验收（在 tiny-tests/ 与 tiny-web/）
pnpm --dir tiny-tests accept:browser
pnpm --dir tiny-web sdk:web:check
```

::::stack
:::card{title="常用环境变量"}
- `SKIP_BROWSER=1`：在 `tiny-tests` 中跳过浏览器阶段
- `TINY_ACCEPT_PORT`：测试宿主端口，默认 5199
- `TINY_DEVTOOL_URL`：附加运行调试器验收流程
- `TINY_CORE_DIR` / `TINY_TESTS_DIR`：跨仓脚本显式传入兄弟仓路径
- `HEADED=1` / `PLAYWRIGHT_CHROMIUM_PATH`：有头调试或指定浏览器路径
:::

:::card{title="浏览器引擎"}
`tiny-tests` 与 `tiny-devtool` 使用 `playwright-core`（优先系统 Chrome，回退 Edge）；`tiny-web` 的 `sdk:web:check` 额外支持 `--browser chromium|firefox|webkit`。
:::
::::
:::::

## 这些还没有自动化覆盖 {#uncovered kicker="尚未覆盖"}

没接入自动门禁不等于没问题。下面这些仍需持续补齐：

::::cards{layout="three"}
:::card{tag="性能门禁" tone="warn" title="真机性能回归尚未接入 CI"}
iPhone 14 Pro Max 与 OPPO R11s 均已建立真机 Perfetto/冷启基线，但自动阈值告警与长时运行内存回归尚未接入 CI 门禁。
:::

:::card{tag="视觉" tone="warn" title="没有跨端视觉回归 CI"}
样式断言只看计算值与像素抽样，尚未把 WebView/Skyline 跨端截图 diff 接入 CI 门禁。
:::

:::card{tag="组件" tone="warn" title="高级组件与开放能力未覆盖"}
chaining API、部分 `wx://` behavior 与开放能力/广告/直播组件未进入验收。
:::

:::card{tag="Canvas" tone="warn" title="Canvas 边缘能力未验收"}
OffscreenCanvas handoff、2D/WebGL、RAF、createImage 与 iOS Canvas 2D 有覆盖；`canvasToTempFilePath` 与同步读回尚未端到端验证。
:::

:::card{tag="真机 CI" tone="warn" title="移动端真机自动化尚未接入 CI"}
iOS 与 Android 真机安装、扫码 HMR、LRU 与性能录制均已实测跑通，但尚未接入无人值守的真机农场 CI。
:::

:::card{tag="安全" tone="warn" title="缺少浏览器沙盒边界"}
窗口消息已限定同源校验，但 service iframe 仍无 sandbox 属性，尚无细粒度权限模型。
:::
::::

:::callout{title="构建产物不入库"}
各仓的 `dist/`、`components/web/src/generated/`、`native/*-wasm/pkg/`、`tiny-tests/host/generated/`、`tiny-ios/Generated/`、`tiny-android/vendor/` 与 `tiny-website/.cache/` 均为构建产物且已 gitignore，测试和 CI 会按需生成。
:::
