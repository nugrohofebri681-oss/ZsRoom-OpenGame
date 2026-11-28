# ZsRoom — OpenGame plan

- **First-glance identity:** a warm dollhouse-cutaway bedroom in Aceh at golden hour; a girl, a cat, flowers on the desk.
- **Native fun engine:** cozy exploration + small everyday errands (sandbox-explore, secondary: light narrative quests).
- **Native outcome model:** no fail state; progress = story flags, inventory, places discovered.
- **3C profile:** realtime-3d, elevated three-quarter follow camera, cutaway interiors, occluder fading outdoors.
- **Signature twist:** the Acehnese warkop — Bang Ji "pulls" kopi sanger through a cloth filter (custom `pour` clip).
- **Peak moment:** stepping out of the gate onto Jalan Mesjid at sunset as street lamps and window glows turn on.

## Invariants (hard fails, encoded in `window.__omGame.runSelfTests()`)
1. Player position always finite and inside the scene bounds.
2. Player never ends a frame inside a static collider (unless seated).
3. NPC positions finite.
4. Draw calls ≤ 250 on the measured scenes.
5. Boot/loading overlay removed once playable.

## Config levers
`MINUTES_PER_SECOND` (world/time.ts), `PRESETS` (rendering/renderer.ts), player walk/run speed (gameplay/player.ts),
NPC schedules (scenes/*.ts), shop prices (core/state.ts `ITEMS`).
