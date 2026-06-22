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
