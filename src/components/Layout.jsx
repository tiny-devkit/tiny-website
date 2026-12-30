import React, { useEffect, useRef, useState } from 'react'
import { pages, pageHref } from '../content/pages'

// Navigation is derived from the Markdown frontmatter (`name` + `order`), so
// adding a page never means editing this file.
const homePage = pages.find((page) => page.route === '') ?? pages[0]
const debuggerPage = pages.find((page) => page.route === 'debugger')
const statusPage = pages.find((page) => page.route === 'status')
const techPages = pages.filter(
  (page) => page.route && page.route !== 'debugger' && page.route !== 'status',
)
const docSequence = [...techPages, ...(statusPage ? [statusPage] : [])]

function ThemeIcon({ theme }) {
  if (theme === 'dark') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2" />
        <path d="M12 20v2" />
        <path d="m4.93 4.93 1.41 1.41" />
        <path d="m17.66 17.66 1.41 1.41" />
        <path d="M2 12h2" />
        <path d="M20 12h2" />
        <path d="m6.34 17.66-1.41 1.41" />
        <path d="m19.07 4.93-1.41 1.41" />
      </svg>
    )
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  )
}

export default function Layout({ route, children }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [techOpen, setTechOpen] = useState(false)
  const [theme, setTheme] = useState('light')
  const dropdownRef = useRef(null)

  const isTechRoute = techPages.some((page) => page.route === route)
  const docIndex = docSequence.findIndex((page) => page.route === route)
  const prevDoc = docIndex > 0 ? docSequence[docIndex - 1] : null
  const nextDoc = docIndex >= 0 && docIndex < docSequence.length - 1 ? docSequence[docIndex + 1] : null

  useEffect(() => {
    setMobileOpen(false)
    setTechOpen(false)
  }, [route])

  useEffect(() => {
    const current = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
    setTheme(current)
  }, [])

  useEffect(() => {
    if (!techOpen) return undefined
    const onPointerDown = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setTechOpen(false)
      }
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setTechOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [techOpen])

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem('tiny-theme', next)
    } catch {
      // Ignore storage access restrictions.
    }
  }

  return (
    <>
      <a
        className="skip-link"
        href="#main"
        onClick={(event) => {
          event.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        跳到正文
      </a>

      <header className="site-header">
        <div className="shell header-inner">
          <a className="brand" href={pageHref(homePage)}>
            <img
              className="brand-mark"
              src={`${import.meta.env.BASE_URL}favicon.svg`}
              alt=""
              width="38"
              height="38"
            />
            <span className="brand-copy">
              <strong>Tiny</strong>
              <small>Mini-Program Engine</small>
            </span>
          </a>

          <div className="header-right">
            <nav className={`site-nav${mobileOpen ? ' open' : ''}`} aria-label="主导航">
              <a href={pageHref(homePage)} aria-current={route === '' ? 'page' : undefined}>
                {homePage.meta.name}
              </a>

              {debuggerPage ? (
                <a
                  href={pageHref(debuggerPage)}
                  aria-current={route === debuggerPage.route ? 'page' : undefined}
                >
                  {debuggerPage.meta.name}
                </a>
              ) : null}

              <div className={`nav-dropdown${techOpen ? ' open' : ''}`} ref={dropdownRef}>
                <button
                  type="button"
                  className={`nav-dropdown-trigger${isTechRoute ? ' active' : ''}`}
                  aria-expanded={techOpen}
                  aria-haspopup="true"
                  onClick={() => setTechOpen((value) => !value)}
                >
                  <span>技术拆解</span>
                  <svg className="nav-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
                <div className="nav-dropdown-menu" role="menu">
                  <div className="nav-dropdown-label">引擎内部技术拆解</div>
                  {techPages.map((page, index) => (
                    <a
                      key={page.route}
                      href={pageHref(page)}
                      role="menuitem"
                      aria-current={route === page.route ? 'page' : undefined}
                      onClick={() => setTechOpen(false)}
                    >
                      <span className="nav-dropdown-index">{String(index + 1).padStart(2, '0')}</span>
                      <span className="nav-dropdown-copy">
                        <strong>{page.meta.name}</strong>
                        <small>{page.meta.eyebrow}</small>
                      </span>
                    </a>
                  ))}
                </div>
              </div>

              {statusPage ? (
                <a
                  href={pageHref(statusPage)}
                  aria-current={route === statusPage.route ? 'page' : undefined}
                >
                  {statusPage.meta.name}
                </a>
              ) : null}

              <a className="nav-github" href="https://github.com/tiny-devkit" target="_blank" rel="noreferrer">
                GitHub ↗
              </a>
            </nav>

            <button
              className="theme-toggle"
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? '切换到浅色模式' : '切换到深色模式'}
              title={theme === 'dark' ? '切换到浅色模式' : '切换到深色模式'}
            >
              <ThemeIcon theme={theme} />
            </button>

            <button
              className="nav-toggle"
              type="button"
              aria-label={mobileOpen ? '关闭导航' : '打开导航'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((value) => !value)}
            >
              {mobileOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1}>
        {children}

        {prevDoc || nextDoc ? (
          <nav className="doc-pager" aria-label="技术拆解阅读导航">
            <div className="shell doc-pager-inner">
              {prevDoc ? (
                <a className="doc-pager-card" href={pageHref(prevDoc)}>
                  <span className="doc-pager-dir">← 上一篇</span>
                  <strong>{prevDoc.meta.name}</strong>
                  <small>{prevDoc.meta.eyebrow}</small>
                </a>
              ) : (
                <span />
              )}
              {nextDoc ? (
                <a className="doc-pager-card next" href={pageHref(nextDoc)}>
                  <span className="doc-pager-dir">下一篇 →</span>
                  <strong>{nextDoc.meta.name}</strong>
                  <small>{nextDoc.meta.eyebrow}</small>
                </a>
              ) : (
                <span />
              )}
            </div>
          </nav>
        ) : null}
      </main>

      <footer className="site-footer">
        <div className="shell footer-grid">
          <div className="footer-brand">
            <a className="brand" href={pageHref(homePage)}>
              <img
                className="brand-mark"
                src={`${import.meta.env.BASE_URL}favicon.svg`}
                alt=""
                width="32"
                height="32"
              />
              <span className="brand-copy">
                <strong>Tiny</strong>
                <small>Mini-Program Engine · MIT</small>
              </span>
            </a>
            <p className="footer-desc">
              开源、宿主无关的跨端小程序引擎。把标准微信小程序无缝嵌入你的 Web、iOS 与 Android 应用，同时开放完整的底层技术拆解。
            </p>
          </div>

          <div className="footer-col">
            <h4>产品与体验</h4>
            <div className="footer-links">
              <a href={pageHref(homePage)}>{homePage.meta.name}</a>
              {debuggerPage ? <a href={pageHref(debuggerPage)}>{debuggerPage.meta.name}</a> : null}
              {statusPage ? <a href={pageHref(statusPage)}>{statusPage.meta.name}</a> : null}
              <a href="https://github.com/tiny-devkit" target="_blank" rel="noreferrer">
                GitHub 组织 ↗
              </a>
            </div>
          </div>

          <div className="footer-col">
            <h4>技术拆解</h4>
            <div className="footer-links footer-links-two">
              {techPages.map((page) => (
                <a key={page.route} href={pageHref(page)}>
                  {page.meta.name}
                </a>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </>
  )
}
