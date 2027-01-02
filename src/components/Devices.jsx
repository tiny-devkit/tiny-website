import React, { useRef, useState } from 'react'
import desktop from '../../assets/home/desktop.webp'
import desktopLarge from '../../assets/home/desktop-large.webp'
import web from '../../assets/home/web.webp'
import webLarge from '../../assets/home/web-large.webp'
import ios from '../../assets/home/ios.webp'
import iosLarge from '../../assets/home/ios-large.webp'
import android from '../../assets/home/android.webp'
import androidLarge from '../../assets/home/android-large.webp'

function Device({ platform, title, src, large, width, height, alt }) {
  const preview = useRef(null)
  const [requested, setRequested] = useState(false)
  return (
    <>
      <button
        type="button"
        className={`device ${platform}`}
        aria-label={`放大查看 ${title} 截图`}
        aria-haspopup="dialog"
        onClick={() => {
          setRequested(true)
          preview.current.showModal()
        }}
      >
        <span>{title}</span>
        <img src={src} width={width} height={height} alt={alt} />
      </button>
      <dialog
        className="device-preview"
        aria-label={title}
        ref={preview}
        onClick={(event) => {
          if (event.target === preview.current) preview.current.close()
        }}
      >
        <form method="dialog">
          <strong>{title}</strong>
          <button type="submit" aria-label="关闭截图">×</button>
        </form>
        <img src={requested ? large : src} alt={alt} />
      </dialog>
    </>
  )
}

export default function Devices() {
  return (
    <div className="devices" role="group" aria-label="Tiny 在四个平台上的实际运行截图">
      <Device platform="desktop" title="Desktop DevTools" src={desktop} large={desktopLarge} width={1080} height={690}
        alt="桌面开发者工具中的 ECharts 三列网格、WXML 组件树和选中节点的 WXSS 样式" />
      <Device platform="web" title="Web SDK" src={web} large={webLarge} width={650} height={533}
        alt="浏览器通过 Tiny Web SDK 嵌入计数器小程序" />
      <Device platform="android" title="Android" src={android} large={androidLarge} width={360} height={800}
        alt="Android 模拟器中的 TinyHost 图片缩放示例" />
      <Device platform="ios" title="iOS" src={ios} large={iosLarge} width={402} height={874}
        alt="iOS 模拟器中的 TinyHost Canvas 绘图示例" />
    </div>
  )
}
