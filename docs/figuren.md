# Die Figuren (js/character/)

Alle Personen im Spiel sind **eine** Basisfigur: die Spielfigur, die Leute in den Missionen, Passanten, Zuschauer,
Skifahrer. Sie unterscheiden sich nur durch ihre Beschreibung. Lizenz: CC0, MIT oder Eigenbau, siehe
`assets/models/character/SOURCES.md`.

## Vom Bauplan zum Bild

| Datei | Aufgabe |
|---|---|
| `spec.js` | Beschreibung einer Person: `person({ body, height, age, build, face, skin, hair, outfit, … })` ergänzt alles Fehlende, `randomPerson(seed)` würfelt |
| `wardrobe.js` | Katalog: Oberteile, Beine, Schuhe, Kopfbedeckungen, Haare, fertige `OUTFITS`, Farben |
| `body.js` | `buildPerson(lib, spec, level)`: Körper, Haare, Kleider als **ein** Netz; verdeckte Haut fällt weg |
| `headwear.js`, `footwear.js`, `gear.js` | Helme, Mützen, Ski- und Langlaufschuhe, Ausrüstung aus Code |
| `skeleton.js` | 60 Knochen, davon zwei für den Jackensaum (`lapL`, `lapR`) und einer für die Rippen (`ribs`, zwischen Taille und Schulterblättern: der Rücken biegt sich als Bogen); `FullPose.expand()` leitet sie aus den 15 Steuerknochen von `PersonRig` ab |
| `material.js` | das eine Material; Farben als Palette, Stoffrelief aus neutralen Bildern |
| `face.js` | Mimik: Stimmungen (`MOODS`), Blinzeln, Blick, Mundbewegung zum Text |
| `life.js` | wer im Spiel gerade was fühlt, sagt und anschaut |
| `moves.js`, `hands.js` | Bewegungen der Sportarten, Griffe |
| `hike.js` | Gehen mit zwei Stöcken, gleich im Studio, in den Wander-Missionen, am Pischahorn und bei den Winterwanderern: der Stock mit dem Fuss der anderen Seite, ab rund 12 km/h werden die Stöcke getragen |
| `supple.js` | Was der Oberkörper von selbst macht, über jede Pose: Nachschwingen, Nachgeben beim Auftritt, Atem; die Hände bleiben, wo sie sind |
| `../pedestrians.js` Gang | `push`/`into`: Vorlage beim Anlaufen, Rücklage beim Bremsen; der Schwungfuss geht zu einem neuen Ziel hinüber statt zu springen (`foot.aimed`), das Knie nimmt Gewicht fliessend auf (`foot.bears`) |
| `../pedestrians.js` Hände | `setHabits(habitsOf(seed, Kälte))`: Taschen, verschränkt, auf dem Rücken, vor dem Körper (`HOLDS`). Nur für Leute, die nichts tragen; `null`: Arme hängen |
| `../person-clips.js` | `street`: Standaufnahmen für Leute in der Stadt, `idle`: ruhigere für Missionen. `gaitCycles` enthält je drei Aufnahmen für Gehen, Joggen und Sprinten aus Microsoft Rocketbox (MIT). `tools/build-person-clips.mjs` richtet sie am linken Fussaufsatz aus |
| `gaze.js` | Wohin der Kopf schaut, wer unterwegs ist: in Fahrtrichtung, in die Kurve voraus, in einer Drehung über die vordere Schulter und dann fest auf die Landung. `rig.toTurn` (wie weit es bis zum Schnee noch dreht) entscheidet bei 180, 360 … über die Seite, rückwärts geht der Blick über die Schulter. Läuft in `supple.js` über jede Pose; `rig.gaze = false`: die Pose weiss es selbst (Eishockey) |
| `jump.js`, `nordic.js`, `freeride.js`, `hockey.js` | Springen, Langlauf, Hocke und Luft auf Ski und Board, Eishockey: dieselben Bewegungen im Studio und im Spiel |
| `hockey-stick.js` | Stock der Spieler und der Goalies; `layStick()` legt die Schaufel flach aufs Eis |
| `crowd.js`, `street.js`, `baked.js` | viele Leute auf einmal: bewegte Mengen, Rollen, eingefrorene Körper |
| `in-game.js` | Verbindung zum Spiel: `PlayerCrowd`, `playerSpec()`, `dressCast()`, `newFigures()` |
| `own.js`, `editor.js` | die eigene Person: gespeichert, angezogen, zusammengestellt |

Das Netz entsteht mit `npm run build:character` aus den Quellen in `tools/data/cache/makehuman/`.

## Detailstufen

| Stufe | Für | Dreiecke | Gesicht |
|---|---|---|---|
| 0 | Spielfigur (Handy: `lean`, ~10 000, Kopf so fein wie am Desktop) | ~15 000 | alles |
| 1 | Missionsleute | ~5 300 | alles, gröber |
| 2 | Leute in der Nähe | ~1 400 | aufgemalt |
| 3 | Ferne | ~430 | aufgemalt |

## Wie man sie braucht

- **Eine Person in einer Mission:** wie bisher `new Cast(run, n)` und `cast.add({ model, outfit, seed })`
  (`js/mission-people.js`). `outfit` ist ein Name aus `OUTFITS`.
- **Die Spielfigur in einer Mission:** `cast.add({ model: chosenFigure(), outfit, me: true })`. Nur `me: true` macht sie
  zur eigenen Figur; ohne diese Angabe ist es jemand anderes, auch wenn `chosenFigure()` als Modell steht. Gesicht, Haare
  und Statur bleiben, nur die Kleidung wechselt.
- **Eine Mission zeichnet die Spielfigur selbst** (etwa beim Skirennen): vor `figure.pose()` ruft sie
  `playerFace(figure, rig, tempo)` auf, sonst bleibt das Gesicht starr.
- **Viele Leute, die sich bewegen:** `peopleCrowd(anzahl, { role })` aus `street.js`, gebraucht wie früher `PersonCrowd`
  (`begin()`, `add(rig)`, `end()`, `meshes`). Die Rollen und ihre Kleider stehen in `ROLES`. Wenige vorbereitete Körper
  teilen sich viele Leute, jede Person mit eigenen Farben.
- **Kleider der Passanten:** `climate.js` sagt, was bei welchem Wetter getragen wird (`hot`, `mild`, `rain`, `winter`, `snow`; `life.climate` setzt `js/main.js`).
  Rollen mit `seasons` haben jede Person doppelt: Der Zwilling wird umgezogen, gewechselt wird nur ausser Sicht (`changeClothes()`), alle auf einmal nur bei einem
  Zeitsprung. Schirme: `js/umbrella.js`, Haltung `umbrella` in `js/pedestrians.js` (`rig.brolly`).
- **Leute, die sich nicht bewegen** (Lift, Ränge, Fahrerkabine): `bakeFigure(outfit, pose, …)`; die Körper kommen aus
  `baked.js`. Wer baut, bevor die Bibliothek geladen ist, meldet sich mit `whenPeople()` für den Tausch an.
- **Die laufende Figur umziehen:** `person.crowd.wear?.(helm, schuhe)`, z. B. `wear(null, 'nordicBoots')`; `wear(null, null)`
  zieht wieder die Alltagskleider an. Für die Dauer einer Mission: `PlayerCrowd.dress(run, person, 'skiHelmet')`.
- **Wer ist die Spielfigur?** `chosenFigure()` gibt immer eine der sechs alten Kennungen zurück. Wer sie wirklich ist, sagt
  `playerSpec(id, anlass)` in `in-game.js`.

## Bewegungen: was man wissen muss

- **Die Verschiebung eines Knochens in `rig.pose` ist nicht sein Gelenk.** Ein Punkt `p` der Ruhehaltung liegt bei `R*(s*p)+t`, das Gelenk also bei `R*(s*rig.bind[b])+t`. Was unter einen Fuss gehört (Ski, Schneeschuh), so setzen.
- **Ski und Schuh zusammen:** Die Ski kommen dorthin, wo der Schuh nach dem Anpassen an den Schnee wirklich ist (`layFoot` in `js/ski-theft.js`). Beim Verschieben der Beine entlang des geneigten Körpers wandert der Fuss auch seitlich.
- **Hände, die etwas halten:** `holding(poser)` für Fäuste, `onPoles()` für Stöcke, `onBar()` für eine Stange in beiden Händen; für Missionsleute `figur.rig.extra`. Die Posen `carry` und `stoop` schliessen die Hände von selbst, sobald `strike()` ein `hold` bekommt; nach `reach()` setzt man `figur.grips = true`.
- **Zeit:** eine Uhr, die `NaN` wird, macht die ganze Figur unsichtbar.

Der Gang folgt der Schrittphase. `PersonRig` mischt die Aufnahmen je nach Tempo und übernimmt die Bewegung von Becken, Schultern und Armen. Der freie Fuss folgt während des Schwungs teilweise der Aufnahme. Am Boden, auf Stufen und mit Schneeschuhen bestimmt die Geländeabfrage die Fussposition. Ohne Aufnahmen funktioniert der berechnete Gang weiter.

## Lange Haare

`overClothes()` in `js/character/body.js` legt Haar, das unter das Kinn reicht, beim Bauen der Figur auf die Oberfläche der Kleider. Offenes langes Haar steckt beim Kapuzenpulli in der Kapuze. Ansehen: Studio mit `?view=collars&hair=long&yaw=2.3&t=1`.

## Schneeschuhe, Boot und Gürtel

- `rig.stand(footing)` ändert, wie breit und wie weit ausgedreht jemand geht (`SNOWSHOE_FOOTING` in `js/snowshoe.js`); ohne Angabe gilt wieder `GAIT`. Wer es setzt, stellt es beim Aufräumen zurück.
- `js/snowshoe.js` zeichnet das Paar: Die Bindung folgt dem Fussknochen, das Deck hängt am Fussballen und legt sich mit `hang()` auf den Schnee.
- `PlayerCrowd.dress(run, person, hat, shoes)` kennt auch `'snowshoes'` (eigene Kleider, Wanderschuhe) und `'wetsuit'` (Segeln, Surfen).
- Gürtel mit `belt()` aus `js/mission-people.js` bauen, nicht als Kasten: `girdle()` in `js/character/in-game.js` legt sie um den Körper, der sie trägt.
- Hält jemand etwas über `reach()` oder `strike()`, danach `figur.grips = true` setzen, sonst bleibt die Hand offen.

## Kleider, die nicht anliegen

`hangFree` und `softCrotch` in `tools/character/pieces.mjs` lassen den Saum einer Jacke frei fallen. Danach `node tools/build-character.mjs geometry`. Eine Hose über einer anderen: `over` in `BOTTOMS` (Rock, Hockeyhose, Schwingerhose).

## Mimik

Läuft ohne Zutun der Mission:

- Jede Zeile über `speech()` (`js/hud-kit.js`) spricht die genannte Person, sonst wer gerade redet, sonst die nächste.
- Leute im Umkreis von 7 m schauen einander an, ab 16 m Abstand zur Kamera ruht das Gesicht.
- Stimmung aus der Lage: Rennen, Tempo, Sturz, Verletzung, Ende der Mission, Winter ohne Jacke.
- Eine Mission kann mehr sagen: `figur.feeling = 'angry'`, für die Spielfigur `feel('shock', 2)` aus `life.js`.

## Prüfen

- Studio ohne Stadt: `tools/character-studio/` über den Dev-Server, Ansichten `?view=person|faces|moods|clothes|sports|levels|film`.
- Unter **Wiedergabe** hält **Pause** die Pose fest. Die Kamera lässt sich weiter drehen. **Einzelbild +** geht jeweils 1/60 Sekunde vor, **Abspielen** übernimmt das eingestellte Tempo.
- Mit `?move=halts&yaw=1.5` sieht man Anlaufen, Sprint und Bremsen von der Seite. Bei `?move=leap&yaw=1.5` springt die Figur nach einer Sekunde Anlauf. Die Folge vom Absprung bis zum nächsten Schritt zeigt `?view=phases&move=leap&from=0.9&to=1.95&n=10&yaw=1.55&t=0&bare`.
- Tests: `node --test tests/character*.test.mjs tests/gait-smooth.test.mjs tests/person-slope.test.mjs tests/drivers.test.mjs`.
- `?qset=newFigures:false` zeigt die alten Figuren, `?qset=playerModel:<id>` eine bestimmte.

Regel: Eine Figur trägt immer Oberteil, Beinkleid und Schuhe; das Netz enthält unter den Kleidern keinen Körper.

## Handy: Gesichter und flache Kopien

`js/gpu-memory.js` ersetzt auf dem Handy jede Geometrie beim ersten Zeichnen durch eine flache Kopie ohne Index. Zwei Fälle sind ausgenommen:

- **Gesichter, die sich bewegen** (Stufe 0 und 1): Position und Normale haben `StreamDrawUsage`. Nicht `DynamicDrawUsage`: das lädt three.js in jedem Bild ganz hoch.
- **Geometrie, die noch einmal gefüllt wird** (`refilled()` in `js/character/baked.js`, z. B. Liftfahrer): `userData.unfinished`, bis die Bibliothek da ist.

Was sie in WebKit kosten (M1 Pro, 28. Dezember 2026): Knochen einer vollen Figur (`expand`) 24 µs, `Supple` 8 µs, ein Gesicht, das sich verformt, 105 µs. Auf dem Handy verformt es sich darum nur jedes zweite Bild. Die Leute auf der Strasse zusammen rund 0,4 ms je Bild.

Wer eine Pose hält, steht nicht still: `Supple` merkt, dass niemand sie neu setzt, und lässt sie atmen, das Gewicht verlagern und umherschauen.

## Wer am Steuer sitzt

- **Von innen** (`js/cockpit-body.js`): die Spielfigur ohne Kopf sitzt im Cockpit, die Hände am Lenkrad. `wheelHolds(wheel)` führt sie mit dem Kranz; ein Cockpit mit Hebeln gibt eigene `holds` zurück (Zug, Helikopter, Pistenfahrzeug). Reicht ein Arm nicht, lehnt sich der Körper vor und dreht die Schulter mit. Arbeitskleider: `wear` in `js/cockpit-specs.js`.
- **Velo, Quad, offene Maschinen**: dort sieht man die ganze Figur; Kopf und Kragen verschwinden, solange die Kamera in ihr sitzt (`seenFromInside`, `headless`). `upright(sitz, innen, zurück)` setzt sie aufrechter hin. Hat die Maschine ein Lenkrad, steht es als `seat.wheel` (`at`, `rake`, `radius`) beim Modell, und `atWheel(rig, seat)` schliesst beide Hände darum.
- **Von aussen** (`js/drivers.js`, `js/driver-glass.js`): die neuen Figuren werden beim Start am Steuer fotografiert, aus zwölf Richtungen, eine Zeile je Bild, mit Lenkrad und Sitz (Lehne und Kopfstütze verdecken von hinten den Rücken). Die Scheiben der Fahrzeuge zeigen das passende Bild. Zeile 0 ist die Spielfigur, dann je Beruf eine (`TRADES`), dann Leute im Verkehr. `drivenBy(root, ROW.x + 1)` bestimmt, wer fährt. Parkierte Autos sind leer.
- Nicht dabei: Führerstand der RhB von aussen, Begleitfahrzeuge der Tour de Suisse, Körper in VR.

## Wer eine Zeile spricht

`speakerOf()` in `js/character/life.js` gibt die Zeile der genannten, der angesprochenen oder der nächsten Person. Ein `Cast` mit `passersBy = true` (Bushaltestelle, ausgeraubter Fahrer) spricht nur, wenn er mit Namen genannt ist.

## Kleider in der Sonne

Keine Stofffarbe ist heller als 0.82 (`js/character/material.js`), sonst überstrahlen Leuchtwesten am Mittag.
