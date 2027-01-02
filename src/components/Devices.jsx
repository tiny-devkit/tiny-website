import React, { useRef } from 'react'
import desktop from '../../assets/home/desktop.png'
import web from '../../assets/home/web.jpg'
import ios from '../../assets/home/ios.png'
import android from '../../assets/home/android.png'

function Device({ platform, title, src, width, height, alt }) {
  const preview = useRef(null)
  return (
    <>
      <button
        type="button"
        className={`device ${platform}`}
        aria-label={`放大查看 ${title} 截图`}
        aria-haspopup="dialog"
        onClick={() => preview.current.showModal()}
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
        <img src={src} alt={alt} />
      </dialog>
    </>
  )
}

export default function Devices() {
  return (
    <div className="devices" role="group" aria-label="Tiny 在四个平台上的实际运行截图">
      <Device platform="desktop" title="Desktop DevTools" src={desktop} width={2880} height={1840}
        alt="桌面开发者工具中的 ECharts 三列网格、WXML 组件树和选中节点的 WXSS 样式" />
      <Device platform="web" title="Web SDK" src={web} width={1500} height={1230}
        alt="浏览器通过 Tiny Web SDK 嵌入计数器小程序" />
      <Device platform="android" title="Android" src={android} width={1080} height={2400}
        alt="Android 模拟器中的 TinyHost 按钮示例" />
      <Device platform="ios" title="iOS" src={ios} width={1206} height={2622}
        alt="iOS 模拟器中的 TinyHost 组件示例首页" />
    </div>
  )
}
