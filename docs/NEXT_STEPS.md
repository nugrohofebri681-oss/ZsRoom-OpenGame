# Next Steps — Continuation Checkpoint

**Current phase:** I (Delivery) of the first playable milestone is complete; Phase H polish can continue.
**Branch:** `main` · Remote: `https://github.com/nugrohofebri681-oss/ZsRoom-OpenGame`

## Resume in a new session
```bash
git clone https://github.com/nugrohofebri681-oss/ZsRoom-OpenGame.git && cd ZsRoom-OpenGame
```
```bash
npm install
```
```bash
npm run dev
```
Regression (after `npm run build` and `npx vite preview --port 4174 &`):
```bash
node tests/e2e.mjs http://localhost:4174/ low
```
Screenshots for visual QA:
```bash
node tools/capture.mjs http://localhost:4174/
```
OpenGame pipeline: see OPENGAME_INTEGRATION.md ("Re-running the OpenGame pipeline").

Tell the new session: *"Continue ZsRoom from docs/NEXT_STEPS.md; do not restart; keep e2e green."*

## Highest-priority next task
**Enable GitHub Pages** (owner action: Settings → Pages → Source: *GitHub Actions*), re-run the "Deploy to GitHub
Pages" workflow, then verify the URL on a real Android phone and a low-spec laptop and record FPS in
PERFORMANCE_REPORT.md.

## Then, in order
1. **Real-device performance pass**: measure Low/Medium on a mid-range Android; if < 30 FPS, reduce street
   shadows (shadow map 512 on Medium), lower foliage density, and merge NPC hair/face materials.
2. **Vertical movement**: add a height field / step-up (≤ 0.35 m) so porches and the warkop floor are walkable.
3. **Door animation**: swing the wall-embedded door leaf during the fade transition.
4. **Character upgrade** (optional, needs approval for paid generation): generate a rigged GLB via OpenGame
   `rig_retarget` and drive it with `vendor/HumanoidRigController.js`; keep `Character`'s public API.
5. **Chapter 2 – Kota Lhokseumawe** per WORLD_MASTER_PLAN (dimsum, dessert shop, clothing, mall exterior).
6. Weather: light rain state (particle quads + wet-road roughness + rain ambience).
7. Player activity animations: reading, phone, eating/drinking (clips exist for phone; add `eat`, `read`).

## Ground rules for continuing
- Keep all assets original/procedural or properly licensed (log in ASSET_LICENSES.md).
- Add a step to `tests/e2e.mjs` for every new location/interaction; keep 100 % passing.
- Never mark placeholders as complete in PROJECT_STATUS.md.
