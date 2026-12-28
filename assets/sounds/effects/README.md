# Davos · Geräuschbibliothek

[Alle 55 Sounds anhören](preview.html) · [Wunschliste und Vorgaben](../../../docs/sound-wunschliste.md)

Stand 28. Dezember 2026 sind 54 der 55 Effekte im Spiel angeschlossen, auch alle der Wunschliste. Offen ist `engine-motorbike`, dafür fehlt ein fahrbares Motorrad. Pegel und Auslösung stehen in `js/audio-effects.js`, `js/audio-system.js`, `js/soundscape.js`, `js/announcements.js` und den Missionen.

Die Offline-Vorschau spielt die MP3 ab. Die WAV-Dateien liegen nur lokal und sind per `.gitignore` ausgeschlossen. Jeder Effekt liegt als WAV mit 16-Bit-PCM und als MP3 für das Spiel vor, jeweils mit 48 kHz. Von den 26 Effekten der Wunschliste sind 23 mono. `forest-birds`, `rain-roof` und `cablecar-hum` sind stereo, ebenso die 29 unveränderten Dateien der bisherigen Sammlung.

Die Effekte stammen aus OpenAI Sound und wurden geschnitten, gemischt und im Pegel angepasst. Die drei fiktiven Einsatzhörner wurden für die vorgegebenen Tonhöhen und Wechselzeiten nachgestimmt. Die Benzinvarianten teilen sich eine Motoraufnahme, im Leerlauf kommt eine zweite Aufnahme hinzu. Die RhB-Bremse enthält auch Rollgeräusche aus `train-ride`. Die Fahrzeugklänge sind für das Spiel gestaltet. Der Polizeifunk verwendet zusätzlich `assets/sounds/voices/de/kapo-chase.mp3`.

## Einsatz im Projekt

Die Pfade zum Spielcode beziehen sich auf das Projektverzeichnis. In `js/audio-effects.js` ist der Dateistamm der Schlüssel. In Missionen steht die Instanz über `run.audio.audio.effects` zur Verfügung.

- **Laden** — `effects.get(name)` startet bei aktivem Ton den Download und liefert zunächst `null`. Bei Bedarf erneut abrufen und bis dahin den bisherigen Klang beibehalten.
- **Einzelgeräusche** — `effects.play(name, level, output, { cue, rate: 1 })` spielt einen Ausschnitt. Für den ganzen Clip das vierte Argument weglassen. Räumliche Quellen an den Eingang des Emitters schicken.
- **Schleifen** — Für bewegte Quellen pro Geräusch einen `EffectLoop` anlegen und pro Frame `set(level, rate, place)` aufrufen. Für eine direkte Schleife liefert `effects.loop(name, output)` nach dem Laden einen Handle mit Anfangspegel null. Mit `handle.gain.gain.setTargetAtTime(level, context.currentTime, 0.05)` einblenden und mit `handle.stop(0.12)` beenden. Die Schleife umfasst die ganze Datei bis `buffer.duration`.
- **Speicher** — Die 16 neuen, als Loop markierten Namen in `LOOPS` ergänzen, damit `trim()` ungenutzte Puffer freigibt. Polizei und Feuerwehr stehen schon darin. Die drei neuen Stereonamen in `WIDE` ergänzen, wenn beide Kanäle erhalten bleiben sollen.
- **Motoren** — In `recordingOf` die vorhandenen Benzin- und Dieselclips für mittlere Drehzahlen behalten. Zwischen benachbarten Stufen überblenden und die berechnete Schicht entsprechend zurücknehmen. Für die ersten Tests je Stufe `playbackRate` zwischen 0.85 und 1.2 halten.
- **Tabellen** — Pegel sind lineare Startwerte für eine einzelne nahe Quelle. Peak ist die gemessene WAV-Spitze in dBFS. Die Dauer ist gerundet. Die tatsächliche Mischung steht im Spielcode.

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

Für die drei Untergründe diese Einträge in `CUES` übernehmen. Die Zeiten sind Sekunden ab Dateianfang, das Ende ist exklusiv. Pro Bodenkontakt mit `effects.take(name)` eine Variante wählen.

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
