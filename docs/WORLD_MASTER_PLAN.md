# World Master Plan

Scenes are independent modules (`src/scenes/*.ts`) registered in `src/main.ts`; each is loaded on demand and
fully disposed on exit, so the world can grow location-by-location without a rewrite. Geography is fictionalised
for good exploration rather than map accuracy.

## World 01 — Lhokseumawe
| District | Location | Status |
|---|---|---|
| Batuphat Residential | Zila's bedroom (hero) | **Done** |
| | Family house (living, dining, kitchen) | **Done** |
| | Front courtyard, gate, garden, carport | **Done** (in street scene) |
| | Jalan Mesjid street, 3 neighbour houses, meunasah landmark, poles, lamps, gutters | **Done** |
| Commercial | TokoKita 24 convenience store (ext + full interior) | **Done** |
| | Warkop Kupi Seulanga (ext seating + full interior) | **Done** |
| | Laundry shophouse (exterior only) | Exterior only |
| | Dimsum restaurant, dessert shop, clothing shops, food stalls, parking | Planned (Chapter 2 "Kota") |
| Campus | Universitas Malikussaleh-inspired campus: gate, buildings, classroom, library, seminar room, cafeteria | Planned (Chapter 3) |
| City | Mall, plazas, transport | Planned |
| Coastal | Beach, coastal road, sunset viewpoint, vendors | Planned |

Road-end signs in the street ("Kota Lhokseumawe 4 km →", "← Batuphat Barat") mark where the next districts attach.

## World 02 — Sabang
Tropical beaches (Iboih-inspired clear water), resort with walkable interior, coastal cafés, sunset point, ferry-arrival area.
Hooks already in game: laptop "Sabang" folder, Dimas's invitation (`flags.sabang_interest`). Planned.

## World 03 — Yogyakarta
Streets with traditional-inspired architecture, cafés, cultural district, accommodation. Planned.

## World 04 — Dream Home
Customisable rooms, furniture placement, garden. The furniture library (`src/assets/furniture.ts`) is already
modular and parameterised for this. Planned.

## Future
Bromo, Bali, seasonal events, new story chapters. Weather states (clear implemented; cloudy/rain/fog planned).

## How to add a location
1. Create `src/scenes/<name>.ts` extending `GameScene`; set `framing`, `ambience`, `interior`.
2. Build geometry from the asset libraries; add colliders (`this.col.box/circle/wall`).
3. Add interactions (`interact`, `seat`, `portal`), NPCs (`addNpc` with schedules), cats.
4. Register in `src/main.ts` factories and add a `loc.*` string + `locKeyFor` mapping in `core/game.ts`.
5. Connect with `portal(...)` from an existing scene; add an e2e step in `tests/e2e.mjs`.
