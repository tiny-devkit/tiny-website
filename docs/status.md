---
title: '四端宿主与二进制管线就位，'
highlight: '生态能力与工程自动化持续深化'
eyebrow: '现状'
lede: >-
  核心引擎、宿主组合层与各端宿主已完成 9 仓库解耦拆分：ADR-0035（单权威树 + 无模板渲染镜像）、ADR-0036（Rust + Flutter Skyline）、ADR-0037（Perfetto 追踪 + 二进制 `TSNO` 零拷贝 + 预热池 + 三层组件 HMR + Tiny Explorer + CDP）、ADR-0038（`renderer-webview` 与组件库解耦 + `tiny-host` 标准宿主组合层）、ADR-0039（macOS-first Electron Companion IDE + `@tiny-devkit/host-native` 桌面混合宿主 + 内嵌真 Chromium DevTools），以及三端双渲染器 Canvas 2D 与 WebGL 1.0 均已落地；接下来重点补齐移动端剩余原生 API handler、桌面端 GPU 离屏后端，以及 CI 视觉与性能自动回归门禁。下面的判断都按当前代码与测试实测给出。
pills:
  - ['9 仓库解耦', 'good']
  - ['Web + iOS + Android + Desktop', 'good']
  - ['ADR-0035 – 0039 落地', 'good']
  - ['双渲染 WebGL 1.0', 'good']
  - ['API 范围覆盖 79.4%', 'good']
  - ['CI 视觉与性能门禁待补', 'warn']
description: 'Tiny 小程序引擎的现状：9 仓库格局、ADR-0035/0036/0037/0038/0039 落地进展、Web/iOS/Android/Desktop 四端宿主成熟度、双渲染 WebGL 1.0、真机性能基线、已知缺口与下一步规划。'
name: '现状'
pageTitle: '现状 · Tiny 小程序引擎'
order: 9
---

## 逐项看现在做到哪一步 {#maturity kicker="成熟度"}

“可用”表示有自动化测试或真机实测验证、能在真实小程序里跑起来，并不代表和微信全部细节 100% 一致。

| 领域 | 状态 | 当前情况和边界 |
| --- | --- | --- |
| 仓库与边界 | :pill[已解耦]{tone="good"} | 按职责拆分为 `tiny-devkit` 组织下 9 个独立仓库（`workspace` / `tiny` / `tiny-host` / `tiny-web` / `tiny-ios` / `tiny-android` / `tiny-devtool` / `tiny-tests` / `tiny-website`）；`tiny` 包含 15 个可发布核心包（含 `renderer-webview`）、6 个 Rust crate 与 `renderers/skyline-flutter`，由 `pnpm check:all` 静态守卫；`tiny-host` 独立守卫 Service/WebView Realm 隔离。 |
| 编译核心与 HMR | :pill[增量 HMR 可用]{tone="good"} | `@tiny-devkit/compiler` 除全量 `compileMiniProgram`（pages/subPackages/`miniprogram_npm`/WXML→ProcGen/WXSS 作用域/Skyline `.fpcssb`/`chunks/`/`theme.json`/TS 类型检查）外，已落地 `createIncrementalCompiler` 内存依赖图，按 `style`/`template`/`script`/`full-reload` 分级驱动开发态热更新。 |
| WXS | :pill[可用]{tone="good"} | 编译期 AST 转换、模块表、动态 WXS 绑定（`addWxsBinding`/`removeWxsBinding`）、descriptor、`change:prop` 和 rpx 750；模板表达式 WXS 跑在 service 线程，事件 handler 与 `change:prop` 跑在 render 独立 `wxsRuntime`，两侧模块状态隔离。 |
| service runtime | :pill[可用]{tone="good"} | App/Page/Component、页面栈、5 个路由 API、14 项页面生命周期、7 项应用生命周期、`setData`、behaviors/observers/relations/generics/definitionFilter/pureDataPattern/traits、ADR-0035 权威树、二进制 `TSNO` v1 编码与三层组件级 HMR（`runtime.hmrApply`）；`App()` 注册无副作用，前后台事件归宿主 `event.global`。 |
| WebView 渲染树 | :pill[已解耦可用]{tone="good"} | 组件无关 DOM `TreeRenderer` 位于 `tiny/renderers/webview`（`@tiny-devkit/renderer-webview`），经 `WebViewBuiltinComponentProvider` 由 `@tiny-devkit/host-kit/webview` 统一组合 `@tiny-devkit/components-web` 后供 Web/iOS/Android 复用：解码二进制 `TSNO` 构建真实内置组件、无模板组件壳、slot 投影、shadow root、样式、布局、DOM、独立 WXS handler runtime、query、measure、IntersectionObserver 与 `inspectTree`。 |
| Skyline 渲染 | :pill[三端落地]{tone="good"} | ADR-0036 与 ADR-0037 全链路二进制管线已落地：上游 `SkylineNativeBackend.applyOperationsBinary` 经纯 C ABI `tiny_skyline_page_apply_ops_binary` 零拷贝直通 `native/skyline-core`（含增量文本重排、Paragraph 缓存复用、`StyleEngine::has_attribute_selector` 结构化属性失效、自定义组件关闭 `reflectToAttributes` 与 source-scoped 滚动帧），下游二进制 `RenderOp` v1 驱动 `renderers/skyline-flutter` 持久 `RenderSkylineBox` 树；已跑通 iOS、Android 与 Electron 桌面端三端，早期 DisplayList JSON / `apply_ops_json` 已全部删除。 |
| Bridge 协议 | :pill[二进制零拷贝]{tone="good"} | 支持信封与帧、零拷贝二进制 `attachments`（Web `MessagePort` Transferable + HostCore 不透明透传）、可选 `TraceContext`、全局 `__TINY_HOST_BRIDGE__`（`send`/`sendSync`/`onFrame`）、握手、超时、批处理与 JSON 校验；旧 JSON `nodeOps` 路径已删除。 |
| 宿主组合层 | :pill[已统一]{tone="good"} | `tiny-host` 提供 `@tiny-devkit/host-kit`（跨端统一 `bootHostService` / `bootHostWebView`）与 `@tiny-devkit/host-native`（移动端 shims、Remote Canvas 2D / WebGL 1.0、WebView 挂载与共享 Vite preset），并执行编译期无 DOM 与静态 Realm 隔离守卫。 |
| Web 宿主与 SDK | :pill[可用（0.x）]{tone="good"} | `@tiny-devkit/host-web`（消费 `@tiny-devkit/host-kit`）+ `@tiny-devkit/web-sdk`（`tiny-web`）：提供 `mountTinyProgram`、149 个默认浏览器宿主 handler、1 槽空白帧预热池、Transferable 零拷贝传输、能力清单与严格 CSP 静态同源线程（`threads.baseUrl`），已通过 Chromium/Firefox/WebKit `pnpm sdk:web:check`。 |
| iOS 宿主与 Tiny Explorer | :pill[可用]{tone="good"} | `tiny-ios` 根目录即 `TinyKit` Swift Package（`TinyProgram` / `TinyProgramView` / `RemoteProgramLoader`）+ Tiny Explorer：UniFFI HostCore、JSCore service（零拷贝 Skyline TypedArray FFI）、每页 WKWebView 预热池与同层输入、Flutter `SkylineRenderSurface`、WebView & Skyline Canvas 2D / WebGL 1.0、VisionKit 扫码热预览、冷启 Perfetto 录制、121 个原生 handler 与 3 会话 LRU 保活；JS 前端仅依赖 `@tiny-devkit/host-native`。 |
| Android 宿主与 Tiny Explorer | :pill[可用]{tone="good"} | `tiny-android` 提供 `:tinykit` Android Library 与 Compose Tiny Explorer：Google V8 11.0（JIT + 持久化 V8 Code Cache + 内嵌 Snapshot + C++ JNI）、统一 `libtiny_host_core_ffi.so`（UniFFI + Skyline C ABI）、`WebViewRenderPool` 预热池、Flutter Skyline Release AOT AAR、WebView & Skyline Canvas 2D / WebGL 1.0、CameraX+ZXing 扫码、Spring 物理转场、Perfetto 录制与 18.12 MB Release APK；JS 前端仅依赖 `@tiny-devkit/host-native`。 |
| 开发者工具 | :pill[Companion IDE 落地]{tone="good"} | `tiny-devtool` 提供 `@tiny-devkit/cli`（`tiny build` / `tiny dev --lan` 二维码 / 双向 WS HMR / Perfetto 接收 / 薄 CDP / `tiny open` & `tiny ide` 自动化）、Web 调试器，以及 macOS-first Electron Companion IDE（ADR-0039：启动器 + 多项目工作台、`@tiny-devkit/host-native` 混合 WebView Guest `<webview>` 与 `utilityProcess` 无头 Flutter Skyline + `JavaScriptCore` Worklet + `mmap` `"TSFM"` 60fps 渲染、内嵌真 Chromium DevTools 与 `WXML/AppData/Network/Storage/Trace/Sensor` 面板）。 |
| 内置组件 | :pill[较完整]{tone="good"} | 共享行为在 `@tiny-devkit/components-behaviors`；WebView 39 个标签在 `@tiny-devkit/components-web` 全部落地，WebView 与 Skyline 图标字体统一对齐 `style: v1` WeUI。video/audio/map/web-view 在浏览器侧仍是近似，editor/广告/直播/开放能力等约 20 个平台组件未支持。 |
| 微信 API | :pill[范围 79.4%]{tone="good"} | 按 `pnpm api:coverage`：微信全部 499 个 API 中 349 个在范围内，已实现 **277 个（79.4%）**，语义加权 **72.5%**（A 135 / B 113 / C 24 + 5 项宿主扩展）。网络 18/18、缓存 14/14、画布 5/5、文件 4/4、WXML 2/2、Worker 1/1 全部到位；`wechat-demo` 154 个独立调用仅缺 15 个范围内 API。 |
| 性能与基线 | :pill[真机已量化]{tone="good"} | iPhone 14 Pro Max（WebView 冷启 ~276 ms；Skyline 页打开 48–59 ms vs WebView 120–131 ms；`skyline.apply_ops_binary` 0.06 ms）与 Android OPPO R11s（V8 Code Cache HIT 77–79 ms、`eval 28 ms`；WebView 预热首帧 ~62–105 ms；Release APK 18.12 MB）已留档实测基线；CI 自动回归阈值门禁待补。 |
| 测试与对拍 | :pill[全面覆盖]{tone="good"} | **1,039 个单元测试**（918 JS/TS + 98 Rust + 17 Swift + 6 Kotlin）、**85 个浏览器步骤**、11 个 WebView fixtures + `parity-demo`（含双渲染器 WebGL 1.0）、微信 16 检查点 1:1 trace 对拍、button 44 组样式矩阵、iOS/Android 模拟器与真机验证与 Electron Hybrid（WebView ↔ Skyline）smoke。 |

## 现在最影响使用的问题 {#gaps kicker="主要缺口"}

按影响面排序，区分“范围外能力”与“当前需要继续补齐的缺口”：

::::cards
:::card{tag="移动端 API" tone="warn" title="iOS / Android 剩余原生 handler 仍在补齐"}
`@tiny-devkit/web-sdk` 已落地 149 个浏览器 handler；iOS 与 Android 均已落地 WebView / Skyline 双渲染器 Canvas 2D 与 WebGL 1.0，但 iOS 已实现 121 个原生 handler（还缺 50 个，集中在媒体选择、本地文件、音视频录制、扫码、Worker 等），Android 原生平台 API handler 覆盖度也需持续向 Web/iOS 对齐。
:::

:::card{tag="组件" tone="warn" title="平台近似组件与未支持组件"}
39 个 WebView 标签已注册；video/map/audio/web-view 在浏览器侧仍是近似实现，editor、广告、直播、开放能力等约 20 个组件未实现，已有组件的 open-type 真实平台能力与无障碍细节仍需完善。
:::

:::card{tag="API" tone="warn" title="72 个范围内剩余 API 与真实账号体系"}
范围内还余 72 个微信 API（主要集中在设备 22、界面 15、路由 14、媒体 10）；支付、开放接口、AI、广告、聊天工具及真实微信登录授权明确在当前宿主能力范围之外，需由接入方按业务通过 `api.handlers` 注入。
:::

:::card{tag="Skyline" tone="warn" title="桌面 GPU 离屏后端与跨端视觉回归 CI"}
iOS、Android 与 Electron 桌面端三端 Skyline 均已跑通；但 `tiny-devtool/embedder` 的 GPU/Metal 离屏纹理路径，以及 `parity-demo` 跨端截图 diff 自动化门禁仍在后续迭代中。
:::

:::card{tag="组件语义" tone="warn" title="chaining API 与其余 wx:// behavior"}
generics、definitionFilter、pureDataPattern、trait behaviors、componentPlaceholder 与 6 个 `wx://` behavior 已接入；chaining API 与其余内置 behavior 尚未实现。
:::

:::card{tag="动画" tone="warn" title="wx.createAnimation 多 step 时序"}
`this.animate` / `clearAnimate` 已走 Web Animations API，支持多 step 和 scroll-driven 时序；`wx.createAnimation` 的 `bindtransitionend` 与复杂多 step 回调仍有简化。
:::

:::card{tag="构建与宿主" tone="warn" title="磁盘级增量构建缓存与浏览器沙盒边界"}
开发态内存增量 HMR 已落地，但跨进程磁盘持久缓存尚未实现；Web 侧 service iframe 仍无 sandbox 属性，尚无细粒度能力协商与卸载钩子。
:::

:::card{tag="回归门禁" tone="warn" title="真机性能与视觉回归尚未接入自动 CI"}
iOS / Android 均已建立真机 Perfetto 与冷启基线，但自动化性能回归阈值、大列表长时内存监控与截图 diff 门禁仍待接入 CI。
:::
::::

## 接下来先做什么 {#roadmap kicker="下一步"}

在 9 仓库解耦、统一宿主组合层、双渲染器 WebGL 1.0 与 ADR-0037 全链路性能/DX 管线完成后，下一阶段的重点转向原生能力补齐与自动化门禁建设：

::::stack
:::card{tag="P0" title="补齐 iOS / Android 原生 API handler"}
逐批补齐 iOS 剩余 50 个原生平台 handler（媒体/文件/语音/Worker）及 Android 原生平台 handler 对齐。
:::

:::card{tag="P0" title="清零剩余 72 个范围内微信 API 与近似组件"}
按使用频次补齐范围内剩余微信 API（重点路由/界面/媒体/设备），并提升 video/map/audio/web-view 与表单/焦点语义的还原度。
:::

:::card{tag="P1" title="Skyline 深化：桌面 GPU 离屏后端与跨端截图对拍 CI"}
为 `tiny-devtool/embedder` 引入 GPU/Metal 离屏纹理合成路径，并把 `parity-demo` 在 WebView 与 iOS/Android/Desktop Skyline 间的像素/截图对比接入自动化回归。
:::

:::card{tag="P1" title="容器冷启再优化与宿主安全加固"}
基于真机 Perfetto 基线推进 Service JSContext 预热与复杂 Skyline 页布局优化；评估 Web iframe sandbox 与能力协商机制，明确 `close()` 卸载语义；为编译器补齐跨进程磁盘持久缓存。
:::

:::card{tag="P2" title="自动化性能回归门禁与长时稳定性"}
把已建立的冷启、首屏、`TSNO` 吞吐与长时内存基准接入持续回归流程，防止后续演进引入性能回退。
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
架构替换后直接删除旧实现，不保留回退开关或第二套路径（如 ADR-0035 无模板镜像、ADR-0036 二进制 `RenderOp` v1、ADR-0037 二进制 `TSNO` / `apply_ops_binary` / 双向 WS HMR 均已彻底删除旧路径）。
:::

:::card{title="所有宿主共用一个 manifest 与 glass-easel 入口"}
全部宿主只读 `@tiny-devkit/manifest`；下游只从 `@tiny-devkit/runtime/glass-easel` 导入 `glass-easel`，不再重复声明依赖。
:::

:::card{title="环境能力靠边界注入"}
API 表由宿主组装后传入 `ServiceThreadOptions.apiHost`，canvas 与资源只进 `ApiContext`，同步调用走 `__TINY_HOST_BRIDGE__.sendSync`，全局事件走 `GlobalEventHub`。
:::

:::card{title="验收必须跑真实应用"}
核心链路要用真实双线程、真实小程序编译产物、微信 1:1 对拍与四端宿主实测验收，不只靠 mock。
:::
::::

## 按依赖顺序继续看 {#next kicker="继续阅读"}

如果要改代码，建议先看边界，再看产物，最后看运行、协议与宿主。

::::cards{layout="three"}
:::card{tag="架构" title="先看整体边界" href="#/architecture" cta="架构总览"}
9 仓库拓扑、纯内核约束、ADR-0035 / 0036 / 0037 / 0038、启动流程和消息转发。
:::

:::card{tag="编译" title="再看产物" href="#/compiler" cta="编译流程"}
`@tiny-devkit/compiler` 如何将 WXML、WXSS、TS、分包与 Skyline `.fpcssb` 编译为 manifest 与增量 HMR 补丁。
:::

:::card{tag="运行时" title="然后看执行" href="#/runtime" cta="运行时内核"}
双线程权威树、二进制 `TSNO`、三层 HMR、组件语义、WXS、内置组件分层与样式隔离。
:::

:::card{tag="协议" title="协议是通信边界" href="#/protocol" cta="Bridge 协议"}
Bridge v1 消息格式、零拷贝二进制附件、`TraceContext`、tree 域与 Skyline C ABI 边界。
:::

:::card{tag="宿主" title="宿主负责接入环境" href="#/hosts" cta="宿主适配"}
Web、iOS、Android 与 Electron 桌面端四端宿主的注入、预热池与接入步骤。
:::

:::card{tag="测试" title="以实测数据为准" href="#/testing" cta="测试与验收"}
1,025 个跨语言单元测试、85 个浏览器步骤、微信 16 检查点对拍与 iOS/Android 真机性能基线。
:::
::::

:::callout{title="相关仓库"}
[tiny-devkit 组织](https://github.com/tiny-devkit) · [tiny 核心引擎](https://github.com/tiny-devkit/tiny) · [tiny-host 宿主组合层](https://github.com/tiny-devkit/tiny-host) · [workspace 元工作区](https://github.com/tiny-devkit/workspace) · [架构决策记录 (ADR)](https://github.com/tiny-devkit/tiny/tree/main/docs/adr)
:::
