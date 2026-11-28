# Game Design Document — ZsRoom: OpenGame Edition

## Pillars
1. **Warmth over challenge.** No fail states, no timers that punish. Progress is memories, not scores.
2. **Everyday made meaningful.** Errands, a cup of coffee, a cat, flowers on a desk.
3. **A real-feeling place.** Recognisably Acehnese/Indonesian details (meunasah, warkop, *got*, teralis grilles, tudung saji, scooters, bougainvillea), fictionalised geography.
4. **Readable cozy diorama.** Elevated three-quarter camera, cutaway interiors, soft light.

## Core loop
Explore → notice → interact (inspect / sit / talk / shop / pet) → small story beats and flags → new places & times of day.
Secondary loop: day/night cycle (1 real second = 0.5 game minutes; a full day ≈ 48 min), sleeping/napping to skip time.

## Protagonists
| | Zila (female) | Rafi (male) |
|---|---|---|
| Height | 1.60 m | 1.65 m (+5 cm, within the 3–6 cm brief) |
| Look | big expressive eyes, bun at home / pashmina hijab outdoors | short textured quiff |
| Palette | cream, dusty rose, maroon | maroon, charcoal, cream |
Both share the same rig and animation set. Wardrobe categories implemented: indoor, outdoor, campus, café (4 outfits each). Travel/beach/special are planned.

## Chapter 1 — "Sore di Batuphat" (implemented)
1. Morning in the bedroom; Oyen the cat; intro toasts and control hints.
2. **Mak** (mother) asks for sugar from TokoKita and gives Rp20.000 → quest `q.gula`.
3. Optional: change outfit at the wardrobe (Mak's hint fires if you try to leave in house clothes once).
4. Cross Jalan Mesjid, buy sugar from **Kak Nisa** (shop UI, economy, inventory) → quest updates to "bring it home".
5. Return to Mak → quest complete, receive *kue timphan*, new quest: meet **Dimas** at the warkop.
6. At **Warkop Kupi Seulanga**: Bang Ji "pulls" coffee; Dimas invites you to Sabang (choice stored as flag `sabang_interest`) → free roam.
Optional content: laptop ("Sabang" folder teaser, work on report = time skip), books, bouquet, mirror, prayer mat, photos, TV, fridge, dining table, clock, scooter, road signs, neighbours (Pak RT, Buk Ros, Teungku Ali, students), street cat.

Romance is never forced: the bouquet is "from someone special", the Sabang invite is a friend's trip with an opt-in choice.

## Systems (status in PROJECT_STATUS.md)
Movement & collision · camera (zoom/orbit/cutaway/occluder fade/context framing) · interactions · branching dialogue with flags · quests · inventory & consumables · shops & money · wardrobe · NPC schedules by time period · cat AI · day/night lighting · procedural music/ambience/SFX · save/load (versioned, backup) · settings (language, quality, 4 volume buses, reduced motion) · localisation (Indonesian primary, English secondary).

## Economy
Start Rp50.000 (+Rp20.000 from Mak). TokoKita: sugar 16k, bread 8k, tea 5k, water 4k, noodles 3.5k, ice cream 7k, chocolate 12k. Warkop: sanger 12k, black coffee 8k, timphan 5k, srikaya toast 10k. Consumables can be "used" from the bag.
