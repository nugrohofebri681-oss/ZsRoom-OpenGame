# Asset Pipeline

All assets are **authored as code** and generated at runtime — no binary model/texture/audio files ship with the
game (only `icon.svg`). This keeps the download small (~206 KB gzip JS total) and avoids licensing risk.

| Kind | How it is made | Code |
|---|---|---|
| Geometry | Cached parametric primitives: bevelled `rbox`, lathe profiles (lamps, vases, pots, bodies), puffed `cushion`, folded `drape`, displaced-icosphere foliage, frond strips, hip-roof planes, world-UV `slab` | `rendering/geo.ts`, `assets/*.ts` |
| Textures | Canvas-painted near-white detail maps tinted by material colour; artwork (posters, signs, menu board, TV, laptop screen, rugs, prayer mat) drawn procedurally | `rendering/textures.ts`, `drawArt()` |
| Materials | `MeshStandardMaterial` cache keyed by colour/surface; unique materials only for practical lights that animate | `rendering/materials.ts` |
| Characters | Bone rig + modular parts → `SkinnedMesh` per material | `characters/`, `animation/skinify.ts` |
| Animation | Analytic pose functions sampled into keyframe clips (idle, walk, run, turn, sit, sitDesk, lie, wave, talk, interact, pour, phone) | `animation/clips.ts` |
| Audio | WebAudio synthesis: e-piano chords, bass, pentatonic plucks, brushed hats; birds, crickets, motorbike passes, chatter, cups; footsteps by surface, doors, chimes, purr/meow, coins | `audio/audio.ts` |

## Performance rules
Geometry/materials/textures are cached and shared; static props merged per material; repeated small items use
`InstancedMesh` (store products ~1,100 instances in 3 draw calls; grass tufts); characters are skinned to ~10 draw
calls each; shadows only from the sun with texel-snapped shadow camera; point lights only on Medium/High.

## Why not GLB / generated 3D?
OpenGame's preferred route is generated, rigged GLB characters (`rig_retarget` + `HumanoidRigController.js`).
In this environment every OpenGame media/3D provider required a paid API key or account sign-in, and the brief
forbids paid services without approval — so the documented OpenGame fallback (procedural Three.js) was used and
recorded in the OpenGame draft's `design/assets.csv`. The rig uses Mixamo-like joint naming so a future GLB
character can replace the procedural body while keeping the gameplay code (see NEXT_STEPS).

Blender was not required and is not a dependency.
