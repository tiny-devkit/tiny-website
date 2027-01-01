---
title: '一个纯内核，'
highlight: '单权威树，任意宿主'
eyebrow: '架构'
lede: >-
  Tiny 的内核只有一份：`tiny-devkit/tiny` 保持绝对宿主无关，组件无关的 WebView/Skyline 渲染层与组件库平级解耦；`tiny-devkit/tiny-host` 提供跨端统一的宿主组合层（`@tiny-devkit/host-kit` + `@tiny-devkit/host-native`）；Web、iOS、Android、Electron 桌面端与测试宿主全部位于独立仓库并按边界注入平台能力。按 ADR-0035 / ADR-0036 / ADR-0037 / ADR-0038，service 权威树、二进制 `TSNO` 零拷贝、Flutter Skyline 与三层宿主组合体系已形成完整闭环。
stats:
  - ['9', '生态仓库']
  - ['15', '核心包']
  - ['4', '多端宿主形态']
  - ['0', '内核中的宿主全局']
description: 'Tiny 小程序引擎的架构：9 仓库分层、纯内核约束、ADR-0035 单权威树与节点镜像、ADR-0036 Skyline 架构、ADR-0037 二进制 TSNO 与可观测管线、ADR-0038 渲染与宿主组合层解耦。'
name: '架构'
pageTitle: '架构 · Tiny 小程序引擎'
order: 2
---

## 多仓库生态分工 {#repos kicker="仓库拓扑"}

为了在物理边界上锁死“内核不反向依赖宿主与工具”，Tiny 按职责拆分为 `tiny-devkit` 组织下的 9 个仓库；本地跨仓联调由 `tiny-devkit/workspace` 以 pnpm meta-workspace 串联（无 git submodule）：

| 仓库 | 定位 | 主要目录与包 |
| --- | --- | --- |
| `tiny-devkit/workspace` | 本地 meta-workspace | 跨仓一键拉取（`pnpm bootstrap`）、全局构建/测试脚本与共享 `.agents/skills/` |
| `tiny-devkit/tiny` | 宿主无关核心引擎 | `packages/*`（9 个核心包）、`components/*`（behaviors/web/skyline）、`renderers/*`（`webview` / `skyline-flutter`）、`native/*`（6 个 Rust crate + 2 个 WASM 包） |
| `tiny-devkit/tiny-host` | 标准宿主组合层 | `packages/host-kit`（`@tiny-devkit/host-kit` 跨端 Service/WebView 组合入口）、`packages/host-native`（`@tiny-devkit/host-native` 移动端通用桥接、Remote Canvas/WebGL 与 Vite preset） |
| `tiny-devkit/tiny-web` | Web 宿主与嵌入 SDK | `host`（`@tiny-devkit/host-web`，消费 `@tiny-devkit/host-kit`）、`sdk`（`@tiny-devkit/web-sdk`）、`examples/web-embed` |
| `tiny-devkit/tiny-ios` | iOS 原生宿主与 SDK | 根目录 `TinyKit` Swift Package、`TinyHost`（Tiny Explorer）、`host`（`@tiny-devkit/host-ios`，仅依赖 `@tiny-devkit/host-native`）、`docs/perf-baseline.md` |
| `tiny-devkit/tiny-android` | Android 原生宿主与 SDK | `tinykit` Android Library（V8 11.0 + WebView + Flutter Skyline AAR）、`app`（Compose Tiny Explorer）、`host`（`@tiny-devkit/host-android`，仅依赖 `@tiny-devkit/host-native`）、`docs/benchmarks.md` |
| `tiny-devkit/tiny-devtool` | 开发者工具 | `cli`（`@tiny-devkit/cli`，含 WS HMR / `--lan` 二维码 / CDP / `tiny open` & `tiny ide` 自动化）、`simulator`、`web`（Web 调试器）、`desktop`（Electron Companion IDE，ADR-0039）、`embedder`（桌面 Skyline + `JavaScriptCore` Worklet N-API 嵌入器） |
| `tiny-devkit/tiny-tests` | 验收与对拍套件 | 11 个 WebView fixtures（`apps/` + `e2e/`）、`parity-demo/` 双渲染基准（含 Canvas 2D & WebGL 1.0）、无 UI 测试宿主 `host/` 与 Playwright 验收脚本 |
| `tiny-devkit/tiny-website` | 官网、技术拆解与在线体验 | `docs/*.md` 预渲染站点与内嵌 `dist/devtool/` 在线调试器 |

## 内核绝对纯粹 {#purity kicker="内核约束"}

Tiny 守住一条硬边界：`tiny-devkit/tiny` 只包含宿主无关的核心引擎，`packages/runtime`、`packages/api` 和 `packages/wxs-runtime` 不引用 window、document、fetch 或 MessageChannel，也不 import 任何 `@tiny-devkit/host-*`。宿主可以有很多个，内核永远只有一份；环境能力从边界注入，内核只定义语义。

```text
  HOST REPOSITORIES - replaceable; own the environment
  +-------------------+  +-------------------+  +-------------------+  +-------------------+
  | tiny-web          |  | tiny-ios          |  | tiny-android      |  | tiny-devtool      |
  | iframe / port /   |  | JSCore / WKWebView|  | V8 11.0 / WebView |  | CLI / WS HMR / CDP|
  | @tiny-devkit/     |  | / Flutter Skyline |  | / Flutter Skyline |  | Web & Electron    |
  | web-sdk           |  | TinyKit Explorer  |  | TinyKit Explorer  |  | Hybrid Embedder   |
  +-------------------+  +-------------------+  +-------------------+  +-------------------+

        inject: connection / renderer / API table / page-release
              |                    |                    |                    |
  ============+====================+====================+====================+============
              v                    v                    v                    v
  host boundary - only explicit ports cross; dependencies point inward

  +--------------------------------------------------------------------------------------+
  | tiny-devkit/tiny - PURE CORE ENGINE                                                  |
  |                                                                                      |
  | packages/runtime             tree protocol (TSNO v1)        packages/compiler        |
  | service thread / HMR         flow / patch / event           WXML / WXSS / .fpcssb    |
  | logic tree / page stack      binary nodeOps / trace         incremental + schema-v2  |
  +--------------------------------------------------------------------------------------+
                                           | imports
                                           v
  @tiny-devkit/manifest / @tiny-devkit/bridge / @tiny-devkit/wxs-runtime / glass-easel
```

宿主不是内核的上层，而是内核的调用方。**宿主入口负责组装**：创建 `BridgeConnection`，用宿主事实和晚绑定的 runtime accessor 拼出 `ApiContext`，再把 API 表交给内核安装。`@tiny-devkit/api` 只依赖 `@tiny-devkit/bridge` 和 `@tiny-devkit/manifest`，严禁 import `@tiny-devkit/runtime`。

| 注入点 | 宿主提供 | 内核拿到什么 | Web 宿主（`tiny-web`） | iOS / Android 宿主（`tiny-ios` · `tiny-android`） |
| --- | --- | --- | --- | --- |
| `connection` | 在 transport 上创建的连接 | `BridgeConnection`（支持二进制附件） | MessageChannel + Transferable | JSCore / V8 C++ JNI message handler |
| `manifest` 与 loader | 产物与加载方式 | 只读 manifest、templates、styles | 静态资源 / 增量 HMR 资产 | 本地打包产物或 `RemoteProgramLoader` 远程缓存 |
| `TreeRenderer` / Skyline 后端 | 真实组件树或原生渲染桥 | 渲染契约 / `SkylineNativeBackend` | `@tiny-devkit/host-kit/webview`（`renderer-webview` + `components-web`） | `@tiny-devkit/host-native`（WKWebView / Android WebView / Flutter Skyline） |
| `apiHost` | API 表（含宿主扩展） | `MiniProgramApiHost`（不透明表） | `@tiny-devkit/api` + 窗口设备信息 + canvas/asset/sync | `@tiny-devkit/api` + 原生菜单胶囊、性能 + canvas/asset/sync |
| `onPageRelease` | 页面销毁后的资源回收 | `(pageId) => void` | 释放 canvas 节点 | 释放 display-list / Skyline 页 |

canvas 和 `resolveAssetUrl` 只进入 `@tiny-devkit/api` 的 context；同步调用由宿主注入的 `globalThis.__TINY_HOST_BRIDGE__` 句柄的 `sendSync`（帧级 `callSync` 请求/`reply`）承载，runtime 不需要它们，只在页面销毁时调用 `onPageRelease`。全局 `wx.onXXX` 事件由 api 的 `GlobalEventHub` 统一分发：宿主创建它并同时交给 api context 和 runtime（`events`），runtime 通过 `event.global` 接收宿主事件、并通过同一 sink 发出 theme/resize/error 等内核事件。

:::callout{title="四条静态守卫锁死架构边界"}
在 `tiny` 仓库运行 `pnpm check:all` 会同时执行四道守卫：`check:core-boundaries`（禁止核心仓出现任何非核心目录/依赖或跨包相对路径逃逸）、`check:runtime-purity`（禁止 `runtime`/`api`/`wxs-runtime` 出现宿主全局）、`check:runtime-layers`（强制 runtime 内部与 `@tiny-devkit/api` 的单向分层）以及 `check:skyline-layers`（校验 `renderers/skyline-flutter` 6 层 Dart DAG 与 `native/skyline-core` 模块边界）。实现细节见[宿主适配](#/hosts)。
:::

## 每一层各自负责什么 {#boundaries kicker="职责边界"}

先看职责，再看代码放在哪。几个角色之间的接口都是显式的。

| 角色 | 负责 | 不负责 | 代码位置 |
| --- | --- | --- | --- |
| compiler | 扫描源码、编译 WXML/WXSS/Skyline `.fpcssb`、转译脚本、打包分包与 service、增量依赖图 HMR（`createIncrementalCompiler`）、生成 manifest 和诊断 | 页面生命周期、路由、wx API、dev server、DOM | `tiny/packages/compiler`（由 `tiny-devtool/cli` 封装 CLI） |
| manifest | 定义产物类型、schemaVersion 和固定内部引擎命名（`TINY_ENGINE_NAMING`） | 具体实现 | `tiny/packages/manifest` |
| runtime | App/Page/Component 语义、页面栈、setData、observer、relations、权威 glass-easel 逻辑树、二进制 `TSNO` v1 节点操作流、三层组件 HMR、tree 协议与 `glass-easel` 唯一重导出 | 真实 DOM、宿主内置组件实现、宿主 API、界面 | `tiny/packages/runtime` |
| api | 微信兼容 `wx.*` API 表、`GlobalEventHub` 与宿主契约（`ApiContext` / `HostApiHandlers`） | 宿主平台实现、runtime 内核状态 | `tiny/packages/api` |
| bridge | 消息信封和帧、零拷贝二进制 `attachments`、轻量 `TraceContext`、transport、调用与回复、同步调用、批处理、超时和 JSON 校验 | wx API 语义、渲染指令、页面状态 | `tiny/packages/bridge` |
| components | 共享 behaviors、WebView DOM 内置组件、Skyline 内置组件定义与 UA 样式（WebView 与 Skyline 图标统一对齐 `style: v1` WeUI） | 线程启动、宿主路由与 API 实现 | `tiny/components/{behaviors,web,skyline}` |
| native & renderers | 组件无关的 WebView DOM 渲染层（`@tiny-devkit/renderer-webview`）、Rust HostCore（WASM/UniFFI + Perfetto `TraceCollector`）、Rust Skyline Core + 纯 C ABI、跨端 Flutter Skyline 渲染层 | 内置组件实现、平台外壳与具体应用 UI | `tiny/renderers/{webview,skyline-flutter}` · `tiny/native/*` |
| host composition | 跨端标准 Service/WebView 组合入口（`@tiny-devkit/host-kit`，唯一组合 `renderer-webview` + `components-web`）与移动端通用桥接胶水（`@tiny-devkit/host-native`，含 Remote Canvas 2D / WebGL 1.0 与共享 Vite preset） | 浏览器/iOS/Android 具体平台 API 实现与原生产物 | `tiny-host/packages/{host-kit,host-native}` |
| hosts & tooling | 线程和 transport、预热池与启动流程、宿主 API、渲染容器、canvas、资源 URL、Web/桌面调试器、iOS/Android Tiny Explorer、WS HMR 与 CDP 适配 | 页面栈、业务 data、observer、relations 和事件回调 | `tiny-web` · `tiny-ios` · `tiny-android` · `tiny-devtool` · `tiny-tests` |

:::callout{title="页面状态只在 service"}
页面栈、页面 data、用户 WXML 求值、组件实例、observer 和 relations 都归 service 线程管；WebView 侧 render 线程不加载用户模板，只根据 service 发来的二进制 `TSNO` `nodeOps` 维护节点镜像、内置组件、样式、DOM 和独立的 WXS 事件 runtime。两个线程没有共享内存，所有同步都经过宿主转发的 tree 协议。
:::

## 一棵权威树，一侧节点镜像 {#split-tree kicker="主从双树"}

这是 WebView 路径的核心设计（ADR-0035 + ADR-0037，对齐微信 WebView + glass-easel）。service 不创建 DOM，render 不执行小程序逻辑也不加载用户模板。用户页面和组件的 WXML 只在 service 侧求值一次；service 通过 backend ledger 记录每个页面的节点操作流并编码为紧凑小端二进制 `TSNO` v1（魔数 `"TSNO"` + `u32 NodeId` + 去重字符串表），通过 `TransportFrame.attachments` 零拷贝传输到 render 侧节点镜像。

| 层 | 在哪里 | 拥有 | 不负责 |
| --- | --- | --- | --- |
| 逻辑树（权威树） | service 线程 | glass-easel ComponentSpace、用户页面/组件 WXML 求值、WXS 表达式求值、组件实例、observer、relations、带类型的 dataset、紧凑 `u32` 节点 id、`TSNO` v1 二进制编码（Shadow / Composed） | DOM、布局、宿主内置组件实现 |
| 渲染树（节点镜像） | 宿主的 render 线程 | 无模板组件壳、真实内置组件、slot 投影、shadow root、样式、布局、DOM、手势合成、独立 WXS handler / `change:prop` runtime | 用户 WXML 求值、app methods、observer、relations、页面栈 |
| 同步协议 | 权威树与渲染镜像之间 | `tree.flow`（组件壳定义 + 二进制 `TSNO` 初始附件 + 样式 + `wxsModules`）、`tree.patch`（二进制 `TSNO` 增量附件 + 新 `definitions` + `componentData`）、`tree.event`、query/canvas 控制 | 业务语义 |

```text
  SERVICE THREAD (kernel)                          RENDER THREAD (host renderer)
  +------------------------------+             +------------------------------+
  | service thread               |             | render thread                |
  | App / Page / Component       |             | host TreeRenderer            |
  | glass-easel authoritative    |             | template-less node mirror    |
  | data / observers / relations |             | DOM / layout / styles        |
  | WXML eval -> TSNO v1 binary  |             | built-ins / WXS handlers     |
  | u32 node ids / HMR / no DOM  |             | no user templates / no logic |
  +---------------+--------------+             +---------------+--------------+
                  |                                            ^
                  |  tree.flow / tree.patch (TSNO attachment)  |
                  +--------------------------------------------+
                     tree.event / tree.wxsEffect / query.* return
```

按 ADR-0035 与 ADR-0037，service 侧的 glass-easel 逻辑树是用户页面与组件 WXML 的唯一权威树；render 侧不再加载或求值用户模板。首屏 `tree.flow` 发送 `define`（无模板组件壳定义）、`ready` 和二进制 `TSNO` 附件（旧 JSON `nodeOps` 路径已删除），可选带独立 `tabFrame` 元数据、样式和 `wxsModules`。后续更新 `tree.patch` 只发增量 `TSNO` 附件、新出现的组件壳 `definitions`（懒分包场景）与用于 WXS `change:prop`/诊断的 `componentData`。Web 侧 `MessagePortTransport` 自动将底层 `ArrayBuffer` 放入 `Transferable` 列表实现零拷贝跨帧传递，Rust `HostCore` 则把二进制附件作为不透明字节块直接透传路由，免去 JSON 反序列化与重序列化开销。

## Skyline 客户端渲染与 ADR-0037 性能管线 {#skyline kicker="ADR-0036 / 0037"}

面向原生客户端（iOS、Android 与 Electron 桌面端），Tiny 在 ADR-0036 中落地了与微信 Skyline 同构的五层管线，并在 ADR-0037 中将上游同步、预热、追踪与开发热更新打通为完整高性能闭环，无需 fork 上游 Flutter Engine：

```text
  service (glass-easel Composed + @tiny-devkit/components-skyline)
        │  SkylineNativeBackend.applyOperationsBinary (TSNO v1 Uint8Array, zero-copy)
        ▼
  native/skyline-core (Rust: ShadowTree · float-pigment-css/.fpcssb · float-pigment-forest · Worklet)
        │  binary RenderOp v1 ("TSRO") + SkylineDartFfiTable (pure C ABI: native/skyline-ffi)
        ▼
  renderers/skyline-flutter (Dart: RenderSkylineBox · ui.ParagraphBuilder · Sliver · GestureArena)
        │
        ├── iOS (tiny-ios): FlutterEngine + FlutterViewController (SkylineRenderSurface)
        ├── Android (tiny-android): FlutterEngineGroup + FlutterTextureView + libtiny_host_core_ffi.so
        └── Desktop (tiny-devtool): headless flutter_embedder.h + JSCore Worklets -> mmap "TSFM" SharedMemory -> WebGL canvas
```

- **双段全二进制零拷贝**：上游由 `ComposedLogicBackendElement` 直接写入复用 `TSNO` 字节缓冲，通过纯 C ABI `tiny_skyline_page_apply_ops_binary` 零拷贝直通 Rust（iOS JSCore `JSObjectGetTypedArrayBytesPtr`、Android V8 `GetBackingStore()`、Desktop N-API `napi_get_typedarray_info`，旧 `apply_ops_json` 已删除）；下游 Rust 每帧 VSync 把增量树/样式/动画/路由打包为紧凑小端 `RenderOp` v1（魔数 `"TSRO"`），通过 `dart:ffi` 驱动 Dart 持久 `RenderSkylineBox` 树。
- **增量排版、结构化属性失效与统一测字**：Flutter `performLayout()` 调 Rust `float-pigment-forest`，Rust 同步回调 Dart `ui.ParagraphBuilder` 测字，配合增量文本重排、Paragraph 缓存复用、`StyleEngine::has_attribute_selector` 驱动的结构化属性失效（自定义组件 `setData` 零整树重排）与 source-scoped 滚动帧优化。
- **端到端 Perfetto 追踪与页面预热**：Rust `HostCore` 内置有界 `TraceCollector` 环形缓冲（默认 65,536 事件），串联 `service` / `host-core` / `render-webview` / `skyline-core` / `skyline-flutter` 5 条泳道与因果流箭头，导出标准 Chrome Trace JSON 直开 Perfetto UI；各端宿主同时具备单槽空白 PageFrame 预热池与 `CreatePage.stylePreload` 并行样式预加载。
- **内置组件共享行为与图标统一**：WebView（`components/web`）与 Skyline（`components/skyline`）共享 `@tiny-devkit/components-behaviors` 行为逻辑，图标字体统一对齐 `style: v1` WeUI。

## glass-easel 提供组件框架，Tiny 补齐应用层 {#glass-easel kicker="运行时内核" nav="与 glass-easel 的分工"}

glass-easel 不是完整的小程序 SDK。它负责组件、模板、数据绑定、事件和生命周期，App、路由、API 等由 Tiny 自己实现。

| 能力 | 由谁提供 | 在 Tiny 中如何使用 |
| --- | --- | --- |
| 组件定义、properties、data、methods、模板 | glass-easel（service 权威树；render 仅无模板组件壳） | `defineWithMethodCaller` / `defineComponent`；service 求值用户 WXML 并产出 `TSNO` `nodeOps`，render 镜像内置组件与组件壳 |
| WXML 运行时数据绑定与更新 | glass-easel | `@tiny-devkit/compiler` 把 WXML 编成 ProcGen，运行时只传 groupList/content |
| 事件捕获与冒泡、slot、shadow 边界 | glass-easel（两侧各自） | 逻辑树分发事件，渲染树处理真实 DOM 事件 |
| created/attached/ready/moved/detached 生命周期 | glass-easel（service） | 组件实例和 relations 都在逻辑树 |
| 样式作用域和渲染树 | glass-easel + host | 逻辑树计算 scope；WebView 渲染树应用样式，Skyline 由 `float-pigment-css` 计算 |
| Behaviors / observers / relations / selectComponent | Tiny runtime | component-definition 归一化 + ComponentTree + glass-easel relation builder |
| App 生命周期、页面栈、路由、onLoad/onShow/onReady | Tiny runtime | `packages/runtime/src/service/boot.ts` |
| 兼容输入配置、内部 Tiny 命名 | Tiny manifest + runtime | `tiny.config.json` → `compatibility` / `runtimeCompatibility`；内部名来自 `TINY_ENGINE_NAMING` |
| wx API、storage、system info、animation | Tiny runtime + `@tiny-devkit/api` + host | 内核只安装宿主注入的 API 表；标准微信兼容集在 `@tiny-devkit/api`，设备信息由 extensions 叠加 |
| canvas、资源 URL、DOM / Flutter 节点 | 宿主 | canvas handoff / resolveAssetUrl / `TreeRenderer` / `SkylineRenderSurface` |
| 跨线程模板更新、事件、页面切换、三层 HMR | Tiny runtime + bridge + host | `tree.flow` / `tree.patch`（TSNO）/ `tree.event` / `page.navigateTo` / `runtime.hmrApply` |
| 元素树检查、Perfetto 追踪、CDP 与生命周期控制 | Tiny runtime + HostCore + `tiny-devtool` | `DevtoolRuntimeClient` / `DesktopProjectSession`（内嵌 Chromium DevTools + 语义面板）/ CDP Adapter + `inspectTree` |

:::callout{title="为什么不直接用官方的 miniprogram adapter"}
官方 adapter 的注册接口更接近微信，但页面生命周期、宿主控制和原生能力都会被限制在 adapter 已支持的范围内。Tiny 直接使用 glass-easel 的核心 API，自己管理 App、页面栈、路由和 API host，后续接新宿主时也更自由。
:::

## 依赖只能向内 {#dependencies kicker="依赖关系"}

这是当前 9 仓库生态的真实依赖。核心仓库 `tiny-devkit/tiny` 严禁依赖任何宿主、SDK、CLI、测试或站点；渲染层（`renderers/*`）与组件库（`components/*`）严格平级互不依赖，统一由 `tiny-devkit/tiny-host` 在组合层装配。

| 包或应用 | 所属仓库 | 依赖 | 作用 |
| --- | --- | --- | --- |
| `@tiny-devkit/manifest` | `tiny` | 无 | 产物、诊断类型、动画样式转换（`animationToStyle`）和固定引擎命名；ESM/CJS 双入口 |
| `@tiny-devkit/css-units` | `tiny` | 无 | 编译器和 WXS 共用的 rpx→vw 转换 |
| `@tiny-devkit/wxs-runtime` | `tiny` | 无 | WXS 模块加载、transform 和值语义内核 |
| `@tiny-devkit/bridge` | `tiny` | 无 | 协议、二进制附件帧、`TraceContext`、transport、同步调用（含 `answerSyncFrame`）、批处理和错误 |
| `@tiny-devkit/api` | `tiny` | bridge · manifest | 微信兼容 `wx.*` 表、`GlobalEventHub` 与宿主契约（不导入 runtime） |
| `@tiny-devkit/template-compiler` | `tiny` | manifest · acorn · magic-string | WXML → ProcGen / WXS transform |
| `@tiny-devkit/stylesheet-compiler` | `tiny` | manifest · css-units · postcss | WXSS → 普通/低优先级 CSS |
| `@tiny-devkit/skyline-css-wasm` | `tiny` | Rust `skyline-core` · wasm-bindgen | 编译期 `.fpcssb` 二进制样式编译器的 WASM 封装 |
| `@tiny-devkit/compiler` | `tiny` | manifest · template-compiler · stylesheet-compiler · skyline-css-wasm · esbuild · typescript | 宿主无关小程序编译器、增量 HMR 依赖图与 schema-v2 manifest 产出器 |
| `@tiny-devkit/runtime` | `tiny` | manifest · bridge · wxs-runtime · glass-easel | 双线程运行时内核、`TSNO` v1 编解码、组件 HMR 与 `glass-easel` 唯一重导出入口 |
| `@tiny-devkit/components-behaviors` | `tiny` | manifest · css-units · runtime | WebView 与 Skyline 共享的内置组件 behaviors |
| `@tiny-devkit/renderer-webview` | `tiny` | bridge · css-units · manifest · runtime | 组件无关的 WebView DOM `TreeRenderer`、事件合成器与页面生命周期桥（零依赖 `components-web` 与 `api`） |
| `@tiny-devkit/components-web` | `tiny` | manifest · css-units · runtime · components-behaviors；构建期 template-compiler | 39 个 WebView 内置组件定义、AOT 模板、默认样式与 `createWebBuiltinComponentProvider` |
| `@tiny-devkit/components-skyline` | `tiny` | manifest · runtime · components-behaviors | Skyline 内置组件定义、默认 UA 样式与 Worklet 辅助 |
| `@tiny-devkit/host-core-wasm` | `tiny` | Rust `host-core` · wasm-bindgen | 浏览器 HostCore wasm 绑定（含 TraceCollector） |
| `@tiny-devkit/host-kit` | `tiny-host` | api · bridge · components-web · manifest · renderer-webview · runtime | 跨端标准宿主组合层：`./service`（`bootHostService` 无 DOM）与 `./webview`（唯一组合 `renderer-webview` + `components-web`） |
| `@tiny-devkit/host-native` | `tiny-host` | host-kit · api · bridge · components-skyline · manifest · runtime | 移动端通用胶水：`./service`（shims / Remote Canvas 2D & WebGL 1.0 / Skyline 桥）、`./webview`（`mountNativeWebViewPage` / 预热池）与 `./vite` preset |
| `@tiny-devkit/host-web` | `tiny-web` | host-kit · runtime · bridge · api · manifest · host-core-wasm | 浏览器平台宿主适配：`WasmBrowserHost`、iframe/MessagePort、预热池、OffscreenCanvas 与浏览器平台 API handlers |
| `@tiny-devkit/web-sdk` | `tiny-web` | host-web · host-core-wasm · runtime · api · manifest | Web 嵌入 SDK：程序生命周期、默认宿主 API、能力清单、内嵌/严格 CSP 静态线程 |
| `@tiny-devkit/host-ios` & `TinyKit` | `tiny-ios` | JS 侧仅依赖 `host-native`；原生依赖 Rust `host-core-ffi` / `skyline-ffi` / `skyline-flutter` | iOS Swift Package、Tiny Explorer、JSCore engine、每页 WKWebView 与 Flutter Skyline 渲染面（含双渲染器 WebGL 1.0） |
| `@tiny-devkit/host-android` & `TinyKit` | `tiny-android` | JS 侧仅依赖 `host-native`；原生依赖 Google V8 11.0 · `libtiny_host_core_ffi.so` · Flutter AAR | Android `TinyKit` Library、Compose Tiny Explorer、V8 11.0 逻辑层、WebView 预热池与 Flutter Skyline 渲染面（含双渲染器 WebGL 1.0） |
| `@tiny-devkit/cli` | `tiny-devtool` | compiler · manifest | `tiny build` & `tiny dev`（WS HMR、`--lan` 二维码、Perfetto 接收、CDP 适配）与内置无 fixture 调试器 UI |
| `@tiny-devkit/devtool-simulator` | `tiny-devtool` | 无宿主依赖 | 宿主无关设备壳、安全区与导航 chrome 几何 |
| `devtool` | `tiny-devtool` | web-sdk · devtool-simulator · runtime · React · Redux | 浏览器端运行时调试器面板（含 Perfetto Trace 工具栏） |
| `@tiny-devkit/devtool-desktop` & `embedder` | `tiny-devtool` | host-native · host-core-wasm · compiler · cli · devtool-simulator · Electron · `flutter_embedder.h` · `JavaScriptCore` | macOS-first Electron Companion IDE（ADR-0039）：`@tiny-devkit/host-native` 混合 WebView + 无头 Flutter Skyline、内嵌 Chromium DevTools 与小程序语义调试面板 |
| `@tiny-devkit/tests` | `tiny-tests` | compiler · web-sdk · runtime · api · manifest · playwright-core | 11 个 WebView fixtures + `parity-demo`、无 UI 测试宿主与验收门禁 |
| `@tiny-devkit/website` | `tiny-website` | compiler · cli · React · Vite | 官网、预渲染架构文档站点与内嵌在线调试器 |

```text
tiny (core)      packages/{manifest,css-units,wxs-runtime,bridge,api,
                           template-compiler,stylesheet-compiler,compiler,runtime}
                 components/{behaviors,web,skyline}
                 renderers/{webview,skyline-flutter}   <- 与 components/* 平级解耦
                 native/{host-core,host-core-wasm,host-core-ffi,
                         skyline-core,skyline-css-wasm,skyline-ffi}

tiny-host        packages/host-kit    -> api, bridge, manifest, runtime, renderer-webview, components-web
                 packages/host-native -> host-kit, api, bridge, manifest, runtime, components-skyline

tiny-web         host -> host-kit, runtime, bridge, api, manifest, host-core-wasm
                 sdk  -> host-web, host-core-wasm, runtime, api, manifest

tiny-ios         host -> host-native (单一前端依赖)
                 TinyKit (SwiftPM) -> host-core-ffi, skyline-ffi, skyline-flutter

tiny-android     host -> host-native (单一前端依赖)
                 TinyKit (Gradle)  -> libtiny_host_core_ffi.so (UniFFI + Skyline C ABI), V8 11.0, skyline-flutter AAR

tiny-devtool     cli -> compiler, manifest
                 web -> web-sdk, devtool-simulator
                 desktop + embedder -> host-native, host-core-wasm, compiler, cli, devtool-simulator, skyline-core

tiny-tests       host + scripts -> compiler, web-sdk, runtime, api
tiny-website     docs + scripts -> compiler, cli

规则：tiny 仓库严禁依赖任何下游仓库，renderers/webview 严禁依赖 components/* 与 api，
     tiny-host 强制编译期与静态 service/webview Realm 隔离
```

:::callout{title="一个常见的错误依赖"}
如果 runtime 为了类型去 import `@tiny-devkit/compiler` 或 `@tiny-devkit/cli`，Node 的 fs 和 esbuild 就会被打进浏览器线程。共享类型始终放在 `@tiny-devkit/manifest`，不要让工具反向提供类型。
:::

## 一次启动要经过哪些步骤 {#boot kicker="启动流程"}

浏览器路径从编译产物到页面可交互，要经过预热帧/iframe、两次握手、并行样式预加载、bootstrap 和一次 `page.ready`；iOS 与 Android 路径把 iframe 换成每页 WKWebView / Android WebView（或 Skyline 页的 `SkylineRenderSurface`），但 Bridge 握手、bootstrap、预热池与 `page.ready` 的语义完全一致。

:::sequence
| title | actor | detail | code |
| --- | --- | --- | --- |
| 编译并写出产物 | @tiny-devkit/compiler | 读取 app.json，扫描入口，生成 templates.js、styles（及 Skyline .fpcssb）、scripts 和 service.js，最后写出 schema-v2 manifest.json。诊断信息随 manifest 一起返回。 | compileMiniProgram({ sourceDir, outputDir }) |
| 创建 service 通道 | 宿主 | service 先建立一条 MessageChannel（原生端为 JSCore / V8 桥接句柄）；WebView 侧同时维护 1 槽空白 PageFrame 预热池，提前加载 render-entry 与内置组件样式。 | createHostMessageChannelPair() |
| 创建或认领渲染帧 | 宿主 | service iframe 被隐藏为 0×0；新页创建时直接从预热池 O(1) 认领空闲 render 帧（或冷创建），并按 CreatePage.stylePreload 立即并行预加载页面样式。 | WasmBrowserHost(...) · WebViewRenderPool |
| 线程装好连接后再通知宿主 | service / render | service 先拿到 manifest，再在 bootstrap 里加载 templates 和 styles；render 在 prepare 里装好内置样式，端口到达后绑定 pageId 与渲染树。 | bootServiceEntry(...) / bootRenderEntry(...) |
| 把 MessagePort 交给线程 | 宿主 | 宿主把 port2 作为 transferable 发给对应 iframe；线程再用 createMessagePortTransport 包装成支持 Transferable 零拷贝附件的 Transport。 | postMessage({ type: 'tiny-runtime-port' }, origin, [port]) |
| 两条连接分别握手 | bridge | 宿主分别发起 runtime.hello，service/render 回复握手信息并发送 runtime.ready。协议版本不一致时连接会直接关闭。 | host.service.handshake() · host.render.handshake() |
| service 并行启动首屏 | 宿主 → service | 导入 service.js，App/Page/Component 完成注册；bootstrap 调用 registry.launchApp() 触发 App.onLaunch/onShow，安装兼容全局，构建首屏逻辑树并编码二进制 TSNO tree.flow。 | service.control('runtime', 'bootstrap') |
| render 绑定渲染树 | 宿主 → render | render 创建 TreeRenderer（Web 侧 createGlassRenderTree），安装宿主内置组件与样式，不加载用户 templates.js，解码首屏二进制 TSNO 附件并挂载节点镜像。 | render.control('runtime', 'bootstrap') |
| 同步首屏并触发 onReady | 宿主 → service | render 完成首屏挂载后发 tree.pageReady（service 据此按 host → shadow → light 顺序触发组件 ready）；宿主发送 tree.ready 让晚注册组件生效，再发 page.ready 触发页面 onReady。 | service.control('page', 'ready', { pageId }) |
| 广播状态，页面可交互 | service | service 发送 RUNTIME_STATE，包含 pageStack、currentPage 和 transport 状态；宿主诊断仓库与 devtool/Perfetto 据此更新界面。 | sendDiagnostic('state', { code: 'RUNTIME_STATE' }) |
:::

:::callout{title="bootstrap 要由宿主主动调用"}
`WasmBrowserHost` 负责创建线程、管理预热池、完成握手并驱动 HostCore action；`@tiny-devkit/web-sdk` 的 `mountTinyProgram` 封装了这一整段装配与启动流程。
:::

## service 和 render 没有直连 {#channels kicker="消息转发"}

所有跨线程消息都经过宿主的两条 BridgeConnection。宿主不是透明管道：它按 pageId 路由、不透明透传二进制 `TSNO` 附件、在页面还没打开时排队、把请求代理到渲染树，还自己处理宿主 API、Perfetto Trace 收集和诊断。

```text
            +----------------------------------------------+
            | WasmBrowserHost / HostCoreRuntime            |
            |                                              |
            | BridgeConnection(host <-> service)           |
            | BridgeConnection(host <-> render) x page     |
            | pageId -> render connection + queue          |
            | HostCore + opaque TSNO relay + TraceCollector|
            +-----+-----------------------------------+----+
                  |                                   |
        MessageChannel / JNI               MessageChannel / WebView
                  |                                   |
  +---------------+---------------+   +---------------+---------------+
  | service thread                |   | render surface                |
  | logic tree / page stack       |   | render tree / DOM             |
  +-------------------------------+   +-------------------------------+

  service and render never connect directly; the host owns both links.
```

### 转发、代理、终结、发起

宿主对消息有四种处理方式，决定了这条链路要等几次往返。

```text
转发（event，host 重新封装并原样透传二进制 TSNO 附件）
  service ── tree.flow / tree.patch (TSNO) / tree.animate ────────► host ──► render
  service ◄── tree.event / tree.wxsEffect ─────────────────────────── host ◄── render
  service ◄── page.scroll / reachBottom / pullDownRefresh ──────────── host ◄── render

代理（call/control，host 等渲染树回包后再回 service）
  service ── query.select / query.intersection ───────────────────► host ──► render
  service ◄──────────────── reply ───────────────────────────────── host ◄── reply

终结（host 自己处理，不再转发）
  service ── api.* ─────────────────────────────────► HostCore / platform handlers
  render  ── tree.hostAction ───────────────────────► navigate.* handler
  service/render ── diagnostic.* / traceSpans ──────► host diagnostic & TraceCollector

发起（host 主动驱动两侧）
  host ── runtime.bootstrap / hmrApply / traceControl / page.* ──► service
  host ── runtime.bootstrap / hmrStyle / inspectTree ────────────► render
```

| 消息 | 路径 | 宿主处理 | 用途 |
| --- | --- | --- | --- |
| `tree.flow` · `tree.patch` | service → host → render | 按 pageId 转发并零拷贝透传二进制 `TSNO` 附件；目标页未就绪时先入队 | 首屏组件壳定义与初始 `TSNO` 节点操作流，后续增量 `TSNO`、新 `definitions` 与 `componentData` |
| `tree.animate` · `tree.clearAnimate` | service → host → render | 按 pageId 转发 | `this.animate` / `clearAnimate` 的关键帧 |
| `tree.event` | render → host → service | 按 pageId 转发 | 事件带共享节点 id / `targetId`、name、detail、touches 和 target/currentTarget 几何 |
| `tree.wxsEffect` | render → host → service | 按 pageId 转发 | WXS `callMethod` / `triggerEvent` 的跨线程副作用 |
| `tree.hostAction` · `tree.hostRequest` | render → host | 宿主直接处理 | 内置组件的导航、picker、原生输入同层等宿主动作 |
| `tree.ready` | host → service | render bootstrap 完成后由宿主发送 | 请求逻辑树重发首屏 flow |
| `query.select` | service → host → render → host → service | 两次 RPC | selector query 在真实 DOM 中查节点，返回 rect/dataset/scroll |
| `query.intersection` | service → host → render；entry 反向 render → host → service | 代理 observe/disconnect，再转发回调 | 页面/组件级 IntersectionObserver |
| `canvas` handoff | service → host → render → host → service | 只中继 transferable，不解析 | 把 OffscreenCanvas 交给 service；之后直接绘制 |
| `api.*` | service → host | HostCore / 平台 handler 查表；`navigate.*` 会再 control service | 导航、toast、storage、request 等宿主语义 |
| `page.scroll` · `page.reachBottom` · `page.pullDownRefresh` | render → host → service | 按 pageId 转发 | 页面滚动、触底和下拉手势——render 文档才是页面的滚动容器 |
| `page.ready` · `page.navigateTo` · `page.navigateBack` · `page.switchTab` · `page.redirectTo` · `page.reLaunch` · `page.pullDownRefresh` · `page.share` · `page.saveExitState` · `page.snapshotState` · `page.restoreState` · `page.hide` · `page.show` · `page.unload` | host → service | 宿主发起 | 页面栈和生命周期由 service 执行，宿主负责开/关 render 页面与 Reload 状态快照 |
| `runtime.bootstrap` · `runtime.hmrApply` · `runtime.hmrStyle` · `runtime.traceControl` · `runtime.resize` · `runtime.themeChange` · `event.global` | host → service / render | 宿主发起 | 启动、三层热更新、Perfetto 追踪开关、窗口尺寸、主题与平台全局事件（如 `appShow`/`appHide`） |
| `diagnostic.*` · `diagnostic.traceSpans` | service/render → host | 写入宿主诊断通道与 `TraceCollector` | 不回传另一侧 |

:::callout{title="首屏 flow 会先于 render 到达"}
service 在 bootstrap 里就会为首屏生成一次 `tree.flow`，而这时宿主可能仍在绑定预热帧或创建 render root。HostCore 按 pageId 把页面级事件连同二进制附件暂存（每页最多 256 条），页面连上后按顺序投递；没有 pageId 或队列溢出只会产生 warning 诊断，不会静默丢消息。
:::

:::callout{title="canvas 不是第二条通道"}
浏览器侧唯一的“点对点”是 `OffscreenCanvas` 对象移交：render 在 iframe 内执行 `transferControlToOffscreen()`，宿主把它作为 transferable 转给 service。移交完成后 service 直接持有控制面，绘制不再产生任何跨线程消息——这也是它和普通消息链路的区别。
:::

## 多端宿主复用同一个 Rust HostCore {#ios-native kicker="多端适配"}

Web（`tiny-web`）、iOS（`tiny-ios`）、Android（`tiny-android`）和 Electron 桌面端（`tiny-devtool/desktop`）都不是另一套小程序语义，而是复用同一套 Rust HostCore、同一套核心运行时与同一套 `renderers/skyline-flutter`：

```text
tiny-ios (SwiftUI TinyProgramView / Tiny Explorer)
  -> HostCoreRuntime -> RustHostCore (UniFFI)
      ├─ ServiceEngine (JavaScriptCore + zero-copy TypedArray Skyline bridge)
      ├─ NativeRenderSurface (WKWebView pool / page, WebView renderer)
      └─ SkylineRenderSurface (FlutterEngine + native/skyline-ffi, Skyline renderer)

tiny-android (Jetpack Compose TinyProgramView / Tiny Explorer)
  -> HostCoreRuntime -> RustHostCore (UniFFI JNA, libtiny_host_core_ffi.so)
      ├─ V8ServiceEngine (Google V8 11.0 JIT + Code Cache + C++ JNI)
      ├─ WebViewRenderSurface (WebViewRenderPool / page, WebView renderer)
      └─ SkylineRenderSurface (FlutterEngineGroup + FlutterTextureView + skyline-ffi)

tiny-devtool/desktop (Electron Main WASM HostCore + Hidden Service WebContents + UtilityProcess)
  -> DesktopProjectSession (tinyapp://app/... partitioned per project, ADR-0039)
      ├─ Hidden Service WebContents (@tiny-devkit/host-native/service + V8 SourceMap + direct Skyline MessagePort)
      ├─ Guest <webview> Pool (@tiny-devkit/host-native/webview + 1-slot prewarm + Cupertino transitions)
      └─ utilityProcess -> desktop-skyline-embedder (flutter_embedder.h + JSCore Worklets -> mmap "TSFM" -> WebGL + Canvas overlay)
```

| 层 | Web 宿主（`tiny-web`） | iOS 宿主（`tiny-ios`） | Android 宿主（`tiny-android`） | Electron 桌面端（`tiny-devtool/desktop`） |
| --- | --- | --- | --- | --- |
| Host 编排 | `WasmBrowserHost` + wasm HostCore | `HostCoreRuntime` + UniFFI HostCore | `HostCoreRuntime` + UniFFI JNA（统一 `.so`） | `DesktopProjectSession` + `@tiny-devkit/host-core-wasm`（主进程零 `.node`） |
| service 容器 | service iframe | `JSContext` | Google V8 11.0 Isolate（JIT + Code Cache） | 隐藏独立 Service `WebContents`（`@tiny-devkit/host-native/service` + 真 V8 调试） |
| WebView 渲染 | 每页 render iframe（含 1 槽预热池） | 每页独立 WKWebView（含预热池） | 每页 Android WebView（`WebViewRenderPool` + 不可变缓存） | DOM 内嵌 Guest `<webview>` 预热池（支持拖拽惯性滚动、下拉刷新与 Cupertino 转场） |
| Skyline 渲染 | 不支持（浏览器范围外） | `SkylineRenderSurface`（FlutterEngine + `skyline-ffi`） | `SkylineRenderSurface`（`FlutterEngineGroup` + Release AOT AAR） | `utilityProcess` 无头 `flutter_embedder.h` + `JavaScriptCore` Worklet + `mmap` `"TSFM"` → WebGL `<canvas>` |
| host UI | 接入方容器 / Web devtool | SwiftUI nav bar / 胶囊 / tabBar / VisionKit QR | Compose nav bar / 胶囊 / tabBar / CameraX QR / Spring 转场 | 原生 Electron React 工作台（Launcher + 内嵌 Chromium DevTools + WXML/AppData/Network/Storage/Trace/Sensor + `devtool-simulator`） |
| storage | 浏览器 storage | UserDefaults | SharedPreferences | 分项目持久化 `storage.json` + `wxfile://` 虚拟文件系统 |

## 状态应该放在哪一层 {#ownership kicker="状态归属"}

很多“页面不更新、事件不触发、返回后白屏”的问题，都是因为状态被复制到了错误的层。

| 状态 | 归属 | 副本或投影 | 同步方式 |
| --- | --- | --- | --- |
| manifest 和产物 | 编译器生成，生产运行时只读 | 各线程内存中的 manifest | 启动时加载；开发态由增量 HMR 按需更新单个样式/模板/模块 |
| App / Page / Component 定义 | service registry + 逻辑树 | 宿主不保存组件定义 | bootstrap 时构建 schema；flow 只带渲染所需元数据 |
| 页面栈、当前页、页面 data | service | devtool / iOS / Android 的 UIState 投影 | `RUNTIME_STATE` 诊断 |
| 组件实例、observer、relations | service 逻辑树 | render 只有无模板组件壳和节点镜像 | `define` + 二进制 `TSNO` + 共享 `u32` id；不跨线程执行逻辑 |
| 节点树结构和共享 id | service 逻辑树 | WebView `NodeOperationMirror` / Skyline `ShadowTree` | 共享 `u32 NodeId` 通过 `TSNO` v1 单向同步 |
| 真实组件树 / DOM / 布局 | render 渲染树（DOM 或 Flutter `RenderSkylineBox`） | devtool / CDP 的 InspectNode | `inspectTree` / `DomHighLighter` |
| 样式和 scope id | service 计算 scope，render 应用 | Skyline 由 `.fpcssb` 交 Rust `float-pigment-css` | 逻辑树生成带 role 的样式，flow 下发；HMR 走 `runtime.hmrStyle` |
| canvas 实现 | 宿主 canvas 适配器 | Web 用 OffscreenCanvas；原生端用 display-list 回放 | ServiceCanvasAdapter / 宿主 canvas relay |
| 宿主 transport / API 语义 | 宿主（system/storage 事实的唯一来源） | 仅保存注入的 API 表 | `api.*` 调用 / 全局句柄 `sendSync` / `apiHost` |
| 诊断与 Perfetto Trace | 宿主诊断仓库与 HostCore `TraceCollector` | devtool diagnostics & Chrome Trace JSON | `diagnostic.*` / `diagnostic.traceSpans` 事件 |

:::callout{title="一个常见错误" tone="warn"}
如果让 render 保存页面栈或把用户模板重新放回 render 求值，结构、HMR 与 WXS 状态很快就会分叉。页面栈、用户 WXML 求值、组件实例和业务 data 只归 service；render 只保存节点镜像、内置组件、DOM/Flutter 布局和独立 WXS handler runtime，宿主只负责转发。
:::

## 这些约束不能破 {#invariants kicker="设计约束"}

它们决定了引擎能否跨宿主、方便测试，也方便定位问题。

::::cards
:::card{title="所有宿主共用一个 manifest"}
所有宿主只读 `@tiny-devkit/manifest`。一旦复制一份产物类型，编译器和运行时迟早会对不上。
:::

:::card{title="信封 JSON 安全 + 热路径二进制附件"}
Bridge 信封与调用 payload 必须通过严格 JSON 校验；`tree.flow` / `tree.patch` 的节点操作流通过 `TransportFrame.attachments` 走 `TSNO` v1 二进制零拷贝传输；Skyline 热路径走纯 C ABI `TSNO` 与 `RenderOp` v1。
:::

:::card{title="核心仓零下游依赖"}
`tiny-devkit/tiny` 严禁依赖宿主、SDK、CLI、测试或站点，也禁止跨包硬编码 `../../..` 相对路径；`pnpm check:core-boundaries` 在 CI 中持续守卫。
:::

:::card{title="每个线程一份 glass-easel"}
宿主与组件代码只从 `@tiny-devkit/runtime/glass-easel` 导入 glass-easel；`@tiny-devkit/runtime` 是生态唯一直接依赖并出口 `glass-easel` 的包。service 和 render 处于独立 JS realm，不能跨线程传递 glass-easel 对象。
:::

:::card{title="内核不引用宿主全局"}
`pnpm check:runtime-purity` 从 `runtime`、`api`、`wxs-runtime` 入口遍历依赖，禁止 window、document、iframe、MessageChannel、fetch 等宿主全局。
:::

:::card{title="环境能力由宿主注入"}
API 表由宿主入口组装后以值传入 `ServiceThreadOptions.apiHost`（标准集来自 `@tiny-devkit/api`）；canvas/资源只进入 `ApiContext`，同步调用由全局句柄 `sendSync` 提供；App 前后台事件由宿主经 `event.global` 发出。
:::

:::card{title="命名配置只有一个来源"}
输入侧模板指令、API、注册全局和 behavior scheme 来自 compatibility；Tiny 宿主属性、scope、marker 和内部 behavior 只来自 `TINY_ENGINE_NAMING`。不要在 runtime 里散落兼容字符串。
:::

:::card{title="不保留 legacy fallback"}
重构与架构切换（如 ADR-0035 无模板渲染镜像、ADR-0036 二进制 `RenderOp` v1、ADR-0037 二进制 `TSNO` 与双向 WS HMR）直接删除旧路径（JSON `nodeOps` / `apply_ops_json` / SSE），不维护双套实现或兼容开关。
:::

:::card{title="构建产物不入库"}
`dist/`、内置组件 ProcGen、WASM `pkg/`、devtool 静态产物和站点里的 devtool 都由构建生成；仓库只保留源码、约定和测试 fixture。
:::
::::

:::callout{title="继续阅读"}
[编译流程](#/compiler)说明 manifest、`.fpcssb` 和增量 HMR 依赖图是怎么生成的；[运行时内核](#/runtime)说明双线程内部怎么协作；[Bridge 协议](#/protocol)列出完整消息与二进制附件契约；[宿主适配](#/hosts)说明这些边界在四端宿主里怎么实现。
:::
