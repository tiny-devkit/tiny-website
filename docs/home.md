---
layout: 'home'
title: '把小程序无缝嵌入'
highlight: '你的 Web、iOS 与 Android 应用'
eyebrow: '开源跨端小程序引擎 · MIT'
lede: >-
  直接运行标准微信小程序源码（及 Taro 3、weapp-vite 产物），无需重写业务。一套宿主无关的纯内核，原生支持 WebView 与 Flutter Skyline 双渲染、二进制零拷贝通信与三层组件 HMR，提供开箱即用的 Web SDK、iOS / Android `TinyKit` 与全套开发者工具。
actions:
  - ['立即在线体验 ▶', '#/debugger', 'primary']
  - ['深入技术拆解', '#/architecture', 'ghost']
  - ['GitHub 组织 ↗', 'https://github.com/tiny-devkit', 'ghost']
stats:
  - ['Web · iOS · Android', '一套纯内核，四端宿主无缝嵌入']
  - ['WebView + Skyline', '轻量渲染与 Flutter 原生级管线并存']
  - ['79.4%', '范围内微信 API 覆盖（277 项实测可用）']
  - ['1,025', '跨语言单元测试与真实微信 1:1 对拍']
description: 'Tiny 是开源、宿主无关的跨端小程序引擎：把标准微信小程序无缝嵌入你的 Web、iOS 与 Android 应用，支持 WebView 与 Flutter Skyline 双渲染、二进制 TSNO 与组件 HMR，并提供在线调试器与完整技术拆解。'
name: '首页'
pageTitle: 'Tiny 小程序引擎 · 把小程序无缝嵌入你的 Web、iOS 与 Android 应用'
order: 1
---

## 一套业务代码，装进任意自有应用 {kicker="为什么选择 Tiny"}

无需自研一套封闭的动态化方案，也不用重写已有的小程序资产。Tiny 把标准小程序运行时封装成可嵌入的工程底座，让你的业务直接在 Web、iOS 与桌面端跑起来。

::::cards
:::card{tag="零迁移成本" title="直接复用现有小程序生态"}
原生编译并执行标准 WXML / WXSS / WXS / TS 与分包结构，同时通过 Taro 3、weapp-vite、Vant Weapp 与 WeUI 真实项目验证。你已有的微信小程序无需改造即可接入。
:::

:::card{tag="开箱嵌入" tone="violet" title="像挂载组件一样嵌入 Web、iOS 与 Android"}
Web 端通过 `@tiny-devkit/web-sdk` 几行代码挂载（支持严格 CSP 与预热池）；iOS 提供 `TinyKit` Swift Package；Android 提供基于 V8 11.0 与 Compose 的 `:tinykit` Library；核心内核零平台全局依赖。
:::

:::card{tag="双渲染管线" title="WebView 轻量化与 Skyline 原生级兼得"}
常规页面使用 WebView 无模板渲染镜像快速落地；对交互流畅度要求更高的页面，可在同一套引擎下通过二进制 `TSNO` 零拷贝切至 Rust + Flutter Skyline 持久渲染树（真机页面打开提速 2.2–2.6 倍）。
:::

:::card{tag="研发工具链" tone="violet" title="增量 HMR、真机扫码、Perfetto 与 CDP"}
`tiny dev --lan` 支持三层保态组件 HMR、iOS/Android Tiny Explorer 扫码热预览、全链路 Perfetto 火焰图录制与标准 CDP 调试，搭配浏览器在线调试器与 Electron 桌面混合工具。
:::
::::

## 几行代码，接入你的应用 {kicker="快速嵌入"}

无论是把小程序嵌进现有 Web 门户、原生 iOS App，还是本地开发与从源码参与贡献，都按清晰边界提供对应入口。

:::::tabs
::::tab{label="Web 嵌入" badge="Web SDK"}
先用 `@tiny-devkit/cli` 将标准小程序编译为静态产物，再在任意 Web 页面中调用 `mountTinyProgram` 挂载。支持默认 blob 线程与严格 CSP 静态同源线程模式。

```bash
# 1. 编译现有小程序项目
tiny build ./my-miniprogram --out public/miniprogram
```

```ts
// 2. 在 Web 页面中挂载小程序
import { mountTinyProgram } from '@tiny-devkit/web-sdk'

const program = await mountTinyProgram({
  container: document.getElementById('app')!,
  source: '/miniprogram',
  // 严格 CSP 站点可切换为同源静态线程文档
  // threads: { baseUrl: '/tiny-threads' },
})

await program.navigateTo('/pages/detail/detail?id=1')
```

需要自定义企业登录、支付或内部能力？通过 `api.handlers` / `api.syncHandlers` 按需注入宿主实现即可，[查看 Web 宿主与能力注入 →](#/hosts)。
::::

::::tab{label="iOS 原生嵌入" badge="SwiftUI"}
`tiny-ios` 根目录即独立可复用的 `TinyKit` Swift Package：内置 JavaScriptCore 逻辑层、每页 WKWebView / Flutter Skyline 渲染面、原生同层输入与默认导航胶囊。

```swift
import SwiftUI
import TinyKit

struct MiniProgramSheet: View {
  @StateObject private var program: TinyProgram
  let onClose: () -> Void

  init(app: AppInfo, appRoot: URL, onClose: @escaping () -> Void) {
    _program = StateObject(
      wrappedValue: TinyProgram(app: app, appRoot: appRoot)
    )
    self.onClose = onClose
  }

  var body: some View {
    TinyProgramView(program: program, onClose: onClose)
  }
}
```

支持最近 3 个小程序会话 LRU 保活、UserDefaults 存储同步与原生安全区/胶囊几何注入，[查看 iOS 宿主架构 →](#/hosts)。
::::

::::tab{label="Android 原生嵌入" badge="Compose · V8"}
`tiny-android` 提供独立的 `:tinykit` Android Library：内置 Google V8 11.0（JIT + Code Cache）、单槽 WebView 预热池、Flutter Skyline Release AOT AAR、统一原生库 `libtiny_host_core_ffi.so` 与 Spring 物理转场。

```kotlin
import androidx.compose.runtime.Composable
import com.tinydevkit.tinykit.TinyProgram
import com.tinydevkit.tinykit.ui.TinyProgramView

@Composable
fun MiniProgramHost(program: TinyProgram, onClose: () -> Unit) {
  TinyProgramView(
    program = program,
    onClose = onClose,
  )
}
```

支持 CameraX + ZXing 扫码连接 `tiny dev --lan`、热更新、冷启 Perfetto 录制与最近 3 个小程序 LRU 保活，Release APK 体积约 18.12 MB，[查看 Android 宿主与真机基准 →](#/hosts)。
::::

::::tab{label="开发调试与源码" badge="CLI · Workspace"}
本地开发直接用 `tiny dev --lan` 启动单项目增量 WS HMR、标准 CDP 调试与局域网二维码预览；如需从源码联调全部 9 个仓库，通过 [`tiny-devkit/workspace`](https://github.com/tiny-devkit/workspace) 一键拉取构建（需 Node.js 24+、pnpm 12+ 与 Rust WASM 工具链）：

```bash
# 本地单项目热更新 + 局域网真机扫码（iOS / Android Tiny Explorer）
tiny dev ./my-miniprogram --lan

# 或从源码一键克隆并验证全部仓库
git clone git@github.com:tiny-devkit/workspace.git tiny-devkit
cd tiny-devkit && pnpm bootstrap && pnpm build:all
pnpm --dir tiny check:all && pnpm test:core && pnpm --dir tiny host-core:test
```
::::
:::::

## 不用安装环境，直接在浏览器里体验真实运行 {kicker="在线体验"}

站点内嵌的不是静态动画，而是完整运行的 Tiny 双线程引擎与真实编译产物。点击任意示例即可直达对应小程序，实时操作页面并查看 Console、Lifecycle 与 Elements。

::::::showcase{badge="Live Runtime · 11 个内置真实编译示例" title="点击示例，立即在浏览器里启动真实小程序" cta="打开完整在线调试器 →" href="#/debugger"}
所有示例均由 `@tiny-devkit/compiler` 在站点构建期从真实小程序源码编译产出，运行在同源双线程沙箱中：

:::::cards{layout="three"}
:::card{tag="125 页 · 官方组件" title="微信官方组件与能力演示" href="#/debugger?app=wechat-demo" cta="立即运行"}
完整编译运行 125 页官方演示小程序，直观检验视图容器、基础组件、表单交互与多页路由切换。
:::

:::card{tag="22 页 · Canvas 2D" tone="violet" title="ECharts 数据可视化" href="#/debugger?app=echarts" cta="立即运行"}
基于小程序 Canvas 2D 适配器运行 ECharts 柱状图、折线图、饼图等 22 个真实图表页面。
:::

:::card{tag="13 页 · 第三方组件库" title="Vant Weapp 组件库" href="#/debugger?app=vant" cta="立即运行"}
直接跑通主流第三方小程序 UI 组件库，验证复杂自定义组件、externalClasses 与插槽投影。
:::

:::card{tag="跨端框架" tone="violet" title="Taro 3 预构建产物" href="#/debugger?app=taro3-todo" cta="立即运行"}
无源码改造直跑 Taro 3 预构建产物，验证 webpackJsonp、外部 WXS 模块与递归模板渲染。
:::

:::card{tag="54 页 · 视觉规范" title="WeUI for 小程序" href="#/debugger?app=weui" cta="立即运行"}
54 个页面覆盖标准列表、表单、弹窗与反馈组件，检验 WXSS 作用域隔离与 rpx 响应式布局。
:::

:::card{tag="14 页 · 200+ 用例" tone="violet" title="API 能力交互画廊" href="#/debugger?app=api-probe" cta="立即运行"}
覆盖网络、缓存、路由、界面、动画、画布与 WXML 查询等 200+ 可点击实测用例。
:::
:::::
::::::

## 适合哪些业务与团队？ {kicker="适用场景"}

无论你是想在现有产品里引入小程序动态生态，还是构建自主可控的跨端运行底座，Tiny 都能按层裁剪接入。

::::cards{layout="three"}
:::card{tag="原生容器" title="App 内嵌动态业务与超级 App"}
通过 iOS / Android `TinyKit` 将业务模块以标准小程序形式下发到原生 App，内置原生导航、胶囊、tabBar 与多会话保活，同时把账号、支付、风控等自有能力通过宿主 API 注入。
:::

:::card{tag="多端复用" tone="violet" title="Web 门户、SaaS 与活动页嵌入"}
已有的微信小程序无需再开发一套 H5 版本：用 `@tiny-devkit/web-sdk` 直接嵌入桌面 Web 工作台、微前端子应用或营销落地页，并原生支持严格 CSP 安全策略与帧预热池。
:::

:::card{tag="自主可控" title="私有化小程序引擎与工具链底座"}
MIT 协议开源，9 个仓库职责解耦、核心引擎零宿主依赖、`tiny-host` 提供统一宿主组合标准。你可以按业务替换渲染器、扩展自定义 API，或直接基于 `tiny-devtool` 与 Tiny Explorer 搭建内部研发平台。
:::
::::

## 靠真实小程序与自动化对拍验证，而非纸面兼容 {kicker="工程背书与透明边界"}

开源基础设施最重要的是可验证与诚实。Tiny 用真实生态项目、逐字行为对拍与静态架构守卫守住质量底线，同时公开当前的能力边界。

::::::split
:::::cards
:::card{tag="1:1 对拍" title="真实微信行为逐字校验"}
`wechat-parity` 16 个核心检查点与真实微信 glass-easel 逐字对拍，另含 button 44 组样式矩阵与 `parity-demo` 双渲染基准。
:::

:::card{tag="生态实测" tone="violet" title="主流框架与组件库跑通"}
除基础功能页外，持续验收 Taro 3、weapp-vite / Wevu、Vant Weapp、WeUI 与 ECharts 真实业务产物。
:::

:::card{tag="API 覆盖" title="277 / 349 范围内 API 可用"}
网络、缓存、画布、文件、WXML 查询与 Worker 全量到位；`api-probe` 14 页 200+ 用例覆盖 Web 与 iOS 双端。
:::

:::card{tag="纯核守卫" tone="violet" title="四重静态架构门禁"}
`pnpm check:all` 强制校验核心仓零宿主依赖、无跨包路径逃逸、单向分层与 Skyline 6 层 DAG 边界。
:::
:::::

:::::stack
::::card{tag="当前进度" title="四端宿主、双渲染 WebGL 1.0 与统一宿主组合层已全面落地"}
WebView 渲染镜像与 Rust + Flutter Skyline 管线均已跑通 Web、iOS、Android 与 Electron 桌面端，iOS/Android 双渲染器 Canvas 2D 与 WebGL 1.0 已全部落地；`tiny-host` 统一收口宿主组合层，二进制 `TSNO` 零拷贝、增量组件 HMR 与 iOS/Android 真机 Perfetto 基线均已实测验证。

:::pill-row
:pill[9 仓库解耦]{tone="good"} :pill[Web · iOS · Android]{tone="good"} :pill[双渲染 WebGL 1.0]{tone="good"} :pill[二进制 TSNO + HMR]{tone="good"} :pill[API 覆盖 79.4%]{tone="good"} :pill[CI 性能门禁待补]{tone="warn"}
:::
::::

::::card{tag="透明边界" tone="warn" title="看清目前还不包含什么"}
开放接口、支付与真实微信账号体系明确留给业务宿主按需注入；iOS/Android 剩余原生平台 handler、桌面端 GPU 离屏后端，以及 CI 跨端截图与性能自动回归门禁仍在推进中。

[查看完整成熟度与路线图 →](#/status)
::::
:::::
::::::

## 想看清底层原理？从这里进入技术拆解 {kicker="技术拆解 · Under the Hood"}

除了开箱即用的业务嵌入能力，Tiny 也完整公开从编译器、双线程内核、Bridge 协议到多端宿主的每一层工程实现。一次编译到运行的完整链路如下：

:::flow
| step | title | detail | accent |
| --- | --- | --- | --- |
| 01 · 源码 | 小程序源码 | app.json · WXML · WXSS · JS/TS · WXS | yes |
| 02 · 编译 | @tiny-devkit/compiler | ProcGen · 作用域 CSS · .fpcssb · service bundle | |
| 03 · 产物 | manifest.json | @tiny-devkit/manifest · schemaVersion 2 | |
| 04 · 装配 | 宿主组合与多端宿主 | tiny-host（host-kit / host-native）· tiny-web · tiny-ios · tiny-android | yes |
| 05 · 运行 | service + render | 权威逻辑树 · TSNO 二进制 · WebView / Skyline | |
| 06 · 调试 | DevTools & Explorer | Web & Desktop · 真机扫码 · Perfetto · CDP | |
:::

按层次深入阅读 6 篇源码级技术拆解：

::::cards{layout="three"}
:::card{tag="01 · 架构" title="系统分层与仓库边界" href="#/architecture" cta="阅读架构总览"}
9 个生态仓库职责、零宿主依赖纯核边界、渲染器/组件解耦、`tiny-host` 组合层与 Flutter Skyline 架构。
:::

:::card{tag="02 · 编译器" tone="violet" title="从源码到 manifest" href="#/compiler" cta="阅读编译流程"}
入口发现、WXML 到 ProcGen、WXSS 作用域与 Skyline `.fpcssb`、分包拆分与增量 HMR 依赖图。
:::

:::card{tag="03 · 运行时" title="双线程如何协作" href="#/runtime" cta="阅读运行时内核"}
页面栈、`setData`、组件语义、service 权威树、二进制 `TSNO`、三层 HMR 与双侧 WXS 运行时。
:::

:::card{tag="04 · 协议" tone="violet" title="跨线程消息怎么走" href="#/protocol" cta="阅读 Bridge 协议"}
Bridge v1 信封格式、零拷贝二进制附件、`TraceContext`、批处理、JSON 安全规则与完整消息目录。
:::

:::card{tag="05 · 宿主" title="如何接入运行环境" href="#/hosts" cta="阅读宿主适配"}
Rust HostCore、Web SDK、iOS & Android `TinyKit`、Electron 桌面宿主、预热池与新宿主接入清单。
:::

:::card{tag="06 · 测试" tone="violet" title="靠真实小程序验收" href="#/testing" cta="阅读测试体系"}
分仓 CI 门禁、1,025 个跨语言单测、85 个浏览器步骤、微信 1:1 对拍与 iOS/Android 真机性能基线。
:::
::::
