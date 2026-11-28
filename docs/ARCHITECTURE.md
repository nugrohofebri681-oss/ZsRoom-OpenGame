# Architecture

Vite + TypeScript (strict) + three r170 (same revision OpenGame vendors). Single static bundle, relative base
(`./`), so it runs on GitHub Pages sub-paths, any static host, and inside OpenGame's play route.

```
src/
  main.ts                 boot screen, scene registry, start
  core/
    game.ts               orchestrator: loop, scene loading/disposal, state, API for scenes & dialogue
    input.ts              keyboard + virtual joystick + camera gestures; held keys cleared on blur
    events.ts             typed event bus (footsteps, sfx, items, flags)
    state.ts              serialisable GameState, settings, item catalogue
    testhooks.ts          window.__omGame (OpenGame playtest contract) — getState/getStats/sendAction/runSelfTests
  rendering/
    renderer.ts           WebGLRenderer, quality presets (low/medium/high), adaptive pixel ratio, real FPS
    palette.ts            art-bible colours
    textures.ts           procedural canvas detail textures (cached, shared)
    materials.ts          cached material factory, glow & picture materials
    geo.ts                cached primitives (rbox, lathe, cushion, drape, slab…), batchStatic() merger
  animation/
    clips.ts              authored humanoid clips sampled into QuaternionKeyframeTracks
    skinify.ts            rigid parts → SkinnedMesh (one draw call per material) on a Bone skeleton
  characters/
    character.ts          procedural humanoid: Bone rig, modular body/clothes/hair/hijab, AnimationMixer, blink
    presets.ts            protagonists, wardrobe outfits, NPC looks
  gameplay/
    player.ts             camera-relative controller, acceleration, sliding collision, seats/lie, footsteps
    collision.ts          XZ collision world: oriented boxes, circles, dynamic actors
    camera.ts             damped follow camera, zoom/orbit, framing presets, portrait adaptation
  npc/
    npc.ts                schedule-driven NPC (patrol/stand/sit/hidden), avoidance, talk reactions
    cat.ts                quadruped cat with state machine + procedural gait, skinned
  world/
    time.ts               clock, periods, light keyframes (smoothstep-interpolated)
    lighting.ts           LightRig: sun+shadows (texel-snapped), hemisphere, sky shader, fog, IBL, practicals
  assets/
    furniture.ts          ~40 original furniture/prop builders
    architecture.ts       room shells with cutaway walls, windows, doors, houses, hip roofs, fences, signs
    environment.ts        trees, palms, bananas, bushes, bougainvillea, grass instancing, street furniture
  scenes/
    base.ts               GameScene: init (light rig, IBL, batching), interactables, portals, seats, NPCs, dispose
    bedroom.ts house.ts street.ts store.ts warkop.ts
  dialogue/scripts.ts     async branching dialogue over the Game API (flags, quests, shops)
  localization/strings.ts id/en table, t()
  save/save.ts            versioned localStorage with migrations + backup recovery
  audio/audio.ts          WebAudio generative music, ambience beds, synthesized SFX
  ui/ui.ts, styles.css    menu, HUD, prompt, dialogue, modals (bag/shop/wardrobe/settings), toasts, fades
tests/e2e.mjs             Playwright acceptance playtest (desktop + mobile touch)
tools/opengame/           MCP client + sync pipeline into OpenGame (validate/playtest/cover/meta)
tools/capture.mjs         visual-QA screenshot capture
```

## Frame
`Game.frame()` → clamp dt (≤ 50 ms) → advance clock → poll input (movement basis frozen while a key is held) →
player controller → interaction focus (distance + facing + priority) → scene update (NPCs, cats, updaters, cutaway)
→ camera → light rig (time of day) → audio tick → render. Autosave every 60 s, on scene change, on hide.

## Scenes and memory
Scenes are built on demand. `batchStatic()` merges every non-dynamic mesh per material (typ. 30–60 draw calls of
static geometry per scene). On exit, `GameScene.dispose()` frees every geometry/material/texture **not** tagged
`userData.shared` (shared = cached primitives, materials, textures, env map). Verified by the e2e memory check.

## Characters
Joints are `THREE.Bone`s; parts are built per joint, then `skinify()` merges them into rigidly-weighted
`SkinnedMesh`es. Clips are authored analytically (walk/run stride-matched to ground speed via `clipGroundSpeed`),
sampled to keyframes and cross-faded by `AnimationMixer` — no 1-frame snaps. Eyes stay separate for blinking.

## Extending
New location → see WORLD_MASTER_PLAN "How to add a location". New interaction → `scene.interact(...)`.
New dialogue → add a script in `dialogue/scripts.ts` and strings in `localization/strings.ts`.
New outfit → `characters/presets.ts`. New item → `ITEMS` in `core/state.ts`.
