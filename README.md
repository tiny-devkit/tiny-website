# @tiny-devkit/website

Prerendered architecture site for the Tiny mini-program engine. Page text lives
in Markdown ([`docs/`](docs/CONTEXT.md)); this repository holds the shell, the
renderer, and the build steps. Deployed to GitHub Pages.

> **Local development**: `@tiny-devkit/*` packages are not published to public npm. Clone and bootstrap all sibling repositories via [`tiny-devkit/workspace`](https://github.com/tiny-devkit/workspace) (`pnpm bootstrap`) so `@tiny-devkit/compiler` and `@tiny-devkit/cli` resolve locally.

## Routes

Every route is a real prerendered document (no hash routing), so it can be
indexed and fetched by tools that do not run JavaScript.

| URL | Source | Content |
| --- | --- | --- |
| `/` | [docs/home.md](docs/home.md) | Product overview, interactive examples, platform quick start, compatibility |
| `/architecture/` | [docs/architecture.md](docs/architecture.md) | Boundaries, real dependency edges, boot sequence, relay matrix, state ownership |
| `/compiler/` | [docs/compiler.md](docs/compiler.md) | Discovery, naming config, WXML → ProcGen, scoped CSS, scripts, manifest, output tree, diagnostics |
| `/runtime/` | [docs/runtime.md](docs/runtime.md) | Host-independent service thread, naming, setData/observers, events, component semantics, adapter, built-ins, isolation, canvas |
| `/protocol/` | [docs/protocol.md](docs/protocol.md) | Envelope, handshake, transport, batching, errors, JSON-safe rules, message catalog |
| `/hosts/` | [docs/hosts.md](docs/hosts.md) | Runtime purity, host-web, components-web, startup handshake, thread contract, canvas/asset/API injections, devtool/test hosts, checklist |
| `/debugger/` | [docs/debugger.md](docs/debugger.md) | Embedded live debugger, panel/host architecture, build pipeline, relative-path contract, limits |
| `/testing/` | [docs/testing.md](docs/testing.md) | Gate, browser flows, unit tests, fixtures, Taro compatibility, uncovered areas |
| `/status/` | [docs/status.md](docs/status.md) | Maturity, known gaps, host gaps, roadmap, invariants |

The `/debugger/` page embeds the debugger app, which is served from
`/devtool/` (not a page).

## Structure

```text
vite-plugin-docs.js         # compiles docs/*.md into React page modules
scripts/
├── prerender.mjs           # SSR pass → static pages + llms.txt/sitemap/markdown
├── build-site-devtool.mjs  # packages @tiny-devkit/cli devtool UI + compiled fixtures
└── check-website.mjs       # verifies prerendered output, links, AI artifacts, devtool
src/
├── entry-client.jsx        # hydrate the prerendered markup
├── entry-server.jsx        # renderToString for the prerender step
├── App.jsx                 # route lookup, titles
├── styles.css              # shared theme: hero, cards, sequence, tables, page nav
├── components/
│   ├── Home.jsx            # product hero, live examples and feature grid
│   ├── Layout.jsx          # header/nav/footer, derived from frontmatter
│   └── ui.jsx              # Section/Card/Flow/Sequence/Table/CodeBlock/PageNav/Pill
└── content/
    ├── site.js             # base-aware URL helpers
    ├── pages.js            # glob over docs, route + nav metadata
    ├── parse.js            # Markdown → page AST, with contract validation
    ├── frontmatter.js      # frontmatter parsing + metadata checks
    └── render.js           # AST → the ui.jsx vocabulary
```

Adding a page means adding `docs/<route>.md` with `name` and `order`
frontmatter: routes, navigation, titles, sitemap and `llms.txt` all derive from
it. Nothing in `src/` lists pages by hand.

Content is written from the source of truth across `tiny-devkit/tiny`
(`packages/*`, `components/*`, `native/*`, `renderers/*`), `tiny-devkit/tiny-web`,
`tiny-devkit/tiny-ios`, `tiny-devkit/tiny-devtool`, and `tiny-devkit/tiny-tests`.
When behavior changes, update the relevant page rather than adding a generic
marketing section.

The home hero layers four local runtime captures from `assets/home/` in
`src/components/Devices.jsx`. Refresh them from Desktop DevTools (ECharts three-column grid, refresh the WXML tree and select the first chart to populate the WXSS
panel), the Web SDK embed example, and TinyHost running parity-demo on iOS
(home) and Android (WebView button page). Capture app content only. Window
bars, device borders and labels are rendered by the site.

## Build output

`pnpm build:full` (or `pnpm site:build` from the `tiny-devkit/workspace` root) produces `dist/`:

- `<route>/index.html` — full markup, hydrated by the same React tree;
- `assets/` — hashed JS/CSS;
- `<route>.md` (and `index.md` for the landing page) — the Markdown source,
  served as-is for agents that prefer text over HTML;
- `llms.txt`, `llms-full.txt` — page index and concatenated content;
- `sitemap.xml` — one entry per route with `<lastmod>`;
- `robots.txt`, `404.html` — crawler hint and a styled not-found page;
- `devtool/` — the embedded debugger (unchanged relative-path contract,
  marked `noindex`).

Each prerendered page carries a canonical URL, Open Graph / Twitter tags and
JSON-LD (`WebSite` + `TechArticle` + `BreadcrumbList`); titles and descriptions
come from frontmatter (`pageTitle`, `description`).

`pnpm check` verifies that every route has prerendered markup, that assets and
internal links stay under the configured base, that the Markdown mirrors and
AI artifacts exist, and that the devtool still only uses relative URLs (set
`TINY_REQUIRE_DEVTOOL=1` to require `dist/devtool/` to be present).

## Development

From the `tiny-website` repository root (inside a bootstrapped `tiny-devkit/workspace`):

```bash
pnpm dev             # Vite dev server reading docs/*.md directly (no devtool rebuild)
pnpm build           # client + SSR + prerender (docs only)
pnpm build:devtool   # package embedded devtool + fixtures (requires TINY_TESTS_DIR)
pnpm build:full      # pnpm build:devtool && pnpm build
pnpm check           # validate dist/ output
pnpm preview         # serve the existing dist/
pnpm test            # parser contract tests (node:test)
```

From the `tiny-devkit/workspace` root, a single shortcut builds and checks the
complete site with the embedded devtool:

```bash
pnpm site:build      # TINY_TESTS_DIR=../tiny-tests TINY_REQUIRE_DEVTOOL=1 build:full + check
```

### Base path

GitHub Pages serves the project site from `/tiny-website/`, so the build bakes a
base into asset URLs and internal links:

```bash
TINY_SITE_BASE=/tiny-website/ TINY_TESTS_DIR=../tiny-tests pnpm build:full   # what CI does
TINY_TESTS_DIR=../tiny-tests pnpm build:full                                 # local, base "/"
TINY_SITE_BASE=/tiny-website/ pnpm preview                                   # preview under /tiny-website/
```

`TINY_SITE_URL` (default `https://tiny-devkit.github.io/tiny-website/`) controls
the absolute URLs in `sitemap.xml`, `llms.txt` and canonical tags.

## Embedded devtool

`/debugger/` embeds the production Tiny devtool UI in a same-origin iframe at
`./devtool/index.html`. `pnpm build:devtool` runs `scripts/build-site-devtool.mjs`,
which:

1. locates the fixture-free devtool UI bundled in `@tiny-devkit/cli`'s
   `dist/devtool-ui` (override with `TINY_DEVTOOL_UI_DIR` or `--devtool-ui`);
2. discovers and compiles fixtures under `TINY_TESTS_DIR` (`apps/` and `e2e/`,
   override with `--fixtures <dir>` or restrict with
   `TINY_SITE_DEVTOOL_APPS=demo,mini`) using `@tiny-devkit/compiler` into
   `.cache/site-public/devtool/runtime`;
3. copies the devtool UI and generated `apps.json` into
   `.cache/site-public/devtool`, which is Vite's `publicDir`.

The result is `dist/devtool/` (source maps stripped). Generated files stay in
`.cache/` or `dist/`; none is tracked by git. The devtool panel resolves its
registry, thread documents, and app artifacts relative to its own document, so
the same build works at `/devtool/` and at a GitHub Pages prefix such as
`/tiny-website/devtool/`.

`devtool` and `assets` are reserved route names: the prerender step fails if a
`docs/` file would overwrite either directory.

## Deploy

`.github/workflows/pages.yml` checks out `tiny-website`, `tiny` (`next`),
`tiny-web`, `tiny-devtool`, and `tiny-tests` into a temporary meta-workspace,
builds the core packages and `@tiny-devkit/cli`'s `dist/devtool-ui`, runs
`pnpm test`, runs `pnpm build:full && pnpm check` with
`TINY_SITE_BASE=/tiny-website/`, `TINY_SITE_URL=https://tiny-devkit.github.io/tiny-website/`,
`TINY_TESTS_DIR`, and `TINY_REQUIRE_DEVTOOL=1`, and uploads `tiny-website/dist`
as the Pages artifact.

1. Push to `main` or run the workflow manually.
2. Set **Pages → Source → GitHub Actions** in repository settings.
3. Expected URL: `https://tiny-devkit.github.io/tiny-website/`.
