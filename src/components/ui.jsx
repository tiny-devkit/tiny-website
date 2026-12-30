import React, { useEffect, useState } from 'react'

export function PageHero({ eyebrow, title, lede, stats = [], pills = [] }) {
  return (
    <section className="page-hero">
      <div className="shell">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {lede ? <p className="lede">{lede}</p> : null}
        {stats.length > 0 ? (
          <div className="stat-strip">
            {stats.map(([value, label]) => (
              <span key={label}>
                <strong>{value}</strong> {label}
              </span>
            ))}
          </div>
        ) : null}
        {pills.length > 0 ? (
          <div className="pill-row">
            {pills.map(([label, tone]) => (
              <Pill key={label} tone={tone}>
                {label}
              </Pill>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  )
}

export function PageNav({ items }) {
  return (
    <div className="shell">
      <nav className="page-nav" aria-label="本页目录">
        <span className="page-nav-label">本页目录</span>
        {items.map(([id, label]) => (
          <button
            key={id}
            type="button"
            data-target={id}
            aria-controls={id}
            onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          >
            {label}
          </button>
        ))}
      </nav>
    </div>
  )
}

export function Section({ id, kicker, title, intro, link, children }) {
  return (
    <section className="section" id={id}>
      <div className="shell">
        <div className="section-head">
          <div>
            {kicker ? <p className="kicker">{kicker}</p> : null}
            <h2>{title}</h2>
            {intro ? <p className="section-intro">{intro}</p> : null}
          </div>
          {link ? (
            <a className="section-link" href={link[1]}>
              {link[0]}
            </a>
          ) : null}
        </div>
        {children}
      </div>
    </section>
  )
}

export function Flow({ nodes }) {
  return (
    <div className="panel flow" aria-label="架构流程">
      {nodes.map((node, index) => (
        <React.Fragment key={node.title}>
          {index > 0 ? (
            <div className="flow-arrow" aria-hidden="true">
              →
            </div>
          ) : null}
          <div className={`flow-node${node.accent ? ' accent' : ''}`}>
            <span className="step">{node.step}</span>
            <strong>{node.title}</strong>
            <code>{node.detail}</code>
          </div>
        </React.Fragment>
      ))}
    </div>
  )
}

export function Sequence({ steps, label = '执行时序' }) {
  return (
    <ol className="sequence panel" aria-label={label}>
      {steps.map((step, index) => (
        <li className="sequence-step" key={step.title}>
          <span className="sequence-index" aria-hidden="true">
            {String(index + 1).padStart(2, '0')}
          </span>
          <div className="sequence-body">
            <div className="sequence-head">
              <strong>{step.title}</strong>
              {step.actor ? <span className="sequence-actor">{step.actor}</span> : null}
            </div>
            {step.detail ? <p>{step.detail}</p> : null}
            {step.code ? <code className="sequence-code">{step.code}</code> : null}
          </div>
        </li>
      ))}
    </ol>
  )
}

export function Cards({ children, className = '' }) {
  return <div className={`cards ${className}`.trim()}>{children}</div>
}

export function Card({ tag, tone, title, href, cta, children }) {
  const inner = (
    <>
      {tag ? <span className={`tag${tone ? ` ${tone}` : ''}`}>{tag}</span> : null}
      {title ? <h3>{title}</h3> : null}
      <div className="card-body">{children}</div>
      {href ? (
        <span className="card-cta">
          {cta || '查看详情'} <span aria-hidden="true">→</span>
        </span>
      ) : null}
    </>
  )
  if (href) {
    return (
      <a className="card card-link" href={href}>
        {inner}
      </a>
    )
  }
  return <article className="card">{inner}</article>
}

export function Tabs({ items }) {
  const [active, setActive] = useState(0)
  const current = items[active] ?? items[0]

  return (
    <div className="tabs-panel">
      <div className="tabs-header" role="tablist" aria-label="接入方式切换">
        {items.map((item, index) => (
          <button
            key={item.label}
            type="button"
            role="tab"
            aria-selected={index === active}
            className={`tab-trigger${index === active ? ' active' : ''}`}
            onClick={() => setActive(index)}
          >
            <span>{item.label}</span>
            {item.badge ? <span className="tab-badge">{item.badge}</span> : null}
          </button>
        ))}
      </div>
      <div className="tabs-content" role="tabpanel">
        {current?.content}
      </div>
    </div>
  )
}

export function Showcase({ badge, title, cta, href, children }) {
  return (
    <div className="showcase">
      <div className="showcase-head">
        <div className="showcase-title-group">
          {badge ? (
            <span className="showcase-badge">
              <span className="showcase-dot" aria-hidden="true" />
              {badge}
            </span>
          ) : null}
          {title ? <h3>{title}</h3> : null}
        </div>
        {href && cta ? (
          <a className="button primary" href={href}>
            {cta}
          </a>
        ) : null}
      </div>
      <div className="showcase-body">{children}</div>
    </div>
  )
}

export function EmbedFrame({ src, title, label, badge, open }) {
  const [mounted, setMounted] = useState(false)
  const [resolvedSrc, setResolvedSrc] = useState(src)
  const [activeApp, setActiveApp] = useState('')
  const [resetHref, setResetHref] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const app = params.get('app')?.trim() || ''
    const pagePath = params.get('path')?.trim() || ''
    if (app || pagePath) {
      const nextParams = new URLSearchParams()
      if (app) nextParams.set('app', app)
      if (pagePath) nextParams.set('path', pagePath)
      const separator = src.includes('?') ? '&' : '?'
      setResolvedSrc(`${src}${separator}${nextParams.toString()}`)
      setActiveApp(app)
      setResetHref(window.location.pathname)
    } else {
      setResolvedSrc(src)
      setActiveApp('')
      setResetHref('')
    }
    setMounted(true)
  }, [src])

  const frame = (
    <div className="devtool-frame">
      {mounted ? (
        <iframe src={resolvedSrc} title={title} allow="fullscreen" />
      ) : (
        <div className="devtool-placeholder" aria-busy="true">
          正在加载 Tiny 在线调试器…
        </div>
      )}
    </div>
  )

  if (!label) return frame

  return (
    <>
      <div className="devtool-bar">
        <div className="devtool-bar-copy">
          <span className="devtool-dot" aria-hidden="true" />
          <strong>{label}</strong>
          {badge ? <code>{badge}</code> : null}
          {activeApp ? <code className="devtool-active-app">当前直达：{activeApp}</code> : null}
        </div>
        <div className="devtool-bar-actions">
          {activeApp && resetHref ? (
            <a className="button ghost" href={resetHref}>
              查看全部应用
            </a>
          ) : null}
          {open ? (
            <a className="button ghost" href={resolvedSrc} target="_blank" rel="noreferrer">
              {open}
            </a>
          ) : null}
        </div>
      </div>
      {frame}
    </>
  )
}

export function Callout({ title, tone = '', children }) {
  return (
    <div className={`callout${tone ? ` ${tone}` : ''}`}>
      <div>
        <strong>{title}</strong>
        {children}
      </div>
    </div>
  )
}

export function Table({ head, rows }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {head.map((cell) => (
              <th key={String(cell)}>{cell}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, cellIndex) => (
                <td key={cellIndex}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function CodeBlock({ children }) {
  const [copied, setCopied] = useState('')
  const text = String(children).trim()

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied('已复制')
      setTimeout(() => setCopied(''), 1400)
    } catch {
      setCopied('复制失败')
    }
  }

  return (
    <pre>
      <code>{children}</code>
      <button className="copy-code" type="button" onClick={copy}>
        {copied || '复制'}
      </button>
    </pre>
  )
}

export function Pill({ tone, children }) {
  return <span className={`pill${tone ? ` ${tone}` : ''}`}>{children}</span>
}
