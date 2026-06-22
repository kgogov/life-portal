# Life Portal — Design Spec (v1)

**Date:** 2026-06-22
**Status:** Approved — ready for implementation planning
**Repo:** `life-portal`

A personal, local-first, offline-capable life-management web app: capture and organize tasks, personal notes, and recurring maintenance reminders. Phase 2 adds Budget, Goals, and Routine.

---

## 1. Goals & Constraints

**Purpose.** A daily-use personal portal for capturing and remembering personal information — tasks, knowledge, and recurring maintenance reminders — installed as a PWA on phone and desktop.

**Constraints (user-confirmed):**
- Simple, understandable, maintainable for a beginner-to-intermediate developer.
- Local-first; no backend, no authentication, no cross-device sync in v1.
- Hostable on GitHub Pages.
- Fully responsive, mobile-first.
- Card-based, minimalistic UI.
- Accessibility considered from the start.
- Avoid unnecessary complexity; YAGNI ruthlessly.

**Non-goals for v1:** sync, auth, notifications, markdown rendering, dark mode, drag-reorder, undo, analytics, error reporting, custom domain, staging environment.

---

## 2. Tech Stack

- **React + Vite + TypeScript** — current stable React from the Vite `react-ts` template (do not hard-pin a major version).
- **react-router-dom** (v7, used via its v6-compatible API — `HashRouter`, `Routes`, `Route`, `NavLink`, `Outlet`, `Link`, `Navigate`) required for GitHub Pages deep-link compatibility.
- **CSS Modules** — one `.module.css` per component; no UI framework, no Tailwind.
- **vite-plugin-pwa** with `registerType: 'prompt'` and a generated service worker (no custom SW code).
- **date-fns** — date arithmetic, parsing, formatting.
- **Native `crypto.randomUUID()`** — no `uuid` dependency.
- **No state management library.** React hooks + a custom `useLocalStorage` hook.
- **No UI component library.** Handmade primitives.

**Tooling.** ESLint (flat config) + Prettier (default config) + EditorConfig + Vitest. Node **24** (`.nvmrc`, CI).

**Rationale.** Every dependency is either part of React's standard playbook or a small single-purpose utility. The build story is `npm run dev` / `npm run build`. Six months from now nothing in the dependency list should be surprising.

---

## 3. Storage & Data Model

### 3.1 Storage layout (localStorage)

One key per collection plus a meta key:

```
life-portal:tasks       → Task[]
life-portal:notes       → Note[]
life-portal:reminders   → Reminder[]
life-portal:meta        → { schemaVersion: 1, lastBackupAt?: string }
```

Rationale:
- Independent reads/writes per section.
- Easier to inspect in DevTools.
- If one key gets corrupted, the others are intact.

**Why not IndexedDB in v1.** Data volume is tiny (kilobytes). IndexedDB's async API would force every read through `useEffect`. We move to IndexedDB if Notes ever holds large/rich content (images, long documents).

**Schema versioning.** `meta.schemaVersion` starts at `1`. Future migrations branch on this; v1 only stamps it.

### 3.2 Type definitions

```ts
// src/types.ts

export type ISODate = string;       // "2026-06-22" — local calendar date, NOT a UTC timestamp
export type ISODateTime = string;   // "2026-06-22T14:30:00.000Z" — full instant
export type UUID = string;

export type TaskPriority = 'low' | 'medium' | 'high';

export interface Task {
  id: UUID;
  title: string;
  notes?: string;
  priority: TaskPriority;
  dueDate?: ISODate;          // optional, date-only
  completed: boolean;
  completedAt?: ISODateTime;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface Note {
  id: UUID;
  title: string;
  body: string;               // plain text in v1
  tags: string[];             // empty array = untagged
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export type IntervalUnit = 'days' | 'weeks' | 'months';

export interface Reminder {
  id: UUID;
  title: string;
  notes?: string;
  intervalValue: number;
  intervalUnit: IntervalUnit;
  lastDoneAt: ISODate;        // editable on create; defaults to today
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}
// nextDueAt is derived (addInterval(lastDoneAt, intervalValue, intervalUnit)).
// status is derived at render time.
```

### 3.3 Behavior rules

**Task completion toggle.**
- `completed: true` → set `completedAt = new Date().toISOString()`.
- `completed: false` → clear `completedAt` (set to `undefined`).
- `updatedAt` is updated in both cases.

**Reminder `lastDoneAt`.**
- On create, the form's `lastDoneAt` field defaults to today but accepts any past date (future dates are rejected via inline validation).
- "Mark done" sets `lastDoneAt` to today and recomputes `nextDueAt`.

**Reminder status (canonical rules).** Let `today = getTodayISODate()` and `due = nextDueAt(reminder)`.

- `overdue` — `due < today`
- `due-today` — `due === today`
- `upcoming` — `due > today` AND `due <= addInterval(today, 7, 'days')` (inclusive — covers today+1 through today+7)
- `later` — `due > today + 7 days`

"Next 7 days" is **inclusive of the next 7 calendar days**, **exclusive of today** (today is already covered by `due-today`).

**Task sort order (v1, canonical).**
1. Incomplete tasks before completed tasks.
2. Within each group: tasks with a `dueDate` before tasks without.
3. Within dated tasks: earlier `dueDate` first.
4. Tiebreaker on priority: `high` > `medium` > `low`.
5. Final tiebreaker: newer `createdAt` first.

### 3.4 Centralized date utilities (`src/lib/dates.ts`)

All date logic lives here. Critical rule documented at the top of the file:
> `ISODate` ("YYYY-MM-DD") is a local calendar date. Never construct it via `new Date("YYYY-MM-DD")` — the browser parses that as UTC midnight, off-by-one in negative timezones. Use the helpers below.

Public surface:
- `getTodayISODate(): ISODate`
- `addInterval(date: ISODate, value: number, unit: IntervalUnit): ISODate`
- `daysUntil(date: ISODate): number` (negative = past)
- `compareISODate(a: ISODate, b: ISODate): -1 | 0 | 1`
- `getReminderStatus(reminder: Reminder): 'overdue' | 'due-today' | 'upcoming' | 'later'`
- `getNextDueAt(reminder: Reminder): ISODate`

### 3.5 `useLocalStorage` (single source of persistence complexity)

```ts
type Status = 'ok' | 'empty' | 'corrupted';
function useLocalStorage<T>(key: string, initial: T): [T, (next: T | ((prev: T) => T)) => void, Status]
```

Behavior:
- On mount, read the key.
  - Missing → status `'empty'`, return `initial`. **Does NOT write to storage.**
  - Parse error → status `'corrupted'`, return `initial`. **Does NOT overwrite the corrupted raw value.** The raw string is held in a module map so recovery UI can expose it.
  - Success → status `'ok'`, return parsed value.
- `setValue` writes the new value as JSON and flips status to `'ok'`.
- Quota-exceeded writes surface a toast: "Storage full — export a backup and delete old items."
- Every status transition publishes to a **module-level storage-health registry** so `useStorageHealth` can react without holding entity data.

### 3.6 Storage health registry (`src/lib/storageHealth.ts`)

- Module-level plain object: `{ [storageKey: string]: Status }`.
- Tiny pub/sub: `subscribe(listener)`, `getSnapshot()`, `setStatus(key, status)`.
- Consumed via `useSyncExternalStore` inside `useStorageHealth()`.
- `useStorageHealth` returns only `{ [key]: Status }` plus aggregated `hasCorruption: boolean`. It does **not** call `useTasks` / `useNotes` / `useReminders`, so no duplicate in-memory entity copies exist.

### 3.7 JSON backup (export / safe-replace import)

**Export.** "Export backup" button generates `life-portal-backup-YYYY-MM-DD.json`:

```json
{
  "schemaVersion": 1,
  "exportedAt": "2026-06-22T14:30:00.000Z",
  "appVersion": "0.1.0",
  "tasks":     [...],
  "notes":     [...],
  "reminders": [...]
}
```

**Import (safe replace — NOT transactional).** Pipeline:
1. Parse the uploaded file as JSON. On failure → user-facing error, stop.
2. **Validate before any write:**
   - `schemaVersion` exists and is supported (currently `1`).
   - `tasks`, `notes`, `reminders` are arrays.
   - Each item has its required fields and correct field types.
3. Show "Replace all current data?" confirmation.
4. **Snapshot** current localStorage values in memory (and offer them as a download before proceeding).
5. Write each collection.
6. If any write fails → restore from the in-memory snapshot, show error.

Documented as **"safe replace, not transactional."** localStorage is not a database; rollback is best-effort, not guaranteed.

**No merge in v1.** Merge is a UX rabbit hole (duplicate detection, conflict resolution). Phase 2.

### 3.8 Corrupted-data recovery

- A `StorageHealthBanner` appears at the top of every page when any collection's status is `'corrupted'`.
- Settings page exposes per-collection recovery actions:
  - **Show raw data** — view the unparseable string.
  - **Export raw data** — download the unparseable string as `.txt`.
  - **Reset this collection** — single hard confirm, then write `[]`.
- The app never silently overwrites corrupted data on load.

---

## 4. Architecture & Components

### 4.1 High-level shape

```
<App>
├─ HashRouter
├─ StorageHealthBanner   (visible only when any collection is corrupted)
├─ UpdateAvailableToast  (visible only when PWA update is ready)
└─ <Layout>
    ├─ <Sidebar>    (desktop, ≥ 768px)
    ├─ <BottomNav>  (mobile, < 768px)
    └─ <Routes>
        ├─ /            → <DashboardPage>
        ├─ /tasks       → <TasksPage>
        ├─ /notes       → <NotesPage>
        ├─ /reminders   → <RemindersPage>
        ├─ /settings    → <SettingsPage>
        └─ *            → redirect to /
```

### 4.2 Hook ownership rule

**Page-level components own data.** Each page calls its entity hook(s) exactly once and passes items + handlers down to children via props.

- `TasksPage` calls `useTasks()`.
- `NotesPage` calls `useNotes()`.
- `RemindersPage` calls `useReminders()`.
- `DashboardPage` is itself a page-level consumer and **may** call all three (`useTasks`, `useNotes`, `useReminders`). The "avoid duplicate hook instances" rule only forbids nested components from re-calling the same hooks — they must receive data via props.
- `SettingsPage` may call all three for export/import.

### 4.3 Custom hooks (`src/hooks/`)

- `useLocalStorage<T>(key, initial)` — generic; returns `[value, setValue, status]`. Publishes status changes to the storage-health registry.
- `useTasks()` — exposes `{ tasks, add, update, remove, toggleComplete, status }`.
- `useNotes()` — exposes `{ notes, add, update, remove, status }`.
- `useReminders()` — exposes `{ reminders, add, update, remove, markDone, status }`.
- `useStorageHealth()` — subscribes to the storage-health registry only; returns `{ statusByKey, hasCorruption }`.

Each entity hook is ~60–80 lines: persistence + CRUD + one or two domain operations (`toggleComplete`, `markDone`).

### 4.4 Component inventory

**Pages (5):** `DashboardPage`, `TasksPage`, `NotesPage`, `RemindersPage`, `SettingsPage`.

**UI primitives (`src/components/ui/`):**
- `Button` (variants: primary, secondary, ghost, danger; sizes: sm, md)
- `Card`, `CardHeader`, `CardBody`
- `Modal` (built on the native `<dialog>` element; ESC + backdrop + focus restore)
- `ConfirmDialog` (on top of `Modal`)
- `TextField`, `TextArea`, `Select`, `DateField`, `NumberField`
- `Banner` (kinds: info, warning, error)
- `EmptyState`
- `Tag`
- `IconButton`

**Modal accessibility (pragmatic).** Uses the browser `<dialog>` element with `showModal()`:
- ESC closes — browser-provided.
- Backdrop click closes — wired with one click handler.
- Focus moves inside on open — browser-provided.
- Focus trap while open — browser-provided.
- Focus restored to the triggering element on close — one `useEffect`.

**Known limitation:** older iOS Safari (<15.4) has limited `<dialog>` support. On those (now-rare) browsers Tab may escape the dialog. Acceptable for v1; revisit if real users hit it.

**Section-specific components:**
- `tasks/`: `TaskItem`, `TaskFormModal`, `TaskFilters`
- `notes/`: `NoteItem`, `NoteFormModal`, `NoteSearchBar`
- `reminders/`: `ReminderItem`, `ReminderFormModal`, `ReminderStatusBadge`
- `system/`: `StorageHealthBanner`, `UpdateAvailableToast`
- `layout/`: `Layout`, `Sidebar`, `BottomNav`

### 4.5 Routing

```tsx
<HashRouter>
  <Routes>
    <Route element={<Layout />}>
      <Route index element={<DashboardPage />} />
      <Route path="tasks"     element={<TasksPage />} />
      <Route path="notes"     element={<NotesPage />} />
      <Route path="reminders" element={<RemindersPage />} />
      <Route path="settings"  element={<SettingsPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
  </Routes>
</HashRouter>
```

URLs look like `https://<username>.github.io/life-portal/#/tasks`.

### 4.6 Responsive strategy

- Mobile-first CSS, breakpoint at **768px**.
- < 768px: bottom tab bar, single-column lists, full-width modals.
- ≥ 768px: left sidebar, multi-column dashboard grid, centered modals.
- Touch targets ≥ 44×44 px (WCAG 2.5.5).
- Lists use `min-width: 0` to prevent overflow on narrow screens.

### 4.7 Accessibility baseline

- Semantic HTML: `<nav>`, `<main>`, real `<button>` elements.
- Every interactive element has a visible label or `aria-label`.
- Form errors via `aria-describedby` → error text.
- Color is never the sole carrier of meaning.
- Keyboard reachable end-to-end (Tab + Enter/Space).
- Honor `prefers-reduced-motion`.

### 4.8 Theming

- Light theme only in v1.
- CSS custom properties at `:root` (`--color-bg`, `--color-text`, `--color-primary`, …) so dark mode is a Phase 2 toggle, not a refactor.

---

## 5. Hosting, PWA & Build Pipeline

### 5.1 GitHub Pages — project site

- Repo: `life-portal`.
- URL: `https://<username>.github.io/life-portal/`.
- **Single source of truth for base path:** a `BASE_PATH` constant in `vite.config.ts`, used for Vite's `base`, PWA manifest `scope`, and `start_url`. **Changing the repo name requires changing this one value.**
- Hash routing avoids GitHub Pages' SPA 404 problem; no `404.html` fallback trick.

### 5.2 PWA configuration

`vite-plugin-pwa` settings:

```ts
VitePWA({
  registerType: 'prompt',
  workbox: {
    globPatterns: ['**/*.{js,css,html,ico,png,svg,webp}'],
    cleanupOutdatedCaches: true,
    // No runtime caching strategies — no remote API calls exist in v1.
  },
  manifest: {
    name: 'Life Portal',
    short_name: 'Life Portal',
    description: 'Personal life-management portal',
    theme_color: '#2563eb',           // placeholder; tweak with styles
    background_color: '#ffffff',
    display: 'standalone',
    start_url: BASE_PATH,
    scope:     BASE_PATH,
    orientation: 'portrait',
    icons: [
      { src: 'icons/icon-192.png',          sizes: '192x192', type: 'image/png' },
      { src: 'icons/icon-512.png',          sizes: '512x512', type: 'image/png' },
      { src: 'icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
})
```

Add `/// <reference types="vite-plugin-pwa/client" />` in `src/vite-env.d.ts` so `useRegisterSW` types resolve.

**Update flow.** Service worker installs new version in background. `useRegisterSW` fires `needRefresh`. `<UpdateAvailableToast>` shows a non-blocking "New version — Reload" prompt. Reload only when the user clicks. Open forms are never interrupted.

**Icon assets.** 3 PNG files (192, 512, 512-maskable). Placeholder monogram in Phase 1; replaceable later without code changes.

### 5.3 GitHub Actions deploy

`.github/workflows/deploy.yml` — runs on push to `main`:

```yaml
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
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npm run lint
      - run: npm run test -- --run
      - run: npm run build
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with: { path: dist }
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

Repo Settings → Pages → Source: **GitHub Actions**.

### 5.4 App version

Source of truth: **`package.json` version**, exposed to the app via Vite's `define` (or `import.meta.env.VITE_APP_VERSION` populated at build time from `process.env.npm_package_version`). Settings page renders this value. No hand-maintained constant.

### 5.5 Local dev workflow

```
npm install
npm run dev          # http://localhost:5173, hot reload, PWA disabled
npm run build        # outputs dist/
npm run preview      # serves dist/ locally, PWA active
npm run lint
npm run test
npm run format       # Prettier write
npm run format:check
```

PWA service worker is disabled in `dev` mode (vite-plugin-pwa default). To test the installable PWA locally, run `build && preview`.

### 5.6 Files committed at the root

```
.github/workflows/deploy.yml
.editorconfig
.gitignore                  # node_modules, dist, .DS_Store, .env*
.nvmrc                      # 24
.prettierrc                 # minimal/default
eslint.config.js            # extends eslint-config-prettier so ESLint stays out of formatting's way
index.html
package.json
README.md
tsconfig.json
vite.config.ts              # exports BASE_PATH
```

### 5.7 Future migration triggers (when to leave GitHub Pages + localStorage)

| Trigger | Move to | Why |
|---|---|---|
| Same data on phone + laptop | Supabase (free tier) | Needs server-side data + auth. |
| Cross-device push notifications | Supabase or Firebase + a web push service | Push needs server-issued keys. |
| Notes contain images/files | Supabase Storage or Cloudflare R2 | localStorage can't hold blobs. |
| Multi-user (shared with family) | Supabase | Need auth + row-level security. |
| Data > ~3 MB JSON | IndexedDB first | Postpones the sync problem. |

**Recommended future backend: Supabase, not Firebase.** Plain Postgres + a JS client is easier to reason about and easier to leave.

---

## 6. MVP Scope (v1) — single source of truth

| Area | In v1 | Deferred (Phase 2+) |
|---|---|---|
| **Dashboard** | Today's tasks, Due/Overdue/Upcoming-7d reminders, Recent notes, quick "Add task" | Goals/Routine/Budget summaries, customizable widgets |
| **Tasks** | CRUD; title, notes, priority (low/med/high), optional due date, complete toggle, filter All/Active/Completed, canonical sort | Subtasks, recurrence, tags, drag-reorder, batch ops |
| **Notes** | CRUD; title, plain-text body, tags, search title/body, filter by tag | Markdown rendering, attachments, folders, links |
| **Reminders** | CRUD; title, notes, interval (N days/weeks/months), editable `lastDoneAt`, "Mark done", status badge | Day-of-week/month rules, notifications, completion history |
| **Settings** | JSON export, safe-replace import, storage health, app version, per-collection recovery | Theme switcher, customization |
| **App-wide** | PWA install, offline, update prompt, responsive nav, light theme, a11y baseline | Dark mode, sync, auth, undo |

### 6.1 v1 "done" criteria

1. Installable as PWA on phone and desktop.
2. Tasks, Notes, Reminders have working CRUD.
3. Dashboard shows today's tasks + due reminders + recent notes.
4. Export → wipe → import recovers data exactly.
5. App works offline.
6. Update prompt appears on real version bumps.
7. Keyboard navigation works end-to-end.
8. Touch targets ≥ 44 px; layout works at 320 px and 1440 px.
9. CI green (lint + tests) on `main`.
10. Auto-deployed to GitHub Pages on push.

---

## 7. Folder Structure

```
life-portal/
├── .github/workflows/deploy.yml
├── public/
│   ├── icons/
│   │   ├── icon-192.png
│   │   ├── icon-512.png
│   │   └── icon-512-maskable.png
│   └── favicon.svg
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── vite-env.d.ts
│   ├── types.ts
│   ├── components/
│   │   ├── layout/{Layout,Sidebar,BottomNav}.tsx + *.module.css
│   │   ├── ui/{Button,Card,Modal,ConfirmDialog,TextField,TextArea,Select,DateField,NumberField,Banner,EmptyState,Tag,IconButton}.tsx + *.module.css
│   │   ├── tasks/{TaskItem,TaskFormModal,TaskFilters}.tsx
│   │   ├── notes/{NoteItem,NoteFormModal,NoteSearchBar}.tsx
│   │   ├── reminders/{ReminderItem,ReminderFormModal,ReminderStatusBadge}.tsx
│   │   └── system/{StorageHealthBanner,UpdateAvailableToast}.tsx
│   ├── pages/{DashboardPage,TasksPage,NotesPage,RemindersPage,SettingsPage}.tsx
│   ├── hooks/{useLocalStorage,useTasks,useNotes,useReminders,useStorageHealth}.ts
│   ├── lib/{dates,reminders,backup,storageHealth,id}.ts
│   └── styles/{reset,tokens,global}.css
├── tests/{dates,reminders,backup}.test.ts
├── .editorconfig
├── .gitignore
├── .nvmrc
├── .prettierrc
├── eslint.config.js
├── index.html
├── package.json
├── README.md
├── tsconfig.json
└── vite.config.ts
```

---

## 8. Implementation Phases

Each phase is independently shippable.

**Phase 1 — Project foundation.** Scaffold via Vite `react-ts`. Add ESLint/Prettier/EditorConfig, react-router-dom, date-fns, vite-plugin-pwa. Set up `BASE_PATH` in `vite.config.ts`. Add placeholder icons and manifest. CSS tokens + reset. `Layout` + `Sidebar` + `BottomNav` with stub pages. `.github/workflows/deploy.yml`. **Done when:** the empty shell installs as a PWA on phone and works offline.

**Phase 2 — Core data layer.** `src/types.ts`. `src/lib/dates.ts` + tests. `src/lib/id.ts`. `src/lib/storageHealth.ts`. `useLocalStorage` with status reporting. `useStorageHealth`. `useTasks` / `useNotes` / `useReminders` (CRUD only). **Done when:** tests pass and stub pages write correctly to localStorage.

**Phase 3 — UI primitives.** All `components/ui/` primitives. Temporary `/playground` route to visually verify each one on mobile and desktop. ESC/backdrop/focus restore confirmed in `Modal`. **Done when:** every primitive renders correctly across viewports.

**Phase 4 — Tasks page.** `TasksPage` + `TaskItem` + `TaskFormModal` + `TaskFilters`. Full CRUD, canonical sort, filter All/Active/Completed. **Done when:** tasks work end-to-end on phone and desktop and survive reload.

**Phase 5 — Notes page.** `NotesPage` + `NoteItem` + `NoteFormModal` + `NoteSearchBar`. Tag chips, title/body search, tag filter. **Done when:** notes work end-to-end across viewports.

**Phase 6 — Reminders page.** `src/lib/reminders.ts` + tests for status / next-due. `RemindersPage` + `ReminderItem` + `ReminderFormModal` + `ReminderStatusBadge`. Grouped by Overdue / Due today / Upcoming (7 days) / Later. Editable `lastDoneAt` on create. **Done when:** simulated time changes flip status correctly.

**Phase 7 — Dashboard.** `DashboardPage` with three cards (Today's tasks, Due reminders, Recent notes) and a quick "Add task" button. **Done when:** dashboard reflects live data from the three entity hooks.

**Phase 8 — Settings + backup.** `SettingsPage`. Export JSON. Safe-replace import per §3.7. Storage health display + Show raw data + Reset collection. **Done when:** export → wipe → import restores exact state.

**Phase 9 — PWA polish.** Verify offline. Wire `UpdateAvailableToast` to `useRegisterSW`. Real install test on iOS Safari and Android Chrome. README updated. **Done when:** installs cleanly on both mobile platforms and the update prompt fires on real version bumps.

**Phase 10 — A11y + responsive review.** Keyboard pass, screen-reader smoke test, touch-target audit, color-contrast audit. **Done when:** keyboard-only run and mobile run both feel correct.

---

## 9. Testing Strategy

Deliberately small. Personal app, single user.

- **Vitest** for unit tests (Vite-native, near-zero config).
- **Three test files only:**
  - `tests/dates.test.ts` — `addInterval` across DST boundaries, `compareISODate`, `daysUntil` edge cases, `getTodayISODate` shape.
  - `tests/reminders.test.ts` — `getReminderStatus` boundaries (overdue / due-today / upcoming / later), `getNextDueAt` correctness.
  - `tests/backup.test.ts` — `validateBackup` rejects bad schemas, round-trip export→import preserves all fields.
- **No component tests, no E2E in v1.** Expand only if a specific bug requires it.
- Tests run in CI on every push: `npm run test -- --run`.

---

## 10. Phase-2 Roadmap (post-MVP, context only)

In rough priority order:
1. **Budget Tracker** — schema, categories, monthly views, simple charts.
2. **Goals** — short/long-term, progress, optional links from tasks.
3. **Routine** — dedicated daily/weekly routine page (until then, use Notes or Reminders).
4. **Markdown in Notes**, **dark mode**, **day-of-week reminders**, **browser notifications**, **Supabase sync** — driven by surfaced need, not speculation.

---

## 11. Glossary of Key Decisions

| Decision | Choice | Locked in |
|---|---|---|
| Framework | React + Vite + TypeScript | §2 |
| Styling | CSS Modules | §2 |
| Routing | HashRouter | §2, §5.1 |
| State management | Hooks + custom `useLocalStorage` | §2, §4.3 |
| Storage | localStorage, one key per collection | §3.1 |
| Date strings | `ISODate` = local "YYYY-MM-DD", centralized in `lib/dates.ts` | §3.4 |
| Reminder logic | Interval-only (days/weeks/months) | §3.2, §3.3 |
| Import strategy | Safe replace (snapshot + validate + write + on-fail-restore) | §3.7 |
| Storage health | Module-level registry + `useSyncExternalStore` | §3.6 |
| Modal | Native `<dialog>` element | §4.4 |
| PWA update | `registerType: 'prompt'`, user-initiated reload | §5.2 |
| Hosting | GitHub Pages project site, Actions deploy | §5.1, §5.3 |
| Node | 24 | §5.3 |
| Repo name & base path | `life-portal`, single `BASE_PATH` constant in `vite.config.ts` | §5.1 |
| App version source | `package.json` via `import.meta.env` | §5.4 |
| Tests | 3 small Vitest files | §9 |
