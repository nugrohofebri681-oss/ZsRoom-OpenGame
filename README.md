# ZsRoom — OpenGame Edition

A stylized 3D cozy life-simulation and exploration game set in a fictionalized
**Batuphat, Lhokseumawe (Aceh, Indonesia)**. Wake up in Zila's room, help Mak
with a small errand, walk Jalan Mesjid, shop at **TokoKita 24** and meet a
friend over *kopi sanger* at **Warkop Kupi Seulanga**.

Built with **Three.js + TypeScript + Vite**, and produced/verified with the
**[OpenGame](https://github.com/nexu-io/opengame)** agent toolchain (MCP
scaffold, validator, headless playtest, cover capture, metadata).
Everything you see and hear — models, textures, characters, animation, music,
SFX — is **original and generated procedurally in code**. No external art packs.

![Bedroom](docs/screenshots/01-bedroom-day.jpg)

| | |
|---|---|
| ![Street at sunset](docs/screenshots/09-street-sunset.jpg) | ![Warkop](docs/screenshots/12-warkop-interior.jpg) |
| ![Store](docs/screenshots/11-store-interior.jpg) | ![Mobile](docs/screenshots/15-mobile-gameplay-rafi.jpg) |

## Play

The game is a static web build — players need only a browser (desktop, Android,
mobile web). No Node, OpenGame, Blender or API keys are required to play.

Live build (GitHub Pages): see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for the
current URL and its verification status.

### Controls
| Desktop | Mobile |
|---|---|
| **WASD / arrows** move · **Shift** run | Left virtual joystick (push far = run) |
| **E / Space / Enter** interact · **1–4** pick dialogue choice | Round action button |
| **Q / R** rotate camera · right-drag orbit · **wheel** zoom | Drag screen to orbit · pinch to zoom |
| **I / Tab** bag · **Esc / P** pause & settings | 👜 and ❚❚ buttons |

`?quality=low|medium|high` in the URL overrides the graphics preset.

## Develop

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

```bash
npx vite preview --port 4174
```

```bash
node tests/e2e.mjs http://localhost:4174/ low
```

OpenGame toolchain (validate → playtest → cover → metadata) against the build —
see [docs/OPENGAME_INTEGRATION.md](docs/OPENGAME_INTEGRATION.md):

```bash
OPENGAME_DIR=/path/to/opengame MOTION_DATA_DIR=$HOME/.opengame/workspace node tools/opengame/sync.mjs
```

## Documentation
| Doc | Contents |
|---|---|
| [PROJECT_STATUS](docs/PROJECT_STATUS.md) | What is done / partial / planned, known defects |
| [GAME_DESIGN](docs/GAME_DESIGN.md) | Pillars, loop, systems, story |
| [WORLD_MASTER_PLAN](docs/WORLD_MASTER_PLAN.md) | Lhokseumawe → Sabang → Yogyakarta → Dream Home roadmap |
| [ART_BIBLE](docs/ART_BIBLE.md) | Palette, proportions, materials, lighting rules |
| [ARCHITECTURE](docs/ARCHITECTURE.md) | Code structure and runtime systems |
| [OPENGAME_INTEGRATION](docs/OPENGAME_INTEGRATION.md) | What OpenGame did, verified, and could not do |
| [ASSET_PIPELINE](docs/ASSET_PIPELINE.md) / [ASSET_LICENSES](docs/ASSET_LICENSES.md) | How assets are made; licenses |
| [QA_REPORT](docs/QA_REPORT.md) / [PERFORMANCE_REPORT](docs/PERFORMANCE_REPORT.md) | Real test results and measurements |
| [DEPLOYMENT](docs/DEPLOYMENT.md) / [NEXT_STEPS](docs/NEXT_STEPS.md) | Hosting and the continuation checkpoint |

## License
No license has been chosen yet — the repository owner retains all rights until one is added.
Third-party: three.js (MIT). See [ASSET_LICENSES](docs/ASSET_LICENSES.md).
