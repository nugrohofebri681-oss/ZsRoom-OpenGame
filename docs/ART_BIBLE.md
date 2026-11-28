# Art Bible

**Medium:** tactile matte diorama in stylized PBR. Rounded, bevelled forms; procedural detail maps (wood grain,
planks, fabric weave, knit, plaster, ceramic tile, terrazzo, asphalt, paving, grass, clay roof tile). The world should
look handcrafted — like a lovingly painted dollhouse at golden hour.

## Measurable rules
| Rule | Standard | Where enforced |
|---|---|---|
| No raw primitives on furniture | every box is `rbox` with bevel ≥ 0.008 m, or a lathe/cushion profile | `src/rendering/geo.ts` |
| Palette discipline | all material colours come from `P` in `src/rendering/palette.ts` | code review |
| Contact grounding | every prop/actor has a soft blob shadow decal | `blob()` |
| Texture scale | floors/roads use world-scaled UVs (`slab(w,h,d,tile)`); planks ≈1.5 m/tile, paving 2 m, tile 1.2–1.3 m | scenes |
| Character proportion | ≈6.4 heads; eye height 0.093 above head joint; male +5 cm vs female | `characters/character.ts` |
| Readability | luminance: ground < furniture < characters & signals; reserved signal hue = maroon UI | lighting + palette |
| Night | never black: hemisphere ≥ 0.5, warm practicals ≥ 1.8 emissive at night | `world/time.ts`, scenes |
| Draw calls | ≤ 250 per scene (self-test) | `runSelfTests` |

## Palette roles
- **Base (60%)**: cream `#f3e6cf`, plaster `#e9dcc6`, sand, oak `#c99a6b`, teak `#a86f43`.
- **Secondary (30%)**: sage `#a9b793`, dusty blue `#8fa9b8`, terracotta roofs `#a65a3d`, foliage greens.
- **Accent (10%)**: maroon `#7e2e36`, dusty rose `#c98b88`, mustard `#d9a845`, teal `#2f7d7a` (TokoKita brand).
- Skin tones: four warm Southeast Asian tones (`skinA..D`). Hair: near-black / dark brown.

## Characters
Big glossy eyes with catch-light, soft brows, small nose, gentle smile, blush on female characters. Silhouettes are
distinguished by headwear (bun, hijab, quiff, buzz), garment length (tunic/gamis vs shirt) and colour block.
Hijab is modelled as cap + wrap with a face opening, chin wrap and shoulder drape. Clothing colours from the brief:
maroon, brown, black, white, blue, cream and neutrals.

## Lighting
- Day: warm white sun (key) + hemisphere fill + low image-based fill (RoomEnvironment PMREM, fades at night).
- Golden hour 16:30–18:30: orange sun, pink horizon — the "peak moment" palette.
- Night: blue-violet moonlight, warm window glows, street-lamp pools, bedside lamp auto-on, fairy lights.
- ACES Filmic tone mapping, sRGB output, exposure keyed per time of day.

## Interiors
Dollhouse cutaway: walls facing the camera drop to 16% height; door leaves are part of the wall so they drop too.
Interiors float on a soft dark stage (`#2b2326`) — no sky, no fog — so attention stays on the room.

## UI
Cozy, minimal, rounded: cream paper panels, maroon primary buttons with tactile drop, Nunito-style rounded type
(system fallbacks), 48 px+ touch targets, no developer/debug text in player mode.

## Do / Don't
Do: layered bedding, objects with stories (bouquet, books with a dried petal, prayer mat), plants in every room.
Don't: checkerboards, flat untextured boxes, oversaturated colours, floating props, empty rooms, debug gizmos.
