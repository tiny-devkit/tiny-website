import React, { useEffect, useRef, useState } from 'react'
import { resolveContentHref, routeHref, siteBase } from '../content/site'
import Devices from './Devices'

export function LandingHero({ meta }) {
  return (
    <section className="landing-hero">
      <div className="shell">
        <div>
          <p className="engine-label">{meta.eyebrow}</p>
          <h1>{meta.title}<br /><span>{meta.highlight}</span></h1>
          <p className="pitch">{meta.lede}</p>
          <div className="hero-actions">
            {meta.actions.map(([label, href, variant]) => (
              <a key={href} className={`button ${variant}`} href={resolveContentHref(href)}>
                {href === '#playground' && <svg width="15" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2L14 8L3 14Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" fill="none"/></svg>}
                {label}
              </a>
            ))}
          </div>
        </div>
        <Devices />
      </div>
    </section>
  )
}

const examples = [
  ['echarts', 'ECharts'],
  ['vant', 'Vant Weapp'],
  ['wechat-demo', '微信组件'],
  ['taro3-todo', 'Taro 待办'],
].filter(([id]) => __TINY_EXAMPLE_IDS__.includes(id))

// The same-origin debugger has a fixed-width sidebar. Keep its simulator
// accessible on phones without shrinking the entire desktop interface.
function fitPreview(event) {
  const doc = event.currentTarget.contentDocument
  const style = doc.createElement('style')
  style.textContent = '@media (max-width: 790px) { .tiny-devtool .td-side { display: none } }'
  doc.head.appendChild(style)
}

export function Playground() {
  if (!examples.length) {
    return <a className="button" href="https://github.com/tiny-devkit/tiny-devtool">当前站点未打包演示，查看本地调试指南 ↗</a>
  }
  return <Simulator />
}

function Simulator() {
  const [active, setActive] = useState(examples[0])
  const [visible, setVisible] = useState(false)
  const stage = useRef(null)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true)
        observer.disconnect()
      }
    })
    observer.observe(stage.current)
    return () => observer.disconnect()
  }, [])
  const [id, label] = active
  return (
    <div className="playground">
      <div className="sample-picker">
        {examples.map((example) => (
          <button key={example[0]} type="button" aria-pressed={example === active}
            onClick={() => setActive(example)}>{example[1]}</button>
        ))}
        <a href={routeHref('debugger?app=' + id)}>打开完整调试器 ↗</a>
      </div>
      <div className="sample-stage" ref={stage}>
        {visible && <iframe key={id} title={label + ' 小程序预览'} onLoad={fitPreview}
          src={`${siteBase}devtool/index.html?app=${id}&single=1&desktop=1`} />}
      </div>
    </div>
  )
}

function Diagram({ kind }) {
  return (
    <div className="diagram" aria-hidden="true">
      {kind === 'compiler' && <><b>WXML</b><b>WXSS</b><b>WXS</b><i>→</i><strong>Tiny</strong></>}
      {kind === 'hosts' && <><strong>App</strong><i>⟷</i><b>API</b><i>⟷</i><strong>Tiny</strong></>}
      {kind === 'runtime' && <><b>WebView</b><i>／</i><b>Skyline</b></>}
      {kind === 'debugger' && <div className="terminal"><span>● ● ●</span> $ tiny dev --lan</div>}
    </div>
  )
}

export function FeatureGrid({ children }) {
  return (
    <div className="feature-grid">
      {React.Children.map(children, (card) => (
        <div>
          <Diagram kind={card.props.href.slice(siteBase.length).split('/')[0]} />
          {card}
        </div>
      ))}
    </div>
  )
}
