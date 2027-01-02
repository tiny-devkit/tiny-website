---
layout: 'home'
title: '让小程序运行在'
highlight: '你的应用里。'
eyebrow: '开源小程序引擎 · MIT'
lede: '用 Tiny 把已有的微信小程序嵌入 Web、iOS 和 Android 应用，复用同一套页面和业务逻辑。'
actions:
  - ['快速开始 →', '#start', 'primary']
  - ['在线体验', '#playground', 'ghost']
description: 'Tiny 是开源跨端小程序引擎。在线运行真实小程序，了解如何通过 Web SDK 和 TinyKit 将小程序嵌入 Web、iOS 和 Android 应用。'
name: '首页'
pageTitle: 'Tiny · 让小程序运行在你的应用里'
order: 1
---

## 在浏览器里试一试 {#playground kicker="Playground"}

选择一个示例，直接操作模拟器里的小程序。切换示例会重新启动预览。

:::playground
:::

## 从小程序源码到应用上线 {#product kicker="Tiny Engine"}

::::cards{layout="features"}
:::card{title="复用已有的小程序" href="#/compiler" cta="查看编译流程"}
保留 WXML、WXSS 和 WXS，也可以从 Taro 3 或 weapp-vite 构建的微信小程序产物开始。
:::
:::card{title="接入自己的业务服务" href="#/hosts#injections" cta="了解宿主接入"}
通过宿主提供登录、支付和内部接口，让小程序使用你应用里的账号和服务。
:::
:::card{title="按页面选择渲染方式" href="#/runtime" cta="了解运行时"}
使用 WebView 渲染常规页面。在支持 Skyline 的宿主中，也可以用 Flutter 绘制页面。
:::
:::card{title="从本地调试到真机预览" href="#/debugger" cta="打开开发者工具"}
用 Tiny CLI 启动热更新，扫码在真机上预览。通过调试器查看组件树、日志和页面生命周期。
:::
::::

## 把第一个小程序嵌入应用 {#start kicker="Quick Start"}

先在 [Tiny 工作区](https://github.com/tiny-devkit/workspace) 配置开发环境。用 Tiny CLI 编译小程序，再选择目标平台，挂载编译后的产物。

```bash
tiny build ./my-miniprogram \
  --out public/miniprogram
```

:::::tabs
::::tab{label="Web" badge="TypeScript"}
将 public 目录作为站点根目录，在页面中准备一个 id 为 app 的容器。

```ts
import { mountTinyProgram } from '@tiny-devkit/web-sdk'

await mountTinyProgram({
  container: document.getElementById('app')!,
  source: '/miniprogram',
})
```

[查看 Web SDK 接入说明 →](https://github.com/tiny-devkit/tiny-web)
::::
::::tab{label="iOS" badge="SwiftUI"}
添加 TinyKit Swift Package，将编译产物打包进应用。用应用信息和产物目录初始化页面。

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

[查看 iOS TinyKit 接入说明 →](https://github.com/tiny-devkit/tiny-ios)
::::
::::tab{label="Android" badge="Compose"}
引入 tinykit 模块，将加载好编译产物的 TinyProgram 实例传给 Compose 页面。

```kotlin
import androidx.compose.runtime.Composable
import com.tinydevkit.tinykit.TinyProgram
import com.tinydevkit.tinykit.ui.TinyProgramView

@Composable
fun MiniProgramHost(program: TinyProgram, onClose: () -> Unit) {
  TinyProgramView(program = program, onClose = onClose)
}
```

[查看 Android TinyKit 接入说明 →](https://github.com/tiny-devkit/tiny-android)
::::
:::::

## 确认项目兼容性 {#support kicker="Compatibility"}

Tiny 使用真实小程序与微信对照测试。接入前，先核对项目用到的 API、组件和目标平台支持情况。

:::actions
:button[查看兼容性]{href="#/status" variant="primary"} :button[测试方法]{href="#/testing"} :button[GitHub ↗]{href="https://github.com/tiny-devkit"}
:::
