# Sound-Wunschliste für Davos

Stand 28. Dezember 2026 liegen alle 26 Effekte der ersten Runde als WAV und MP3 vor. Die beiden Ersatzdateien für Polizei und Feuerwehr verwenden die bisherigen Namen und sind damit im Spiel aktiv. Auch die 24 neuen Dateien sind im Spiel eingebunden.

Runde 2 und 3 ergänzen 40 Sounds, alle sind im Spiel eingebunden. Die Spalte «Heute» beschreibt den Stand davor. Die [Schnittmarken](../assets/sounds/effects/README.md#schnittmarken-für-runde-2-und-3) decken 55 einzelne Varianten und Teilgeräusche ab.

[Alle Effekte anhören](../assets/sounds/effects/preview.html) · [Dateinamen, Pegel und Schnittmarken](../assets/sounds/effects/README.md)

## Zweite Runde · Applaus, Stadion, Menschenmengen und Volksfest

Alle 19 Sounds liegen als WAV und MP3 vor. Sie sind eingebunden. Schon vorher da waren `applause`, `ice-hockey` und `crowd-murmur`.

- Stimmen gehören hier dazu, aber ohne verständliche Worte, Namen, Sprechchöre mit Text oder Stadionsprecher.
- Keine Musik ausser bei `festival-brass` und `festival-accordion`. Diese zwei neu komponieren, keine bekannten Melodien.
- Grosse Mengen in Stereo, kleine Gruppen und Einzelquellen in Mono. 48 kHz, MP3 fürs Spiel.
- Ohne Hall aufnehmen, auch die Halle: Den Raum rechnet das Spiel dazu. Spitze um −6 dBFS, Loops nahtlos und ohne auffällige Einzelrufe.
- Bei Varianten mindestens 0,5 s Stille dazwischen und die Schnittmarken ins README.

**Am meisten bringen:** `stadium-murmur`, `stadium-roar`, `stadium-goal`, `applause-big`, `festival-crowd`, `crowd-cowbells`.

### Applaus

| Name | Art, Länge | Was | Wo im Spiel | Heute |
| --- | --- | --- | --- | --- |
| `applause-small` | 3 Varianten, je 3 s | eine Handvoll Leute klatscht, 10 bis 15 Personen | Curling, Loipe, kleine Ziele | berechnet |
| `applause-big` | Einzeln, 8 s | grosser Applaus mit Jubel, schwillt an und läuft aus | Siege, Zieleinläufe, Finale | `applause` für alles, 6 s |
| `applause-loop` | Loop, 8 s | gleichmässiges Klatschen im Freien | Tour de Suisse und X-Trails am Streckenrand | stumm |
| `clap-rhythm` | Loop, 4 s, genau 120 Schläge pro Minute | rhythmisches Mitklatschen | Hockey, Volksfest | berechnet |

### Stadion

| Name | Art, Länge | Was | Wo im Spiel | Heute |
| --- | --- | --- | --- | --- |
| `stadium-murmur` | Loop, 15 s | volle Eishalle, ruhiges Spiel: Stimmen, Rascheln, Grundrauschen | Spengler Cup und HCD-Spiele | berechnet |
| `stadium-roar` | Loop, 8 s | Halle tobt, nach einem Tor oder bei Druck | Hockey | berechnet |
| `stadium-goal` | Einzeln, 7 s | Torjubel: explosiver Ausbruch, dann langsam abklingend, ohne Torhorn | Heimtor | berechnet |
| `stadium-ooh` | 3 Varianten, je 2 s | «Uuuh»: knapp vorbei, Latte, grosse Parade | Hockey, Curling, Slopestyle | berechnet |
| `stadium-boo` | Einzeln, 4 s | Pfiffe und Buhrufe | Strafe gegen Davos | berechnet |
| `fan-drums` | Loop, 8 s, genau 120 Schläge pro Minute (16 Schläge) | Fankurve: Trommel und Klatschen ohne Text | Hockey, Spengler Cup | berechnet |

### Menschenmengen

| Name | Art, Länge | Was | Wo im Spiel | Heute |
| --- | --- | --- | --- | --- |
| `crowd-cheer` | 3 Varianten, je 3 s | kurzer Jubel im Freien, mittlere Gruppe | Rennen, Schwingen, Wake Weeks | berechnet |
| `crowd-cowbells` | Loop, 10 s | Zuschauer am Pistenrand mit Treicheln und Rufen | Tour de Suisse, Langlauf, Slalom | stumm |
| `crowd-winter` | Loop, 12 s | gedämpfte Menge im Schnee, ruhiger als `crowd-murmur` | WEF, Spengler Cup vor der Halle, Saisonschluss | `crowd-murmur` |
| `crowd-indoor` | Loop, 12 s | volles Restaurant oder Bar: Stimmen, Gläser, Besteck | Beizen, Bars, Casino | stumm oder berechnet |

### Volksfest

| Name | Art, Länge | Was | Wo im Spiel | Heute |
| --- | --- | --- | --- | --- |
| `festival-crowd` | Loop, 15 s | fröhliche Menge mit Lachen, Gläsern und Kindern | 1. August, Schwinget, X-Trails | `crowd-murmur` |
| `festival-tent` | Loop, 15 s | Festzelt von innen: Bänke, Anstossen, dichter Lärm | Festzelte, Wake Weeks, Saisonschluss | stumm |
| `festival-brass` | Loop, 20 bis 30 s, neu komponiert | Blaskapelle aus der Ferne, gemütlicher Marsch | 1. August, Schwinget | stumm |
| `festival-accordion` | Loop, 20 bis 30 s, neu komponiert | Ländler mit Schwyzerörgeli, Klarinette und Bass | Schwinget, Berghäuser | stumm |
| `festival-grill` | Loop, 6 s | Bratwürste auf dem Grill, Zischen und Knistern | Essensstände | stumm |

### Prompts

An jeden Prompt anhängen: *Dry recording, no reverb, no announcer, no understandable words.*

- `applause-small`: *Small group of about twelve people clapping politely outdoors, three separate short rounds with half a second of silence between them, each dying away naturally.*
- `applause-big`: *Large outdoor crowd of several hundred people bursting into applause and cheering, swelling within one second, holding, then slowly dying away over the last three seconds.*
- `applause-loop`: *Steady continuous applause of a roadside crowd outdoors, even density, no swell, seamless loop.*
- `clap-rhythm`: *Large crowd clapping in unison to a steady beat at exactly 120 beats per minute, eight claps, tight timing, seamless loop.*
- `stadium-murmur`: *Full indoor ice hockey arena during calm play, thousands of spectators murmuring, wide and dense background, no single voice standing out, seamless loop.*
- `stadium-roar`: *Full indoor ice hockey arena roaring with excitement, thousands of spectators shouting, constant high energy, seamless loop.*
- `stadium-goal`: *Explosive goal celebration of a full indoor hockey arena, instant eruption of cheering in the first quarter second, then slowly settling, no goal horn, no music.*
- `stadium-ooh`: *Large arena crowd reacting to a near miss with a collective gasp and a long disappointed ooh, three separate takes with half a second of silence between them.*
- `stadium-boo`: *Large arena crowd booing and whistling at a referee's decision, building up quickly and fading out.*
- `fan-drums`: *Hockey fan section drumming on one big bass drum with rhythmic clapping at exactly 120 beats per minute, sixteen beats, no chanting words, no melody, seamless loop.*
- `crowd-cheer`: *Medium outdoor crowd of about eighty people cheering briefly, three separate takes with half a second of silence between them, each with a natural end.*
- `crowd-cowbells`: *Swiss race spectators beside the course ringing many hand-held cowbells and shouting encouragement, no understandable words, seamless loop.*
- `crowd-winter`: *Crowd of people standing outdoors in the snow in winter, muffled quiet conversation, shuffling boots on snow, no understandable words, seamless loop.*
- `crowd-indoor`: *Busy mountain restaurant full of guests, lively conversation, clinking glasses and cutlery, no understandable words, no music, seamless loop.*
- `festival-crowd`: *Lively Swiss village festival crowd outdoors in summer, cheerful conversation, laughter, clinking beer glasses, children playing further away, no understandable words, no music, seamless loop.*
- `festival-tent`: *Inside a crowded beer tent, dense loud conversation, benches moving, mugs being knocked together, no understandable words, no music, seamless loop.*
- `festival-brass`: *Original cheerful Alpine brass band march, small village band with tuba, flugelhorns, clarinet and snare drum, moderate tempo, heard from some distance outdoors, newly composed, no existing melody, seamless loop.*
- `festival-accordion`: *Original Swiss laendler folk dance in three-four time with small button accordion, clarinet and double bass, warm and lively, newly composed, no existing melody, no singing, seamless loop.*
- `festival-grill`: *Sausages sizzling on a charcoal grill, close and dry, gentle hissing fat and small crackles, no voices, seamless loop.*

## Dritte Runde: Gewitter, Hockey, Winterarbeit, Seesport, drinnen und Tiere

Alle 21 Sounds liegen als WAV und MP3 vor. Sie sind eingebunden. Es gelten dieselben Vorgaben, alles in Mono, nur der Donner in Stereo.

**Am meisten bringen:** `thunder-near`, `thunder-far`, `hockey-boards`, `skate-glide`, `goal-horn`.

Nicht nötig: Schuss, Pass und Bremsen im Hockey (schon in `ice-hockey`) und das Vario des Gleitschirms, das auch in echt ein elektronischer Ton ist.

### Gewitter und Hockey

| Name | Art, Länge | Was | Wo im Spiel | Heute |
| --- | --- | --- | --- | --- |
| `thunder-near` | 3 Varianten, je 6 s | naher Donner: scharfer Knall, dann Rollen | Gewitter | berechnet |
| `thunder-far` | 3 Varianten, je 7 s | ferner Donner, nur dumpfes Grollen | Gewitter | berechnet |
| `hockey-boards` | 4 Varianten, je 0,6 s | Puck an die Bande, zwei leicht, zwei hart | jedes Hockeyspiel | berechnet |
| `hockey-check` | 3 Varianten, je 0,8 s | Körper gegen Bande und Plexiglas, das Glas scheppert | Bodychecks | berechnet |
| `hockey-post` | 2 Varianten, je 1,2 s | Puck an den Pfosten, heller Metallklang | Pfostenschuss | berechnet |
| `hockey-save` | 4 Varianten, je 0,5 s | zwei Paraden mit der Beinschiene, zwei mit der Fanghand | Torhüter | berechnet |
| `skate-glide` | Loop, 4 s | Kufen gleiten und stossen ab, gleichmässig | Hockey, Eisschnelllauf | berechnet |
| `goal-horn` | Einzeln, 4 s | Torhorn der Halle, tief und mehrstimmig | Heimtor | berechnet |
| `referee-whistle` | 3 Varianten, je 0,8 s | Schiedsrichterpfiff, kurz und scharf | Hockey, Schwingen | berechnet |

### Winterarbeit und Seesport

| Name | Art, Länge | Was | Wo im Spiel | Heute |
| --- | --- | --- | --- | --- |
| `snow-shovel` | 4 Varianten, je 1 s | zweimal Einstechen und Schieben, zweimal Abwerfen | Schneeschaufel-Mission | berechnet |
| `snow-blower` | Loop, 6 s | Schneefräse unter Last, Motor und Auswurf | Schneefräsen-Mission | Schnee berechnet, Motor wie ein gewöhnliches Fahrzeug |
| `plough-blade` | Loop, 5 s | Pflugschar kratzt über Asphalt | Schneepflug-Mission | berechnet |
| `wake-water` | Loop, 5 s | Brett schneidet durchs Wasser, feine Gischt | Wakeboard, Windsurfen, Segeln | berechnet |
| `water-splash` | 3 Varianten, je 1,5 s | Sturz ins Wasser, klein bis gross | Wakeboard, Seesport | nur dumpfer Schlag |
| `sail-flap` | Loop, 4 s | Tuch flattert im Wind, unregelmässig | Segel, Windsurfen, Gleitschirm am Boden | kein eigener Ton gefunden |

### Drinnen und Tiere

| Name | Art, Länge | Was | Wo im Spiel | Heute |
| --- | --- | --- | --- | --- |
| `bar-nail` | 4 Varianten, je 0,6 s | Hammer auf Nagel im Holzstrunk, drei Treffer und ein Fehlschlag | Nageln in der Tijuana Bar | einfacher Piepton |
| `coffee-machine` | 3 Teile: 3 s, 4 s, 3 s | Mühle, Bezug, Milchschaum | Barista-Mission | einfacher Piepton |
| `roulette-ball` | Einzeln, 8 s | Kugel rollt, wird langsamer, springt und fällt ins Fach | Casino | berechnet |
| `casino-chips` | 4 Varianten, je 0,5 s | zwei Jetons ablegen, zwei Karten austeilen | Casino | berechnet |
| `squirrel-chatter` | 3 Varianten, je 1,5 s | Eichhörnchen keckert, dazu Krallen an Rinde | Eichhörnchen-Mission | stumm |
| `marmot-whistle` | 3 Varianten, je 1 s | Warnpfiff des Murmeltiers | Alpweiden im Sommer | stumm, im Spiel gibt es noch keine Murmeltiere |

### Prompts der dritten Runde

An jeden Prompt anhängen: *Dry recording, no reverb, no music, no voices.*

- `thunder-near`: *Close thunder in a mountain valley, sharp crack followed by deep rolling rumble, three separate takes with half a second of silence between them, no rain, no wind.*
- `thunder-far`: *Distant thunder rolling between mountains, soft low rumble without any crack, three separate takes with half a second of silence between them, no rain, no wind.*
- `hockey-boards`: *Ice hockey puck hitting the dasher boards, two light and two hard impacts, four separate takes with half a second of silence between them.*
- `hockey-check`: *Ice hockey body check into the boards, padded body impact with rattling plexiglass, three separate takes with half a second of silence between them.*
- `hockey-post`: *Ice hockey puck hitting the steel goal post, bright ringing metal ping, two separate takes with half a second of silence between them.*
- `hockey-save`: *Ice hockey goalie saves, first two pucks hitting leg pads with a dull thud, then two pucks caught in a leather glove with a snap, four separate takes with half a second of silence between them.*
- `skate-glide`: *Ice skates gliding on hard ice with regular push-off strokes, crisp steel blade sound, steady tempo, seamless loop.*
- `goal-horn`: *Ice hockey arena goal horn, one long deep powerful multi-tone air horn blast of three seconds with a natural end, no crowd.*
- `referee-whistle`: *Referee whistle, short sharp blasts of a pealess whistle, three separate takes with half a second of silence between them.*
- `snow-shovel`: *Shovelling snow by hand, two takes of a metal shovel pushing into snow over gravel, then two takes of snow being thrown off and landing softly, four separate takes with half a second of silence between them.*
- `snow-blower`: *Large snow blower working under steady load, engine drone with snow churning through the auger and flying out of the chute, constant, seamless loop.*
- `plough-blade`: *Steel snow plough blade scraping over asphalt with thin snow, constant speed, no engine, seamless loop.*
- `wake-water`: *Wakeboard carving through calm lake water at speed, continuous hiss and light spray, no engine, seamless loop.*
- `water-splash`: *Person falling into a lake, small, medium and large splash with falling droplets, three separate takes with half a second of silence between them.*
- `sail-flap`: *Light nylon sail cloth flapping irregularly in a moderate wind, close, no voices, seamless loop.*
- `bar-nail`: *Hammer hitting a nail in a wooden tree stump, three solid hits and one glancing miss on wood, four separate takes with half a second of silence between them.*
- `coffee-machine`: *Italian espresso machine in three separate parts with half a second of silence between them: coffee grinder, espresso pouring under pressure, milk being steamed.*
- `roulette-ball`: *Roulette ball rolling around a wooden wheel for five seconds, slowing down, then bouncing over the frets and settling into a pocket, no voices.*
- `casino-chips`: *Casino table sounds, two takes of clay chips being placed on felt, then two takes of a playing card being dealt on felt, four separate takes with half a second of silence between them.*
- `squirrel-chatter`: *European red squirrel chattering softly with claws scratching on tree bark, three separate takes with half a second of silence between them, no birds.*
- `marmot-whistle`: *Alpine marmot alarm whistle, single very sharp high calls, three separate takes with half a second of silence between them, no wind.*

## Ursprüngliche Vorgaben

Format wie bisher: MP3 fürs Spiel, 48 kHz. Mono reicht für alles, was einen Ort in der Welt hat; das Spiel mischt es ohnehin zusammen. Loops nahtlos, ohne Musik und Stimmen, ohne eingebackenen Hall. Bei Schritten und Schlägen mehrere Varianten in einer Datei mit kurzer Pause dazwischen.

## Zuerst: hört man oft

| Name | Art, Länge | Was | Bisheriger Stand |
| --- | --- | --- | --- |
| `ambulance-siren` | Loop, 4–6 s | europäisches Zweiklanghorn der Ambulanz, Vorgabe unten | berechneter Ton, neben Polizei und Feuerwehr klar dünner |
| `police-siren` (neu) | Loop, 4–6 s | europäisches Zweiklanghorn der Polizei, Vorgabe unten | Aufnahme mit raschem, hellem Tonwechsel |
| `fire-engine-siren` (neu) | Loop, 5–7 s | europäisches Zweiklanghorn der Feuerwehr, Vorgabe unten | Aufnahme mit langsamerem Drucklufthorn |
| `engine-petrol-idle`, `engine-petrol-high` | Loops, je 4–6 s | derselbe Benzinmotor im Leerlauf und bei hoher Drehzahl | eine Aufnahme für alles, oben übernimmt die berechnete Stimme |
| `engine-diesel-idle`, `engine-diesel-high` | Loops, je 4–6 s | dasselbe für Bus und Lastwagen | wie oben |
| `engine-t3` | Loop, 4–6 s | VW-T3-Boxer, luftig und rasselnd, mittlere Drehzahl | berechnet, obwohl es das Startfahrzeug ist |
| `steps-gravel`, `steps-grass`, `steps-wood` | je 8–10 Schritte | Wanderweg, Wiese, Holzboden | ein berechneter Schritt für alle drei |
| `bus-doors` | Einzeln, 2–3 s | Bustüren auf und zu, mit Pause dazwischen | stumm |

### Vorgabe für die drei Sirenen

Europäisches Zweiklanghorn («tatü-tata»): zwei feste Töne im Wechsel, tief und hoch, eine Quarte auseinander. Harter Wechsel ohne Gleiten, kein amerikanisches Heulen (Wail, Yelp). Trocken, ohne Hall, Doppler, Motor oder Verkehr. Ganze Tonpaare, Anfang und Ende nahtlos, Spitze um −10 dBFS.

Damit man die drei im Spiel auseinanderhält, unterscheiden sie sich in Tonhöhe, Tempo und Klang. Das ist eine Entscheidung fürs Spiel, keine Vorschrift aus der Wirklichkeit.

| Name | Töne | Je Ton | Klang |
| --- | --- | --- | --- |
| `ambulance-siren` | 440 / 585 Hz | 0,5 s | Drucklufthorn, leicht schnarrend |
| `police-siren` | 465 / 620 Hz | 0,4 s | elektronisch, heller und klarer |
| `fire-engine-siren` | 370 / 493 Hz | 0,7 s | grosses Drucklufthorn, tief und kräftig |

Prompts:

- `ambulance-siren`: *European two-tone ambulance horn, hi-lo siren, two fixed alternating pitches a perfect fourth apart (about 440 Hz and 585 Hz), each held half a second, abrupt switching with no pitch glide, powerful slightly reedy compressed-air horn, constant volume, dry close recording, seamless loop. No American wail or yelp, no engine, no traffic, no voices, no reverb, no Doppler.*
- `police-siren`: *European two-tone police car horn, hi-lo siren, two fixed alternating pitches a perfect fourth apart (about 465 Hz and 620 Hz), each held 0.4 seconds, abrupt switching with no pitch glide, bright clear electronic horn through a roof loudspeaker, constant volume, dry close recording, seamless loop. No American wail or yelp, no engine, no traffic, no voices, no reverb, no Doppler.*
- `fire-engine-siren`: *European two-tone fire engine horn, hi-lo siren, two fixed alternating pitches a perfect fourth apart (about 370 Hz and 493 Hz), each held 0.7 seconds, abrupt switching with no pitch glide, very powerful deep brassy compressed-air horns of a heavy truck, constant volume, dry close recording, seamless loop. No American wail or yelp, no engine, no traffic, no voices, no reverb, no Doppler.*

`police-siren` und `fire-engine-siren` wurden unter demselben Namen ersetzt. Der Spielcode blieb unverändert.

## Danach: Winter und Bahnen

| Name | Art, Länge | Was | Bisheriger Stand |
| --- | --- | --- | --- |
| `snow-groomer` | Loop, 6 s | Pistenfahrzeug: Diesel, Ketten, Fräse | Dieselmotor des Lastwagens |
| `avalanche-roar` | Einzeln, 8–10 s | Schneebrett von weitem: Grollen, Anschwellen, Ausrollen | gefiltertes Rauschen |
| `ski-glide` | Loop, 5 s | Ski auf harter Piste, geradeaus | Rauschen |
| `gondola-tower` | Einzeln, 3 s | Kabine über die Stütze, von innen | stumm, nur der Sessellift rumpelt |
| `cablecar-hum` | Loop, 6 s | Pendelbahn von innen, Seil und Wind | stumm |
| `tbar-pull` | Einzeln, 2 s | Bügel fasst, Seil zieht aus | stumm |
| `rhb-brakes` | Einzeln, 4–5 s | RhB bremst in den Bahnhof, leises Quietschen | stumm |

## Wenn Zeit ist: Stimmung

| Name | Art, Länge | Was |
| --- | --- | --- |
| `forest-birds` | Loop, 15–20 s | Bergwald im Sommer am Morgen |
| `mountain-stream` | Loop, 10 s | Bergbach in der Nähe |
| `rain-roof` | Loop, 10 s | Regen auf Autodach, von innen |
| `crowd-murmur` | Loop, 12 s | Menschenmenge draussen, ohne verständliche Worte |
| `campfire` | Loop, 8 s | kleines Feuer, ruhiger als `fire-crackle` |
| `church-bells` | Loop, 15 s | Kirchengeläut aus der Ferne |
| `quad-engine` | Loop, 4 s | Quad, einzylindrig, mittlere Drehzahl |

## Vorhanden, aber ohne Platz

`engine-motorbike` ist nicht angeschlossen: Es gibt im Spiel kein fahrbares Motorrad, nur das Unfallwrack.
