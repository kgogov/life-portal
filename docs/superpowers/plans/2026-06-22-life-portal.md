# Life Portal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local-first, offline-capable PWA personal life portal (Tasks, Notes, Reminders, Dashboard, Settings) deployable to GitHub Pages.

**Architecture:** React + Vite + TypeScript SPA. Page-level hooks own data; data persists to `localStorage` via a single `useLocalStorage` hook that publishes status to a module-level storage-health registry. HashRouter for GitHub Pages deep-link compatibility. PWA via `vite-plugin-pwa` in `prompt` mode.

**Tech Stack:** React, Vite, TypeScript, react-router-dom (HashRouter), CSS Modules, vite-plugin-pwa, date-fns, native `crypto.randomUUID`, Vitest, ESLint, Prettier, Node 24, GitHub Actions Pages deploy.

**Source spec:** `docs/superpowers/specs/2026-06-22-life-portal-design.md`.

## Global Constraints

- **Node version:** 24 (`.nvmrc`, CI `setup-node`).
- **Repo / base path:** `life-portal`. `BASE_PATH` constant defined ONCE in `vite.config.ts`, reused for Vite `base`, PWA `scope`, PWA `start_url`. Changing repo name = change this one value.
- **Routing:** `HashRouter` only. URLs look like `…/life-portal/#/tasks`.
- **No backend, no auth, no sync, no notifications** in v1.
- **One key per collection** in localStorage: `life-portal:tasks`, `life-portal:notes`, `life-portal:reminders`, `life-portal:meta`.
- **`ISODate` = "YYYY-MM-DD" local calendar date.** Never call `new Date("YYYY-MM-DD")` (UTC trap). All date logic goes through `src/lib/dates.ts`.
- **Corruption rule:** `useLocalStorage` MUST NOT overwrite a corrupted key on load. Raw string held in memory only.
- **Import rule:** safe replace — parse, validate, snapshot, write, on-fail-restore. Never partial-write.
- **PWA update:** `registerType: 'prompt'`. Reload only on user click.
- **Modal:** built on native `<dialog>` element.
- **Mobile-first.** Breakpoint 768px. Touch targets ≥ 44×44 px.
- **No new runtime deps** beyond: `react`, `react-dom`, `react-router-dom`, `date-fns`. Dev deps include vite-plugin-pwa, vitest, eslint, prettier, typescript.
- **Reminder status boundaries** (canonical, copy verbatim into `lib/reminders.ts` doc comment):
  - `overdue` — `due < today`
  - `due-today` — `due === today`
  - `upcoming` — `due > today` AND `due <= addInterval(today, 7, 'days')` (inclusive of today+1 through today+7)
  - `later` — `due > today + 7 days`
- **Task sort order** (canonical):
  1. Incomplete before completed.
  2. Dated before undated.
  3. Earlier `dueDate` first.
  4. Tiebreak: priority `high > medium > low`.
  5. Tiebreak: newer `createdAt` first.
- **Commit cadence:** commit at the end of every task. Conventional Commits messages (`feat:`, `chore:`, `test:`).

---

This plan is published in parts. Each part can be executed end-to-end, committing as it goes. After completing a part, return to this document for the next.

- **Part 1 (this file):** Phase 1 — Project foundation (Tasks 1–5).
- **Part 2:** Phase 2 — Core data layer (Tasks 6–10).
- **Part 3:** Phase 3 — UI primitives (Tasks 11–14).
- **Part 4:** Phase 4 — Tasks page (Tasks 15–17).
- **Part 5:** Phase 5 — Notes page (Tasks 18–19).
- **Part 6:** Phase 6 — Reminders page (Tasks 20–22).
- **Part 7:** Phase 7 — Dashboard (Task 23).
- **Part 8:** Phase 8 — Settings + backup (Tasks 24–26).
- **Part 9:** Phase 9 — PWA polish (Tasks 27–28).
- **Part 10:** Phase 10 — A11y + responsive review (Tasks 29–30).

Each part will be appended as a separate file: `docs/superpowers/plans/2026-06-22-life-portal-part-N.md`.

---

## Part 1 — Phase 1: Project Foundation

By the end of Phase 1 you have an installable PWA shell at `https://<username>.github.io/life-portal/` with empty stub pages and CI auto-deploy.

---

### Task 1: Scaffold project + Node pin + git init

**Files:**
- Create: `package.json` (via Vite scaffold)
- Create: `.nvmrc`
- Create: `.gitignore` (Vite default + additions)
- Create: `.editorconfig`
- Create: `README.md`

**Interfaces:**
- Consumes: nothing (first task).
- Produces: a runnable Vite + React + TypeScript scaffold at the repo root.

- [ ] **Step 1: Scaffold the project**

From `/Users/I576891/Development/Playground/ultimate-app`:

```bash
npm create vite@latest life-portal -- --template react-ts
```

Move the scaffolded contents up one level so the repo root *is* the project:

```bash
cd life-portal
shopt -s dotglob
mv * ..
cd ..
rmdir life-portal
```

- [ ] **Step 2: Pin Node version**

Create `.nvmrc`:

```
24
```

- [ ] **Step 3: Append to `.gitignore`**

Append these lines to the existing `.gitignore`:

```
.DS_Store
.env
.env.*
!.env.example
coverage/
```

- [ ] **Step 4: Create `.editorconfig`**

```ini
root = true

[*]
charset = utf-8
end_of_line = lf
indent_style = space
indent_size = 2
insert_final_newline = true
trim_trailing_whitespace = true

[*.md]
trim_trailing_whitespace = false
```

- [ ] **Step 5: Replace `README.md`**

```markdown
# Life Portal

Personal life-management PWA — local-first, offline-capable, GitHub Pages hosted.

## Requirements

- Node 24 (see `.nvmrc`)

## Development

\`\`\`bash
npm install
npm run dev          # http://localhost:5173
npm run build        # outputs dist/
npm run preview      # serves dist/ locally with PWA active
npm run lint
npm run test
npm run format
\`\`\`

## Deployment

Pushed to `main` → GitHub Actions builds and deploys to GitHub Pages.

The base path is controlled by `BASE_PATH` in `vite.config.ts`. Renaming the repo requires updating that one constant.
\`\`\`

(Escape the backticks correctly when authoring this file — README uses real backticks, no backslashes.)

- [ ] **Step 6: Install and verify**

```bash
npm install
npm run dev
```

Expected: dev server starts on port 5173, default Vite + React page renders. Stop with Ctrl-C.

- [ ] **Step 7: Initialize git and commit**

```bash
git init
git branch -M main
git add -A
git commit -m "chore: scaffold Vite + React + TypeScript project"
```

---

### Task 2: ESLint + Prettier + Vitest setup

**Files:**
- Modify: `package.json` (scripts + devDependencies)
- Modify: `eslint.config.js` (created by Vite — extend it)
- Create: `.prettierrc`
- Create: `.prettierignore`
- Create: `vitest.config.ts`
- Create: `tests/sanity.test.ts`

**Interfaces:**
- Produces: working `npm run lint`, `npm run format`, `npm run format:check`, `npm run test`, `npm run test:ci`.

- [ ] **Step 1: Install dev dependencies**

```bash
npm install -D prettier eslint-config-prettier vitest @vitest/coverage-v8
```

- [ ] **Step 2: Create `.prettierrc`**

```json
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 100,
  "arrowParens": "always"
}
```

- [ ] **Step 3: Create `.prettierignore`**

```
dist
coverage
node_modules
*.md
```

- [ ] **Step 4: Make ESLint defer formatting to Prettier**

In `eslint.config.js`, add `eslint-config-prettier` as the last entry in the exported config array. Example (merge with whatever Vite generated):

```js
import prettier from 'eslint-config-prettier';

export default [
  // ...existing entries from Vite scaffold,
  prettier,
];
```

- [ ] **Step 5: Create `vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    globals: false,
  },
});
```

- [ ] **Step 6: Add a sanity test**

`tests/sanity.test.ts`:

```ts
import { describe, it, expect } from 'vitest';

describe('sanity', () => {
  it('runs', () => {
    expect(1 + 1).toBe(2);
  });
});
```

- [ ] **Step 7: Update `package.json` scripts**

Replace the `scripts` block with:

```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "lint": "eslint .",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "test": "vitest",
    "test:ci": "vitest run"
  }
}
```

- [ ] **Step 8: Verify each command**

```bash
npm run lint
npm run format:check
npm run test:ci
npm run build
```

Expected: all four succeed. `test:ci` reports 1 passing test.

- [ ] **Step 9: Commit**

```bash
git add -A
git commit -m "chore: add ESLint+Prettier integration, Vitest, sanity test"
```

---

### Task 3: Install runtime deps + configure Vite (BASE_PATH, PWA)

**Files:**
- Modify: `package.json`
- Modify: `vite.config.ts`
- Modify: `src/vite-env.d.ts`
- Modify: `tsconfig.app.json` (Vite generates this; add types)

**Interfaces:**
- Produces:
  - exported `BASE_PATH` from `vite.config.ts` (string, e.g. `'/life-portal/'`).
  - PWA plugin registered with `registerType: 'prompt'`.
  - Type references for `vite-plugin-pwa/client`.

- [ ] **Step 1: Install runtime + PWA deps**

```bash
npm install react-router-dom date-fns
npm install -D vite-plugin-pwa workbox-window
```

- [ ] **Step 2: Rewrite `vite.config.ts`**

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Single source of truth for the deployed base path.
 *
 * If the repo is renamed, change ONLY this constant.
 * - Vite `base` uses it to prefix every asset URL.
 * - PWA manifest `start_url` and `scope` both reuse it.
 */
export const BASE_PATH = '/life-portal/';

export default defineConfig({
  base: BASE_PATH,
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/icon-192.png', 'icons/icon-512.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp}'],
        cleanupOutdatedCaches: true,
      },
      manifest: {
        name: 'Life Portal',
        short_name: 'Life Portal',
        description: 'Personal life-management portal',
        theme_color: '#2563eb',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: BASE_PATH,
        scope: BASE_PATH,
        orientation: 'portrait',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version),
  },
});
```

- [ ] **Step 3: Update `src/vite-env.d.ts`**

```ts
/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare const __APP_VERSION__: string;
```

- [ ] **Step 4: Confirm tsconfig includes Vite types**

Open `tsconfig.app.json` and ensure `"types"` (if present) includes Vite. If `compilerOptions.types` is absent, leave it alone — `vite-env.d.ts` triple-slash refs are sufficient.

- [ ] **Step 5: Build to verify**

```bash
npm run build
```

Expected: build succeeds and `dist/` contains `manifest.webmanifest` plus a `sw.js`-style service worker file.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: add runtime deps and configure Vite + PWA with BASE_PATH constant"
```

---

### Task 4: Placeholder PWA icons + global styles + design tokens

**Files:**
- Create: `public/icons/icon-192.png`
- Create: `public/icons/icon-512.png`
- Create: `public/icons/icon-512-maskable.png`
- Create: `public/favicon.svg`
- Create: `src/styles/reset.css`
- Create: `src/styles/tokens.css`
- Create: `src/styles/global.css`
- Modify: `src/main.tsx` (import the three CSS files; remove default Vite CSS)
- Delete: `src/App.css`, `src/index.css`, `src/assets/react.svg` (Vite scaffold leftovers)

**Interfaces:**
- Produces: `:root` CSS custom properties defined in tokens.css (consumed by every component).

- [ ] **Step 1: Generate placeholder icons**

Use any method. Simplest: a 1-color square with the letters "LP". An inline script:

```bash
mkdir -p public/icons
# Minimal placeholder: solid blue PNGs. Replace with real icons later.
# If you have ImageMagick:
convert -size 192x192 xc:'#2563eb' -gravity center -pointsize 80 -fill white -annotate 0 'LP' public/icons/icon-192.png
convert -size 512x512 xc:'#2563eb' -gravity center -pointsize 220 -fill white -annotate 0 'LP' public/icons/icon-512.png
convert -size 512x512 xc:'#2563eb' -gravity center -pointsize 220 -fill white -annotate 0 'LP' public/icons/icon-512-maskable.png
```

If ImageMagick is unavailable, create any valid PNGs of those dimensions — e.g. via a quick script that writes solid-color PNGs, or by manually saving from a graphics tool. The exact pixels don't matter for Phase 1.

- [ ] **Step 2: Create `public/favicon.svg`**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="12" fill="#2563eb"/>
  <text x="50%" y="55%" text-anchor="middle" dominant-baseline="middle"
        font-family="system-ui, sans-serif" font-size="32" font-weight="700" fill="white">LP</text>
</svg>
```

- [ ] **Step 3: Create `src/styles/reset.css`**

```css
*,
*::before,
*::after {
  box-sizing: border-box;
}

* {
  margin: 0;
}

html,
body,
#root {
  height: 100%;
}

body {
  -webkit-font-smoothing: antialiased;
  line-height: 1.5;
}

img,
picture,
video,
canvas,
svg {
  display: block;
  max-width: 100%;
}

input,
button,
textarea,
select {
  font: inherit;
  color: inherit;
}

button {
  background: none;
  border: 0;
  cursor: pointer;
}

a {
  color: inherit;
  text-decoration: none;
}
```

- [ ] **Step 4: Create `src/styles/tokens.css`**

```css
:root {
  /* Colors (light theme) */
  --color-bg: #ffffff;
  --color-surface: #f8fafc;
  --color-surface-2: #f1f5f9;
  --color-border: #e2e8f0;
  --color-text: #0f172a;
  --color-text-muted: #475569;
  --color-primary: #2563eb;
  --color-primary-hover: #1d4ed8;
  --color-primary-contrast: #ffffff;
  --color-danger: #dc2626;
  --color-danger-hover: #b91c1c;
  --color-success: #16a34a;
  --color-warning: #d97706;

  /* Spacing scale */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;

  /* Radii */
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 14px;

  /* Typography */
  --font-sans: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  --font-size-xs: 12px;
  --font-size-sm: 14px;
  --font-size-md: 16px;
  --font-size-lg: 18px;
  --font-size-xl: 22px;
  --font-size-2xl: 28px;

  /* Layout */
  --layout-sidebar-width: 240px;
  --layout-bottomnav-height: 64px;
  --layout-max-content: 960px;
  --layout-breakpoint-md: 768px;

  /* Touch target minimum (WCAG 2.5.5) */
  --tap-min: 44px;

  /* Shadows */
  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.05);
  --shadow-md: 0 4px 12px rgba(15, 23, 42, 0.08);
}
```

- [ ] **Step 5: Create `src/styles/global.css`**

```css
body {
  font-family: var(--font-sans);
  font-size: var(--font-size-md);
  color: var(--color-text);
  background: var(--color-bg);
}

:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
  border-radius: var(--radius-sm);
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
  }
}
```

- [ ] **Step 6: Replace `src/main.tsx`**

```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/reset.css';
import './styles/tokens.css';
import './styles/global.css';
import App from './App.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

- [ ] **Step 7: Delete Vite scaffold leftovers**

```bash
rm -f src/App.css src/index.css
rm -rf src/assets
```

- [ ] **Step 8: Update `index.html` favicon**

In `index.html`, replace the `<link rel="icon" ...>` line with:

```html
<link rel="icon" type="image/svg+xml" href="/life-portal/favicon.svg" />
<meta name="theme-color" content="#2563eb" />
```

(Note: the `/life-portal/` prefix matches `BASE_PATH`. Vite serves `public/` at the base path in production.)

- [ ] **Step 9: Verify build + dev**

```bash
npm run build
npm run dev
```

Expected: build succeeds; dev server renders a (broken-looking, that's fine) page without errors. Stop dev server.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "feat: add design tokens, reset, global styles, placeholder PWA icons"
```

---

### Task 5: HashRouter + Layout shell + stub pages + GitHub Actions deploy

**Files:**
- Create: `src/components/layout/Layout.tsx`
- Create: `src/components/layout/Layout.module.css`
- Create: `src/components/layout/Sidebar.tsx`
- Create: `src/components/layout/Sidebar.module.css`
- Create: `src/components/layout/BottomNav.tsx`
- Create: `src/components/layout/BottomNav.module.css`
- Create: `src/pages/DashboardPage.tsx`
- Create: `src/pages/TasksPage.tsx`
- Create: `src/pages/NotesPage.tsx`
- Create: `src/pages/RemindersPage.tsx`
- Create: `src/pages/SettingsPage.tsx`
- Replace: `src/App.tsx`
- Create: `.github/workflows/deploy.yml`

**Interfaces:**
- Produces:
  - Five routes: `/`, `/tasks`, `/notes`, `/reminders`, `/settings` (all hash-prefixed at runtime).
  - `Layout` component that renders the active page inside `<Outlet />` with responsive nav.
  - CI auto-deploy on push to `main`.

- [ ] **Step 1: Define the navigation items as a constant**

Create `src/components/layout/navItems.ts`:

```ts
export interface NavItem {
  to: string;
  label: string;
  icon: string; // emoji placeholder; replace later
}

export const navItems: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: '🏠' },
  { to: '/tasks', label: 'Tasks', icon: '✅' },
  { to: '/notes', label: 'Notes', icon: '📝' },
  { to: '/reminders', label: 'Reminders', icon: '🔁' },
];
```

(Settings is intentionally not in the bottom nav — it lives behind a header gear icon.)

- [ ] **Step 2: Create `Sidebar.tsx` + module**

`src/components/layout/Sidebar.tsx`:

```tsx
import { NavLink } from 'react-router-dom';
import { navItems } from './navItems';
import styles from './Sidebar.module.css';

export function Sidebar() {
  return (
    <nav className={styles.sidebar} aria-label="Primary">
      <div className={styles.brand}>Life Portal</div>
      <ul className={styles.list}>
        {navItems.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                isActive ? `${styles.link} ${styles.linkActive}` : styles.link
              }
            >
              <span aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          </li>
        ))}
        <li>
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              isActive ? `${styles.link} ${styles.linkActive}` : styles.link
            }
          >
            <span aria-hidden="true">⚙️</span>
            <span>Settings</span>
          </NavLink>
        </li>
      </ul>
    </nav>
  );
}
```

`src/components/layout/Sidebar.module.css`:

```css
.sidebar {
  display: none;
  width: var(--layout-sidebar-width);
  border-right: 1px solid var(--color-border);
  background: var(--color-surface);
  padding: var(--space-4);
  flex-direction: column;
  gap: var(--space-4);
}

.brand {
  font-size: var(--font-size-lg);
  font-weight: 700;
  padding: var(--space-2) var(--space-3);
}

.list {
  list-style: none;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.link {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3);
  border-radius: var(--radius-md);
  color: var(--color-text);
  min-height: var(--tap-min);
}

.link:hover {
  background: var(--color-surface-2);
}

.linkActive {
  background: var(--color-primary);
  color: var(--color-primary-contrast);
}

@media (min-width: 768px) {
  .sidebar {
    display: flex;
  }
}
```

- [ ] **Step 3: Create `BottomNav.tsx` + module**

`src/components/layout/BottomNav.tsx`:

```tsx
import { NavLink } from 'react-router-dom';
import { navItems } from './navItems';
import styles from './BottomNav.module.css';

export function BottomNav() {
  return (
    <nav className={styles.nav} aria-label="Primary">
      {navItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          className={({ isActive }) =>
            isActive ? `${styles.tab} ${styles.tabActive}` : styles.tab
          }
        >
          <span aria-hidden="true" className={styles.icon}>{item.icon}</span>
          <span className={styles.label}>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
```

`src/components/layout/BottomNav.module.css`:

```css
.nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  height: var(--layout-bottomnav-height);
  background: var(--color-bg);
  border-top: 1px solid var(--color-border);
  display: flex;
  z-index: 10;
}

.tab {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  color: var(--color-text-muted);
  min-height: var(--tap-min);
}

.tabActive {
  color: var(--color-primary);
}

.icon {
  font-size: 20px;
}

.label {
  font-size: var(--font-size-xs);
}

@media (min-width: 768px) {
  .nav {
    display: none;
  }
}
```

- [ ] **Step 4: Create `Layout.tsx` + module**

`src/components/layout/Layout.tsx`:

```tsx
import { Outlet, Link } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { BottomNav } from './BottomNav';
import styles from './Layout.module.css';

export function Layout() {
  return (
    <div className={styles.root}>
      <Sidebar />
      <div className={styles.main}>
        <header className={styles.header}>
          <div className={styles.headerBrand}>Life Portal</div>
          <Link to="/settings" aria-label="Settings" className={styles.gear}>
            ⚙️
          </Link>
        </header>
        <main className={styles.content}>
          <Outlet />
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
```

`src/components/layout/Layout.module.css`:

```css
.root {
  display: flex;
  min-height: 100%;
}

.main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding-bottom: var(--layout-bottomnav-height);
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-border);
  background: var(--color-bg);
  position: sticky;
  top: 0;
  z-index: 5;
}

.headerBrand {
  font-weight: 700;
  font-size: var(--font-size-lg);
}

.gear {
  min-width: var(--tap-min);
  min-height: var(--tap-min);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-md);
  font-size: 22px;
}

.gear:hover {
  background: var(--color-surface-2);
}

.content {
  padding: var(--space-4);
  max-width: var(--layout-max-content);
  width: 100%;
  margin: 0 auto;
}

@media (min-width: 768px) {
  .header .headerBrand {
    display: none;
  }
  .main {
    padding-bottom: 0;
  }
}
```

- [ ] **Step 5: Create five stub pages**

For each page, create the file with the boilerplate shown. Replace `XXX` with the page name.

Template for every stub page (`src/pages/<Name>Page.tsx`):

```tsx
export default function XXXPage() {
  return (
    <section>
      <h1>XXX</h1>
      <p>Coming soon.</p>
    </section>
  );
}
```

Create all five: `DashboardPage`, `TasksPage`, `NotesPage`, `RemindersPage`, `SettingsPage`. Use the page name (e.g. `Dashboard`, `Tasks`) for the heading.

- [ ] **Step 6: Replace `src/App.tsx`**

```tsx
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import DashboardPage from './pages/DashboardPage';
import TasksPage from './pages/TasksPage';
import NotesPage from './pages/NotesPage';
import RemindersPage from './pages/RemindersPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="notes" element={<NotesPage />} />
          <Route path="reminders" element={<RemindersPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
```

- [ ] **Step 7: Run dev and verify**

```bash
npm run dev
```

Open `http://localhost:5173`. Expected:
- Default route shows "Dashboard / Coming soon.".
- Clicking the bottom nav (resize to < 768px) or sidebar (≥ 768px) navigates between pages.
- The gear icon navigates to Settings.
- URL changes are hash-style (`#/tasks`).

Stop the server.

- [ ] **Step 8: Create `.github/workflows/deploy.yml`**

```yaml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: false

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npm run test:ci
      - run: npm run build
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

- [ ] **Step 9: Build to verify everything still compiles**

```bash
npm run build
```

Expected: success.

- [ ] **Step 10: Commit**

```bash
git add -A
git commit -m "feat: add HashRouter shell, responsive Layout, stub pages, Pages deploy workflow"
```

- [ ] **Step 11 (manual, outside this plan's automation): publish & configure GitHub Pages**

This step is done by the human, not the agent. Document it in the README's Deployment section if not already clear:

1. Create the GitHub repo `life-portal` under your user account.
2. Push: `git remote add origin git@github.com:<username>/life-portal.git && git push -u origin main`.
3. GitHub → Settings → Pages → Source: **GitHub Actions**.
4. Wait for the `Deploy to GitHub Pages` workflow to finish.
5. Visit `https://<username>.github.io/life-portal/` — you should see the shell.
6. On phone: open that URL → "Add to Home Screen" → confirm the PWA installs.

---

## Phase 1 Done When

- [ ] `npm run dev`, `npm run build`, `npm run lint`, `npm run test:ci`, `npm run format:check` all pass locally.
- [ ] App scaffolding shows responsive sidebar (desktop) / bottom nav (mobile).
- [ ] All five routes resolve and render their stub pages.
- [ ] On push to `main`, the GitHub Actions workflow deploys to `https://<username>.github.io/life-portal/`.
- [ ] The deployed app is installable as a PWA on phone and desktop.
- [ ] App works offline (verified in DevTools → Network → Offline after first load).

---

## Self-Review Notes (for Part 1)

- **Spec coverage:** Phase 1 §8 of the spec maps to Tasks 1–5 here.
- **No placeholders:** all CSS, component code, and YAML are concrete. The only soft area is "any PNG generation method" — that's intentional flexibility because the placeholder icon content doesn't matter.
- **Type consistency:** `NavItem` is the only inter-task type and it's used identically in `Sidebar` and `BottomNav`.
- **Carry-forwards to Part 2:** Page files exist as default exports (`export default function …`). Hook integration in Part 2 will keep that signature and only add content to the page bodies.

---

## Next

Part 2 (Phase 2 — Core data layer: types, date utils, storage health registry, `useLocalStorage`, entity hooks) is the next document. It will be appended as `docs/superpowers/plans/2026-06-22-life-portal-part-2.md` when you're ready to proceed.

**Pause point.** Confirm Part 1 looks right before I write Part 2, or say "continue" and I'll generate the remaining parts (2 through 10) in sequence as separate plan files.
