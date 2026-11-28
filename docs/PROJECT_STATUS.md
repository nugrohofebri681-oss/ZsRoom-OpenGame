# Project Status

**Phase:** I — Delivery of the first playable milestone (World 01 vertical slice). Last updated 2026-11-28.

## Completed (implemented and exercised by automated tests)
- Independent repository `nugrohofebri681-oss/ZsRoom-OpenGame` (created by the owner; this session pushes to `main`).
- OpenGame installed from source, skill installed, MCP verified (39 tools); build validated + playtested by OpenGame.
- Five connected, walkable locations: **bedroom (hero) → house → street → TokoKita 24 store → Warkop Kupi Seulanga**, and back.
- Two protagonists (Zila 1.60 m / Rafi 1.65 m), 4 outfits each, wardrobe UI.
- Skinned procedural characters with 12 authored clips (idle, walk, run, turn, sit, sitDesk, lie, wave, talk, interact, pour, phone), cross-fades, blinking.
- 11 NPC appearances / 13 NPC placements with time-of-day schedules (patrol, stand, sit, hidden), talk reactions, yielding to the player.
- Two cats with wander/sit/sleep/follow/pet AI.
- Interactions: sit on bed, lie down (rest/nap/sleep time-skip), desk, laptop (branching), books, bouquet, curtains (animated), light switch, mirror, photos, prayer mat, wardrobe, sofa, TV, fridge, dining table, clock, shoe rack, benches, scooter, signs, menu, café seats (13), doors/portals.
- Dialogue (typewriter, choices, keyboard 1–4), quest chain (sugar errand → meet Dimas), flags, inventory, consumables, shops & money.
- Day/night cycle with smooth keyframed lighting, sky shader with stars, practical lights, street lamps, window glows.
- Procedural music (day/night progressions), 4 ambience beds, ~15 SFX; 4 volume buses; mobile autoplay unlock.
- Save/load: versioned, migration, backup recovery, autosave (60 s, scene change, tab hide).
- Settings: language (ID/EN), graphics Low/Medium/High (+ `?quality=`), volumes, reduced motion.
- Desktop (keyboard/mouse) and mobile (joystick, action button, drag-orbit, pinch-zoom) controls; landscape & portrait layouts.
- Production build, PWA manifest, GitHub Pages workflow.

## Partially completed
- **GitHub Pages:** workflow committed and runs; enabling Pages in repo Settings could not be done from this session (API blocked). See DEPLOYMENT.md.
- **Street**: laundry shophouse and meunasah are exterior-only (not enterable; not required by the milestone).
- **Camera rotation** works everywhere; cutaway walls handle any yaw, but very low pitches are not offered.
- **Weather**: architecture planned; only clear weather is implemented.
- **Localization**: all UI/dialogue strings are bilingual; in-world sign text is Indonesian only.

## Planned (not started)
Campus, city, coastal districts; Sabang, Yogyakarta, Dream Home worlds; travel/beach/special outfits; reading/eating/
phone/photography interaction animations for the player; rain; NPC pathfinding graph; GLB character upgrade.

## Known defects / limitations
1. Player height is flat (y = 0): porches, steps and the warkop floor are not climbable — they are blocked by
   colliders or are near-flush. No stairs exist in the slice.
2. Doors are portals (fade transition); door leaves do not animate open.
3. Rafi uses the same bedroom decor as Zila.
4. Hands are mitten-like; elbows/shoulders show slight "doll joint" seams at close zoom.
5. Pendant lamps and ceiling fans in cut-away interiors hang from an implied (invisible) ceiling.
6. Real-device FPS has **not** been measured (only headless SwiftShader); see PERFORMANCE_REPORT.md.
7. Audio initialisation is tested; audible mix quality has not been reviewed by a human.
8. NPC patrols use straight segments; a crowded path can make an NPC wait for the player to step aside.

## Actually tested
See QA_REPORT.md — 30/30 automated checks (Playwright) on the production build; OpenGame validate passed with
0 diagnostics; OpenGame playtest self-tests passed.
