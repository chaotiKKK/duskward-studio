# Creature Builder Expansion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Den modularen Kreaturen-Baukasten um neue Körperteile, Längenregler, echte Fell-/Feder-/Schuppen-Darstellung und getrennte Farben für Coat, Akzent, Horn und Augen erweitern.

**Architecture:** `parts.js` bleibt die Daten- und Materialschicht (neue Felder, Slots, Muster, `bodyGeo`-Längung, Farbauflösung). Ein neues Modul `coat.js` erzeugt gecachte Canvas-Texturen samt Bump-Map für jede Oberfläche und jedes Muster. `builder.js` baut neue Teile, Details, Materialien und die 3D-Coat-Extras. `partsStudio.js` bekommt vier Farbwähler und den Extras-Slot; `Adapter.js` reicht die Qualitätsstufe für die Extras weiter.

**Tech Stack:** Vanilla ES-Module, three.js 0.187, Canvas 2D für Texturen, node:test für Tests, Vite für den Build.

**Spec:** `docs/superpowers/specs/2026-12-30-creature-builder-expansion-design.md`

## Global Constraints

- Rezept-Kompatibilität: alte `assembly`-Objekte müssen über `normalizeAssembly()` weiter laden.
- Kein `document` in Node-Tests: `coatTexture()` gibt dort `null` zurück, `buildCreature()` muss trotzdem laufen.
- Alle neuen Maße und Farben werden in `normalizeAssembly()` begrenzt/validiert.
- Oberflächentexte bleiben englisch wie der Rest der App.
- Kein Commit, kein Push, keine Versionserhöhung; die bestehenden uncommitteten Änderungen aus der vorherigen Aufgabe bleiben unberührt.
- Bestehende Tests (`npm test`, 138 Tests) müssen grün bleiben.

---

### Task 1: Datenmodell, Slots und Muster in `parts.js`

**Files:**
- Modify: `src/creatures/parts.js`
- Test: `tests/forms.test.mjs`

**Interfaces:**
- Produces: `DEFAULT_ASSEMBLY` mit `bodyLength`, `tailLength`, `hornLength`, `earLength`, `wingSpan`, `hornColor`, `eyeColor`, `extras`; `dimensions` mit den fünf neuen Reglern in der Spec-Reihenfolge; `resolveHornColor(cfg)`, `resolveEyeColor(cfg)`; `bodyGeo(size, shape, length = 1)`; `PATTERNS` mit 8 Werten; `PART_SLOTS` mit allen neuen Werten und dem Slot `extras`.

- [ ] **Step 1: Failing Test für neue Felder schreiben** (`tests/forms.test.mjs`)

```js
import { resolveHornColor, resolveEyeColor } from '../src/creatures/parts.js';
test('new expansion fields normalize, clamp and resolve colors', () => {
  const d = normalizeAssembly({});
  assert.equal(d.bodyLength, 1); assert.equal(d.extras, 'none');
  assert.equal(d.hornColor, ''); assert.equal(d.eyeColor, '');
  const c = normalizeAssembly({ bodyLength: 9, tailLength: 0, hornLength: 'x', earLength: -3,
    wingSpan: 99, hornColor: '#ABC', eyeColor: 'red', extras: 'tusks' });
  assert.equal(c.bodyLength, 1.6); assert.equal(c.tailLength, .5); assert.equal(c.hornLength, 1);
  assert.equal(c.earLength, .5); assert.equal(c.wingSpan, 1.6);
  assert.equal(c.hornColor, '#aabbcc'); assert.equal(c.eyeColor, ''); assert.equal(c.extras, 'tusks');
  assert.deepEqual(normalizeAssembly(JSON.parse(JSON.stringify(c))), c);
  assert.match(resolveHornColor({ color: '#8a6a4a' }), /^#[0-9a-f]{6}$/);
  assert.equal(resolveHornColor({ color: '#8a6a4a', hornColor: '#112233' }), '#112233');
  assert.equal(resolveEyeColor({ eyes: 'round' }), '#121216');
  assert.equal(resolveEyeColor({ eyes: 'glow', accent: '#ff0000' }), '#ff0000');
});
```

- [ ] **Step 2: Test laufen lassen und Fehlschlag prüfen**

Run: `node --test tests/forms.test.mjs`
Expected: FAIL (neue Importe/Felder fehlen).

- [ ] **Step 3: `parts.js` erweitern**

- `PATTERNS = ['none', 'stripes', 'spots', 'belly', 'gradient', 'rosettes', 'patches', 'socks']`.
- `dimensions` in dieser Reihenfolge:
  `headScale, bodyLength ['Body length', .7, 1.6], legLength, legWidth, armLength, armWidth, tailLength ['Tail length', .5, 2.0], hornLength ['Horn length', .4, 1.8], earLength ['Ear length', .5, 1.8], wingSpan ['Wing span', .6, 1.6], intensity`.
- `DEFAULT_ASSEMBLY` um `bodyLength: 1, tailLength: 1, hornLength: 1, earLength: 1, wingSpan: 1, hornColor: '', eyeColor: '', extras: 'none'` ergänzen.
- Hex-Normalisierung in `normalizeAssembly()`: 6-stelliges Hex → klein; 3-stelliges Hex → verdoppeln; alles andere → `''`. Nur für `hornColor` und `eyeColor`.
- `resolveHornColor(cfg)`: `cfg.hornColor` oder `'#' + new THREE.Color(cfg.color).multiplyScalar(.45).getHexString()` (try/catch → `'#3a2c20'`). `resolveEyeColor(cfg)`: `cfg.eyeColor || (cfg.eyes === 'glow' ? (cfg.accent || '#efe0bd') : '#121216')`.
- `PART_SLOTS`: horns + `ram`, `rhino`, `swept`, `forked`; ears + `droopy`, `fan`, `spiky`; tail + `whip`, `paddle`, `plume`, `scorpion`, `multi`; wings + `dragon`, `moth`; back + `sail`, `crest`, `armor`; legsType + `avian`, `crab`, `column`, `jointed`; armsType + `scythe`, `club`, `wing`; pattern + `rosettes`, `patches`, `socks`; neuer Slot `{ id: 'extras', label: 'Extras', items: [none, tusks, whiskers, cheeks 'Cheek fluff', beard 'Chin beard', antennae] }` nach `back`.
- `bodyGeo(size = 1, shape = 'round', length = 1)`: Geometrie erzeugen, dann bei endlichem `length !== 1` `g.scale(1, 1, length)`; Rückgabe in allen Zweigen.
- `randomAssembly()`: neue Maße (`step` auf 0,05 gerundet; bodyLength .85–1.25, tailLength .7–1.4, horn/ear .7–1.4, wingSpan .8–1.3), `extras` 55 % `none`, sonst Zufall ohne `none`; `hornColor`/`eyeColor` je 50 % Swatch, sonst `''`.
- `PARTS` um neue Werte ergänzen.

- [ ] **Step 4: Test laufen lassen**

Run: `node --test tests/forms.test.mjs`
Expected: PASS.

---

### Task 2: Coat-Modul `coat.js` und Materialanbindung

**Files:**
- Create: `src/creatures/coat.js`
- Modify: `src/creatures/parts.js` (`surfaceMat`), `src/creatures/custom/base.js` (Dispose)
- Test: `tests/forms.test.mjs`

**Interfaces:**
- Produces: `coatTexture({ surface, color, accent, pattern }) -> { map, bump } | null`; gecachte Texturen mit `userData.cached = true`; `surfaceMat(color, surface, opts)` nutzt `coatTexture` und setzt `mat.map`, `mat.bumpMap`, `mat.bumpScale = SURFACES[key].bump`.

- [ ] **Step 1: Test für DOM-freien Betrieb schreiben**

```js
test('coat textures are skipped without a DOM and material keeps its color', () => {
  const mat = surfaceMat('#8a6a4a', 'feathers', { pattern: 'rosettes', accent: '#ffffff' });
  assert.equal(mat.map, null); assert.equal(mat.bumpMap, null);
  assert.ok(mat.color.getHex() !== 0xffffff);
});
```

- [ ] **Step 2: `src/creatures/coat.js` schreiben**

- Import `* as THREE from 'three'`, `{ clamp, hashString, mulberry32 } from './custom/utils.js'`.
- `const CACHE = new Map(); const CACHE_MAX = 16;`
- `coatTexture({ surface = 'smooth', color, accent, pattern = 'none' })`:
  - `if (typeof document === 'undefined') return null;`
  - Schlüssel `surface|color|accent|pattern|Größe|Bump` (Farben klein geschrieben); Cache-Treffer → Eintrag ans Ende setzen, zurückgeben.
  - `surface === 'smooth' && pattern === 'none'` → `null`.
  - 512×512-Canvas für Farbe und Bump (256×256 auf Mobilgeräten/≤ 2 GB), `getContext('2d')`; ohne Kontext `null`.
  - Farbmathematik ohne three: Hex zu `[r,g,b]`, `mix`, `shade`, `css`. RNG `mulberry32(hashString(key) + 7)`.
  - Basis füllen; Oberflächenzeichnung und Bump-Map zeichnen:
    - `fur`: ~1400 kurze, gebogene Strähnen (10–28 px, Breite 1,2–2,6), helle/dunkle Varianten der Basisfarbe, leichte Büschel-Gradienten; Bump: helle Striche auf Mittelgrau.
    - `hair`: ~700 lange Strähnen (30–70 px), mehr Kontrast, Glanzlinien.
    - `feathers`: Reihen überlappender Feder-Schuppen (8×8, alternierend versetzt), Kiellinie, schräge Bartlinien, helle Kante, dunkler Saum.
    - `scales`: versetzte Schuppenzellen (Zellenbreite ~30 px) mit Radialverlauf, dunklem Rand, Glanzbogen.
    - `chitin`: breite Panzerbänder mit dunklen Segmentnähten und Glanzverlauf.
    - `metal`: feine Bürststreifen, Kratzer, Körnung.
  - Muster in `accent` auf der Farb-Canvas: `stripes` (schräge Bänder), `spots` (Punkte), `belly` (Akzentbänder an Ober- und Unterseite), `gradient` (oben dunkler, unten Richtung Akzent), `rosettes` (gebrochene Ringe), `patches` (große Flecken), `socks` (Akzentband bei y > 0,8·h).
  - `CanvasTexture` für beide: `wrapS = wrapT = RepeatWrapping`, `anisotropy = 4`, `map.colorSpace = SRGBColorSpace`; `userData.cached = true`; in Cache legen; bei > 16 ältesten Eintrag `dispose()`n.
  - In `try/catch` kapseln; Fehler → `null`.
- `parts.js`: `patternTexture` durch Import `coatTexture` ersetzen (Export `patternTexture` entfällt; vorher prüfen, dass niemand ihn importiert). `surfaceMat`:
  - `key = surface === 'none' ? 'smooth' : surface`; `c` aus `color`, `c.multiplyScalar(s.colorMul)`.
  - `const coat = coatTexture({ surface: key, color: '#' + c.getHexString(), accent: (opts && opts.accent) || '#202020', pattern: (opts && opts.pattern) || 'none' })`.
  - Material `color: coat ? 0xffffff : c`; bei `coat` zusätzlich `map`, `bumpMap`, `bumpScale = s.bump`.
- `base.js` `dispose()`: bei `map`/`bumpMap`/… nur disposen, wenn `!m[k]?.userData?.cached`.

- [ ] **Step 3: Tests laufen lassen**

Run: `node --test tests/forms.test.mjs tests/organic-limbs.test.mjs`
Expected: PASS.

---

### Task 3: Neue Körper- und Kopfformen in `forms.js`

**Files:**
- Modify: `src/creatures/forms.js`
- Test: `tests/forms.test.mjs` (bestehende Schleifen decken neue Formen ab)

**Interfaces:**
- Produces: `torsos` + `serpent`, `crab`, `avian`, `toad`, `bat`, `arachnid` (28); `faces` + `rodent`, `bull`, `viper`, `turtle`, `toad`, `bat`, `seal`, `deer` (34); `detailFace()` zeichnet die neuen Gesichtsdetails.

- [ ] **Step 1: `torsos` ergänzen** (Werte `[w,h,d,taper,waist,arch,shoulder]`):
  `serpent: [.36,.32,1.22,.22,.16,-.03,.08]`, `crab: [.82,.34,.68,.12,.04,.12,.30]`, `avian: [.46,.58,.78,.30,.12,.08,.20]`, `toad: [.72,.42,.78,.10,.02,.10,.10]`, `bat: [.44,.42,.62,-.05,.08,.16,.22]`, `arachnid: [.52,.44,.88,-.30,.42,.08,.14]`.

- [ ] **Step 2: `faces` ergänzen** (Werte `[width,height,depth,jawTaper,muzzleLength,muzzleWidth]`):
  `rodent: [.95,.90,.98,.22,.38,.46]`, `bull: [1.08,.95,1.0,.06,.62,.62]`, `viper: [.92,.72,1.18,.42,.25,.62]`, `turtle: [.92,.86,.98,.05,0,0]`, `toad: [1.22,.74,.95,-.02,0,0]`, `bat: [.94,.88,.94,.18,.30,.42]`, `seal: [.95,.92,1.02,.10,.42,.58]`, `deer: [.82,.94,1.0,.20,.58,.34]`.

- [ ] **Step 3: `detailFace()` erweitern** (mit vorhandenen `oval`/`arc`):
  - `rodent`: Schnauze, Nase, zwei Nagezähne (helle Boxen/Ovale unter der Schnauzenspitze), Backentaschen (Akzent-Ovale).
  - `bull`: breite Schnauze, Nüstern, Brauenwülste (Haut-Ovale über den Augen).
  - `viper`: Keilkopf-Schnauze, zwei Fangzähne (Kegel nach unten), Brauenwülste, Mundlinie.
  - `turtle`: Hornschnabel (zwei Ovale/Kegel), Mundlinie, Nüstern.
  - `toad`: Mundlinie, Kehlsack (Akzent-Oval unter dem Kinn), Augenwülste.
  - `bat`: kurze Schnauze, Nasenblatt (Akzent), zwei Mini-Fangzähne.
  - `seal`: Schnauze, Schnurrhaar-Polster (Akzent-Ovale), Nüstern.
  - `deer`: schlanke Schnauze, dunkle Nase, Kinnfleck (Akzent), Nüstern.

- [ ] **Step 4: Tests laufen lassen**

Run: `node --test tests/forms.test.mjs`
Expected: PASS (Kopf-/Körperzahlen ≥ 26/22, alle Kombinationen endlich).

---

### Task 4: Builder – Teile, Maße, Materialien, Details, Coat-Extras

**Files:**
- Modify: `src/creatures/builder.js`, `src/creatures/custom/Modular.js`, `src/creatures/Adapter.js`, `src/creatures/plan.js`
- Test: `tests/forms.test.mjs`, `tests/organic-limbs.test.mjs`

**Interfaces:**
- Consumes: `resolveHornColor`, `resolveEyeColor`, `bodyGeo(size, shape, length)`, `coatTexture` (indirekt via `surfaceMat`).
- Produces: `buildCreature(cfg)` mit `parts.extras` (neues Array), `parts.back`, `parts.coatExtras` (Gruppe `coat-details`); `ModularCreature.setCoatQuality(tier)`; `Adapter.applyQuality` reicht `q.coat` an Custom-Kreaturen.

- [ ] **Step 1: Materialien und Farben**
  - Effektive Fellfarbe vor `surfaceMat`: `THREE.Color(color)`, bei Substanz `lerp(tint, .88)`, bei Element `lerp(elementColor, .35)`; Hex an `surfaceMat`; danach `roughness/metalness/flatShading` der Substanz setzen und `emissive`/`emissiveIntensity = .33 * intensity` für Element.
  - `hornMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(resolveHornColor(c)), roughness: .42, metalness: .08 })`.
  - `eyeMat`: Farbe `resolveEyeColor(c)`; bei `glow` Emissive = Augenfarbe, Intensität 1.1; sonst roughness .12, metalness .2. Für normale Augen pro Auge Pupille (dunkle flache Kugel vorn) und Glanzpunkt (kleine weiße Kugel, `MeshBasicMaterial`), Kinder der Augenkugel; `parts.eyes` bleibt eine Kugel pro Auge.

- [ ] **Step 2: Maße anwenden**
  - `bodyGeo(bs, bodyShape, c.bodyLength)`.
  - `addTail(..., lenK = c.tailLength)`: `len *= lenK` für alle Arten; Quasten/Stacheln/Keulen folgen `len`.
  - `addHorns(..., lenK = c.hornLength)`: Längen (Cone-Höhen, Kurvenpunkte, Zinken, Spike-/Kronenlängen) mit `lenK` multiplizieren, Basispositionen bleiben.
  - `addEars(..., lenK = c.earLength)`: Höhen/Skalierung mit `lenK`, Position so anpassen, dass die Ohrenbasis am Kopf bleibt.
  - `makeWing`: `span = bs * 1.15 * c.wingSpan`.

- [ ] **Step 3: Neue Hörner, Ohren, Schwänze, Flügel, Rücken, Extras**
  - `addHorns`: `ram` (zwei Locken aus `CatmullRomCurve3` + `TubeGeometry`), `rhino` (Nasenhorn vorn, Position aus Kopf-Bounding-Box), `swept` (zwei nach hinten gebogene Rohre), `forked` (zwei Hörner mit je zwei Zinken). Wachstumsringe (2–3 dünne Torusringe, `darkMat`) an `large`, `curved`, `ram`, `unicorn`, `rhino`. Hornmaterial `hornMat`.
  - `addEars`: `droopy` (hängende flache Ellipsoide), `fan` (großer Fächer aus abgeflachtem Kegel + Akzent-Innenfläche), `spiky` (3 Stachelkegel pro Seite, `hornMat`).
  - `addTail`: `whip` (dünnes langes Rohr mit Hornspitze), `paddle` (Rohr + flaches Akzent-Oval), `plume` (5–7 flache Federklingen, `accentMat`), `scorpion` (4 Rohrsegmente im Bogen über den Rücken, Endkugel + Stachel, `hornMat`), `multi` (drei dünne `tailGeo`-Schwänze, `rotation.y` ±0,45).
  - `makeWing`: `dragon` (Membran mit tieferen Buchten wie `bat`, plus 3 Fingerrohre in `hornMat`), `moth` (breite runde Flügel wie `insect` mit 2 Augenflecken aus `accentMat`). Koordinaten wie bestehende Flügel.
  - `addBack`: `sail` (hohes `finGeo` in `accentMat`), `crest` (5–7 aufrechte Federplatten, `accentMat`), `armor` (3–4 überlappende Platten, `hornMat`). `spikes` und `plates` wechseln auf `hornMat`.
  - Neuer Helfer `addExtras(head, kind, hs, headShape, mats)`: nutzt die Kopf-Bounding-Box (`front = bbox.max.z`, `halfW`, `bbox.min.y`, `bbox.max.y`). `tusks` (zwei gebogene Stoßzähne, `hornMat`), `whiskers` (3 dünne Schnurrhaare pro Seite, `darkMat`), `cheeks` (3 Fellbüschel pro Seite, `mat`), `beard` (3–5 Büschel unter dem Kinn, `mat`), `antennae` (2 Fühler mit Keulenspitze, `darkMat`/`accentMat`). Rückgabe: Array für `parts.extras`.
  - Rückenstacheln/Platten/Rückenschilder/Schwanzstacheln/-keulen, Hörner, Krallen, Hufe, Schnäbel, Stoßzähne nutzen `hornMat`; `darkMat` bleibt für Nüstern, Gelenke, Schnurrhaare, Innenseiten.

- [ ] **Step 4: Neue Glieder**
  - `legGeo`: Zweig `column` (`[1.02 - .06*t, 1.05 - .08*t, .08*t]`) und `crab` (Insekten-Profil mit Splay 1,25) ergänzen; `organicLimb` bleibt sonst unverändert.
  - `makeLeg(kind, len, t, mat, darkMat, hornMat, side, front)`:
    - Pfotenballen (flaches Oval, `darkMat`) unter `paw`, `claw`, `stubby`, `thin`, `jointed`; Huf bekommt dunkle Mittelrinne; Krallen nutzen `hornMat`.
    - `jointed`: Standardbein + Kniekugel (`mat`) bei y = −0,45·len + Pfotenfuß.
    - `avian`: dünnes Bein + Schuppenmanschette (flacher Zylinder/Torus, `hornMat`) + Talon-Zehen wie `talon`.
    - `crab`: Insektengeometrie + 2 Gelenkkugeln (`hornMat`) auf der Mittellinie (`t = .36`, `.70`; x/y/z aus der Insekten-Formel) + Hornspitze am Fuß; tiefster Punkt bleibt −len.
    - `column`: Säulenprofil + 3 Hornnägel vorn unten; tiefster Punkt −len.
  - `makeArm(kind, len, thick, mat, darkMat, hornMat, accentMat)`:
    - `scythe`: Standardarm + große abgeflachte Hornklinge bei −len (Winkel ~−0,6 rad).
    - `club`: Standardarm + Keulenkopf (`hornMat`) bei −len.
    - `wing`: kurzer Arm + 4 flache Federklingen (`accentMat`) am Ende gefächert.

- [ ] **Step 5: Coat-Extras (`addCoatDetails`)**
  - Nach dem Anheben des Rumpfes Gruppe `coatGroup = new THREE.Group(); coatGroup.name = 'coat-details'` unter `creature.model` platzieren; `parts.coatExtras = coatGroup`.
  - Gemeinsame low-poly Basisgeometrien (`ConeGeometry(1, 1, 6)` für Büschel, `ConeGeometry(1, 1, 4)` für Klingen, `SphereGeometry(1, 8, 6)` für Nieten) mit `userData.shared = true`.
  - Pro Oberfläche laut Spec-Tabelle: `fur`/`hair` (Brustkrause 5, Backenbüschel 4, Schwanzquaste bei passenden Schwänzen, 1 Franse pro Bein, Material `mat`), `feathers` (4 Federn pro Flügel bei `bird`/`dragon`/`moth`, 5 Schwanzklingen, 3 Kopffederbüschel, `mat`), `scales` (5 Bauchplatten `accentMat`, 5 Rückenkamm-Scutes `hornMat` nur bei `back === 'none'`), `chitin` (3 Rückenschilde `hornMat` nur bei `back === 'none'`), `metal` (6 Nieten `hornMat`), `smooth` (nichts).
  - Positionen: Rumpf-/Kopfanker aus den fertigen Positionen (`body.position`, `head.position`, `extent`), Schwanzspitze über `tail.localToWorld` nach `group.updateMatrixWorld(true)` und zurück in Gruppenkoordinaten, Beinfransen an `leg.position`.
  - Maximalwerte aus der Spec einhalten (22/16/10/3/6 Meshes).

- [ ] **Step 6: Qualität, Statistiken, Plan**
  - `ModularCreature.setCoatQuality(tier)`: `if (this.parts?.coatExtras) this.parts.coatExtras.visible = tier !== 'low';`
  - `Adapter.applyQuality`: für `this.kind === 'custom'` `this.creature?.setCoatQuality?.(q.coat)` in `try/catch` aufrufen.
  - `hornAtk`/`tailAtk`/`legSpeedK`/`bodySpeed` um die neuen Typen ergänzen (Standardwert 0 bzw. 1 für unbekannte).
  - `plan.js` Modular-Zweig: Kopf-Zeile nennt Extras (wenn ≠ `none`), Körper-Zeile nennt `bodyLength.toFixed(2) + '× length'`, neue Zeile `Colours` mit aufgelösten Horn-/Augenfarben (`resolveHornColor`, `resolveEyeColor` importieren).

- [ ] **Step 7: Tests erweitern und laufen lassen**
  - `tests/forms.test.mjs`: Test „every part option builds finite geometry“ – für jeden Slot und jeden Wert `buildCreature({ ...normalizeAssembly({}), [slot.id]: item.value })`, alle Weltmatrizen endlich; bei `extras: 'tusks'` ist `parts.extras.length > 0`; bei `legs: 4, legsType: 'jointed'` usw. endlich.
  - `tests/organic-limbs.test.mjs`: Bein-Schleife um `avian`, `crab`, `column`, `jointed` erweitern.

Run: `node --test tests/forms.test.mjs tests/organic-limbs.test.mjs`
Expected: PASS.

---

### Task 5: Oberfläche in `partsStudio.js`

**Files:**
- Modify: `src/partsStudio.js`

**Interfaces:**
- Consumes: `resolveHornColor`, `resolveEyeColor`, `dimensions`, `PART_SLOTS`.

- [ ] **Step 1: HTML erweitern**
  - `BLUEPRINT_SLOTS` um `'extras'` nach `'back'` ergänzen.
  - Farbzeile: `Coat` (`cr-color`), `Accent` (`cr-accent`), `Horns & claws` (`cr-horn-color`, Wert `resolveHornColor(cfg)`), `Eyes` (`cr-eye-color`, Wert `resolveEyeColor(cfg)`). CSS `.parts-colors{flex-wrap:wrap;gap:8px 12px}` und kleine Farbfelder.
- [ ] **Step 2: Verdrahtung**
  - Change-Handler-Schleife für alle vier IDs; `cr-horn-color`/`cr-eye-color` speichern den Hex-Wert.
  - `refreshPartsStudio()` synchronisiert die vier Eingaben mit den aufgelösten Werten.
- [ ] **Step 3: Prüfen**
  - `node --test tests/forms.test.mjs tests/creator.test.mjs` (partsStudioHTML wird gebaut); `npm run build` muss durchlaufen.

---

### Task 6: Gesamtprüfung

- [ ] **Step 1:** `npm test` → alle Tests grün.
- [ ] **Step 2:** `npm run build` → erfolgreich.
- [ ] **Step 3:** Dev-Server starten, Vorschau öffnen, Creator (Parts) prüfen: Fell/Federn/Schuppen/Chitin/Muster sichtbar, vier Farbwähler, neue Regler, neue Teile (Kopf, Körper, Horn, Extras, Glieder), keine Konsolenfehler. Screenshot als Nachweis.
- [ ] **Step 4:** Bei Fehlern Ursache beheben und nur die betroffene Prüfung wiederholen.
