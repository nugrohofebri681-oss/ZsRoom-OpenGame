# Deployment

The game is a static site (`dist/`, relative asset paths, no server, no secrets, no runtime API keys).

## GitHub Pages (configured, needs one owner click)
- Workflow: `.github/workflows/pages.yml` — on every push to `main`: `npm ci` → `npm run build` → upload `dist` → deploy.
- First run ([run 46123202412](https://github.com/nugrohofebri681-oss/ZsRoom-OpenGame/actions/runs/46123202412)):
  **build ✅ succeeded**, **deploy ❌ failed** because GitHub Pages is not yet enabled for the repository.
  Enabling it via the API was blocked from the build session.
- **To finish:** repository **Settings → Pages → Build and deployment → Source: "GitHub Actions"**, then
  Actions → "Deploy to GitHub Pages" → *Re-run jobs*. The site will be at
  `https://nugrohofebri681-oss.github.io/ZsRoom-OpenGame/` — **not live or verified yet**.
- The repository is currently **public** (as created by the owner); Pages on a public repo is free.

## Any static host
```bash
npm ci && npm run build
```
Upload the contents of `dist/` to Netlify, Vercel (framework: "Other", output `dist`), Cloudflare Pages, or any
web server. Paths are relative, so sub-folders work.

## Local preview of the production build
```bash
npx vite preview --port 4174
```

## Inside OpenGame Studio
`node tools/opengame/sync.mjs` writes the build into an OpenGame workspace draft; open the Studio's `/game`
page and play it there. Public OpenDesign hosting (`web_publish`) requires an OpenDesign sign-in and was not used.

## Checklist (verified on the build in this session)
- [x] `npm run build` succeeds locally and in GitHub Actions
- [x] Relative asset paths (`base: './'`), works from `vite preview` and OpenGame's play route
- [x] No console errors or failed requests in the e2e run
- [x] Mobile viewport 844×390 and 390×844 without horizontal overflow
- [x] PWA manifest + icon
- [ ] Live Pages URL verified (pending owner enabling Pages)
