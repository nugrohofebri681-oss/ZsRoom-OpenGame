# QA Report

Date: 2026-11-28 · Build: production (`npm run build`, served by `vite preview`) · Browser: Playwright Chromium,
headless, SwiftShader (software GL) · Harness: `tests/e2e.mjs` (Low preset for speed; High used for screenshots).

## Result: 30 / 30 automated checks passed
| # | Scenario | Result | Evidence |
|---|---|---|---|
| 1 | Main menu loads | PASS | `#menu`, `#start` present |
| 2 | New game starts (real click on `#start`) | PASS | scene=bedroom |
| 3 | Bedroom renders | PASS | 142 draw calls, ~98k tris |
| 4 | Character responds to WASD | PASS | moved 1.70 m |
| 5 | Collision (bed + desk) | PASS | stopped at bed x=0.01, desk z=-1.11 |
| 6 | Bed interaction (sit/stand) | PASS | seated, anim `sit`, stood up |
| 6b | Wardrobe UI changes outfit | PASS | f_home → f_daily |
| 7 | Desk interaction | PASS | anim `sitDesk` |
| 8 | Light switch | PASS | false → true |
| 9 | Bedroom exit | PASS | |
| 10 | House interior loads | PASS | |
| 10b | Dialogue + quest start (Mak) | PASS | quest active, Rp50k → Rp70k |
| 11 | Exterior transition | PASS | |
| 12 | Neighbourhood traversable (held keys across road) | PASS | z -6.4 → 6.5 |
| 13 | Store entrance | PASS | |
| 14 | Store interior renders | PASS | 96 draw calls |
| 15 | Store interaction (cashier dialogue + shop) | PASS | bought sugar + tea, Rp70k → Rp49k |
| 16 | Store exit | PASS | |
| 17 | Warkop entrance | PASS | |
| 18 | Café interaction (talk to Dimas, sit) | PASS | |
| 19 | Return home, finish errand | PASS | quest done |
| 20 | Save | PASS | 416-byte versioned save |
| 21 | Load (reload → Continue) | PASS | scene/quest/money restored |
| 22 | Mobile controls render, no overflow (844×390) | PASS | joystick 136 px, action 84 px |
| 23 | Mobile movement (CDP touch on joystick) | PASS | moved 2.27 m |
| 23b | Mobile interact button | PASS | seated |
| 24 | Graphics presets apply | PASS | Low: no shadows, DPR ≤ 1; High: shadows |
| 25 | Production build | PASS | local + GitHub Actions build job |
| ST | `runSelfTests()` invariants | PASS | finite, in-bounds, not in collider, ≤250 draws, overlay gone |
| MEM | No GPU leak over 6 transitions | PASS | geometries 223→239, textures 50→53 |
| CE | No console errors / failed requests | PASS | 0 |

## OpenGame toolchain (final run on this build)
- `openmotion_game_write_files` ✓ · `openmotion_game_validate` ✓ **0 diagnostics**
- `openmotion_game_playtest` — **11/11 assertions passed**: playerCount, phase=playing, scriptedMovement 2.61 units,
  390×844 no overflow, `kinematics:hero:smoothYaw` 9.71 rad/s (≤ 18), and all 6 self-tests (finite, in bounds,
  not in collider, NPCs finite, 170 draw calls ≤ 250, overlay hidden). 0 console errors, 0 failed requests.
- `openmotion_game_capture_cover` ✓ (`docs/screenshots/opengame-cover.jpg`), `openmotion_game_update_meta` ✓ (EN + zh-CN).
- Contact sheet: `docs/screenshots/opengame-playtest-contact-sheet.jpg`.
- Earlier failures found through OpenGame and fixed: key-name format, hidden `#start`, `selfId`/self-test shape,
  non-source files rejected by `write_files`, and a >5 s main-thread block at boot (PMREM under software GL).

## Bugs found by testing and fixed
1. GPU memory leak on scene change (geometries 491→709) → full disposal of non-shared resources.
2. Cashier unreachable across the counter (talk radius) → per-NPC radius.
3. Held movement reversed when the street camera auto-flipped → movement basis frozen while keys are held.
4. Double-press bounced the player back through the arrival portal → 600 ms real-time arrival cooldown.
5. Cat stole the interaction prompt → smaller radius/priority.
6. Café quest impossible in the morning (Dimas hidden) → schedule fixed.
7. FPS counter reported clamped simulation time → real wall-clock FPS.
8. Door leaves on cut-away walls blocked the view; wall-opening coordinates mirrored on S/W walls.
9. Stretched paving/floor textures → world-scaled UVs. Metal/mirrors black → image-based fill.

## Visual QA gate (screenshots in `docs/screenshots/`, real renders at High)
| Subject | Verdict |
|---|---|
| Bedroom day / sunset / night (01–03) | Pass — layered bedding, plants, lamps, fairy lights; night warm, not dark |
| Character (04) | Pass with note — appealing face/proportions; slight joint seams at close zoom |
| House interior (05) | Pass |
| House exterior / street (06–07) | Pass — fences, bougainvillea, kerbs, gutters, poles |
| Store exterior / interior (08, 11) | Pass — readable original branding, instanced products |
| Street sunset / night (09–10) | Pass after fixes (awning fade, lamp pools) |
| Warkop (12) | Pass with note — pendants/fans hang from implied ceiling |
| Dialogue UI (13), mobile (14–15) | Pass |

## Not verified (honest gaps)
Real-GPU frame rate, real touch devices, audible audio quality, human fun/pacing, accessibility with screen readers.
