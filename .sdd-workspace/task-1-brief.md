# Task 1 Brief: Scaffold project + Node pin + git init

You are an implementer subagent. This is the first task of a new project: there is currently no git repo, no `package.json` — just an empty directory at `/Users/I576891/Development/Playground/ultimate-app/` plus a `docs/` folder with planning docs.

## Project context (read once, then ignore)

We're building **Life Portal** — a personal life-management PWA (React + Vite + TypeScript + HashRouter + vite-plugin-pwa, deploys to GitHub Pages). Your task is **only** to scaffold the Vite project, pin Node, add `.gitignore` / `.editorconfig` / `README.md`, run `npm install`, verify dev server, and `git init` + first commit.

You do not need to read the spec or the full plan. Everything you need is below.

## Working directory

`/Users/I576891/Development/Playground/ultimate-app/`

It currently contains only `docs/superpowers/specs/2026-06-22-life-portal-design.md` and `docs/superpowers/plans/2026-06-22-life-portal.md`. Do NOT delete those.

## Global constraints (binding)

- **Node version:** 24. The `.nvmrc` file must contain exactly `24` (single line).
- **Repo name:** `life-portal` is the *deployed* base path constant in a later task; the actual local directory name is irrelevant. **Do NOT rename** the working directory.
- The scaffold MUST live at the repo root, NOT inside a `life-portal/` subdirectory. (See plan's "move scaffolded contents up one level" step.)

## Exact steps (from the plan)

### Step 1 — Scaffold

```bash
cd /Users/I576891/Development/Playground/ultimate-app
npm create vite@latest life-portal -- --template react-ts
```

Then move contents up one level so the repo root *is* the project:

```bash
cd life-portal
shopt -s dotglob
mv * ..
cd ..
rmdir life-portal
```

Note: `mv * ..` with `dotglob` set should also move hidden files. Verify after the move that there is no leftover `life-portal/` subdirectory, and that the parent (the working directory) now contains `package.json`, `index.html`, `src/`, etc.

### Step 2 — Pin Node version

Create `.nvmrc` containing exactly:

```
24
```

(One line, with a trailing newline.)

### Step 3 — Append to `.gitignore`

The Vite scaffold already created a `.gitignore`. **Append** (do not replace) these lines to the bottom of it:

```
.DS_Store
.env
.env.*
!.env.example
coverage/
```

### Step 4 — Create `.editorconfig`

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

### Step 5 — Replace `README.md`

**Important transcription note:** the README content includes triple-backtick code fences. The plan's example escapes them with backslashes, which is wrong for the actual file — the file should contain *real* backticks. The simplest way to author this file safely is via heredoc:

```bash
cat > README.md <<'EOF'
# Life Portal

Personal life-management PWA — local-first, offline-capable, GitHub Pages hosted.

## Requirements

- Node 24 (see `.nvmrc`)

## Development

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # outputs dist/
npm run preview      # serves dist/ locally with PWA active
npm run lint
npm run test
npm run format
```

## Deployment

Pushed to `main` → GitHub Actions builds and deploys to GitHub Pages.

The base path is controlled by `BASE_PATH` in `vite.config.ts`. Renaming the repo requires updating that one constant.
EOF
```

Use single-quoted heredoc (`<<'EOF'`) to prevent shell variable interpolation. Verify after writing that the README contains literal triple-backticks around `bash`, not escaped backticks.

### Step 6 — Install and verify

```bash
npm install
npm run dev
```

Start the dev server, confirm it starts on port 5173 without errors, then stop it (Ctrl-C or kill the process). You can do this by running `npm run dev` in the background, checking output for "ready in" / "Local:", then killing it. Or use a short timeout.

A reliable approach:

```bash
npm run dev > /tmp/vite-dev.log 2>&1 &
DEV_PID=$!
sleep 5
cat /tmp/vite-dev.log
kill $DEV_PID 2>/dev/null || true
wait $DEV_PID 2>/dev/null || true
```

Confirm the log mentions `Local:` and a `5173` URL.

### Step 7 — Initialize git and commit

```bash
git init
git branch -M main
git add -A
git commit -m "chore: scaffold Vite + React + TypeScript project"
```

Use these exact commands. Do NOT add any other commits in this task.

## Report file

After completing all steps, write your full report to:

`/Users/I576891/Development/Playground/ultimate-app/.sdd-workspace/task-1-report.md`

The report must include:

- **Status:** DONE, DONE_WITH_CONCERNS, NEEDS_CONTEXT, or BLOCKED
- **Files created** (list)
- **Files modified** (list — should be only `.gitignore` for this task)
- **Commands run** (each with one-line summary of result)
- **Dev server verification** (the relevant lines from the Vite log)
- **Git commit hash** (output of `git rev-parse HEAD`)
- **`git ls-files` output** so the reviewer can see what's tracked
- **Deviations from plan** (any, even small)
- **Concerns** (anything you noticed that the reviewer should look at)

Return to the controller only:
- Final status
- Short summary (3–5 lines)
- The commit SHA
- The report file path

Do not paste the file lists or the dev-server log back to the controller — those are in the report.

## Verification checklist (perform before reporting DONE)

- [ ] No `life-portal/` subdirectory remains; scaffold is at the root.
- [ ] `package.json`, `index.html`, `src/main.tsx`, `vite.config.ts` (or `.js`), `tsconfig.json` (or `tsconfig.app.json`) all exist at the root.
- [ ] `.nvmrc` exists at the root and contains exactly `24\n`.
- [ ] `.gitignore` contains the original Vite lines AND the appended ones (`.DS_Store`, `.env`, etc).
- [ ] `.editorconfig` exists with the content above.
- [ ] `README.md` exists with the project description and contains real triple-backticks (not escaped).
- [ ] `docs/` folder is intact (still contains the spec and plan files).
- [ ] `npm install` succeeded.
- [ ] `npm run dev` started successfully on port 5173.
- [ ] `git status` reports a clean working tree after the commit.
- [ ] `git log --oneline` shows exactly one commit with message starting "chore: scaffold".
