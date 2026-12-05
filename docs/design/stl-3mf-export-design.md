# STL and 3MF export: design (release 4.3)

Status: design draft, 2026-12-03, branch `oddball-spike`. Cards: PD-23 (manufacturer-ready export), PD-80 (true relief), PD-230 AC #6. Background: `docs/design/manufacturing-plan.md`, `docs/design/oddball-dice-design.md`. Facts marked *verify* are unconfirmed; each one has a task in the phase list.

## 0. Verdict and scope

**Verdict.** Feasible in the browser with **manifold-3d** (WASM). The approach:
- Re-render each face's ink with the **same drawing code** the atlas uses, at print resolution.
- Vectorize the ink to polygons and extrude the polygons into cutters.
- Subtract all the cutters from a convex body in **one boolean**.

Manifold returns a guaranteed manifold for manifold inputs, and Clipper-cleaned 2D extrusions are manifold by construction. Watertightness is therefore not the main risk. The real limits are minimum feature size on small faces (d60 and d120) and triangle count when filigree is on.

**Owner decisions this design implements:**

| Feature | In the export |
|---|---|
| Numerals and underlines (6/9 rule) | **Always**, as true engraved relief. This is the guaranteed core; the export fails rather than ship without it. |
| Face panel | A true recess, with raised numerals when `numRaised`. |
| Filigree | **Optional** true relief (an export toggle with its own cost and validation warnings), with a fallback ladder (§5.4). |
| Formats | STL (body only) and 3MF (body plus optional paint bodies, colours, spec sheet, thumbnail). |
| Infill | 100% infill cannot be forced in core STL or 3MF. The spec sheet says so, and an optional 3MF carries slicer-specific hints (§7.3). |
| Spec sheet | Fairness percentage, centroid offset, and notes for approximate dice (`~gum`, `~gem`, `~prism`, tuned, mapped, void-face dice). |

**Out of scope for 4.3:**
- STEP export.
- Vendor upload or API integration (manufacturing-plan phase 3).
- True relief in the **on-screen** render: the screen keeps the bump map. An optional "show print model" preview is the only 3D view of the relief (phase E11).
- Whole-set export (one die per export in 4.3; see open questions).

## 1. Architecture

### 1.1 Browser-only, lazy, no build step for geometry
Everything runs in the page. The reasons:
- Designs live in the browser.
- The ink is drawn with canvas and the page's own web fonts.
- There is no server.

Nothing is computed at build time. The only build-time change is embedding the manifold library in the offline file (§1.3). The export code is loaded **on first use of the export panel**, so boot time and memory do not change for people who never export.

### 1.2 Module layout

| File | Role | Pure? |
|---|---|---|
| `src/faceframe.js` (new, factored out of `geometry.js`) | `faceFrames(faces, atlas, radius, numSize, numRot, opts)` returns per face `{C, n, d, up, right, r, opx, col, row, P (corner list), panel:{hP, Q}}`. `buildGeometry` uses it with no behaviour change. | yes (three math only) |
| `src/faceink.js` (new, factored out of `atlas.js` and `geometry.js`) | `drawFaceInk(g, face, channel, style)` draws one face's ink in cell-local atlas px (origin at the cell centre, y down). `channel` is `'num'` (numerals, underlines, pips, d4 tips, story glyphs, the 6/9 mark) or `'fil'` (filigree with its numeral keep-out mask). `makeAtlas` and `drawFiligree` become callers. | canvas only |
| `src/export/manifold.js` | Lazy loader: `getManifold()` returns the initialised module once (§1.3). | |
| `src/export/vectorize.js` | Marching squares on a cell bitmap gives rings, which are nested (outer and holes, even-odd), simplified (Douglas-Peucker) and mapped to face-plane mm. | yes |
| `src/export/solid.js` | Pipeline (§5): body, panels, cutters, boolean, paint bodies, stats. | |
| `src/export/validate.js` | Manifold status, components, min-feature probes, clip loss, centroid offset (§6). | |
| `src/export/stl.js` | Binary STL writer. | yes |
| `src/export/threemf.js`, `src/export/zip.js` | 3MF package (§7). The zip writer is minimal (CRC32, deflate via `CompressionStream('deflate-raw')`, store fallback). | yes |
| `src/export/spec.js` | Spec-sheet JSON and printable HTML (§8). | yes |
| `src/export/ui.js` | The export panel (§9). | |

`main.js` gains only:
- the button that imports `ui.js`;
- a `__pd.exportSolid(opts)` test hook that returns `{stats, warnings, files}`, and builds no downloads under `__noDownload`.

### 1.3 Loading the WASM in the three builds
manifold-3d on npm ships an Emscripten ES-module glue file (`manifold.js`) plus `manifold.wasm` (the package exports both; the package was about 625 kB unpacked at 3.0.1). Pin one version (current 3.5.x) in the loader, the same way three.js is pinned.

| Build | How it loads |
|---|---|
| Dev server (`index.html`) | Import-map entry `"manifold-3d"`: jsDelivr first, then `vendor/manifold-3d/` (add both files and a row in `vendor/README.md`, MIT/Apache licence). Dynamic `import('manifold-3d')` on first use. |
| Offline single file (`build-static.py`, `file://`) | Browsers refuse `fetch()` of a sibling `.wasm` under `file://`, so: (a) the glue goes into the import map as a `data:` URL, like three.js today; (b) the wasm is embedded as a base64 string in a non-module `<script type="application/octet-stream" id="manifold-wasm">` block, decoded only on first export and passed to the factory as `Module({wasmBinary})` (standard Emscripten option; *verify* in E0). This adds about 1 MB to the offline file. |
| Artifact (`--artifact`) | The CSP allows jsDelivr scripts, so the glue loads from the CDN and the wasm through `locateFile`. **Risk:** the CSP must also allow WebAssembly compilation (`'wasm-unsafe-eval'` or `'unsafe-eval'`); *verify* in E0. If it is blocked, the artifact shows the export panel with "3D print export needs the offline or local version" and a link. Nothing else breaks. |

The tuned-dice note says "the bundler allows no dynamic import". That rule is about inlining `games/*.js` for the artifact. A dynamic `import()` of an **import-map** specifier is a separate path. If E0 finds it fails for `data:` URLs in some browser, fall back to a static import of the glue only: the glue is small, and wasm instantiation still waits for the first export.

Memory: WASM objects are not garbage-collected. `solid.js` wraps each run in a `scope()` helper that records every Manifold and CrossSection it creates and calls `.delete()` on all of them in a `finally` block. The tests assert that the WASM heap returns to its size after an export, within 1 MB.

## 2. One source of truth for placement

The export must put every mark exactly where the screen shows it. That covers clip-safe antipode numerals, ink-bbox centring, the underline, the filigree mask, story glyphs, pips, d4 tips and `numRot`. Screen placement is spread over three places:
- **Layout decisions** (where and how big, in face units): `antipodeItems`, `longEdges`, tips, the classic centred numeral with `numSize` and `numRot`.
- **Pixel drawing** in `makeAtlas` and `drawFiligree`: fonts, weights, stroke, measured ink box, glyph shrink.
- **The face frame** in `buildGeometry` (`C`, `up`, `right`, `opx`): the map from atlas px to object units.

The design shares the last two, not just the first:

1. **`faceFrames()`** is extracted from `buildGeometry` lines 66-85 verbatim. Both the renderer and the exporter use it. Cell px `(x, y)` (y down, origin at the cell centre) maps to `C + right·x·opx − up·y·opx`.
2. **`drawFaceInk()`** is extracted from `makeAtlas` and `drawFiligree`. The atlas calls it twice per face: bump (black, `soft` blur) and mask (red channel for `'num'`, green for `'fil'`). The exporter calls it on a scratch canvas sized to one cell at print resolution, scaled by `pxPerMm·opx_mm`, white on black, **no blur**.
3. **Vectorize the export bitmap.** Threshold at 0.5, trace contours, nest the rings, simplify to 0.02 mm, map with the face frame. Default resolution is 24 px/mm, so one pixel is 0.042 mm. That is below SLA (about 0.05 mm) and far below FDM (about 0.2 mm) tolerance.

**Why rasterize and vectorize instead of font outlines (opentype.js):**
- The fonts ship as woff2, which needs a Brotli decompressor.
- Georgia and Courier are system fonts with no font file to read.
- Canvas `measureText` ink boxes do not match outline metrics exactly, so centring would drift.
- Filigree and story glyphs are canvas **strokes**, and stroking to outline is its own problem.
- Every rule the pending numeral pass adds (ink-centring, underline, filigree keep-out) would have to be written twice.

Rasterizing the same draw call guarantees the same marks by construction. The cost is pixel-level fidelity (0.04 mm) and a few ms per face.

**Contract for the numeral pass (PD-230 AC #2, pending).** These must hold whether the pass lands before or after E2:
- All ink that should be engraved goes through `drawFaceInk` into a mask channel. That includes the underline, ink-bbox centring and the 6/9 marks.
- The **filigree keep-out around numerals** is drawn as a `destination-out` erase in the `'fil'` channel (or as a clip path), not as a shader-side trick. Otherwise the export cannot see it.
- No ink depends on `soft` blur to be visible. Blur stays a bump-only effect.

**Placement test (E2/E3).**
- For every die in a fixed list (§10), rasterize the vector result back into the cell at screen scale.
- Compare it with the live mask cell: IoU ≥ 0.95, ink centroid within 0.03 face inradius, and the same number of connected ink components.
- For read-down shapes, also reuse the antipode check from `oddball-numerals.spec.mjs` on the vector centroids (within 0.75 inradius of the antipode).

## 3. Units and size in mm

The model unit is circumradius 1 (main.js scales the hull). The export scales by `k = size_mm / restHeight`.
- **`restHeight`** is the mean, over numbered faces, of the die's height when resting on that face: `d_i + h(−n_i)`, the plane distance plus the support distance on the opposite side.
- For dice with parallel opposite faces this is the **across-flats** size vendors quote.
- For read-down shapes (d4, tetartoid, `~prism`) it is the standing height.
- The spec sheet also reports the bounding box and the circumscribed diameter.

| Die | Default `size_mm` | Notes |
|---|---|---|
| d4 | 18 | standing height |
| d6 | 16 | |
| d8 | 16 | |
| d10, d% | 17 | |
| d12 | 18 | |
| d20 | 22 (slice 1; was 20) | across flats |
| coin (d2) | 25 | diameter; thickness follows the shape |
| oddballs | auto | smallest `size` such that the **smallest numbered-face inradius is at least 3.0 mm**, clamped 16..50 mm. d120 lands around 45 mm, near commercial d120s (*verify* against a real one). A warning appears if the clamp leaves the inradius under 2.5 mm. |

The user can override the size. The panel shows the live face inradius and numeral cap height in mm.

**Depths in mm** come from a **process preset**: SLA/resin, FDM 0.4 mm nozzle, or "casting master". The presets are starting points to confirm with pilot prints, not vendor-verified:

| Preset | numeral and underline depth | filigree depth | min stroke width | min gap |
|---|---|---|---|---|
| SLA / resin (second preset) | 0.6 | 0.35 | 0.30 | 0.25 |
| FDM 0.4 mm, PLA (**default**, owner 2026-12-03) | 0.8 (slice 1 uses 0.6 = three 0.2 mm layers, owner 2026-12-04 after the first d20: "bias a little deeper"; editable) | 0.5 | 0.50 | 0.40 |
| Casting master | 0.7 | 0.4 | 0.40 | 0.30 |

Every depth is clamped to `≤ 0.25 × face inradius` and must leave `≥ 1 mm` of material under the floor. The face-panel depth reuses the screen formula `panelDepth × 0.16 × r` in mm, so the recess matches what is shown. Panel floor plus numeral depth is clamped together.

## 4. What becomes geometry

| Screen feature | Export |
|---|---|
| Rounded edges (`radius`) | Body = hull of spheres of radius `R` at the shrunk vertices `SV`. The renderer computes `SV` (least-squares point per vertex). This hull is exactly the solid that the strips and vertex patches render. |
| Truncated sphere, sphere zone triangles, void faces | Hull of the vertices (small flat facets). No ink. |
| Numerals, underline, pips, tips, story glyphs (`'num'`) | Engraved by the numeral depth (always). With `numRaised` and a panel: left standing in the panel recess, tops flush with the face. |
| Face panel (`panel > 0`) | A recess per face: the frustum from the face polygon to the floor polygon `Q` at depth `hP`, the same as the screen's sloped wall. Ink on that face references the floor plane. |
| Filigree (`'fil'`) | Engraved by the filigree depth when the option is on (§5.4). |
| Patina, enamel and paint colours, substrate looks | Not geometry. They become 3MF colours on the paint bodies and the body, plus spec-sheet swatches ("artist's impression"). |
| `numDepth` and `numSoft` sliders | Screen-only bump settings. Export depths come from the preset. |

## 5. Solid pipeline (`solid.js`)

### 5.1 Steps
1. **Frames and body.** Call `faceFrames()` and scale to mm. Body = `Manifold.hull(points)`: sphere samples at each `SV` when `R > 0` (24 segments per sphere, or 12 above 60 faces), otherwise the hull vertices. Record `V0`, the uncut volume, and `G0`, the uncut centroid.
2. **Panels** (if `panel > 0`). Per face, a frustum = `hull(top polygon lifted 0.5 mm outward, floor polygon Q)`. With `numRaised`, the frustum minus the extruded numerals.
   - The frusta of different faces are disjoint, so `Manifold.compose()` joins them with no boolean.
3. **Ink per face.** Vectorize `'num'` into a CrossSection (EvenOdd) and intersect it with the **keep-in region**: the flat face polygon (or panel floor) inset by `max(0.3 mm, R_mm + 0.2 mm)`.
   - Record the clipped-away area as **clip loss**.
   - Extrude by `depth + 0.5 mm`, translate by `−depth`, then apply the face frame transform.
   - With filigree on, do the same with `'fil'` at the filigree depth, after the min-feature opening (§5.4).
4. **One boolean.** `cutters = compose(all faces' ink and panel cutters)`. Cutters on one face are 2D-unioned first, so different faces never overlap. Then `die = body.subtract(cutters)`.
5. **Paint bodies** (3MF option, default on). `numInk = body ∩ numCutters` and `filInk = body ∩ filCutters`. These are the exact fill volumes: a vendor can fill them, and a multi-material printer can print them as a second colour.
6. **Mesh out.** Read `getMesh()`, take positions and triangles, compute stats (§6), and drop the WASM objects.

### 5.2 Why this is robust
- The body is convex and closed.
- Every cutter is an extruded Clipper polygon, so cutters are valid.
- Cutters for different faces are disjoint, so `compose` is exact and needs no boolean.
- There is a single `subtract`.
- Manifold reports a `status()`; anything other than `NoError` is a hard failure with a message naming the face (we can bisect by face).

### 5.3 Performance budgets (estimates; E12 measures and adjusts)
Run on the main thread with `await` between faces and a progress bar. Move to a module Worker only if the budgets fail (E12).

| Die | Target time (mid laptop) | Triangle estimate | Hard cap |
|---|---|---|---|
| d6, d20 numerals | < 1 s | 20-60k | |
| d20 with filigree | < 3 s | 150-300k | |
| d120 numerals | < 4 s | 150-300k | |
| d120 with filigree | < 12 s, cancelable | 0.6-1.2M | warn above 1.5M triangles, refuse above 4M (suggest the simplified fallback) |

- Vectorizing costs little: 120 cells of about 210 px square at 24 px/mm (d120 at 45 mm), or 6 cells of about 600 px square (d6).
- Size of the 3MF (deflate): about 50 bytes per triangle as XML before compression, so 1M triangles is about 50 MB raw and about 15 MB zipped.
- Binary STL is 50 bytes per triangle exactly.

### 5.4 Filigree relief: verdict and fallback ladder
**Feasible as an optional toggle.** Filigree is ordinary 2D ink, so the pipeline needs no special case. The cost is many small features: scroll dots, beads, deco chevrons, corner rosettes. Those drive triangle count and break min-feature rules on small faces.

The filigree toggle defaults to **on when the look has filigree and the pre-check passes**, otherwise off with a note. It has its own warnings. Fallback ladder, applied per die:

1. **Full relief.** The vectorized filigree, opened at the preset's min stroke: `offset(−w/2).offset(+w/2)` drops features thinner than `w` and reports the area removed.
2. **Simplified relief**, used automatically when the triangle cap or time budget is exceeded, or when the opening removes more than 25% of the filigree area. Simplify at 0.08 mm and drop features under 2·w² area (beads and dots go first). This always yields a manifold, because it is still a Clipper polygon.
3. **No filigree relief.** The die exports without it, and the spec sheet says "filigree is decorative on screen; not engraved at this size". This is used when (2) still fails, or when the user turns the toggle off.

**A heightfield (displacement map) is not recommended as a fallback.** It needs a dense remesh of every face to carry the pattern, producing more triangles than the vector path. It is also not exact at the keep-out boundaries, and it creates no manifold advantage. Booleans with Manifold are not the bottleneck; feature size is.

## 6. Validation (`validate.js`)

**Hard failures** block the download and show a message:
- Manifold `status()` ≠ `NoError`.
- `decompose().length ≠ 1` for the die body.
- Zero or negative volume.
- Bounding box off the requested size by more than 1%.
- Missing ink on any numbered face, meaning zero ink area after clipping. This guards the "numerals always" rule.

**Warnings** are listed in the panel and in the spec sheet. Export still works.

| Check | How |
|---|---|
| Thin strokes (numerals, underline) | CrossSection opening at the preset's min stroke; report faces and values that lose more than 2% of their ink area. |
| Thin gaps | `offset(+gap/2)` of the ink components; report merges (for example the counter of an 8 closing). |
| Clip loss | Ink area outside the keep-in region > 1% on any face. This means the screen numeral also runs into the rounded rim, so it is a design bug to report. |
| Small faces | Face inradius < 2.5 mm, or numeral cap height < 1.5 mm. |
| Filigree loss | Opened-away area per §5.4 and which fallback rung was used. |
| Centroid offset | The final body's centroid (divergence theorem over triangles) against the body origin, which is the CoM the app simulates. Report it in mm and as a percentage of the minimum face height. Warn above 0.5% unpainted. Also report the value assuming the recesses are filled with paint of the same density (that is, `G0`, for comparison). |
| Read-down numerals | The read-down numeral is on the up face for every rest; the existing antipode logic reruns on the vector centroids. |

## 7. File formats

### 7.1 STL
Binary, little-endian, mm.
- The 80-byte header is `Pretty Dice <die id> <size>mm units=mm`.
- The die body only.
- With "paint bodies" on, the STL export becomes a zip of `die.stl`, `numerals-fill.stl` and `filigree-fill.stl` (shared coordinates), plus the spec sheet.

### 7.2 3MF (core spec only)
```
[Content_Types].xml          model, rels, png, json, config
_rels/.rels                  → /3D/3dmodel.model (StartPart), /Metadata/thumbnail.png (Thumbnail)
3D/3dmodel.model             <model unit="millimeter" xml:lang="en-US">
  metadata: Title, Designer "Pretty Dice", Application "Pretty Dice 4.3", CreationDate, Description (die, size, fairness line)
  <resources>
    <basematerials id="1">  body colour (palette C1), numeral paint (uPaint), enamel </basematerials>
    <object id="2" type="model" name="die" pid="1" pindex="0"> mesh </object>
    <object id="3" type="model" name="numerals fill" pid="1" pindex="1"> mesh </object>   (option)
    <object id="4" type="model" name="filigree fill" pid="1" pindex="2"> mesh </object>   (option, if relief)
    <object id="5" type="model" name="<die id> <size>mm"><components> 2, 3, 4 </components></object>
  </resources>
  <build><item objectid="5" transform="… lifted to z ≥ 0, resting on its rest face"/></build>
3D/_rels/3dmodel.model.rels   → /Metadata/pretty-dice-spec.json (custom relationship)
Metadata/thumbnail.png       the existing PNG export at 512 px
Metadata/pretty-dice-spec.json
```
- PrusaSlicer and Bambu Studio/Orca treat the components of one object as **parts**, so the fills show as separately colourable parts for MMU/AMS printing (*verify* in E0).
- The build item rests on face 1 (the screen's front face), placed on the bed.
- Vertex coordinates are written with 4 decimals (0.1 µm).

### 7.3 Optional slicer hints (off by default, "Add slicer hints: 100% infill")
Core 3MF has no print-settings vocabulary, so these are slicer-proprietary files that other readers ignore:
- **PrusaSlicer:** `Metadata/Slic3r_PE_model.config` with per-object `fill_density = 100%`. The file name is confirmed in the PrusaSlicer/Orca 3MF source. The exact XML of an object override is *unverified*.
- **Bambu Studio / OrcaSlicer:** `Metadata/model_settings.config` holds per-object and per-part settings. The per-object key is presumably `sparse_infill_density = 100%`, but the key and XML form are *unverified*, and the format is undocumented.

**Verified from the owner's saved project (2026-12-04, `/home/ryan/code/local/pretty-dice-d20-22mm-tip-2.3mf`, BambuStudio 2.3.0 format, Flashforge AD5M profile):** a per-object override is plain `<metadata key="K" value="V"/>` children of the `<object id="N">` element in `Metadata/model_settings.config`, before `<part>`. Keys seen: `enable_support=1`, `support_type=tree(auto)`, `support_style=organic`, `sparse_infill_density=100%`, `seam_position=random`. Objects without overrides (object 4 in the same file) simply have none and use the project profile. Project-wide values live in `Metadata/project_settings.config` (JSON: wall_loops 2, layer_height 0.2, top/bottom shell layers 5/3, support_threshold_angle 30, no brim). Owner's print recipe for the d20 test: tip down, organic tree supports (auto), 100% infill, seams RANDOM (a rear/aligned seam scars the numeral faces), PLA silk, 0.2 mm layers; a second copy tilted about 13 degrees from tip-down (no vertical or flat faces) was prepared for comparison. Still unverified: whether Orca/Bambu accept a 3MF carrying only these `model_settings.config` keys without the full Bambu project scaffold, and the PrusaSlicer form.

E0 confirms both by saving a project with a per-object 100% infill override in each slicer and diffing the files. **If a slicer is not available to the agent, this is an owner task.**

Risk: a Bambu file with partial project metadata may make Bambu Studio open it as a "project" and ask about printer presets. If E0 sees that, ship PrusaSlicer hints only and keep the instruction in the spec sheet.

## 8. Spec sheet (`spec.js`)

Two forms of the same data:
- **JSON** (in the 3MF, and in the STL zip).
- A **printable HTML** page opened in a new tab (self-contained, preview PNG inlined; "Print / Save as PDF" through the browser). No PDF library.

Contents:
1. **Identity.** Die id and variant (`d7~gum`), the design name, app version and engine version, date, and the design JSON embedded so the design can be reloaded.
2. **Size.** `size_mm` and its definition, bounding box, circumradius, face inradius (min/max), numeral cap height (min/max), volume, mass estimate at 1.1-1.2 g/cm³ (resin).
3. **Process.** The preset, depths, min stroke and gap, the filigree rung used, and the warnings list.
4. **Print instructions, always present:**
   - "Print or cast **solid**: 100% infill, no hollowing."
   - "Hollow or sparse prints are not fair."
   - "Fill engraved numerals with paint of similar density, or leave them empty on all faces alike."
   - For FDM: "orient as placed; supports off the numbered faces if possible."
   - For SLA: "do not hollow; drain holes are not needed for a solid part."
5. **Fairness**, by class (from the registry):

   | Class | Shapes | Text |
   |---|---|---|
   | Fair by symmetry | Platonic, Catalan, isohedra, trapezohedra, bipyramids | "All faces are congruent and equivalent under the die's symmetry: fair by construction if made solid and uniform." |
   | Mapped | `dN~dM`, mapped carriers | "Exact: each value appears on k faces of a fair dM." The mapping table is listed. |
   | Approximate (tuned) | `~gum`, `~gem`, `~prism`, barrel dice are exact by symmetry | "Approximate: **fairness X%** measured in Pretty Dice's physics engine (engine eN, S samples, chi² C, p = P, TV bound T). Tuned to that simulation, **not calibrated on a physical die**: real bounce, material and table can shift the odds. Test-roll before use in play." X% is the same metric as the fairness slider ("Allow approximate dice with fairness at least X%"). |
   | Void faces | sphere dice caps and zones, long-die ends | "Blank caps or ends: if the die rests on one, roll again." |
   | Read-down | | "Read the number on top; it is printed opposite the face it rests on." |
   | Coin, d2 variants | | Same as their class. |
6. **Centroid.** Offset of the engraved body (mm and percentage), and the "filled" offset. One line explains that unequal numeral areas move the centre of mass slightly, as on every engraved die.
7. **Look.** Palette hex values, substrate and stone names, paint and enamel colours, the preview PNG, and an "artist's impression" label (swirls and epoxy cannot be specified as geometry).
8. **Fonts and licences.** The font name and its licence (Google Fonts OFL for Cinzel, Inter, Uncial Antiqua and Metamorphous). For Georgia and Courier (system fonts): "outlines of a system font; check the licence before commercial production". The panel also suggests a manufacturing-safe font.

## 9. UI

- **Placement.** In **Save & export**, a new button **"3D print file…"** under the PNG and JSON rows.
- **Panel.** It opens an inline panel (no popover, works at 390 px, the same pattern as More dice) for the **current die**:
  - **Format:** 3MF (default) / STL / both (zip).
  - **Size (mm):** a number input with the default shown and "reset". Below it, a live line: "smallest face 3.4 mm, numerals 2.1 mm tall".
  - **Process:** SLA/resin / FDM / casting master.
  - **Numeral depth:** a mm input, prefilled by the preset.
  - **Filigree relief:** a toggle, shown only when the look has filigree. Its note shows the estimated triangles and time and the expected rung ("will be simplified at this size").
  - **Paint bodies:** a toggle (3MF parts or extra STLs), default on.
  - **Slicer hints:** a toggle, default off, with a one-line explanation.
  - **Spec sheet:** "include" (default on) plus an "Open spec sheet" link after the export.
- **Export.** The **Export** button shows a progress bar with Cancel. Then the panel shows the warnings (if any), the download starts, and a summary line appears: size, triangles, file size, time.
- **Failure.** On a hard failure the panel shows the message and a "copy details" button; no download.
- **Unavailable WASM** (artifact CSP): the panel says so and links to the offline build.
- The export options are **not** part of the design JSON (they are print settings, not the look), except `size_mm`, which is saved per design so a reload exports the same die.
- Test hook: `__pd.exportSolid({size, preset, filigree, paint, formats})` returns stats, warnings and byte lengths. With `__noDownload` set, it builds no downloads.

## 10. Test plan

Per-feature specs (the v4 cadence: each feature's own spec plus `@quick` tags; the full suite at batch checkpoints). All boot `?lite`.

| Spec | Checks | Tier |
|---|---|---|
| `faceframe.spec` (E1) | `buildGeometry` output is **byte-identical** before and after the extraction for d4, d6 (panel), d20 (radius), d7, d120, d7~prism, story glyph d6 | @quick |
| `faceink.spec` (E2) | The atlas bump and mask canvases are **pixel-identical** before and after the extraction (hash per cell) for every layout: classic, tips, pips, edges, antipode items, glyph, each filigree style | @quick |
| `export-vectorize.spec` (E3) | Pure: a square, a ring with a hole, and an 8 give the right ring count, nesting, area within 0.5% and simplification error within tolerance | @quick (no page needed, fast-state) |
| `export-placement.spec` (E3/E5) | §2 placement test, IoU ≥ 0.95 and centroid ≤ 0.03 inradius: d6, d20, d4 tips, d% (00..90), d12~triakis, d24~pent, d7~prism, d7 sphere, d61 tuned, story d6, underline digits 6/9/66/99 | @quick except d61 |
| `export-solid.spec` (E5/E6) | Golden numbers per die at default size: manifold OK, one component, genus 0 (numerals only), bbox within ±0.05 mm of size, volume ratio to `V0` in a recorded band (±1%), ink present on every numbered face, panel recess depth equals `hP` (±0.01 mm), raised numerals flush (max z within 0.01 mm of the face), heap returns to its baseline | mixed |
| `export-formats.spec` (E7) | STL round trip through `STLLoader` (vendored): triangle count and bbox. 3MF: unzip with the test's own reader; content types, rels, `unit="millimeter"`, object and component ids, materials, thumbnail present, JSON parses; CRC32 checked | @quick |
| `export-spec.spec` (E8) | The fairness class and text per registry class, the fairness % from the calibration record, void-face and read-down lines, the centroid fields | @quick |
| `export-filigree.spec` (E10) | Each style on d6 and d20 is manifold. On d120 the ladder chooses rung 2 or 3 at a small size and rung 1 at 60 mm, and warnings are present | @slow |
| `export-perf.spec` (E12) | d20 time and triangle budget; d120 with and without filigree under budget × 2 (CI slack) | @slow |
| `export-ui.spec` (E9) | Panel open and close, filigree toggle visibility, size reset, warning list, failure message, artifact-unavailable message (WASM loader stubbed) | fast-ui |

**Outside `npm test`:**
- `tools/export/validate-3mf.py` runs lib3mf over exported samples (pip, optional) as a format check.
- An owner print test: a d6, a d20 and a d120 on resin and FDM, for legibility and the depth presets. Feed the results back into §3.

## 11. Phased tasks (Sonnet implementers)

Sizes: S ≈ under half a day, M ≈ one day, L ≈ two days. "NP" = the pending numeral pass (PD-230 AC #2: ink-centring, underline, filigree mask, `~long` face layout).

| # | Task | Size | Depends on |
|---|---|---|---|
| E0 | **Verify spike** (throwaway page in `tools/export/`): manifold glue plus wasm under dev, offline `file://` (`wasmBinary`, dynamic import of a `data:` import-map entry) and the artifact CSP. Hull, compose, subtract and CrossSection extrude on a d20 with one number. Slicer metadata keys for Prusa and Bambu/Orca (owner if no slicer). Components shown as parts in both slicers. Write the findings into §1.3 and §7.3 of this doc. | M | none |
| E1 | Extract `faceFrames()` from `buildGeometry` (no behaviour change) plus `faceframe.spec` | S | none |
| E2 | Extract `drawFaceInk()` from `makeAtlas` and `drawFiligree`, plus `faceink.spec`. **Coordinate with NP:** if NP has not started, land E2 first and NP draws into `drawFaceInk`. If NP is in flight, E2 lands after NP and its spec freezes NP's output. The §2 contract applies either way. | M | NP (ordering only) |
| E3 | `vectorize.js` (marching squares, nesting, Douglas-Peucker, frame mapping) plus `export-vectorize.spec` and the placement spec | M | E1, E2 |
| E4 | `export/manifold.js` loader, import-map entries, `vendor/manifold-3d`, the `build-static.py` wasm embed, and the artifact fallback message | S | E0 |
| E5 | `solid.js` core: rounded body, numerals and underline (always), panels, raised numerals, keep-in clip, one boolean, paint bodies, scope and delete; `__pd.exportSolid` | L | E3, E4 |
| E6 | `validate.js`: hard failures, warnings, centroid; `export-solid.spec` goldens | M | E5 |
| E7 | `stl.js`, `zip.js`, `threemf.js` plus `export-formats.spec` | M | E5 (can start on fixtures after E1) |
| E8 | `spec.js`: JSON plus printable HTML, fairness classes. **The fairness % needs the gum/gem calibration records (PD-230 AC #3/#4)**; until they land, use a placeholder "not yet measured" and the class text | M | E6; AC #3/#4 for the numbers |
| E9 | `ui.js` panel, progress and cancel, warnings, `size_mm` in the design JSON, `export-ui.spec` | M | E5, E7 (E8 for the link) |
| E10 | Filigree relief option: opening, the fallback ladder, estimate pre-check, `export-filigree.spec` | M | E5, E6, NP filigree mask |
| E11 | Optional "show print model" preview: swaps the die mesh for the export mesh in neutral grey | S | E5 |
| E12 | Performance pass: measure §5.3, tune segments and simplification, move to a module Worker if budgets fail; `export-perf.spec` | M | E10 |
| E13 | Slicer hints writer (only what E0 confirmed) | S | E0, E7 |
| E14 | Docs and close: update `manufacturing-plan.md` phase 1, the backlog cards, and a test print with the owner | S | all |

Critical path: E0 → E4 → E5 → E6 → E9, with E1 → E2 → E3 alongside. E8 and E10 can trail. The numerals-only export (E0-E9) is a shippable first cut; filigree (E10) is additive.

## 12. Risks

| Risk | Mitigation |
|---|---|
| Artifact CSP blocks WebAssembly | E0 checks it first; export degrades to a message there, and the offline and dev builds still export. |
| `wasmBinary` or dynamic `data:` import misbehaves under `file://` in a browser | E0; fall back to a static glue import plus `wasmBinary`. |
| The NP refactor collides with E2 (both touch `atlas.js`) | Order the work as in E2. The pixel-identity spec catches drift. |
| Small faces (d60, d120, tuned N ≥ 61) are below process limits at desk-friendly sizes | Auto size from min face inradius, warnings, and the simplified or omitted filigree rungs. The spec sheet states the limits. |
| Rasterize and vectorize loses fine detail or adds stair-steps | 24 px/mm (0.04 mm) plus simplification at 0.02 mm. Optional 48 px/mm for faces under 3 mm inradius. |
| Fonts differ by machine (system Georgia/Courier) | The spec sheet names the font actually used. A "manufacturing-safe" note pushes users to the bundled OFL fonts. |
| Engraving shifts the CoM | Reported (§6). For tuned dice it compounds the model error, which the sheet already flags as approximate. |
| Large d120 filigree files (more than 15 MB) | Triangle cap, simplified rung, deflate. |
| Slicer metadata is undocumented and may change | Off by default and only verified keys; the spec-sheet instruction is the primary channel. |
| WASM memory leaks across repeated exports | `scope()` deletes and a heap assertion in the specs. |

## 13. Open owner questions (recommended default in brackets)

1. Size definition: across-flats/rest height as the user-facing "size" [yes], or circumscribed diameter for oddballs?
2. Default process preset: **PLA (FDM)**, resin second (owner answer 2026-12-03; supersedes the earlier [SLA/resin] recommendation).
3. Filigree relief default when the look has filigree and the pre-check passes [on].
4. Paint bodies on by default in 3MF [on].
5. Set export: one die per file in 4.3 [yes], or the whole bag as a multi-object 3MF plate?
6. Raised numerals without a panel are impossible on screen (the PD-142.38.51 rule). Keep that rule for export [yes].
7. Should `size_mm` live in the design JSON (so a reload exports the same) [yes], and appear in the Design panel or only in the export panel [export panel only]?
8. Print-test owner: can you run the d6, d20 and d120 test prints (resin and/or FDM), and confirm or replace the depth presets?
9. Georgia and Courier: allow them in exports with a licence note [yes], or force a bundled font?

## Summary: filigree relief verdict

**Feasible as an optional export toggle in the first cut.** Filigree goes through the same rasterize, vectorize, extrude and subtract path as the numerals. It needs no extra boolean and carries no special non-manifold risk: the result is manifold by construction under manifold-3d.

The real costs are feature size and triangle count on small faces, so it gets its own warnings and a three-rung fallback:
1. Full relief with sub-minimum strokes opened away.
2. Simplified relief: beads and dots dropped, coarser simplification.
3. Omitted, with a spec-sheet note.

A heightfield fallback is rejected: it produces more triangles, it is less exact at the numeral keep-outs, and it gains nothing on manifoldness. Numerals and underlines stay the guaranteed core: always engraved, and a hard failure if any numbered face ends up without ink.

## Owner answers (2026-12-03)

- Export scope in 4.3: the current set (dice currently in play), not the whole bag.
- Filigree paint bodies: yes (included in the 3MF as paint bodies).
- Process presets: PLA (FDM) is the default and most likely use; resin is the second preset. Size limits and minimum feature sizes default to the PLA preset.
- `size_mm` is stored in the design JSON; designs without it are backfilled from defaults on load.
- Owner will run the d6, d20 and d120 test prints.

## Slice 1 status (2026-12-04, branch `oddball-spike`)

Built: the thinnest vertical slice for a test print. One die (the first in the current set, a die picker appears for sets) exports as a watertight binary STL, numerals and the 6/9 mark cut in as true relief, size in mm, PLA default.

- Files: `src/export-solid.js` (loader, body, cutters, one boolean, orientation, stats), `src/export-vectorize.js` (marching squares + Douglas-Peucker), `src/export-stl.js` (STL, mesh validation, store-only zip), `src/export-ui.js` (panel, hand-off), `vendor/manifold-3d/` (manifold 3.5.5, Apache-2.0), tools `tools/export/make-test-stls.mjs` (STLs + preview PNGs) and `tools/export/probe-bundles.mjs`. Flat `src/` files rather than `src/export/` because the bundler inlines `./src/*.js` only. Tests: `tests/export-solid.spec.mjs`, `tests/export-ui.spec.mjs`.
- Placement reuses the renderer's frames: `buildGeometry(..., {frames})` records them (E1 without a refactor, no behaviour change) and `atlas.info[i].items` records each face's numeral list; the export re-draws those with `drawFaceInk` at 24 px/mm (capped at 2048 px per face).
- Defaults: size_mm per shape in `SIZE_DEFAULTS` (d4 18, d6 16, d8 16, d10/d% 17, d12 18, d20 22, d2 25; all other shapes auto: smallest face inradius 3 mm, clamped 16..50). Stored as `print.size_mm` in the design JSON only when set; old designs backfill at export time.
- Depth: 0.4 mm default (editable in the panel, capped at a quarter of the face inradius). The on-screen Depth slider is a bump-map setting and is not used.
- Orientation: "Flat face down" (default; the void face if the die has one, else the largest face) or "Tip down (needs supports)" (the point farthest from the centre straight down; barrel/sphere/coin say the lowest-contact point was used), with an optional 1 mm flat on the tip (halfspace trim at the height where the section is 1 mm across).
- Hand-off: a normal download link. In a claude.ai artifact `downloads.save` accepts only allow-listed extensions (no stl, no 3mf), so the STL goes in a `.zip` (store-only) there; the artifact must declare `capabilities: {downloads: true}`.

### E0 findings (what was verified)
- Dev server: `import('manifold-3d')` through the import map (jsDelivr, then `vendor/manifold-3d/manifold.js`); wasm fetched from `vendor/` or jsDelivr. Works.
- Offline `file://` build: glue as a `data:` import-map entry, wasm as base64 in `<script type="application/octet-stream" id="manifold-wasm">` (+0.7 MB), passed as `wasmBinary` with `locateFile:f=>f` (without it the glue builds a URL from the data: URL and throws). Works, tested through `file://` (about 0.4 s for a d20).
- Artifact build: glue from jsDelivr (import map), wasm base64 embedded, same loader. Under the test CSP (`script-src 'unsafe-inline'` + CDNs) **WebAssembly is blocked** ("violates ... 'unsafe-eval'"); with `'wasm-unsafe-eval'` added it works. Whether the real artifact viewer allows wasm is unconfirmed: the panel shows a clear message when blocked and nothing else breaks.
- Not verified (E0 leftovers): slicer metadata keys (Prusa, Bambu/Orca), 3MF parts.

### Known gaps in slice 1
- Face panels and raised numerals are ignored (faces print flat; a warning says so). Numerals are always inset.
- Straddling (edge-centred) numerals are cut as planar pieces per face and fade out over the rounded edge (barrels look partial); pieces are not merged across the round.
- No filigree relief, no paint bodies, no 3MF, no spec sheet, no fairness numbers; no minimum-feature checks (the panel only warns about face inradius under 3 mm).
- One die per export, no whole-set layout; the manifold calls run on the main thread (about 0.4 s for a d20; d60 and d120 not measured).

### Slice 2 needs
3MF writer (zip is in `export-stl.js`; use deflate or store) with paint bodies (`body ∩ cutters`), filigree relief with the fallback ladder, panels and raised numerals, spec sheet, whole-set layout in one file, min-feature validation and clip-loss thresholds, slicer hints after E0 leftovers, and the d120 timing pass.

## Slice 2 status (2026-12-04, branch `oddball-spike`)

Done: `src/export-3mf.js` (core 3MF: `3D/3dmodel.model` with indexed watertight mesh objects and `<build>` items, unit millimeter, `[Content_Types].xml`, `_rels/.rels`; store-only zip from `export-stl.js`). Optional `Metadata/model_settings.config` (panel checkbox "Add slicer hints (Orca/Bambu)", default on) with per-`<object id>` keys from the owner's saved project: `sparse_infill_density=100%` and `seam_position=random` always; `enable_support=1`, `support_type=tree(auto)`, `support_style=organic` only when the die is tip down. Whole-set export (3MF only, max 12 dice, row on the plate, 5 mm gap, objects named `<shape>-N`; per-die progress text). Numerals as a separate body (default off): the removed material (body intersect cutters) as a second object `dN-body` / `dN-numerals` with identical coordinates and build transform; volumes add up to the full body within 1%. Panel: format select, print-notes paragraph. Tests: `tests/export-3mf.spec.mjs` (parses the written 3MF), `export-ui.spec.mjs` extended. Samples: `/home/ryan/export-test/d20-22mm-tip-hints.3mf`, `set-d6-d20-d7.3mf`. Bundle boot ok on a clean `git archive HEAD`.

Artifact delivery: `.3mf` is not known to be accepted by `downloads.save` (the doc above says allow-listed extensions exclude stl and 3mf, and we could not test it from here), so a 3MF goes out inside a `.zip` like the STL; unzip it to get the 3MF.

Known gaps: the body/numerals pair is two separate objects, not a Bambu "parts" group (no `<part>` elements written: the part schema was not verified, so not guessed); the Bambu/Orca config was checked only against the owner's file structure, not opened in a slicer; numerals-body uses the die's own orientation settings; whole-set uses one orientation for all dice; no filigree paint/relief bodies; no spec sheet HTML/JSON; STL stays one die at a time.
