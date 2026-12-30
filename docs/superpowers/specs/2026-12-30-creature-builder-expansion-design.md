# Design: Ausbau des Kreaturen-Baukastens (Körperteile, Fell, Farben)

Datum: 2026-12-30
Status: Vorschlag zur Prüfung

## Ziel

Der Teile-Baukasten (Custom-Creature `modular` in `src/creatures/builder.js`) soll deutlich mehr und detailreichere Körperteile bekommen. Längen von Körper und Gliedern müssen einstellbar sein. Fell, Federn, Schuppen, Chitin und Metall müssen sichtbar gezeichnet werden. Fell-, Akzent-, Horn- und Augenfarbe werden getrennt wählbar.

## Nicht-Ziele

- Keine Änderung an Bibliothekstieren (`vendor/procedural-animals`) oder an den handgebauten Showpieces (Dragon, RobotDog, Mantis, Butterfly, Android, Alien, Ufo).
- Keine Änderung an der Spielmechanik (`src/level/*`, `src/play.js`), außer dass neue Modular-Kreaturen überall funktionieren.
- Keine Android-Versionserhöhung, kein Commit, kein Release im Rahmen der Umsetzung.
- Die Oberfläche bleibt englisch wie der Rest der App.

## Datenmodell (`src/creatures/parts.js`)

`DEFAULT_ASSEMBLY` bekommt neue Felder. `normalizeAssembly()` validiert und begrenzt sie wie die bestehenden Felder; alte Rezepte ohne diese Felder erhalten die Defaults.

| Feld | Default | Bereich/Werte | Bedeutung |
| --- | --- | --- | --- |
| `bodyLength` | 1 | 0,7–1,6 | Streckung des Rumpfes entlang z |
| `tailLength` | 1 | 0,5–2,0 | Längenfaktor für alle Schwänze |
| `hornLength` | 1 | 0,4–1,8 | Längenfaktor für alle Hörner |
| `earLength` | 1 | 0,5–1,8 | Höhenfaktor für alle Ohren |
| `wingSpan` | 1 | 0,6–1,6 | Spannweitenfaktor für alle Flügel |
| `hornColor` | `''` | `''` oder `#rrggbb` | Farbe für Horn/Kralle/Huf/Schnabel/Stoßzahn/Stachel/Platte; leer = automatisch |
| `eyeColor` | `''` | `''` oder `#rrggbb` | Augenfarbe; leer = automatisch |
| `extras` | `'none'` | Werte aus `PART_SLOTS` | neuer Kopf-Extras-Slot |

- Die fünf neuen Maße stehen in `dimensions` und erscheinen dadurch automatisch als Regler.
- Farblogik bei leerem Wert: `hornColor` = `color` × 0,45 (Fallback `#3a2c20`), `eyeColor` = `#121216`, bei `eyes === 'glow'` = `accent`.
- Farbwerte werden als 6-stelliges Hex (`#rrggbb`, klein geschrieben) gespeichert; ungültige Werte werden zu `''`.
- `PARTS` (Kurzübersicht für älteren Code) wird um die neuen Werte ergänzt.

## Teilekatalog

Alle neuen Werte kommen in `PART_SLOTS` und damit automatisch in Bibliothek, Filter, `SLOT_VALUES`, `normalizeAssembly` und `randomAssembly`.

**Körper (`forms.js` → `torsos`, +6 → 28 Formen):** `serpent` (lang, niedrig, schmal zulaufend), `crab` (breiter flacher Panzer), `avian` (aufrecht, eiförmig, Brustkiel), `toad` (gedrungen, breit), `bat` (kompakt, Schulterbuckel), `arachnid` (schmale Taille, großer Hinterleib). Jede Form setzt die vorhandene `[w,h,d,taper,waist,arch,shoulder]`-Parametrisierung aus `sculpt()` ein.

**Köpfe (`forms.js` → `faces` + `detailFace()`, +8 → 34 Formen):** `rodent` (Backentaschen, Nagezähne, Nase), `bull` (breite Schnauze, Nüstern, Brauenwülste), `viper` (Keilkopf, Fangzähne, Brauen), `turtle` (Schnabel, Mundlinie), `toad` (breiter Mund, Kehlsack, Augenwülste), `bat` (kurze Schnauze, Nasenblatt, Mini-Fangzähne), `seal` (runde Schnauze, Schnurrhaar-Polster, Nüstern), `deer` (schlanke Schnauze, dunkle Nase, Kinnfleck). Alle Details nutzen die vorhandenen Helfer `oval`/`arc` in `detailFace()`.

**Hörner (+4 → 12):** `ram` (seitliche Lockenhörner als Rohr entlang einer Kurve), `rhino` (Nasenhorn vorn am Kopf), `swept` (zwei nach hinten gebogene Hörner), `forked` (zwei Hörner mit je zwei Zinken).
**Ohren (+3 → 10):** `droopy` (herabhängende Schlappohren), `fan` (große Fächer, zweifarbig), `spiky` (Stachelbüschel pro Seite).
**Schwänze (+5 → 13):** `whip` (dünne Peitsche), `paddle` (flache Paddelspitze), `plume` (Federfächer aus 5–7 Klingen), `scorpion` (geringelter Bogen über dem Rücken mit Stachel), `multi` (drei dünne Schwänze gefächert).
**Flügel (+2 → 7):** `dragon` (Membran mit Fingergerüsten und tieferen Buchten), `moth` (breite runde Flügel mit Augenflecken).
**Rücken (+3 → 10):** `sail` (hohes Rückensegel), `crest` (Reihe aufrechter Federplatten), `armor` (überlappende Panzerplatten).
**Extras (neuer Slot, 6 Werte):** `none`, `tusks` (zwei gebogene Stoßzähne aus dem Unterkiefer), `whiskers` (3 Schnurrhaare pro Seite), `cheeks` (Backenbüschel, 3 pro Seite), `beard` (Kinnbart aus 3–5 Büscheln), `antennae` (zwei lange Fühler mit Keule). Extras hängen am Kopf und werden in `parts.extras` gesammelt (bisheriger Alias auf `parts.back` entfällt; `parts.back` bleibt bestehen).
**Bein-Stile (+4 → 15):** `avian` (dünnes Bein mit Schuppenmanschette, Krallengeze), `crab` (dünnes, gespreiztes Glied mit zwei Gelenkkugeln und Spitze), `column` (säulenartiges schweres Bein), `jointed` (Bein mit deutlicher Kniekugel).
**Arm-Stile (+3 → 11):** `scythe` (Sichelpfote mit großer Hornklinge), `club` (dicker Arm mit Keule), `wing` (Arm mit Federfächer).
**Muster (+3 → 8):** `rosettes` (gebrochene Ringe), `patches` (große unregelmäßige Flecken), `socks` (Akzentband am unteren Pol).

Statistiken: `hornAtk`, `tailAtk`, `legSpeedK` und `bodySpeed` in `buildCreature()` bekommen Werte für alle neuen Typen (Ram/Forked/Swept/Rhino mittel bis stark, Scorpion/Multi leicht, Column etwas langsamer, Avian/Jointed leicht schneller).

Maße wirken so:
- `bodyLength`: `bodyGeo(bs, shape, bodyLength)` skaliert die Rumpfgeometrie vor der Bounding-Box-Berechnung entlang z. Alle Anker (Kopf, Beine, Arme, Schwanz, Flügel, Rücken) nutzen danach automatisch die gestreckten `extent`-Werte.
- `tailLength`: Längenfaktor in `addTail()` für alle Schwanzarten inklusive Quasten/Stacheln.
- `hornLength`: Längenfaktor in `addHorns()` für alle Hornarten (Höhe bzw. Kurvenpunkte; Basisposition bleibt am Kopf).
- `earLength`: Höhenfaktor in `addEars()`; die Ohren bleiben an ihrer Basis verankert.
- `wingSpan`: Spannweitenfaktor in `makeWing()`.

## Coat-System: Fell, Federn, Schuppen, Chitin, Metall (Hybrid)

Neues Modul `src/creatures/coat.js` mit einer Funktion:

```js
coatTexture({ surface, color, accent, pattern })
// -> { map, bump } | null
```

- Gibt `null` zurück, wenn kein `document`/2D-Kontext vorhanden ist (Node-Tests) oder weder Oberfläche noch Muster etwas zu zeichnen haben.
- 512×512-Canvas (256×256 auf Mobilgeräten oder Geräten mit ≤ 2 GB Speicher), deterministisch (Seed aus dem Cache-Schlüssel). Die Texturträgerfarbe ist `color`; Muster werden mit der echten Farbe `accent` eingemalt. Punkte, Rosetten und Flecken werden über die Texturkanten gewickelt, damit sie am UV-Naht nicht abschneiden. `mat.map` trägt die Endfarben, `mat.color` ist dann weiß. Ohne Textur bleibt `mat.color` die effektive Farbe.
- Oberflächenzeichnung (Modulation von `color` mit hellen/dunklen Strichen, plus passende Bump-Map):
  - `fur`: dichte kurze Fellsträhnen in Büscheln, weiche Farbvariation.
  - `hair`: lange, glatte Strähnen mit Glanzlinien.
  - `feathers`: überlappende Feder-Schuppen mit Kiel und Ästen in Reihen.
  - `scales`: sich überlappende Schuppenzellen mit Glanzkanten.
  - `chitin`: glatte Panzerplatten mit Segmentnähten und Glanz.
  - `metal`: gebürstete Streifen, Kratzer, feine Körnung.
  - `smooth`: keine Oberflächenstruktur, nur Muster.
- Muster (in `accent`): `stripes` (senkrechte Bänder), `spots` (Punkte), `belly` (Bänder an Ober- und Unterseite), `gradient` (Verlauf), `rosettes` (gebrochene Ringe), `patches` (große Flecken), `socks` (Band nahe dem unteren UV-Pol).
- Bump-Map: Graustufenbild derselben Zeichnung (hell = erhaben), `bumpScale` aus `SURFACES[surface].bump` (0,02–0,06; bei der visuellen Prüfung justiert). `roughness`/`metalness`/`colorMul` bleiben aus `SURFACES`.
- Texturcache: Modul-Map, Schlüssel `surface|color|accent|pattern|Größe|Bump`, maximal 16 Einträge (bei Überlauf ältester Eintrag mit `dispose()` entfernt). Gecachte Texturen tragen `userData.cached = true`; `CustomCreature.dispose()` (`src/creatures/custom/base.js`) überspringt das Zerstören solcher Texturen, damit Vorschau- und Thumbnail-Neubauten den Cache nicht zerstören. Für glatte Oberflächen ohne Bump wird keine Bump-Map erzeugt.
- `surfaceMat(color, surface, opts)` bleibt die Schnittstelle; `opts` enthält `pattern`, `accent` und `bump`. Das Akzentmaterial nutzt weiter dieselbe Oberflächenregel wie bisher (bei `fur`/`hair` glatt, sonst gleiche Oberfläche) mit `accent` als Basisfarbe und ohne Muster.
- Substanz- und Element-Färbung werden vor der Texturerzeugung auf die Fellfarbe angewendet (Substanz-Lerp 0,88, Element-Lerp 0,35), damit die Textur die endgültige Farbe trägt. `mat.emissive`/`emissiveIntensity` bleiben unverändert.

**3D-Extras (Gruppe `parts.coatExtras`, Name `coat-details`):** kleine, zählbegrenzte Meshes, nur ergänzt, wo das passende Elternteil existiert. Sie werden nach dem Anheben des Rumpfes als eigene Gruppe unter `creature.model` platziert (Positionen relativ zum fertigen Rumpf/den Gliedern).

| Oberfläche | Extras | Maximum |
| --- | --- | --- |
| `fur`, `hair` | Brustkrause (5 Büschel), Backenbüschel (2 pro Seite), Schwanzquaste (bei `short`/`long`/`whip`/`tentacle`/`multi`), Beinfransen (1 pro Bein) | 22 Meshes |
| `feathers` | Federn an der Flügelkante (4 pro Flügel bei `bird`/`dragon`/`moth`), Schwanzfächer (5 Klingen), Kopfbüschel (3 Klingen) | 16 Meshes |
| `scales` | Bauchplatten (5), Rückenkamm (5 Schilde, nur bei `back === 'none'`) | 10 Meshes |
| `chitin` | Rückenschilde (3, nur bei `back === 'none'`) | 3 Meshes |
| `metal` | Nieten an den Flanken (6) | 6 Meshes |
| `smooth` | keine | 0 |

- Material: Fell-/Federbüschel nutzen das Fellmaterial (Fellfarbe/Felltextur), Platten und Schilde das Hornmaterial, Nieten das Hornmaterial.
- Jedes Extra ist ein einfaches Mesh mit höchstens 24 Dreiecken (Kegel mit 6 Segmenten, flache Klingen, kleine Kugeln).
- Qualitätsstufen: `ModularCreature.setCoatQuality(tier)` blendet die Gruppe bei `'low'` aus (Textur bleibt). `Adapter.applyQuality()` reicht `q.coat` für `kind === 'custom'` an `creature.setCoatQuality?.(q.coat)` weiter.

## Materialien und Details (`builder.js`)

- Neue Materialien: `hornMat` (`hornColor`, roughness 0,42, metalness 0,08) und die aufgewerteten Augen. `darkMat` bleibt für Schattenbereiche (Nüstern, Gelenke, Innenseiten, Schnurrhaare).
- `hornMat` ersetzt `darkMat`/`mat` an: Hörnern, Krallen, Hufen, Schnäbeln, Stoßzähnen, Klauen der Extremitäten, Rückenstacheln, Panzerplatten, Rückenschildern, Schwanzstacheln und -keulen.
- Augen: Kugel in der aufgelösten Augenfarbe. Bei normalen Augen zusätzlich dunkle Pupille (flache Kugel vorn) und kleiner weißer Glanzpunkt; bei `glow` leuchtet die Augenfarbe (Emissive). `parts.eyes` enthält weiter genau eine Kugel pro Auge.
- Zusätzliche Details:
  - Wachstumsringe an Hörnern: 2–3 dünne Torusringe an `large`, `curved`, `ram`, `unicorn`, `rhino`.
  - Pfotenballen: ein flacher Ballen unter jeder Pfote (`paw`, `claw`, `stubby`, `thin`, `jointed`).
  - Hufe: dunkle Mittelrinne (geteilter Huf).
  - Beine: `jointed` mit Kniekugel; `crab` mit zwei Gelenkkugeln und Hornspitze; `avian` mit Schuppenmanschette und Krallengeze (bestehende Talon-Helfer); `column` als schwere Säule.
  - Arme: `scythe` mit Hornklinge, `club` mit Keulenkopf, `wing` mit Federfächer.
  - Flügel `dragon`: Fingergerüste entlang der Membran; `moth`: Augenflecken auf den Flügeln.
- Bestehende Details (Digits, Schwimmhäute, Piston-Sleeves, Wurzel-/Talon-Zehen, Gesichtsdetails, Element-Kamm, Pflanzwedel, Vents) bleiben erhalten.

## Oberfläche (`src/partsStudio.js`)

- Farbzeile mit vier `input[type=color]`: `cr-color` (Coat), `cr-accent` (Accent), `cr-horn-color` (Horns & claws), `cr-eye-color` (Eyes). Leere Automatikwerte werden als aufgelöste Farbe angezeigt; eine Änderung speichert den Hex-Wert. `refreshPartsStudio()` hält die vier Eingaben mit dem Zustand synchron (auch nach Undo/Load).
- Die neuen fünf Maße erscheinen automatisch als Regler im Bereich „Proportions & individual pairs“ (Reihenfolge: Head size, Body length, Leg length, Leg thickness, Arm length, Arm thickness, Tail length, Horn length, Ear length, Wing span, Element strength).
- Parts-Bibliothek und Filter enthalten den Slot `Extras` automatisch; `BLUEPRINT_SLOTS` bekommt `extras` für die Drop-Zonen. Thumbnails für neue Kopf-/Körperformen laufen über den vorhandenen Beobachter.
- `randomAssembly()` bezieht die neuen Slots und Maße ein: `extras` mit 55 % `none`, sonst Zufall; neue Maße 0,85–1,25 (tail 0,7–1,4; horn/ear 0,7–1,4; wing 0,8–1,3), auf 0,05 gerundet; `hornColor`/`eyeColor` in 50 % der Fälle aus `COLOR_SWATCHES`, sonst leer.

## Plan (`src/creatures/plan.js`)

Modular-Zeilen werden ergänzt: Kopf-Zeile nennt die Extras, neue Zeile „Colours“ zeigt Coat-, Akzent-, Horn- und Augenfarbe (aufgelöst), die Körper-Zeile nennt zusätzlich die Länge (`bodyLength`).

## Datenfluss und Kompatibilität

1. `partsStudio.js` ändert `app.state.partsCfg` über `normalizeAssembly()`.
2. `assemblyPreview.js` und `flow.js` → `Adapter` → `buildCreature(cfg)` erzeugen das Modell.
3. `buildCreature()` löst Farben auf, erzeugt Materialien samt Coat-Texturen (Cache), baut Geometrie, Teile, Extras und Statistiken.
4. Gespeicherte Rezepte (`assembly`) enthalten die neuen Felder automatisch; alte Rezepte werden über `normalizeAssembly()` mit Defaults geladen. Unbekannte Werte fallen auf Defaults zurück.

## Fehlerverhalten

- Ohne DOM (Node) werden keine Texturen erzeugt; Materialien fallen auf einfarbig zurück. Kein Absturz.
- Raycasts und Bounding-Boxen bleiben endlich; alle neuen Geometrien bestehen die vorhandenen Finite-Prüfungen.
- Alle fünf neuen Maße und Farbfelder werden in `normalizeAssembly()` begrenzt bzw. validiert.
- Texturerzeugung ist in `try/catch` gekapselt; bei Fehler bleibt das Material einfarbig.

## Dateien

- `src/creatures/parts.js` (Felder, Slots, Muster, `surfaceMat`, `bodyGeo`, `randomAssembly`, `PARTS`)
- `src/creatures/coat.js` (neu: Texturen, Cache)
- `src/creatures/forms.js` (neue Körper/Köpfe und Gesichtsdetails)
- `src/creatures/builder.js` (neue Teile, Maße, Materialien, Details, Coat-Extras, Statistiken)
- `src/creatures/custom/Modular.js` (`setCoatQuality`)
- `src/creatures/custom/base.js` (Cache-Texturen beim Dispose auslassen)
- `src/creatures/Adapter.js` (Coat-Qualität an Custom-Kreaturen weiterreichen)
- `src/partsStudio.js` (Farbwahl, Extras-Slot, Sync)
- `src/creatures/plan.js` (Plan-Zeilen)
- `tests/forms.test.mjs`, `tests/organic-limbs.test.mjs` (Erweiterungen)

## Tests und Prüfung

- `npm test`: alle bestehenden Tests bleiben grün (Mindestanzahlen 26 Köpfe / 22 Körper, alle Kombinationen, JSON-Rundlauf, organische Beine).
- Erweiterte Tests: `normalizeAssembly` für neue Felder (Defaults, Clamping, Hex-Validierung, JSON-Rundlauf); ein Durchlauf baut für jeden Wert aus `PART_SLOTS` eine Kreatur und prüft endliche Matrizen; die Bein-Animationsprüfung umfasst auch `avian`, `crab`, `column`, `jointed`.
- `npm run build` muss durchlaufen.
- Visuelle Prüfung im Browser: Fell, Federn, Schuppen, Chitin, Muster und alle vier Farbwähler müssen in der Vorschau sichtbar wirken; neue Teile (Körper, Kopf, Hörner, Extras, Glieder) müssen ohne Fehler erscheinen.
