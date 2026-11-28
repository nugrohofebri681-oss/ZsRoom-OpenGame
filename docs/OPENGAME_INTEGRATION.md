# OpenGame Integration

**Source:** https://github.com/nexu-io/opengame — verified revision `f17151f3cc7838ddbe13d9b94392e0f983fc341b`
(main, committed 2026-11-28). Installed from source per `docs/opengame-setup.md`.

## What was installed and verified (in the build container)
| Step | Command / tool | Result |
|---|---|---|
| Inspect README, setup guide, `install.sh` before running anything | read | Done. `install.sh` targets Codex; the source route was used instead |
| Dependencies + Studio build | `npm ci --include=optional`, `npm run build:studio` | ✅ exit 0 |
| Workspace | `MOTION_DATA_DIR=~/.opengame/workspace npm run prepare:account` | ✅ |
| Main skill (Skills CLI) | `npx skills@1.9.0 add …/tree/skills --skill opengame --global --agent claude-code --copy --yes` | ✅ installed to `~/.claude/skills/opengame` |
| Specialist workflow | `skills/openmotion-game/SKILL.md` + references (3C, 3D animation, stylization, gates, review rubric) | Read and applied (below) |
| MCP (stdio) | `node --experimental-strip-types mcp.ts` driven by `tools/opengame/mcp-client.mjs` (JSON-RPC) | ✅ `initialize` + `tools/list` → **39 tools**; `resources/read openmotion://workflow/game/start` ✅ |
| Capability discovery | `openmotion_capability_discover {action:"providers", modality:"3d"/"image"}` | All providers (Atlas Cloud, fal.ai, OpenDesign Cloud, WaveSpeed, OpenDesign account) **unavailable: API key / sign-in required** |

The cloud session could not register a new MCP server into its own tool list, so OpenGame's MCP tools were called
through a small, dependency-free stdio JSON-RPC client (`tools/opengame/mcp-client.mjs`) — the same server and
protocol a desktop Claude Code `mcpServers` entry would use.

## How OpenGame contributed to production
| OpenGame capability | Used for | Evidence |
|---|---|---|
| `openmotion_game_create` (`style:"3d"`) | Scaffolded the 3D draft; showed the vendored three **r170** runtime → this project pins `three@0.170.0` | draft `63362688-…` |
| openmotion-game skill: 3C `realtime-3d` contract | Invariants (finite positions, collision, camera clearance) → `window.__omGame.runSelfTests()`; portrait FOV adaptation; damped camera | `src/core/testhooks.ts`, `gameplay/camera.ts` |
| 3D animation reference | Cross-faded clips instead of bone snaps, stride-matched walk speed (no 30 Hz flicker), yaw-rate telemetry `kinematics.hero.maxYawRadPerSec` | `animation/clips.ts`, playtest assertion `smoothYaw` passed (9.56 rad/s ≤ 18) |
| Stylization + design docs | `design/plan.md`, `style.md`, `assets.csv` (with fallback reason), `verification.md` | `tools/opengame/design/` |
| `openmotion_game_write_files` | Uploads the production build + design docs into the draft | `tools/opengame/sync.mjs` |
| `openmotion_game_validate` | ESM import graph / CSP / file checks on the real build | **passed, 0 diagnostics** |
| `openmotion_game_playtest` | Headless Chrome, scripted `d`/`s` key walking, motion burst, scene changes via `sendAction`, self-tests, 390×844 overflow | see `tools/opengame/last-playtest.json` (local) and QA_REPORT |
| `openmotion_game_capture_cover` | 1280×720 cover at golden hour | draft `assets/cover.png` |
| `openmotion_game_update_meta` | Title/description/controls + zh-CN translation | ✅ |

`window.__omGame` follows OpenGame's contract: `getState()` (with `selfId`, `players{}`, `phase`), `getStats()`
(draw calls, triangles, FPS, `kinematics`), `sendAction()` (newGame, goto, place, time, quality, save, …) and
`runSelfTests()` (name → `{pass, detail}` map). The primary entry button is `#start`, as OpenGame expects.

## What OpenGame could not do here (honest limitations)
- **No AI media generation.** OpenGame's preferred route (generated focal art, PBR textures, BGM, and
  image-to-3D rigged GLB characters via `rig_retarget` + `HumanoidRigController.js`) needs a configured paid
  provider or an OpenDesign Plus account. None was configured and the brief forbids paid services without
  approval, so the skill's documented fallback — procedural Three.js visuals + WebAudio — was used and the
  reason recorded in `design/assets.csv`. **This is a fallback, not a generated-asset OpenGame build.**
- `HumanoidRigController.js` was not used because it drives *GLB* humanoid rigs; this build's characters are
  procedural Bone rigs with their own mixer. A future generated GLB can be dropped in (see NEXT_STEPS).
- The Studio web UI (`npm start`) was not used interactively; all work went through MCP.
- `openmotion_game_publish` (local catalog only), `openmotion_game_trailer`, WeChat export and `web_publish`
  (needs OpenDesign sign-in) were **not** run.
- Headless SwiftShader runs this game at ~3–6 FPS; OpenGame's `scriptedMovement` measurement therefore reflects
  slowed simulation, not real-device speed.

## Re-running the OpenGame pipeline
```bash
git clone --depth 1 https://github.com/nexu-io/opengame.git ~/opengame
```
```bash
cd ~/opengame && npm ci --include=optional && npm run build:studio && MOTION_DATA_DIR=$HOME/.opengame/workspace npm run prepare:account
```
```bash
cd /path/to/ZsRoom-OpenGame && npm run build && OPENGAME_DIR=$HOME/opengame MOTION_DATA_DIR=$HOME/.opengame/workspace node tools/opengame/sync.mjs
```
The draft id is cached in `tools/opengame/.game-id` (git-ignored; a new draft is created if missing).
To connect OpenGame to a desktop Claude Code instead, add the `mcpServers` entry from OpenGame's setup guide.
