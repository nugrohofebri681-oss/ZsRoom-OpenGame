# Performance Report

## Measured (this session)
Environment: headless Chromium with **SwiftShader software rendering** on a 4-core cloud container — *no GPU*.
These numbers bound CPU/geometry cost; they are **not** real-device FPS.

| Metric | Value | Source |
|---|---|---|
| JS bundle | 205 KB app + 537 KB three.js (**71 KB + 136 KB gzip**); CSS 12 KB | `vite build` |
| Binary assets downloaded | 0 (everything procedural; only `icon.svg`) | `dist/` |
| Scene load time (build + compile) | 69–110 ms interiors; ~800–900 ms street on High | `getStats().lastLoadMs` |
| Bedroom | 142 draw calls, ~98k triangles (incl. shadow pass) | e2e |
| House / Store | 146 / 96 draw calls; 110k / 172k triangles | e2e |
| Street (High) | 206–256 draw calls, ~600k triangles incl. shadow pass | dev capture |
| GPU resources after 6 transitions | geometries 223→239, textures 50→53 (no leak) | e2e MEM |
| Headless FPS (software GL) | 3–7 desktop 1280×720; 25 mobile 844×390 Low (16 before skipping IBL on Low) | `getStats().fps` |

## Optimisations in place
Static batching per material; cached shared geometry/materials/textures; InstancedMesh for store products and
grass; skinned characters (~10 draw calls each instead of ~70); texel-snapped single shadow light; no point lights
on Low; no image-based-light (PMREM) generation on Low; 300 ms yield before first build so the loading screen paints; adaptive pixel ratio (drops to 0.6× when sustained FPS < 28); foliage tessellation 80 vs 320 faces on Low;
density scaling of trees/grass; DPR caps 1 / 1.5 / 2; dt clamp; full disposal on scene exit.

## Presets
| | Low | Medium | High |
|---|---|---|---|
| Pixel ratio cap | 1.0 | 1.5 | 2.0 |
| Shadows | off | 1024 PCF soft | 2048 PCF soft |
| Point lights | off | on | on |
| Density / foliage | 0.55 / coarse | 0.8 | 1.0 |
| Texture resolution | 50 % | 100 % | 100 % |
Default is auto-detected (mobile / ≤3 GB / ≤2 cores → Low). Override with `?quality=`.

## Estimated (not measured)
Targeting ≥30 FPS on Low for integrated GPUs and mid-range Android. The street on Medium/High is the heaviest
scene; if real devices fall short, first steps: shadow map 512 on Medium, cull distant tree line on Low, reduce
NPC count outdoors. **Real-device numbers must be recorded here after testing on hardware.**
