# Life Portal — Phase 1 Checkpoint

**Date:** 2026-06-22
**HEAD commit:** `d1b49a5`
**Branch:** `main`
**Status:** **Phase 1 complete and locally verified. Safe to deploy to GitHub Pages.**

> ⚠️ **Caveat:** Local verification was performed on Node `v26.3.0`. The project pins Node **24** (`.nvmrc`, CI). Re-run the final local checks on Node 24 before deploying — instructions below.

---

## 1. Project identity

| Field | Value |
|---|---|
| Project name | **Life Portal** |
| Local repo path | `/Users/I576891/Development/Playground/ultimate-app` |
| Intended GitHub repo | `<your-username>/life-portal` |
| Deployed URL | `https://<your-username>.github.io/life-portal/` |
| `BASE_PATH` constant | `'/life-portal/'` — defined once in `vite.config.ts`, reused for Vite `base`, PWA `start_url`, PWA `scope` |
| Package version | `0.1.0` (`package.json`) |
| Node version | **24** (`.nvmrc`) |

Renaming the deployed repo = change `BASE_PATH` in `vite.config.ts` only.

---

## 2. Decisions already approved (do not re-litigate)

### Tech stack

- **React + Vite + TypeScript** — current stable from `npm create vite@latest --template react-ts`. **No hard version pin.**
- **react-router-dom v7** — installed `^7.18.0`, used via its v6-compatible API (`HashRouter`, `Routes`, `Route`, `NavLink`, `Outlet`, `Link`, `Navigate`). All imports from `'react-router-dom'`, never the v7 framework-mode entry points.
- **CSS Modules** — one `.module.css` per component, no UI framework, no Tailwind.
- **vite-plugin-pwa** with `registerType: 'prompt'`. Default generated service worker; no custom SW code, no runtime caching, no push notifications, no background sync.
- **date-fns** for date arithmetic / formatting / parsing.
- **Native `crypto.randomUUID()`** — no `uuid` dependency.
- **No state management library.** React hooks + a custom `useLocalStorage` hook (Phase 2).
- **No UI component library.** Handmade primitives (Phase 3).
- **Tooling:** ESLint flat config + Prettier (default) + EditorConfig + Vitest. Prettier is the formatting authority; ESLint defers to it via `eslint-config-prettier`.

### Storage & data (Phase 2 will implement)

- **localStorage in v1**, one key per collection: `life-portal:tasks`, `life-portal:notes`, `life-portal:reminders`, `life-portal:meta`.
- **Schema versioning** via `meta.schemaVersion = 1`.
- **Corruption-aware load:** `useLocalStorage` must NOT overwrite a corrupted key — raw string held in memory for recovery UI.
- **JSON export / safe-replace import:** parse → validate → snapshot → write → on-fail-restore. Never partial-write. Documented as "safe replace, not transactional".
- **`ISODate` = local "YYYY-MM-DD"**, parsed via centralized helpers in `src/lib/dates.ts`. Never via `new Date("YYYY-MM-DD")` (UTC trap).
- **Reminder status (canonical):** `overdue` (due < today), `due-today` (due === today), `upcoming` (today < due ≤ today+7), `later` (due > today+7). Inclusive of today+1..today+7.
- **Task sort (canonical):** incomplete > completed; dated > undated; earlier due first; high > medium > low priority; newer `createdAt` last tiebreaker.
- **Task toggle:** `completed=true` → `completedAt = now`; `completed=false` → clear `completedAt`.

### Architecture

- **Page-level hooks own data.** Each page calls `useTasks/useNotes/useReminders` once and passes data down via props. `DashboardPage` and `SettingsPage` may call multiple entity hooks since they ARE page-level consumers.
- **Storage-health registry:** module-level object + `useSyncExternalStore`. `useStorageHealth()` reads only statuses, never entity data — no duplicate in-memory entity copies.
- **Modal:** built on native HTML `<dialog>` (`showModal()`). ESC + backdrop + focus trap come from the browser. Known degradation on iOS Safari < 15.4 (Tab may escape) — accepted for v1.
- **Routing:** `HashRouter` (required for GitHub Pages). 5 routes: `/`, `/tasks`, `/notes`, `/reminders`, `/settings`. Catch-all `*` → `<Navigate to="/" replace />`.
- **Responsive:** mobile-first, breakpoint **768px**. Below: bottom nav (4 items, no Settings); above: left sidebar (5 items incl. Settings). Touch targets ≥ 44 px.
- **A11y baseline:** semantic HTML, `aria-label` on icon-only controls, `aria-describedby` for form errors, `:focus-visible`, `prefers-reduced-motion`.
- **Theming:** light only in v1. CSS custom properties at `:root` so dark mode is a Phase 2+ toggle, not a refactor.

### Hosting / PWA / build

- **GitHub Pages** project site, deploy via **GitHub Actions** workflow (`actions/deploy-pages@v4`), not the `gh-pages` branch trick.
- **Workflow:** lint → format:check → test:ci → build → upload artifact → deploy. Node 24, `cache: npm`. Permissions: `contents:read pages:write id-token:write`. Concurrency group `pages`.
- **Hash routing** sidesteps the SPA 404 problem; no `404.html` fallback.
- **PWA update flow:** `registerType: 'prompt'` → service worker installs in background → app fires `needRefresh` → small "New version — Reload" toast (built in Phase 9). Reload only on user click.
- **App version source:** `package.json#version`, exposed via Vite `define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version) }`, declared in `src/vite-env.d.ts` as `declare const __APP_VERSION__: string;`. Settings page (Phase 8) reads it.

---

## 3. Phase 1 implementation summary

**8 commits on `main` (oldest → newest):**

| SHA | Message |
|---|---|
| `503a58b` | chore: scaffold Vite + React + TypeScript project |
| `4c75885` | chore: ignore .sdd-workspace session scratch |
| `652b64f` | chore: add ESLint+Prettier integration, Vitest, sanity test |
| `174a706` | chore: add runtime deps and configure Vite + PWA with BASE_PATH constant |
| `5e29f19` | feat: add design tokens, reset, global styles, placeholder PWA icons |
| `36c28eb` | feat: add HashRouter shell, responsive Layout, stub pages, Pages deploy workflow |
| `a217d66` | chore: phase-1 review fixes — base-path-aware favicon, format:check in CI, v0.1.0, spec router note |
| `d1b49a5` | fix: use relative favicon path so dev server doesn't double the base prefix |

**What's in the tree at `d1b49a5`:**
- Vite + React + TS scaffold with Prettier, ESLint flat config, Vitest
- `vite.config.ts` exporting `BASE_PATH` constant + `VitePWA` plugin (prompt mode)
- `src/vite-env.d.ts` with Vite/PWA type refs + `__APP_VERSION__` declaration
- `src/styles/{reset,tokens,global}.css` — full design-token system at `:root`
- `public/favicon.svg`, `public/icons/icon-{192,512,512-maskable}.png` (placeholder solid `#2563eb`)
- `scripts/generate-placeholder-icons.mjs` — dependency-free PNG generator (regeneratable)
- `src/App.tsx` — HashRouter + 5 routes
- `src/components/layout/{Layout,Sidebar,BottomNav,navItems}.{tsx,module.css,ts}` — responsive shell
- `src/pages/{Dashboard,Tasks,Notes,Reminders,Settings}Page.tsx` — 5 stub pages
- `.github/workflows/deploy.yml` — Actions Pages deploy

**What's NOT in the tree yet (intentionally):**
- No entity types (`src/types.ts`) — Phase 2
- No `src/lib/` (dates, ids, storageHealth, backup, reminders) — Phase 2
- No `src/hooks/` — Phase 2
- No UI primitives (`src/components/ui/`) — Phase 3
- No real tests beyond `tests/sanity.test.ts` — Phase 2 adds date/reminder/backup unit tests
- No Markdown, no notifications, no sync, no auth — out of scope for v1

---

## 4. Phase 1 verification results

All checks performed on Node `v26.3.0` against HEAD `d1b49a5`.

| # | Check | Result | Notes |
|---|---|---|---|
| 1 | `.nvmrc` content | ✅ | `24` |
| 1 | Node 24 in use | ⚠️ | Verification ran on v26.3.0; project pins v24. Final pass needed on Node 24. |
| 2 | `npm ci` clean install | ✅ | 472 packages, 0 vulnerabilities. Transitive deprecation warnings (`source-map@0.8.0-beta`, `glob@11`) are harmless. |
| 3 | `npm run lint` | ✅ | No output |
| 3 | `npm run format:check` | ✅ | "All matched files use Prettier code style!" |
| 4 | `npm run test:ci` | ✅ | 1/1 sanity test passes |
| 5 | `npm run build` | ✅ | tsc + vite succeed; 38 modules; 732 ms; PWA precache 13 entries (239.73 KiB) |
| 5 | `dist/` artifacts | ✅ | `index.html`, `manifest.webmanifest`, `sw.js`, `workbox-*.js`, `registerSW.js`, `favicon.svg`, three icon PNGs, assets bundle |
| 5 | Manifest validity | ✅ | `start_url:/life-portal/`, `scope:/life-portal/`, `display:standalone`, three icons (incl. `purpose:maskable`) |
| 6 | Dev server at `http://127.0.0.1:5173/life-portal/` | ✅ | HTTP 200 |
| 7 | Preview server at `http://127.0.0.1:4173/life-portal/` | ✅ | HTTP 200; all PWA assets reachable with correct MIME types |
| 8 | React mounts and renders | ✅ | Verified via Chrome DevTools MCP: sidebar, header, page content all rendered; zero console messages |
| 8 | Hash-route navigation | ✅ | Click → URL → content swap |
| 8 | Deep-link refresh | ✅ | `/#/notes` + browser reload → Notes still renders |
| 8 | Catch-all redirect | ✅ | `/#/nope` → `/#/` (Dashboard) |
| 8 | Service worker registers | ✅ | State `activated`, scope `/life-portal/`, scriptURL `/life-portal/sw.js` |
| 8 | Offline shell load | ✅ | With Chrome forced offline + reload, sidebar + Dashboard render from precache |
| 9 | Responsive at 500 px | ✅ | Sidebar `display:none`; bottom nav `display:flex`, 4 links (Settings excluded), gear 44 px tall |
| 9 | Responsive at 1440 px | ✅ | Sidebar `display:flex`, 240 px, 5 links, 44 px min-height per link; bottom nav `display:none` |

---

## 5. Bug found and fixed during verification

**Issue.** The dev server (`npm run dev`) served `<link rel="icon" href="/life-portal/life-portal/favicon.svg">` — the leading slash in `%BASE_URL%favicon.svg` was double-prefixed by Vite's dev HTML transform.

**Impact.** Cosmetic only. Favicon failed to load in dev. The production build was already correct; this affected only the development workflow.

**Fix.** `index.html` now uses a relative path `favicon.svg` (no leading slash, no `%BASE_URL%` interpolation). Vite resolves it correctly against the document URL in both dev and prod.

**Commit.** `d1b49a5`.

**Verification after fix.**
- Dev: `<link href="/life-portal/favicon.svg">`, direct fetch HTTP 200.
- Prod: `<link href="favicon.svg">` (relative); browser resolves against the `/life-portal/` document URL.
- Service worker precaches `/life-portal/favicon.svg` correctly.

---

## 6. Known limitations / follow-ups

Deferred items, tracked here so they aren't lost:

| Item | Source | Plan |
|---|---|---|
| `aria-label="Primary"` shared by `Sidebar` and `BottomNav` | Task 5 reviewer (Minor) | Phase 10 a11y review will rename to e.g. "Main navigation" / "Bottom navigation" |
| Workflow has top-level permissions (no per-job restriction) | Phase 1 broad review (Minor) | Hardening pass in Phase 9 or 10 if/when needed |
| Sidebar's "Settings" link is inlined after `navItems.map` | Phase 1 broad review (Minor) | Refactor when more nav items appear |
| Real PWA icons (current ones are solid `#2563eb` placeholders) | Plan §Phase 9 | Phase 9 polish; replace via `scripts/generate-placeholder-icons.mjs` or external tool |
| ESLint doesn't lint `*.mjs` (only `**/*.{ts,tsx}`) | Phase 1 broad review (Minor) | Widen lint config later if `scripts/` grows |
| `vitest.config.ts` uses `environment: 'node'` | Plan §9 | Fine — v1 has no component tests by design; pure-logic only |
| `<dialog>` focus trap degraded on iOS Safari < 15.4 | Spec §4.4 | Documented; revisit only if real users hit it |
| Two `node_modules` deprecation warnings (`source-map@0.8.0-beta`, `glob@11`) | npm install | Transitive deps of dev tools; not actionable |

None of these block deployment or Phase 2.

---

## 7. Manual steps remaining before Phase 2

### Step A — Final local verification on Node 24

```bash
cd /Users/I576891/Development/Playground/ultimate-app

# 1. Switch to Node 24 (reads .nvmrc)
nvm use            # or: nvm install   if Node 24 isn't installed yet
node --version     # expect v24.x.x

# 2. Fresh install on Node 24 (rebuilds native binaries for this Node major)
rm -rf node_modules
npm ci

# 3. Run the same checks CI will run
npm run lint
npm run format:check
npm run test:ci
npm run build
```

All four must exit zero. If any fail, do NOT deploy — paste the failing command + last ~20 lines of output and stop.

### Step B — Deploy to GitHub Pages

```bash
# 1. Create the repo on GitHub via the web UI:
#    - Name: life-portal
#    - Owner: your account
#    - Visibility: public or private (both work with Pages + Actions)
#    - Do NOT initialize with a README — we already have one locally

# 2. Add the remote and push
cd /Users/I576891/Development/Playground/ultimate-app
git remote add origin git@github.com:<your-username>/life-portal.git
git push -u origin main

# 3. Enable GitHub Pages
#    Repo → Settings → Pages → Build and deployment → Source: GitHub Actions

# 4. Wait for the workflow to finish
#    Repo → Actions tab → "Deploy to GitHub Pages" run → both build and deploy jobs green
```

### Step C — Verify the deployment

Visit `https://<your-username>.github.io/life-portal/` and check:

1. **Page loads** — sidebar (desktop) or bottom nav (mobile) renders, default route shows "Dashboard / Coming soon."
2. **Hash routes work** — click each nav item; URL becomes `…/#/tasks` etc.; content swaps. Refresh on `/#/notes` — still renders Notes.
3. **Catch-all** — visit `/#/foobar` — redirects to Dashboard.
4. **PWA install (phone):**
   - iOS Safari: tap Share → "Add to Home Screen" → confirm name "Life Portal", install. Launch from home screen — opens fullscreen, no browser chrome.
   - Android Chrome: a banner or three-dot-menu → "Install app" / "Add to Home Screen". Launch — opens as standalone.
5. **Offline (first load required):**
   - With the app installed and opened at least once, enable airplane mode and re-open the app. Shell should render.
   - Same test in a desktop browser: DevTools → Network → Offline → reload `/life-portal/`. Shell should render.

### Step D — Capture observations for Phase 2 planning

Have ready when you check back in:

- The live URL (so I can re-verify scope/SW registration against the production base).
- Any console messages or DevTools warnings on the deployed version (Application → Manifest, Application → Service Workers, Console tab).
- The PWA install experience (iOS Safari vs Android Chrome differ).
- Anything that didn't match what the verification report promised.

---

## 8. Criteria for approving Part 2 / Phase 2

Phase 2 (Core Data Layer) can begin once **all** of these are true:

- [ ] Final local verification on Node 24 (Step A) — all four `npm` commands exit zero.
- [ ] Code pushed to `<your-username>/life-portal` on GitHub.
- [ ] GitHub Pages enabled with **Source: GitHub Actions**.
- [ ] "Deploy to GitHub Pages" workflow run — both jobs (`build`, `deploy`) succeed (green).
- [ ] Live URL `https://<your-username>.github.io/life-portal/` loads and renders the shell.
- [ ] All five hash routes work on the live URL (`/#/`, `/#/tasks`, `/#/notes`, `/#/reminders`, `/#/settings`).
- [ ] PWA installs on at least one phone (iOS Safari or Android Chrome).
- [ ] App opens offline after the first online load (verified on phone or desktop DevTools).
- [ ] No new red errors in the deployed-page DevTools console.

Once all checked: I'll write **Part 2 of the plan — Phase 2: Core Data Layer** as `docs/superpowers/plans/2026-06-22-life-portal-part-2.md`, then execute it the same way (subagent per task, two-stage review, ledger updates).

Phase 2 will produce: `src/types.ts`, `src/lib/dates.ts`, `src/lib/id.ts`, `src/lib/storageHealth.ts`, `src/hooks/useLocalStorage.ts`, `src/hooks/useStorageHealth.ts`, `src/hooks/{useTasks,useNotes,useReminders}.ts`, plus `tests/dates.test.ts` (real unit tests, finally).

---

## 9. Files for resuming the session

If this session is compacted or restarted, these files restore full context:

- This checkpoint: `docs/superpowers/progress/2026-06-22-phase-1-checkpoint.md`
- Durable ledger: `.superpowers/sdd/progress.md`
- Design spec: `docs/superpowers/specs/2026-06-22-life-portal-design.md`
- Plan (Part 1 only so far): `docs/superpowers/plans/2026-06-22-life-portal.md`
- Git history: `git log --oneline` from any clone of the repo

Resume command at a new session: open this file and the ledger. The ledger lists every task that's `complete` — do NOT re-dispatch those.
