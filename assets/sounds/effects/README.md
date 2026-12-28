# Davos · Geräuschbibliothek

[Alle 108 Sounds anhören](preview.html) · [Wunschliste und Vorgaben](../../../docs/sound-wunschliste.md)

Stand 28. Dezember 2026 sind 107 der 108 Effekte im Spiel angeschlossen, auch die 13 Sounds aus Runde 4. Für `engine-motorbike` fehlt ein fahrbares Motorrad. Pegel und Auslösung stehen in `js/audio-effects.js`, `js/audio-system.js`, `js/soundscape.js`, `js/announcements.js` und den Missionen.

Die Offline-Vorschau spielt die MP3 ab. Die WAV-Dateien liegen nur lokal und sind per `.gitignore` ausgeschlossen. Jeder Effekt liegt als WAV mit 16-Bit-PCM und als MP3 für das Spiel vor, jeweils mit 48 kHz. Von den 26 Effekten der ersten Runde sind 23 mono. `forest-birds`, `rain-roof` und `cablecar-hum` sind stereo, ebenso die 29 unveränderten Dateien der bisherigen Sammlung.

Die Effekte stammen aus OpenAI Sound und wurden geschnitten, gemischt und im Pegel angepasst. Die drei fiktiven Einsatzhörner wurden für die vorgegebenen Tonhöhen und Wechselzeiten nachgestimmt. Die Benzinvarianten teilen sich eine Motoraufnahme, im Leerlauf kommt eine zweite Aufnahme hinzu. Die RhB-Bremse enthält auch Rollgeräusche aus `train-ride`. Die Fahrzeugklänge sind für das Spiel gestaltet. Der Polizeifunk verwendet zusätzlich `assets/sounds/voices/de/kapo-chase.mp3`.

## Einsatz im Projekt

Die Pfade zum Spielcode beziehen sich auf das Projektverzeichnis. In `js/audio-effects.js` ist der Dateistamm der Schlüssel. In Missionen steht die Instanz über `run.audio.audio.effects` zur Verfügung.

- **Laden** — `effects.get(name)` startet bei aktivem Ton den Download und liefert zunächst `null`. Bei Bedarf erneut abrufen und bis dahin den bisherigen Klang beibehalten.
- **Einzelgeräusche** — `effects.play(name, level, output, { cue, rate: 1 })` spielt einen Ausschnitt. Für den ganzen Clip das vierte Argument weglassen. Räumliche Quellen an den Eingang des Emitters schicken.
- **Schleifen** — Für bewegte Quellen pro Geräusch einen `EffectLoop` anlegen und pro Frame `set(level, rate, place)` aufrufen. Für eine direkte Schleife liefert `effects.loop(name, output)` nach dem Laden einen Handle mit Anfangspegel null. Mit `handle.gain.gain.setTargetAtTime(level, context.currentTime, 0.05)` einblenden und mit `handle.stop(0.12)` beenden. Die Schleife umfasst die ganze Datei bis `buffer.duration`.
- **Speicher** — In `js/audio-effects.js` bestimmt `WIDE`, welche Clips in Stereo bleiben. `LOOPS` erfasst die Dateien, die `trim()` bei längerer Inaktivität freigeben darf.
- **Motoren** — In `recordingOf` die vorhandenen Benzin- und Dieselclips für mittlere Drehzahlen behalten. Zwischen benachbarten Stufen überblenden und die berechnete Schicht entsprechend zurücknehmen. Für die ersten Tests je Stufe `playbackRate` zwischen 0.85 und 1.2 halten.
- **Tabellen** — Pegel sind lineare Startwerte für eine einzelne nahe Quelle. Peak ist die gemessene WAV-Spitze in dBFS. Die Dauer ist gerundet. Die tatsächliche Mischung steht im Spielcode.

## Runde 4 · Unfälle, Vario und Stundenschlag

Die 13 Dateien sind mono, mit 48 kHz und einer WAV-Spitze von −6 dBFS. Zehn Dateien enthalten zusammen 30 einzeln anwählbare Ausschnitte. Zwischen ihnen liegen jeweils 0.60 s Stille. Die beiden Loops umfassen die ganze Datei. Die Pegel sind Startwerte für die Mischung.

| Sound | Dauer (s) | Einsatz | Pegel | Beschreibung und Auslöser |
| --- | ---: | --- | ---: | --- |
| **Parkrempler** [`crash-light`](crash-light.mp3) | 5.80 | 4 Ausschnitte | 0.32 | Vier dumpfe Kontakte mit Stossstange und Blech ohne Glas. Für langsames Anstossen. |
| **Schwerer Aufprall** [`crash-heavy`](crash-heavy.mp3) | 11.80 | 4 Ausschnitte | 0.62 | Vier Kollisionen mit verformtem Blech, Glasbruch und nachfallenden Teilen. Mit dem bestehenden `car-impact` abwechseln. |
| **Beton und Hauswand** [`crash-wall`](crash-wall.mp3) | 7.20 | 3 Ausschnitte | 0.54 | Kurzer harter Schlag mit nachrieselnden Steinchen. Für Häuser, Stützmauern und Tunnel. |
| **Leitplanke** [`crash-barrier`](crash-barrier.mp3) | 5.70 | 3 Ausschnitte | 0.51 | Heller Metallschlag mit nachschwingender Schiene. Bei einem Treffer am Geländer oder an der Leitplanke. |
| **Baum und Holzzaun** [`crash-wood`](crash-wood.mp3) | 5.70 | 3 Ausschnitte | 0.49 | Dumpfer Schlag mit brechendem Holz. Für Bäume, Zäune und Holzhütten. |
| **Schneewall** [`crash-snow`](crash-snow.mp3) | 5.70 | 3 Ausschnitte | 0.35 | Gedämpfter Aufprall mit nachrutschendem Schnee. Für den Kontakt mit einem Schneehaufen. |
| **Velosturz** [`crash-bike`](crash-bike.mp3) | 5.70 | 3 Ausschnitte | 0.40 | Rahmen und Lenker auf Asphalt, danach rasselt die Kette. Für Velos und Cargobikes. |
| **Überschlag** [`car-rollover`](car-rollover.mp3) | 6.60 | 2 Ausschnitte | 0.57 | Mehrere Schläge, Glas und auslaufendes Scheppern. Einmal pro Überschlag starten. |
| **Blech auf Asphalt** [`metal-scrape`](metal-scrape.mp3) | 4.00 | Loop | 0.19 | Anhaltendes Schaben aus überblendeten Reibgeräuschen. Während des Rutschens mit der Geschwindigkeit regeln. |
| **Vario · Steigen** [`vario-climb`](vario-climb.mp3) | 1.65 | 3 Ausschnitte | 0.10 | Drei einzelne Piepser zu je 150 ms in aufsteigender Reihenfolge. Pro Steigimpuls einen auswählen. |
| **Vario · Sinken** [`vario-sink`](vario-sink.mp3) | 2.00 | Loop | 0.045 | Gleichmässiger Dauerton bei 220 Hz. Unter −2.6 m/s einblenden und bei stärkerem Sinken tiefer abspielen. |
| **Vario · Thermikrand** [`vario-near`](vario-near.mp3) | 0.08 | Einzeln | 0.03 | Kurzer Ticker bei 380 Hz für den Bereich zwischen −0.6 und +0.15 m/s. Leise in den Instrumentenmix legen. |
| **Kirche · Stundenschlag** [`church-strike`](church-strike.mp3) | 12.60 | 2 Ausschnitte | 0.32 | Zwei einzelne Glockenschläge mit je sechs Sekunden Ausklang. Pro Turm eine Klangfarbe wählen. Das bestehende Geläut `church-bells` bleibt separat. |

### Schnittmarken für Runde 4

Zeitangaben in Sekunden als `[Start, Ende)` für `CUES` in `js/audio-effects.js`. Bei Unfällen jeweils mit `effects.take(name)` einen Ausschnitt wählen. Beim Vario bestimmt die gewünschte Frequenz den Index.

```json
{
  "crash-light": [[0, 1.0], [1.6, 2.6], [3.2, 4.2], [4.8, 5.8]],
  "crash-heavy": [[0, 2.5], [3.1, 5.6], [6.2, 8.7], [9.3, 11.8]],
  "crash-wall": [[0, 2.0], [2.6, 4.6], [5.2, 7.2]],
  "crash-barrier": [[0, 1.5], [2.1, 3.6], [4.2, 5.7]],
  "crash-wood": [[0, 1.5], [2.1, 3.6], [4.2, 5.7]],
  "crash-snow": [[0, 1.5], [2.1, 3.6], [4.2, 5.7]],
  "crash-bike": [[0, 1.5], [2.1, 3.6], [4.2, 5.7]],
  "car-rollover": [[0, 3.0], [3.6, 6.6]],
  "vario-climb": [[0, 0.15], [0.75, 0.9], [1.5, 1.65]],
  "church-strike": [[0, 6.0], [6.6, 12.6]]
}
```

### Hinweise zur Einbindung

Der Verwendungstest in `tests/audio-effects.test.mjs` prüft die MP3-Namen im Spielcode ausserhalb von `js/audio-effects.js`. Solange Runde 4 noch aussteht, meldet er zuerst `car-rollover`. Nach der Einbindung mit `node --test tests/audio-*.test.mjs tests/rink-atmosphere.test.mjs` erneut prüfen.

- **Unfälle** — In `js/audio-system.js` steht `light` in `crashClip` für Velos und Cargobikes. Für Parkrempler ist die Aufprallstärke massgeblich. Bei einer Datei mit Varianten auch `cue` zurückgeben. In `js/audio-events.js` im Zweig `kind === 'crash'` an `play` als fünftes Argument `clip.cue` übergeben, sonst laufen alle Varianten hintereinander. Für `car-impact` bleibt das Feld leer.
- **Schleifen** — `metal-scrape` und `vario-sink` in `LOOPS` ergänzen. Schleifen bei Kontaktende bzw. beim Verlassen des Sinkbereichs kurz ausblenden. Die neuen Quellen brauchen keinen Eintrag in `WIDE`.
- **Vario** — Die erzeugten Signale wurden aus ihren gemittelten Wellenformen auf die Sollfrequenzen gestimmt. In `Vario.update` in `js/missions-paraglide.js` für Steigen ab +0.15 m/s die nächstliegende Basis aus 700, 1000 und 1400 Hz wählen. Für die vorhandene Tonhöhenkurve gilt `rate = (620 + climb * 170) / basisHz`. Den Takt des Spiels beibehalten und bei kurzen Perioden den Piepser passend kürzen. Für Sinken gilt `rate = (240 + climb * 12) / 220`, für den Ticker `rate = (380 + climb * 120) / 380`.
- **Stundenschlag** — In `ChurchClocks` in `js/soundscape.js` einen Ausschnitt mit dem bestehenden Zeitabstand von 2.1 s pro Schlag starten. Ausklänge dürfen sich überlagern. Die Zahl der Schläge und die Pausen während des Geläuts steuert weiterhin die Spieluhr.

## Sounds aus Runde 2 und 3

Die [Hörvorschau](preview.html) bietet 18 Loops, fünf Einzelgeräusche und 17 Dateien mit zusammen 55 separat anwählbaren Ausschnitten. Bei allen 40 neuen WAVs liegt die Spitze bei −6 dBFS. Die Pegel in den Tabellen waren Vorschläge, im Spiel gelten die Werte im Code. Ein Hörtest steht noch aus.

**Für die Einbindung** sind die Dateinamen unten ohne Endung aufgeführt. Die Stereoquellen gehören in `WIDE`, die Schleifen in `LOOPS`. Bei Donner und langen Varianten können die Puffer ebenfalls über `LOOPS` freigegeben werden. Die Kategorien schliessen sich nicht gegenseitig aus.

```js
const wideAdditions = ["applause-big", "applause-loop", "clap-rhythm", "stadium-murmur", "stadium-roar", "stadium-goal", "stadium-ooh", "stadium-boo", "fan-drums", "crowd-cowbells", "crowd-winter", "crowd-indoor", "festival-crowd", "festival-tent", "thunder-near", "thunder-far"]
const loopAdditions = ["applause-loop", "clap-rhythm", "stadium-murmur", "stadium-roar", "fan-drums", "crowd-cowbells", "crowd-winter", "crowd-indoor", "festival-crowd", "festival-tent", "festival-brass", "festival-accordion", "festival-grill", "skate-glide", "snow-blower", "plough-blade", "wake-water", "sail-flap"]
```

**Rhythmus und Musik** — Die Taktspuren `clap-rhythm` und `fan-drums` haben acht bzw. sechzehn Schläge in einem Raster von 0.5 Sekunden. Bei synchronem Start beide über denselben Web-Audio-Zeitpunkt und mit Offset 0 starten. `effects.loop()` wählt einen zufälligen Einstieg. Die beiden neu komponierten Instrumentalstücke `festival-brass` und `festival-accordion` getrennt von den Publikumsgeräuschen über die Musiklautstärke regeln.

**Bearbeitung** — Für die Fankurve wurde die Trommel mit dem Mitklatschen kombiniert. Der Torjubel verwendet auch das Stadionrauschen der jubelnden Menge. Gläser aus dem Restaurant ergänzen die Festkulisse. Die Wintermenge und der Schaufelabwurf enthalten Anteile von `snow-steps`, die Kufen einen Anteil von `ski-glide`. Der Kaffeebezug kombiniert die Maschine mit Wasser aus `mountain-stream`. Einige Varianten wurden aus denselben Ausgangsaufnahmen neu geschnitten oder gemischt. Die Tierstimmen sind generierte Spielgeräusche.

### Runde 2 · Applaus

| Sound | Dauer (s) | Einsatz | Kanäle | Pegel | Auslösung |
| --- | ---: | --- | --- | ---: | --- |
| **Kleiner Applaus** [`applause-small`](applause-small.mp3) | 10.20 | Ausschnitte | Mono | 0.38 | Für Curling, Loipe und kleine Zielbereiche einen Durchgang wählen. Reihenfolge im Clip – Runde 1, Runde 2, Runde 3. |
| **Grosser Schlussapplaus** [`applause-big`](applause-big.mp3) | 8.00 | Einzeln | Stereo | 0.34 | Jubel und Klatschen für Siege und Zieleinläufe. Beim Finale einmal starten. |
| **Applaus am Streckenrand** [`applause-loop`](applause-loop.mp3) | 8.00 | Loop | Stereo | 0.22 | Entlang der Strecke bei Tour de Suisse und X-Trails einblenden und nach der Durchfahrt absenken. |
| **Mitklatschen im Takt** [`clap-rhythm`](clap-rhythm.mp3) | 4.00 | Loop | Stereo | 0.24 | Acht Schläge bei 120 BPM. In der Fankurve oder beim Volksfest auf dem ersten Schlag starten. |

### Runde 2 · Stadion

| Sound | Dauer (s) | Einsatz | Kanäle | Pegel | Auslösung |
| --- | ---: | --- | --- | ---: | --- |
| **Eishalle · ruhiges Spiel** [`stadium-murmur`](stadium-murmur.mp3) | 15.00 | Loop | Stereo | 0.16 | Dichtes Grundrauschen für HCD und Spengler Cup. An murmur in CrowdMood koppeln. |
| **Eishalle · laute Fankurve** [`stadium-roar`](stadium-roar.mp3) | 8.00 | Loop | Stereo | 0.22 | Bei Tordruck mit roar hochziehen und das ruhige Publikum gleichzeitig zurücknehmen. |
| **Torjubel** [`stadium-goal`](stadium-goal.mp3) | 7.00 | Einzeln | Stereo | 0.36 | Beim Heimtor einmal starten. Das Torhorn ist separat, den Dauerjubel während des Ausbruchs absenken. |
| **Knapp vorbei** [`stadium-ooh`](stadium-ooh.mp3) | 7.20 | Ausschnitte | Stereo | 0.34 | Eine Reaktion für Pfosten, Parade oder verpassten Versuch. Auch für Curling und Slopestyle. Reihenfolge im Clip – Reaktion 1, Reaktion 2, Reaktion 3. |
| **Pfiffe und Buhrufe** [`stadium-boo`](stadium-boo.mp3) | 4.00 | Einzeln | Stereo | 0.29 | Bei einer Strafe gegen Davos einmal anspielen. Laufende Fangesänge kurz absenken. |
| **Trommel und Klatschen** [`fan-drums`](fan-drums.mp3) | 8.00 | Loop | Stereo | 0.23 | 16 Schläge bei 120 BPM für die Fankurve. Zum Start eines neuen Takts auslösen. |

### Runde 2 · Menschenmengen

| Sound | Dauer (s) | Einsatz | Kanäle | Pegel | Auslösung |
| --- | ---: | --- | --- | ---: | --- |
| **Kurzer Jubel im Freien** [`crowd-cheer`](crowd-cheer.mp3) | 10.20 | Ausschnitte | Mono | 0.38 | Einen Rufblock für ein Rennen, eine gelungene Aktion am Schwinget oder die Wake Weeks wählen. Reihenfolge im Clip – Jubel 1, Jubel 2, Jubel 3. |
| **Treicheln am Pistenrand** [`crowd-cowbells`](crowd-cowbells.mp3) | 10.00 | Loop | Stereo | 0.21 | An Zuschauergruppen bei Slalom, Langlauf und Tour de Suisse einblenden. |
| **Publikum im Schnee** [`crowd-winter`](crowd-winter.mp3) | 12.00 | Loop | Stereo | 0.14 | Gedämpftes Stimmengewirr vor der Halle, am WEF und beim Saisonschluss. |
| **Bergrestaurant** [`crowd-indoor`](crowd-indoor.mp3) | 12.00 | Loop | Stereo | 0.17 | Gäste und Geschirr in Beizen, Bars und Casino. Beim Verlassen des Raumes ausblenden. |

### Runde 2 · Volksfest

| Sound | Dauer (s) | Einsatz | Kanäle | Pegel | Auslösung |
| --- | ---: | --- | --- | ---: | --- |
| **Dorffest im Freien** [`festival-crowd`](festival-crowd.mp3) | 15.00 | Loop | Stereo | 0.20 | Für 1. August, Schwinget und X-Trails. Bei Durchsagen kurz leiser mischen. |
| **Im Festzelt** [`festival-tent`](festival-tent.mp3) | 15.00 | Loop | Stereo | 0.19 | Dichte Tischgesellschaft im Zelt. Am Eingang mit dem Publikum draussen überblenden. |
| **Blaskapelle · Dorfmarsch** [`festival-brass`](festival-brass.mp3) | 25.00 | Loop | Mono | 0.21 | Instrumentaler Marsch für den 1. August oder das Schwinget. Am Standort der Kapelle platzieren. |
| **Ländler mit Schwyzerörgeli** [`festival-accordion`](festival-accordion.mp3) | 24.00 | Loop | Mono | 0.23 | Instrumentaler Tanz für Bergbeizen und Schwinget. Auf die Musikquelle im Ort begrenzen. |
| **Bratwürste auf dem Grill** [`festival-grill`](festival-grill.mp3) | 6.00 | Loop | Mono | 0.24 | Zischen und Knistern direkt am Essensstand platzieren, mit kurzer Reichweite. |

### Runde 3 · Gewitter und Hockey

| Sound | Dauer (s) | Einsatz | Kanäle | Pegel | Auslösung |
| --- | ---: | --- | --- | ---: | --- |
| **Naher Donner** [`thunder-near`](thunder-near.mp3) | 19.20 | Ausschnitte | Stereo | 0.55 | Nach einem nahen Blitz eine Variante mit Knall und Ausrollen abspielen. Laufzeit des Schalls im Spiel berechnen. Reihenfolge im Clip – Nah 1, Nah 2, Nah 3. |
| **Ferner Donner** [`thunder-far`](thunder-far.mp3) | 22.20 | Ausschnitte | Stereo | 0.28 | Für entfernte Blitze gedämpftes Grollen wählen und den Einsatz zur Entfernung passend verzögern. Reihenfolge im Clip – Fern 1, Fern 2, Fern 3. |
| **Puck an der Bande** [`hockey-boards`](hockey-boards.mp3) | 4.20 | Ausschnitte | Mono | 0.41 | Bei Bandenkontakt nach Aufprallstärke zwischen den beiden Paaren wählen. Reihenfolge im Clip – Leicht 1, Leicht 2, Hart 1, Hart 2. |
| **Bodycheck am Plexiglas** [`hockey-check`](hockey-check.mp3) | 3.60 | Ausschnitte | Mono | 0.45 | Bei Körperkontakt mit der Bande einmal spielen. Den zusätzlichen Puckschlag für dasselbe Ereignis unterdrücken. Reihenfolge im Clip – Check 1, Check 2, Check 3. |
| **Pfostenschuss** [`hockey-post`](hockey-post.mp3) | 3.00 | Ausschnitte | Mono | 0.44 | Metallischen Treffer am Torrahmen auslösen. Die Reaktion des Publikums separat starten. Reihenfolge im Clip – Pfosten 1, Pfosten 2. |
| **Torhüterparade** [`hockey-save`](hockey-save.mp3) | 3.80 | Ausschnitte | Mono | 0.38 | Nach Trefferzone zwischen Beinschiene und Fanghand wählen. Reihenfolge im Clip – Schiene 1, Schiene 2, Fanghand 1, Fanghand 2. |
| **Kufen auf dem Eis** [`skate-glide`](skate-glide.mp3) | 4.00 | Loop | Mono | 0.19 | Für Hockey und Eisschnelllauf nach Geschwindigkeit und Eiskontakt regeln, beim Bremsen absenken. |
| **Torhorn** [`goal-horn`](goal-horn.mp3) | 4.00 | Einzeln | Mono | 0.32 | Beim Heimtor zusätzlich zum Jubel einmal abspielen. Die Raumakustik übernimmt die Halle. |
| **Schiedsrichterpfiff** [`referee-whistle`](referee-whistle.mp3) | 3.60 | Ausschnitte | Mono | 0.25 | Bei Unterbruch oder Entscheidung im Hockey und Schwingen jeweils einen Pfiff auswählen. Reihenfolge im Clip – Pfiff 1, Pfiff 2, Pfiff 3. |

### Runde 3 · Winterarbeit und Seesport

| Sound | Dauer (s) | Einsatz | Kanäle | Pegel | Auslösung |
| --- | ---: | --- | --- | ---: | --- |
| **Schneeschaufel** [`snow-shovel`](snow-shovel.mp3) | 5.80 | Ausschnitte | Mono | 0.38 | Mit der Schaufelbewegung synchronisieren. Die ersten zwei Varianten begleiten das Schieben, die letzten zwei den Abwurf. Reihenfolge im Clip – Schieben 1, Schieben 2, Abwurf 1, Abwurf 2. |
| **Schneefräse** [`snow-blower`](snow-blower.mp3) | 6.00 | Loop | Mono | 0.26 | Bei eingeschalteter Fräse unter Last. Fahrzeugmotor entsprechend zurücknehmen. |
| **Pflugschar auf Asphalt** [`plough-blade`](plough-blade.mp3) | 5.00 | Loop | Mono | 0.23 | Nur bei abgesenktem Schild und Fahrt einblenden. Beim Anheben sofort ausblenden. |
| **Gischt am Brett** [`wake-water`](wake-water.mp3) | 5.00 | Loop | Mono | 0.26 | Für Wakeboard, Windsurfen und Segeln nach Fahrt und Wasserkontakt regeln. |
| **Sturz ins Wasser** [`water-splash`](water-splash.mp3) | 5.70 | Ausschnitte | Mono | 0.44 | Beim Eintauchen nach Aufprallstärke wählen. Anschliessend die Fahrtgeräusche absenken. Reihenfolge im Clip – Klein, Mittel, Gross. |
| **Segel im Wind** [`sail-flap`](sail-flap.mp3) | 4.00 | Loop | Mono | 0.22 | Bei losem Tuch am Segel oder am Gleitschirm am Boden einblenden. |

### Runde 3 · Drinnen und Tiere

| Sound | Dauer (s) | Einsatz | Kanäle | Pegel | Auslösung |
| --- | ---: | --- | --- | ---: | --- |
| **Nageln in der Bar** [`bar-nail`](bar-nail.mp3) | 4.20 | Ausschnitte | Mono | 0.39 | In der Tijuana Bar für Treffer einen der ersten drei Schläge nehmen, für einen Fehlschlag den vierten. Reihenfolge im Clip – Treffer 1, Treffer 2, Treffer 3, Daneben. |
| **Espressomaschine** [`coffee-machine`](coffee-machine.mp3) | 11.20 | Ausschnitte | Mono | 0.30 | In der Barista-Mission je Arbeitsschritt nur den passenden Ausschnitt starten. Reihenfolge im Clip – Mühle, Bezug, Milchschaum. |
| **Roulettekugel** [`roulette-ball`](roulette-ball.mp3) | 8.00 | Einzeln | Mono | 0.35 | Beim Wurf starten und die Anzeige des Resultats auf das Auslaufen der Kugel abstimmen. |
| **Jetons und Karten** [`casino-chips`](casino-chips.mp3) | 3.80 | Ausschnitte | Mono | 0.36 | Beim Setzen einen Jeton und beim Austeilen je eine Karte abspielen. Reihenfolge im Clip – Jeton 1, Jeton 2, Karte 1, Karte 2. |
| **Eichhörnchen am Stamm** [`squirrel-chatter`](squirrel-chatter.mp3) | 5.70 | Ausschnitte | Mono | 0.28 | In der Eichhörnchen-Mission am Baum platzieren und mit Pausen zwischen den Rufen spielen. Reihenfolge im Clip – Ruf 1, Ruf 2, Ruf 3. |
| **Murmeltier auf der Alp** [`marmot-whistle`](marmot-whistle.mp3) | 4.20 | Ausschnitte | Mono | 0.23 | Für Sommerweiden reserviert. Im Spiel gibt es bisher kein Murmeltier. Einzelne Warnrufe mit langen Pausen einsetzen. Reihenfolge im Clip – Pfiff 1, Pfiff 2, Pfiff 3. |

### Schnittmarken für Runde 2 und 3

Die Bereiche sind in Sekunden als `[Start, Ende)` angegeben. Zwischen zwei Ausschnitten liegen jeweils 0.60 Sekunden Stille. Für gleichwertige Varianten die Liste in `CUES` übernehmen und über `effects.take(name)` auswählen. Für nach Stärke oder Aktion getrennte Gruppen den passenden Index oder das passende Paar aus der Tabelle verwenden. So bleibt beim Nageln der Fehlschlag dem vierten Ausschnitt vorbehalten.

```json
{
  "applause-small": [[0, 3.0], [3.6, 6.6], [7.2, 10.2]],
  "stadium-ooh": [[0, 2.0], [2.6, 4.6], [5.2, 7.2]],
  "crowd-cheer": [[0, 3.0], [3.6, 6.6], [7.2, 10.2]],
  "thunder-near": [[0, 6.0], [6.6, 12.6], [13.2, 19.2]],
  "thunder-far": [[0, 7.0], [7.6, 14.6], [15.2, 22.2]],
  "hockey-boards": [[0, 0.6], [1.2, 1.8], [2.4, 3.0], [3.6, 4.2]],
  "hockey-check": [[0, 0.8], [1.4, 2.2], [2.8, 3.6]],
  "hockey-post": [[0, 1.2], [1.8, 3.0]],
  "hockey-save": [[0, 0.5], [1.1, 1.6], [2.2, 2.7], [3.3, 3.8]],
  "referee-whistle": [[0, 0.8], [1.4, 2.2], [2.8, 3.6]],
  "snow-shovel": [[0, 1.0], [1.6, 2.6], [3.2, 4.2], [4.8, 5.8]],
  "water-splash": [[0, 1.5], [2.1, 3.6], [4.2, 5.7]],
  "bar-nail": [[0, 0.6], [1.2, 1.8], [2.4, 3.0], [3.6, 4.2]],
  "coffee-machine": [[0, 3.0], [3.6, 7.6], [8.2, 11.2]],
  "casino-chips": [[0, 0.5], [1.1, 1.6], [2.2, 2.7], [3.3, 3.8]],
  "squirrel-chatter": [[0, 1.5], [2.1, 3.6], [4.2, 5.7]],
  "marmot-whistle": [[0, 1.0], [1.6, 2.6], [3.2, 4.2]]
}
```

## Wunschliste · Einsatzhörner

| Sound | Dauer (s) | Einsatz | Pegel | Peak | Beschreibung und Auslöser |
| --- | ---: | --- | ---: | ---: | --- |
| **Ambulanzhorn** [`ambulance-siren`](ambulance-siren.mp3) | 5.000 | Loop | 0.17 | -10.0 | Leicht schnarrendes Drucklufthorn, 440 / 585 Hz, 0.50 s je Ton. In `js/missions-fx.js` das berechnete Ambulanzsignal ablösen. |
| **Polizeisirene** [`police-siren`](police-siren.mp3) | 4.800 | Loop | 0.18 | -10.0 | Heller elektronischer Wechsel, 465 / 620 Hz, 0.40 s je Ton. Bereits im Spiel. Die Datei ersetzt die bisherige Sirene. |
| **Feuerwehrsignal** [`fire-engine-siren`](fire-engine-siren.mp3) | 5.600 | Loop | 0.16 | -10.0 | Tiefes, kräftiges Drucklufthorn, 370 / 493 Hz, 0.70 s je Ton. Bereits im Spiel. Die Datei ersetzt das bisherige Einsatzhorn. |

## Wunschliste · Motoren, Schritte und Bustüren

| Sound | Dauer (s) | Einsatz | Pegel | Peak | Beschreibung und Auslöser |
| --- | ---: | --- | ---: | ---: | --- |
| **Benziner im Leerlauf** [`engine-petrol-idle`](engine-petrol-idle.mp3) | 5.585 | Loop | 0.22 | -6.0 | Leises Pulsieren und Lüfterrauschen im Stand. Beim Anfahren zum bestehenden `engine-petrol` überblenden. |
| **Benziner bei hoher Drehzahl** [`engine-petrol-high`](engine-petrol-high.mp3) | 5.303 | Loop | 0.24 | -7.0 | Helles, gleichmässiges Motorgeräusch. Im oberen Drehzahlbereich einblenden, beim Hochschalten zurücknehmen. |
| **Diesel im Leerlauf** [`engine-diesel-idle`](engine-diesel-idle.mp3) | 4.825 | Loop | 0.17 | -6.0 | Langsames Nageln und Ventilklappern von Bus und Lastwagen. Bei laufendem Motor im Stand. |
| **Diesel unter Last** [`engine-diesel-high`](engine-diesel-high.mp3) | 5.548 | Loop | 0.22 | -6.0 | Dichtes, schnelles Rattern bei hoher Drehzahl. Mit `engine-diesel` beim Beschleunigen überblenden. |
| **VW T3 · Boxermotor** [`engine-t3`](engine-t3.mp3) | 4.100 | Loop | 0.24 | -6.0 | Luftiges Rasseln und unregelmässiger Auspuffschlag. Für das Startfahrzeug bei mittlerer Drehzahl am Heck platzieren. |
| **Schritte auf Kies** [`steps-gravel`](steps-gravel.mp3) | 4.960 | Ausschnitte | 0.36 | -4.0 | Acht kurze Schritte mit rollenden Steinchen. Für unbefestigte Wanderwege. |
| **Schritte im Gras** [`steps-grass`](steps-grass.mp3) | 5.760 | Ausschnitte | 0.33 | -4.0 | Acht gedämpfte Tritte mit raschelndem Gras. Für Wiesen ohne Schneedecke. |
| **Schritte auf Holz** [`steps-wood`](steps-wood.mp3) | 5.800 | Ausschnitte | 0.34 | -4.0 | Zehn hohle Tritte mit leichtem Nachklang. Für Holzstege und Böden. |
| **Bustüren** [`bus-doors`](bus-doors.mp3) | 2.980 | Ausschnitte | 0.43 | -4.0 | Druckluft und Türmechanik. Beim Öffnen und Schliessen je den passenden Ausschnitt abspielen. |

## Wunschliste · Winter und Bahnen

| Sound | Dauer (s) | Einsatz | Pegel | Peak | Beschreibung und Auslöser |
| --- | ---: | --- | ---: | ---: | --- |
| **Pistenfahrzeug** [`snow-groomer`](snow-groomer.mp3) | 6.000 | Loop | 0.29 | -8.0 | Tiefer Diesel, Ketten und Fräse. Bei `snowcat` am Fahrzeug platzieren und den Lastwagenmotor ausblenden. |
| **Lawine aus der Ferne** [`avalanche-roar`](avalanche-roar.mp3) | 9.820 | Einzeln | 0.60 | -4.5 | Schneebrett mit anschwellendem Grollen und langem Auslauf. Einmal beim Abgang starten, nach dem Setzlaut `snow-whump`. |
| **Ski auf harter Piste** [`ski-glide`](ski-glide.mp3) | 5.000 | Loop | 0.26 | -6.0 | Körniges Gleiten bei Geradeausfahrt. Nach Geschwindigkeit und Bodenkontakt regeln. Beim Schwung Platz für `ski-carve` lassen. |
| **Gondel über der Stütze** [`gondola-tower`](gondola-tower.mp3) | 3.000 | Einzeln | 0.39 | -6.0 | Dumpfes Rollen und ein mechanischer Schlag aus der Kabine. Einmal je Stützenüberfahrt. |
| **Pendelbahn innen** [`cablecar-hum`](cablecar-hum.mp3) | 6.000 | Loop | 0.21 | -8.0 | Seilsummen und Wind in der Kabine. Während der Fahrt einblenden, in der Station ausblenden. |
| **Bügellift zieht an** [`tbar-pull`](tbar-pull.mp3) | 2.000 | Einzeln | 0.40 | -4.0 | Der Bügel rastet ein, das Zugseil rollt aus. Einmal beim Anbügeln. |
| **RhB bremst** [`rhb-brakes`](rhb-brakes.mp3) | 4.400 | Einzeln | 0.32 | -5.0 | Abnehmendes Rollen, Bremsluft und kurzes Quietschen gegen Ende. Etwa vier Sekunden vor dem Halt starten und `train-ride` absenken. |

## Wunschliste · Stimmung und Quad

| Sound | Dauer (s) | Einsatz | Pegel | Peak | Beschreibung und Auslöser |
| --- | ---: | --- | ---: | ---: | --- |
| **Vögel im Bergwald** [`forest-birds`](forest-birds.mp3) | 17.000 | Loop | 0.23 | -5.0 | Einzelne Vogelrufe über einem ruhigen Waldgeräusch. An Sommermorgen im Wald leise in den Mix legen. |
| **Bergbach** [`mountain-stream`](mountain-stream.mp3) | 10.000 | Loop | 0.28 | -6.0 | Nahes Plätschern und Blubbern. Am nächstgelegenen Punkt des Bachlaufs positionieren. |
| **Regen auf dem Autodach** [`rain-roof`](rain-roof.mp3) | 10.000 | Loop | 0.21 | -7.0 | Dichtes Prasseln aus dem Innenraum. Nach Regenstärke regeln, beim Aussteigen ausblenden. |
| **Stimmengewirr im Freien** [`crowd-murmur`](crowd-murmur.mp3) | 12.000 | Loop | 0.20 | -8.0 | Diffuse Menschenmenge ohne verständlichen Dialog. Am Rand einer Zuschauergruppe platzieren und bei Ansagen absenken. |
| **Lagerfeuer** [`campfire`](campfire.mp3) | 8.000 | Loop | 0.32 | -5.0 | Leise Glut mit einzelnen knackenden Holzstücken. Für kleine Feuer am Rastplatz. Für einen Brand bleibt `fire-crackle`. |
| **Fernes Kirchengeläut** [`church-bells`](church-bells.mp3) | 15.000 | Loop | 0.14 | -7.0 | Zwei versetzt schwingende Glocken. Am Kirchturm platzieren und bei Bedarf über mehrere Sekunden ausklingen lassen. |
| **Quad · Einzylinder** [`quad-engine`](quad-engine.mp3) | 4.000 | Loop | 0.25 | -6.0 | Kurze, deutlich getrennte Auspuffschläge. Für mittlere Drehzahlen am Quad, Tempo mit der Motordrehzahl variieren. |

### Schnittmarken für Schritte und Bustüren

Die drei Untergründe stehen bereits in `CUES`. Die Zeiten sind Sekunden ab Dateianfang, das Ende ist exklusiv. Pro Bodenkontakt mit `effects.take(name)` eine Variante wählen.

```js
  'steps-gravel': [[0.0, 0.42], [0.62, 1.06], [1.24, 1.71], [1.86, 2.35], [2.48, 2.97], [3.1, 3.59], [3.72, 4.22], [4.34, 4.84]],
  'steps-grass': [[0.0, 0.58], [0.72, 1.3], [1.44, 2.02], [2.16, 2.74], [2.88, 3.46], [3.6, 4.18], [4.32, 4.9], [5.04, 5.62]],
  'steps-wood': [[0.0, 0.45], [0.58, 1.03], [1.16, 1.61], [1.74, 2.19], [2.32, 2.77], [2.9, 3.35], [3.48, 3.93], [4.06, 4.51], [4.64, 5.09], [5.22, 5.67]],
```

Bei den Bustüren bestimmt der Türzustand den Ausschnitt. Zwischen Öffnen und Schliessen liegen 0.35 Sekunden Pause.

```js
const cue = opening ? [0, 1.47] : [1.82, 2.98]
effects.play('bus-doors', 0.43, output, { cue })
```

## Schnee und Bergwelt

| Sound | Dauer (s) | Einsatz | Pegel | Peak | Beschreibung und Auslöser |
| --- | ---: | --- | ---: | ---: | --- |
| **Wumm der Schneedecke** [`snow-whump`](snow-whump.mp3) | 2.100 | Einzeln | 0.85 | -2.8 | Tiefer, gedämpfter Setzlaut mit leisem Nachbrechen. In js/missions-pischahorn.js beim Ereignis whumpf anstelle von boom(170, 0.55). Warnruf und Kamerastoss belassen. |
| **Skikante im Schnee** [`ski-carve`](ski-carve.mp3) | 2.500 | Einzeln | 0.48 | -3.5 | Scharfer Schwung mit Schneespritzern, stärkster Druck bei 0.63 s. Für starke Kurven oder einen Bremsschwung mit Tempo. Pro Schwung einmal. |
| **Schritte im Schnee** [`snow-steps`](snow-steps.mp3) | 6.000 | Ausschnitte | 0.42 | -4.0 | Sieben kräftige Stiefelschritte im Schnee. Für Fussgänger auf Schneeflächen und Schneeschuhwanderungen. Abschnitte unten. |
| **Langlauf** [`cross-country-ski`](cross-country-ski.mp3) | 7.500 | Ausschnitte | 0.50 | -4.0 | Wechsel von Gleiten und knirschendem Stockeinsatz. In js/missions-loipe.js oder js/missions-nordic.js auf den Bewegungszyklus legen. Kein Dauergeräusch im Stand. |
| **Wind auf dem Grat** [`ridge-wind`](ridge-wind.mp3) | 11.500 | Loop | 0.19 | -7.0 | Breite Böen, leichtes Pfeifen. Nur auf exponierten Höhen einblenden. Den bestehenden Wind in js/audio-events.js dabei absenken. |
| **Kuhglocken auf der Alp** [`alpine-cowbells`](alpine-cowbells.mp3) | 12.800 | Loop | 0.40 | -4.0 | Unregelmässige Glocken in verschiedenen Entfernungen, im Hintergrund Vögel. Auf Sommerweiden mit zufälligem Einstieg und räumlicher Dämpfung. |

## Einsatz und Rettung

| Sound | Dauer (s) | Einsatz | Pegel | Peak | Beschreibung und Auslöser |
| --- | ---: | --- | ---: | ---: | --- |
| **Rettungshelikopter** [`rescue-helicopter`](rescue-helicopter.mp3) | 9.200 | Loop | 0.33 | -5.0 | Rotorblätter im Schwebeflug. Am Heli positionieren, Entfernung und Flugbewegung im Spiel berechnen. Mit der bestehenden Helikopterstimme abgleichen. |
| **Brennendes Holz** [`fire-crackle`](fire-crackle.mp3) | 9.350 | Loop | 0.65 | -3.0 | Dichtes Knistern mit einzelnen lauten Knacksern. Am Brandherd platzieren, mit der Brandstärke regeln. Bei vielen Flammen einen gemeinsamen Emitter verwenden. |
| **Wasserstrahl** [`fire-hose`](fire-hose.mp3) | 5.200 | Loop | 0.36 | -7.0 | Druckstrahl mit Spritzwasser. In js/missions-feuerwehr.js an spray koppeln, vorhandenes w.water.set berücksichtigen. Beim Loslassen in 0.1 s ausblenden. |
| **Ablöschen** [`fire-extinguish`](fire-extinguish.mp3) | 4.000 | Einzeln | 0.52 | -4.0 | Wasser trifft Glut, es zischt und tropft nach. Bei deutlichem Löscherfolg einmal spielen. Bei mehreren Brandzellen für etwa zwei Sekunden sperren. |
| **Bellender Hund** [`dog-bark`](dog-bark.mp3) | 4.000 | Ausschnitte | 0.40 | -4.0 | Doppelbellen und zwei einzelne Rufe. In js/missions-polizei.js bei trackingDog.event den lokalen bark(n) ersetzen. Abstand zum Hund berücksichtigen. |

## Strasse und Velo

| Sound | Dauer (s) | Einsatz | Pegel | Peak | Beschreibung und Auslöser |
| --- | ---: | --- | ---: | ---: | --- |
| **Gehen auf Asphalt** [`walk-asphalt`](walk-asphalt.mp3) | 6.000 | Ausschnitte | 0.38 | -4.0 | Zehn Schritte mit einzelnen Sohlenkratzern. An die vorhandenen footstep-Ereignisse in js/audio-system.js und js/audio-events.js hängen. |
| **Rennen auf Asphalt** [`run-asphalt`](run-asphalt.mp3) | 5.000 | Ausschnitte | 0.44 | -4.0 | Fünfzehn rasche Schritte. Beim Wechsel zum Rennen den schnelleren Satz wählen. Schritte mit der Gangphase synchronisieren. |
| **MTB-Freilauf** [`mtb-freehub`](mtb-freehub.mp3) | 2.800 | Loop | 0.30 | -5.0 | Schnelles metallisches Ratschen. In js/missions-bike.js bei b.coasting und drehendem Hinterrad. Tonhöhe an Raddrehzahl koppeln, beim Treten ausblenden. |
| **Autokollision** [`car-impact`](car-impact.mp3) | 2.500 | Einzeln | 0.66 | -3.5 | Blechschlag bei 0.08 s, splitterndes Glas und nachfallende Teile. In CityAudioSystem.crash für harte Fahrzeugkontakte. Vorhandene Sperre für wiederholte Kollisionen beibehalten. |
| **Blinker** [`turn-signal`](turn-signal.mp3) | 0.800 | Ausschnitte | 0.23 | -5.0 | Relais mit zwei verschiedenen Klicks. Jeden Klick an die entsprechende Flanke des Blinklichts koppeln, innen abspielen. |
| **Autohupe** [`car-horn`](car-horn.mp3) | 2.680 | Ausschnitte | 0.27 | -8.0 | Drei Hupstösse mit steigender Länge. Für kurze Verkehrssignale einen Abschnitt wählen. Für eine gehaltene Taste das vorhandene hornVoice mit separatem Ausklang nutzen. |
| **Busdruckluft** [`bus-air-brake`](bus-air-brake.mp3) | 1.600 | Einzeln | 0.39 | -4.0 | Kurzes kräftiges Entlüften und ein mechanisches Nachgeräusch. Einmal beim Lösen der Bremse nach einem Halt. Hauptimpuls bei 0.14 s. |

## Motoren

| Sound | Dauer (s) | Einsatz | Pegel | Peak | Beschreibung und Auslöser |
| --- | ---: | --- | ---: | ---: | --- |
| **Benzinmotor** [`engine-petrol`](engine-petrol.mp3) | 6.040 | Loop | 0.30 | -7.0 | Weiches tiefes Brummen mit leichter Drehzahlbewegung. Für einen rollenden Personenwagen bei niedriger bis mittlerer Last. |
| **Dieselmotor** [`engine-diesel`](engine-diesel.mp3) | 5.000 | Loop | 0.24 | -7.0 | Schwerer Motor mit hörbarem Nageln. Für Bus oder Lastwagen bei niedriger Drehzahl. |
| **Motorrad** [`engine-motorbike`](engine-motorbike.mp3) | 3.098 | Loop | 0.31 | -6.0 | Kerniges schnelles Auspuffpulsieren. Auf das Motorrad legen, Gaswechsel mit kurzen Übergängen abbilden. |
| **Elektroauto** [`engine-electric`](engine-electric.mp3) | 1.802 | Loop | 0.21 | -9.0 | Dezentes Surren und Summen aus Innenperspektive. Sanft mit der Geschwindigkeit hochziehen. Beim Halt verstummen lassen. |

## Bahn und Bergbahnen

| Sound | Dauer (s) | Einsatz | Pegel | Peak | Beschreibung und Auslöser |
| --- | ---: | --- | ---: | ---: | --- |
| **Zugtüren** [`train-doors`](train-doors.mp3) | 3.700 | Einzeln | 0.42 | -4.0 | Luft, Schieben, schwerer Verschluss. Die Türflügel treffen bei etwa 1.74 s aufeinander. Nur beim Schliessen einmal auslösen. |
| **Sesselbahnstütze** [`chairlift-tower`](chairlift-tower.mp3) | 3.300 | Einzeln | 0.40 | -4.0 | Metallisches Rumpeln und Nachschwingen. In js/lift-rides.js bei der Stützenpassage eines Sessels auslösen. Pro Stütze und Fahrt nur einmal. |

## Bahn, Funk und Stadion

| Sound | Dauer (s) | Einsatz | Pegel | Peak | Beschreibung und Auslöser |
| --- | ---: | --- | ---: | ---: | --- |
| **RhB-Fahrt** [`train-ride`](train-ride.mp3) | 15.750 | Loop | – | -6.5 | Rollgeräusch im Wagen und räumlich am nächsten fahrenden Wagen. js/announcements.js und CityAudioSystem.updateRail regeln Geschwindigkeit, Ansagen und Halt. |
| **Standseilbahn** [`funicular-horn`](funicular-horn.mp3) | 2.000 | Einzeln | – | -2.6 | Kurzes Horn mit Bergecho. js/missions-parsenn.js für Taste B und js/announcements.js bei der Abfahrt als Fahrgast. Echo ist enthalten. |
| **Polizeifunk** [`police-radio`](police-radio.mp3) | 6.400 | Einzeln | – | -2.6 | Schweizerdeutscher Aufruf zur Verfolgung in Davos. js/radio.js verwendet ihn für kapo-chase auf Deutsch. Die Funkklicks sind enthalten. Englisch bleibt separat. |
| **Eishockey** [`ice-hockey`](ice-hockey.mp3) | 9.000 | Ausschnitte | – | -2.2 | js/rink-audio.js verwendet Schuss, Pass und Bremsen in der Halle. Siehe ICE_CUES. Keine Dauerschleife über dem laufenden Match. |
| **Applaus** [`applause`](applause.mp3) | 6.000 | Einzeln | – | -7.2 | Publikumsreaktion in js/rink-audio.js und js/missions-ice.js. Unter anderem bei Heimtor, Sieg, Zieleinlauf und nach der Eisaufbereitung. Kurze Reaktionen bleiben synthetisch. |

## Zeitmarken für Ausschnitte

Alle Angaben sind Sekunden ab Dateianfang. Die Bereiche haben die Form `[Anfang, Ende)`. Für Web Audio gilt `source.start(when, anfang, ende - anfang)`. An Schnittkanten 3–8 ms einblenden und 15–35 ms ausblenden. Bei Schritten eine Variante pro Bodenkontakt wählen und direkte Wiederholungen vermeiden.

| Datei | Nutzbare Ausschnitte |
| --- | --- |
| `snow-steps` | 0.12–0.69 · 0.91–1.44 · 1.82–2.32 · 2.73–3.24 · 3.58–4.07 · 4.49–4.98 · 5.36–5.96 |
| `walk-asphalt` | 0.61–0.99 · 1.17–1.57 · 1.75–2.13 · 2.27–2.66 · 2.87–3.22 · 3.39–3.79 · 3.95–4.34 · 4.50–4.91 · 5.13–5.46 · 5.60–5.96 |
| `run-asphalt` | Kontaktspitzen bei 0.17 · 0.50 · 0.82 · 1.15 · 1.48 · 1.80 · 2.11 · 2.43 · 2.75 · 3.09 · 3.40 · 3.74 · 4.05 · 4.39 · 4.71. Jeweils 0.07 s davor beginnen und 0.20 s danach enden. |
| `cross-country-ski` | Doppelzyklus 1.22–2.97 oder 3.01–4.76. Einzelne Stockeinsätze und Gleitphasen nach Gehrhythmus trennen. |
| `dog-bark` | Doppelruf 0.21–1.04 · Einzelruf 2.01–2.69 oder 3.16–3.90 |
| `turn-signal` | Ein 0.00–0.15 · Aus 0.30–0.48. Das ganze Paar dauert inklusive Pause 0.80 s. |
| `car-horn` | Kurz 0.03–0.37 · mittel 0.37–0.87 · lang 0.87–2.18 |
| `ice-hockey` | Schuss 3.93–4.56 · Pass 8.31–8.49 · Bremsen 6.57–7.43 |

## Kontrolle nach der Einbindung

Mit eingeschaltetem und stummem Ton, nach einem Neustart und bei schnellem Wechsel der Fahrzeuge testen. Bei Polizeifunk, Haltestellenansagen und Warnrufen die Verständlichkeit prüfen. Die vorhandenen Audiotests laufen mit `node --test tests/audio-effects.test.mjs tests/audio-engines.test.mjs tests/rink-atmosphere.test.mjs`.
