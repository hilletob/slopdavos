// js/changelog-data.js — what changelog.html shows: the 3D models that were rebuilt, newest first (within a day too: a new entry goes to the very top), each with a picture
// before and after (assets/changelog/<id>-before.webp and -after.webp, 1600 x 900, taken by tools/changelog-shots.mjs from
// the same place with the same camera). `shots`: further pairs of the same model. `fresh: true`: a new mission, `'news'`: something else new, with nothing before it:
// one picture each instead of the pair (assets/changelog/<id>.webp). `'text'`: a change without a picture. `sounds`: recordings to listen to
// (assets/sounds/<file>.mp3), with pictures or without. Every text German and English.
export const CHANGELOG = [
  {
    date: '2027-01-02',
    models: [
      {
        id: 'anmeldung-handy', fresh: 'text',
        title: { de: 'Anmelden auf dem Handy', en: 'Signing in on the phone' },
        text: {
          de: 'Die Anmeldung passt jetzt auch über die Tastatur und aufs quer gehaltene Handy. Wer den Code in der Mail-App holt, findet das Feld dafür wieder, auch wenn die Seite inzwischen neu geladen wurde, und kann einen neuen Code anfordern. Sind die Minuten als Gast um, kommt die Frage nach der Anmeldung vor dem Laden der Stadt und nicht erst danach.',
          en: 'The sign-in now fits above the keyboard and on a phone held sideways. If you fetch the code in your mail app, the field for it is still there, even if the page was loaded again meanwhile, and you can ask for a new code. Once the minutes as a guest are over, you are asked to sign in before the town is loaded and no longer after it.'
        }
      },
      {
        id: 'handy-sprung', fresh: 'text',
        title: { de: 'Ruhiger nach einem Sprung auf der Karte', en: 'Calmer after a jump on the map' },
        text: {
          de: 'Nach einem Sprung auf der Karte bauten auf dem Handy Strassen, Häuser und Gelände gleichzeitig, und das Bild stockte. Jetzt wechseln sie sich ab.',
          en: 'After a jump on the map the phone built streets, houses and ground at the same time, and the picture stuttered. Now they take turns.'
        }
      },
      {
        id: 'handy-fluessig', fresh: 'text',
        title: { de: 'Flüssiger auf dem Handy', en: 'Smoother on the phone' },
        text: {
          de: 'Auf dem iPhone ruckelte das Bild beim Fahren durch den Ort. Gleise, Bäche und Gelände entstehen jetzt in kleinen Schritten statt auf einmal, und der Speicher wird seltener aufgeräumt. Auf einer Testfahrt durch Davos Platz, am Computer mit den Einstellungen des Handys, stand das Bild vorher gut vier Sekunden von 26 still, jetzt weniger als eine.',
          en: 'On the iPhone the picture stuttered on a drive through the town. Tracks, streams and ground are now built in small steps instead of all at once, and the memory is cleared up less often. On a test drive through Davos Platz, on a computer with the phone\'s settings, the picture used to stand still for a good four seconds of 26, now for less than one.'
        }
      },
      {
        id: 'handy-speicher', fresh: 'text',
        title: { de: 'Weniger Speicher auf dem Handy', en: 'Less memory on the phone' },
        text: {
          de: 'Auf dem iPhone brach das Spiel beim Laden oder kurz danach ab, weil es zu viel Speicher brauchte. Viadukte, Unterführungen und die Räume der Parsennbahn werden dort jetzt erst gebaut, wenn man in ihre Nähe kommt. Lawinenverbauungen, Wanderwegweiser und Solardächer fehlen auf dem Handy, am Computer bleiben sie.',
          en: 'On the iPhone the game broke off while loading or shortly after, because it needed too much memory. Viaducts, underpasses and the rooms of the Parsennbahn are now only built there once you come near them. Avalanche barriers, hiking signposts and solar roofs are left out on the phone; on the computer they stay.'
        }
      },
      {
        id: 'ladebildschirm-text', fresh: 'text',
        title: { de: 'Ladebildschirm', en: 'Loading screen' },
        text: {
          de: 'Bild und Text gehören wieder zusammen. Beim ersten Besuch und bei langsamer Verbindung stand oft der Satz zu einem anderen Bild da.',
          en: 'Picture and text belong together again. On a first visit, and on a slow connection, the line often belonged to another picture.'
        }
      },
      {
        id: 'eau-la-la-park', shots: ['eau-la-la-park-becken'],
        title: { de: 'Eau-là-là, die Parkseite', en: 'Eau-là-là, the park side' },
        text: {
          de: 'Das Badehaus am Aussenbecken hat jetzt seine Pfosten und Lamellen vor dem Glas und darüber die Dachterrasse mit Blocksauna, Whirlpool und Liegestühlen. Die älteren Hallen tragen ihre braunen Metallblenden, die Rutsche dreht sich in einem hohen Hof aus Lärchenholz, und um das Becken liegen gestreifte Platten mit Liegen und Sonnenschirmen im Sommer. Nach Fotos von Guidle und Destination Davos Klosters, dem Vermessungsplan und dem Oberflächenmodell von swisstopo.',
          en: 'The bath house at the outdoor pool now has its posts and slats before the glass, and above them the roof terrace with the log sauna, the whirlpool and deck chairs. The older halls carry their brown metal fascias, the slide turns in a high court of larch boards, and striped paving lies round the pool, with loungers and parasols in summer. After photographs from Guidle and Destination Davos Klosters, the cadastral survey and the surface model by swisstopo.'
        }
      },
      {
        id: 'meierhoftaeli-2025', shots: ['meierhoftaeli-2025-tal'],
        title: { de: 'Sesselbahn Meierhoftäli', en: 'Meierhoftäli chairlift' },
        text: {
          de: 'Die Talstation steht jetzt so da wie seit dem Umbau von 2025: dunkle Stationen, orange Hauben an den Sesseln und daneben die neue Halle, in der die Sessel über Nacht hängen. Die Piste endet vor der Halle. Grundriss nach dem Vermessungsplan, das Aussehen nach den Angaben der Bergbahnen und der Ingenieure, die Höhe der Halle ist geschätzt.',
          en: 'The valley station now stands as it has since its conversion in 2025: dark stations, orange hoods on the chairs, and beside it the new hall where the chairs hang overnight. The piste ends before the hall. Outline after the cadastral survey, its look after what the lift company and the engineers describe; the height of the hall is estimated.'
        }
      },
      {
        id: 'obersaess', shots: ['obersaess-sued'],
        title: { de: 'Schiferbahn, Station Obersäss', en: 'Schiferbahn, Obersäss station' },
        text: {
          de: 'An der Station Obersäss stand ein weisses Haus nach Bildern der falschen Station. Jetzt steht dort der Holzbau auf dem Betonsockel, mit den verglasten Hallen an beiden Enden, der blauen Seilbahntechnik und dem Namen am Giebel. Nach einem Fotobericht vom März 2026.',
          en: 'At the Obersäss station stood a white house built after pictures of the wrong station. Now the timber building stands there on its concrete base, with the glazed halls at both ends, the blue machinery and the name on the gable. After a photo report of March 2026.'
        }
      },
      {
        id: 'jakobshornbahn-tal', shots: ['jakobshornbahn-tal-stadt'],
        title: { de: 'Jakobshornbahn, Talstation', en: 'Jakobshornbahn, valley station' },
        text: {
          de: 'Hinter der roten Röhre steht jetzt das Bürohaus mit den rosa Pfeilern, dem Sportgeschäft und dem verglasten Eingang zur Stadt, vorher war dort ein grauer Kasten. Eingestiegen wird vor diesem Eingang.',
          en: 'Behind the red tube now stands the office building with its pink pillars, the sports shop and the glazed entrance towards the town; a grey box stood there before. One boards in front of that entrance.'
        }
      },
      {
        id: 'daecher-stationen', shots: ['daecher-stationen-huette'],
        title: { de: 'Rinerhorn und Parsennhüttenbahn', en: 'Rinerhorn and Parsennhüttenbahn' },
        text: {
          de: 'Die Talstation am Rinerhorn hat ihre zwei Dächer auf der vermessenen Höhe und das Vordach auf Pfosten. Die Bergstation der Parsennhüttenbahn ist schmaler und niedriger, wie sie im Oberflächenmodell von swisstopo steht.',
          en: 'The valley station at the Rinerhorn has its two roofs at their surveyed heights and the canopy on posts. The top station of the Parsennhüttenbahn is narrower and lower, as it stands in the surface model by swisstopo.'
        }
      },
      {
        id: 'erster-start', fresh: 'text',
        title: { de: 'Schneller im Spiel', en: 'Into the game sooner' },
        text: {
          de: 'Der allererste Start dauert am Computer rund ein Drittel weniger lang: Zuerst wird vorbereitet, was man am Anfang sieht, der Rest folgt während des Spielens. Dazu wird weniger heruntergeladen, und die Berge in der Ferne haben ihr Luftbild nach wenigen Sekunden, auch auf dem Handy.',
          en: 'The very first start on a computer takes about a third less time: what you see at the beginning is prepared first, the rest follows while you play. Less is downloaded too, and the mountains far off have their aerial picture within seconds, on the phone as well.'
        }
      },
      {
        id: 'eau-la-la-anbau', shots: ['eau-la-la-anbau-park'],
        title: { de: 'Eau-là-là', en: 'Eau-là-là' },
        text: {
          de: 'Der Anbau zum Parkplatz steht jetzt da, das Aussenbecken hat seine vermessene Form, und es ragt kein Boden mehr aus dem Wasser. Die Rutsche läuft in zwei Windungen durch den Hof zwischen Halle und Anbau, der Whirlpool liegt auf der Dachterrasse. Nach dem Vermessungsplan und dem Luftbild von 2025, Höhe und Fassade des Anbaus sind geschätzt.',
          en: 'The annex towards the car park now stands, the outdoor pool has its surveyed shape and no ground rises out of its water any more. The slide runs in two bends through the court between hall and annex, and the whirlpool lies on the roof terrace. After the cadastral survey and the aerial picture of 2025; the height and the front of the annex are estimated.'
        }
      },
      {
        id: 'rasendaecher', shots: ['rasendaecher-west'],
        title: { de: 'Rasen auf Garagen und Anbauten', en: 'Lawns on garages and low wings' },
        text: {
          de: '54 flache Dächer, die in Wirklichkeit begrünt sind, tragen jetzt Rasen statt grauem Belag, im Winter Schnee. 14 davon standen bis zu fünf Meter zu hoch und liegen nun nahe der vermessenen Höhe. Beim Bündnerhof ist die verglaste Halle von 2014 weg, dort liegt heute eine Rasenterrasse. Nach dem Luftbild von 2025 und dem Oberflächenmodell von swisstopo.',
          en: '54 flat roofs that are green in reality now carry grass instead of grey roofing, and snow in winter. 14 of them stood up to five metres too high and now lie close to their surveyed height. At the Bündnerhof the glazed hall of 2014 is gone; a lawn terrace lies there today. After the aerial picture of 2025 and the surface model by swisstopo.'
        }
      },
      {
        id: 'solardach-ara', shots: ['solardach-ara-unten'],
        title: { de: 'Solardach der Kläranlage', en: 'The solar roof of the sewage works' },
        text: {
          de: 'Über den Becken der Kläranlage liegt jetzt das grosse Solarfaltdach: vier Felder mit Modulen auf Stahlstützen und die beiden hellen Gehäuse, in die es sich zusammenfaltet. Man kann darunter durchgehen. Lage und Felder nach dem Luftbild von 2025, die Höhe ist geschätzt.',
          en: 'The large folding solar roof now lies over the basins of the sewage works: four fields of panels on steel posts and the two pale housings they fold into. One can walk under it. Position and fields after the aerial picture of 2025, the height is estimated.'
        }
      },
      {
        id: 'neubauten-2025', shots: ['neubauten-2025-islen', 'neubauten-2025-mattawald'],
        title: { de: 'Neubauten und Abgerissenes', en: 'New buildings and demolished ones' },
        text: {
          de: 'An der Skistrasse 10 und an der Mattawaldstrasse 2 stehen jetzt die Neubauten statt der alten Häuser, dazu kommen zwei Schuppen westlich von Islen und die Halle im Werkhof am Brüchweg. Ein abgerissenes Haus bei der Casa Clavado und eine Halle im Wald, die es nie gab, sind weg. Grundrisse nach dem Luftbild von 2025 und OpenStreetMap, Fassaden und Höhen sind geschätzt.',
          en: 'The new buildings now stand at Skistrasse 10 and Mattawaldstrasse 2 in place of the old houses, along with two sheds west of Islen and the hall in the yard on the Brüchweg. A demolished house near the Casa Clavado and a hall in the woods that never existed are gone. Outlines after the aerial picture of 2025 and OpenStreetMap; the fronts and heights are estimated.'
        }
      },
      {
        id: 'parsennhuette-terrasse', shots: ['parsennhuette-terrasse-west'],
        title: { de: 'Berggasthaus Parsennhütte', en: 'Berggasthaus Parsennhütte' },
        text: {
          de: 'Die Dächer liegen jetzt auf der vermessenen Höhe, vorher stand das Haupthaus gut vier Meter zu hoch. Unter dem hohen Giebel fällt das Süddach mit zwei Gauben zur offenen Terrasse ab, verglast ist nur der Raum über den drei Bögen. Auf der Terrasse steht die Schirmbar. Nach einem Foto von Destination Davos Klosters, dem Luftbild von 2025 und dem Oberflächenmodell von swisstopo.',
          en: 'The roofs now lie at their surveyed height; the main house stood a good four metres too high. Under the high gable the south roof with its two dormers falls to the open terrace, and only the room over the three arches is glazed. The umbrella bar stands on the terrace. After a photograph by Destination Davos Klosters, the aerial picture of 2025 and the surface model by swisstopo.'
        }
      },
      {
        id: 'schulzentrum-platz', shots: ['schulzentrum-platz-hof'],
        title: { de: 'Schulzentrum Davos Platz', en: 'Davos Platz school centre' },
        text: {
          de: 'Zwischen den beiden alten Schulhäusern steht jetzt der Mitteltrakt von 2024: grün lasiertes Holz mit Lattenbändern und Kupferkanten, Gitter neben den Fenstern, eine Dachterrasse zur Schulstrasse und ein offenes Erdgeschoss zum Pausenplatz. Links und rechts davon geht man unter den neuen Dächern durch. Gebaut nach den veröffentlichten Plänen und Fotos und dem Vermessungsplan.',
          en: 'Between the two old schools now stands the middle wing of 2024: green-stained timber with bands of battens and copper edges, lattices beside the windows, a roof terrace towards the Schulstrasse and an open ground floor towards the playground. On either side one walks through under the new roofs. Built after the published plans and photographs and the cadastral survey.'
        }
      },
      {
        id: 'arkadenplatz-hoehe', shots: ['arkadenplatz-hoehe-halle'],
        title: { de: 'Arkadenplatz und Aussenhalle', en: 'Arkadenplatz and the outer ice hall' },
        text: {
          de: 'Die Häuser am Arkadenplatz mit dem Kulturplatz und die Aussenhalle beim Eisstadion standen gut zweieinhalb Meter zu hoch. Sie haben jetzt die vermessene Höhe, und vom Platz aus sieht man wieder über die Dächer ins Dorf.',
          en: 'The houses on the Arkadenplatz with the Kulturplatz and the outer hall by the ice stadium stood a good two and a half metres too high. They now have their surveyed height, and from the square one looks over the roofs into town again.'
        }
      },
      {
        id: 'hoehenweg-station', shots: ['hoehenweg-station-terrasse'],
        title: { de: 'Station und Restaurant Höhenweg', en: 'Höhenweg station and restaurant' },
        text: {
          de: 'Die Mittelstation der Parsennbahn ist nach der Vermessung, dem Luftbild von 2025 und einem Foto neu gebaut. Zwei graue Türme, die es in Wirklichkeit nicht gibt, sind weg, und alles steht rund dreieinhalb Meter tiefer. Neu sind die weisse Ostseite mit der Fensterreihe, die blaue Einfahrt unter dem Giebel, das verglaste Hallendach und der Antennenmast in der Wiese. Gaststube, Treppe und Terrasse innen liegen auf den neuen Höhen.',
          en: 'The middle station of the Parsennbahn is rebuilt after the survey, the aerial picture of 2025 and a photograph. Two grey towers that do not exist in reality are gone, and everything stands about three and a half metres lower. New are the white east side with its row of windows, the blue entrance under the gable, the glazed hall roof and the antenna mast in the meadow. The dining room, the stairs and the terrace lie at the new heights.'
        }
      },
      {
        id: 'jakobshorn-bergstation', shots: ['jakobshorn-bergstation-halle'],
        title: { de: 'Bergstation Jakobshorn', en: 'Jakobshorn summit station' },
        text: {
          de: 'Die Bergstation steht auf den vermessenen Höhen und ist rund drei Meter niedriger. Der Fensterring des Restaurants ragt jetzt wie in Wirklichkeit weit über den rosa Sockel hinaus, auf der Südseite auf schrägen Streben. Die Terrasse liegt auf der Höhe der Tür, und auf dem Dach stehen die kürzeren Antennenmasten.',
          en: 'The summit station stands at its surveyed heights and is about three metres lower. The restaurant’s ring of windows now reaches far out over the pink plinth as it does in reality, on slanting struts on the south side. The terrace lies level with the door, and the shorter antenna masts stand on the roof.'
        }
      },
      {
        id: 'jschalp-hallen',
        title: { de: 'Jakobshornbahn auf der Jschalp', en: 'Jakobshornbahn at Jschalp' },
        text: {
          de: 'Die beiden Hallen der Jakobshornbahn stehen auf den vermessenen Dachhöhen: Die obere war mehrere Meter zu hoch und ragte wie ein Turm über das Restaurant hinaus. Die Kabinen halten jetzt ganz vorne in den Hallen.',
          en: 'The two halls of the Jakobshornbahn stand at their surveyed roof heights: the upper one was several metres too high and rose over the restaurant like a tower. The cabins now stop right at the front of the halls.'
        }
      },
      {
        id: 'randsteine',
        title: { de: 'Randsteine', en: 'Kerbs' },
        text: {
          de: 'Die Randsteine sind aus hellem Granit und nicht mehr schwarz im Schatten. In den Gassen von Filisur und Schmitten stehen keine mehr vor den Haustüren: Dort reicht der Asphalt bis an die Häuser.',
          en: 'The kerbs are of light granite and no longer black in the shade. In the lanes of Filisur and Schmitten there are none before the front doors any more: the asphalt there runs up to the houses.'
        }
      },
      {
        id: 'kartenrand-hang',
        title: { de: 'Hänge am Kartenrand', en: 'Slopes at the edge of the map' },
        text: {
          de: 'Wo ein Tobel die Karte verlässt, zum Beispiel oberhalb von Schmitten, stand eine graue Wand quer im Hang. Das Gelände läuft jetzt rund um die ganze Karte ohne Absatz weiter.',
          en: 'Where a ravine leaves the map, for instance above Schmitten, a grey wall stood across the slope. The ground now runs on without a step all round the map.'
        }
      },
      {
        id: 'ladebildschirm',
        title: { de: 'Ladebildschirm', en: 'Loading screen' },
        text: {
          de: 'Beim Laden ziehen Bilder aus dem Spiel vorbei, passend zu Jahres- und Tageszeit, jedes mit einer kurzen Zeile über Davos oder das Spiel. Daneben füllt sich eine Karte des Tals mit dem, was gerade gebaut wird: Gelände, Strassen, Häuser, Gleise und Wald.',
          en: 'While the game loads, pictures from it pass by, matching the season and the time of day, each with a short line about Davos or the game. Beside them a map of the valley fills with what is being built: ground, streets, houses, tracks and woods.'
        }
      },
      {
        id: 'schneller-start', fresh: 'text',
        title: { de: 'Schneller im Spiel', en: 'Quicker into the game' },
        text: {
          de: 'Am Computer ist das Tal rund ein Viertel schneller aufgebaut, auch am Handy geht es kürzer. Am Aussehen ändert sich nichts.',
          en: 'On a computer the valley is built about a quarter faster, and on a phone it takes less time too. Nothing looks different.'
        }
      },
      {
        id: 'boden-uebergaenge',
        title: { de: 'Boden ohne Kanten', en: 'Ground without edges' },
        text: {
          de: 'Wo die Bodenkarte der Orte an das Luftbild grenzt, lief eine gerade Kante durch die Hänge, zum Beispiel beim Wiesener Viadukt. Beide gehen jetzt ineinander über, und helle Flecken in den Wiesen sind gedämpft.',
          en: 'Where the ground map of the villages meets the aerial picture, a straight edge ran across the slopes, for instance beside the Wiesen viaduct. The two now run into each other, and pale patches in the meadows are toned down.'
        }
      },
      {
        id: 'doerfer-haeuser', shots: ['doerfer-haeuser-schmitten', 'doerfer-haeuser-laret'],
        title: { de: 'Filisur, Schmitten und Laret: richtige Häuser', en: 'Filisur, Schmitten and Laret: real houses' },
        text: {
          de: 'Über 1100 Häuser, Ställe und Schuppen stehen jetzt in ihrer vermessenen Form und Höhe. In Filisur und Schmitten Steinhäuser mit Trichterfenstern und Rundbogentoren, in Laret Holz auf weissem Sockel, die Dächer in der Farbe des Luftbilds. Plätze und Zufahrten sind nach der amtlichen Vermessung befestigt, dazu kommen 19 Dorfbrunnen.',
          en: 'More than 1100 houses, barns and sheds now stand in their surveyed shape and height. In Filisur and Schmitten stone houses with funnel windows and arched gates, in Laret timber on a white base, the roofs in the colours of the aerial picture. Squares and drives are paved after the cadastral survey, and there are 19 village fountains.'
        }
      },
      {
        id: 'kirche-filisur', shots: ['kirche-schmitten'],
        title: { de: 'Die Kirchen von Filisur und Schmitten', en: 'The churches of Filisur and Schmitten' },
        text: {
          de: 'St. Martin und Allerheiligen haben ihre Türme mit Spitzhelm, Uhr und Schallöffnungen und Rundbogenfenster im Schiff.',
          en: 'St. Martin and All Saints have their towers with spire, clock and sound openings, and round-headed windows in the nave.'
        }
      },
      {
        id: 'hotel-grischuna',
        title: { de: 'Hotel Grischuna in Filisur', en: 'Hotel Grischuna in Filisur' },
        text: {
          de: 'Das Hotel beim Bahnhof nach Fotos: rotes Ziegeldach, braune Läden und der Schriftzug zu den Gleisen.',
          en: 'The hotel by the station after photographs: red tiled roof, brown shutters and its name facing the tracks.'
        }
      },
      {
        id: 'joch-terrasse', shots: ['joch-terrasse-winter'],
        title: { de: 'Die Terrasse auf dem Weissfluhjoch', en: 'The terrace on the Weissfluhjoch' },
        text: {
          de: 'Lange Tische, rote Sonnenschirme und Gäste in der Sonne, im Winter Liegestühle und Skiständer. Bei Wind und Schnee sind die Schirme zu. Eine Tafel nennt die Gipfel vom Pischahorn bis zum Chörbschhorn.',
          en: 'Long tables, red parasols and guests in the sun, with deck chairs and ski racks in winter. In wind and snow the parasols are furled. A board names the peaks from the Pischahorn to the Chörbschhorn.'
        }
      },
      {
        id: 'bergbahn-stationen', shots: ['bergbahn-stationen-jschalp'],
        title: { de: 'Bergbahnstationen geprüft', en: 'Lift stations checked' },
        text: {
          de: 'Der Bräma Jet fährt nicht mehr durch ein Haus, die Jakobshornbahn hat auf der Jschalp ihr rotes Dach, und die Drehkreuze der Sessellifte stehen auch am Hang auf dem Boden.',
          en: 'The Bräma Jet no longer runs through a house, the Jakobshornbahn has its red roof at Jschalp, and the chairlifts\' turnstiles stand on the ground on a slope too.'
        }
      },
      {
        id: 'fahrer-scheibe',
        title: { de: 'Fahrer hinter der Windschutzscheibe', en: 'Drivers behind the windscreen' },
        text: {
          de: 'In Lastwagen, Kipper, Müllwagen, Feuerwehr und Bussen sieht man vom Fahrer nur noch Kopf und Schultern über dem Armaturenbrett, hinter dunklerem Glas.',
          en: 'In lorries, tippers, refuse lorries, fire engines and buses only the driver\'s head and shoulders are seen over the dashboard, behind darker glass.'
        }
      }
    ]
  },
  {
    date: '2027-01-01',
    models: [
      {
        id: 'bahnhof-laret', shots: ['bahnhof-laret-perron'],
        title: { de: 'Bahnhof Davos Laret nach dem Umbau', en: 'Davos Laret station after its rebuilding' },
        text: {
          de: 'Die Rhätische Bahn baut den Bahnhof Davos Laret bis Ende 2027 neu. Im Spiel steht er schon fertig da: zwei Aussenperrons mit Holzdächern auf schwarzen Stahlrahmen, eine Unterführung mit Treppen und Rampen, eine hohe Bruchsteinmauer am Hang, ein Wendeplatz für den Bus und der Bahnübergang am neuen Ort. Die Umrisse stammen aus dem Projektplan der amtlichen Vermessung, das Aussehen der Dächer und der Mauer aus Fotos der Baustelle. Das Aussehen des Diensthauses und die Tiefe der Unterführung sind angenommen.',
          en: 'The Rhaetian Railway is rebuilding Davos Laret station until the end of 2027. In the game it is already finished: two outer platforms with timber roofs on black steel frames, a subway with stairs and ramps, a high wall of rubble stone against the slope, a turning place for the bus, and the level crossing at its new place. The outlines come from the project plan in the cadastral survey, the look of the roofs and the wall from photographs of the building site. The look of the service house and the depth of the subway are assumed.'
        }
      },
      {
        id: 'rhb-line', fresh: true, shots: ['rhb-line-glaris', 'rhb-line-zuegen'],
        title: { de: 'RhB-Lokführer: Davos Laret – Filisur', en: 'RhB driver: Davos Laret – Filisur' },
        text: {
          de: 'Die ganze Linie am Stück: 28 km von Laret durch Davos, durch die Zügenschlucht und über den Wiesener Viadukt nach Filisur. Acht Halte nach Fahrplan, in Davos Glaris wartet der Gegenzug. In den Kurven gelten tiefere Geschwindigkeiten, mit T läuft die Zeit auf der Strecke schneller.',
          en: 'The whole line in one go: 28 km from Laret through Davos, through the Zügen gorge and over the Wiesen viaduct to Filisur. Eight stops by the timetable, with the oncoming train waiting at Davos Glaris. Lower speeds apply in the bends, and T makes time run faster between the stations.'
        }
      },
      {
        id: 'strassen-ohne-stufen', fresh: 'text',
        title: { de: 'Strassen und Gleise ohne Stufen', en: 'Streets and tracks without steps' },
        text: {
          de: 'In Filisur und an der Hofstrasse sprangen einige Strassen um zwei bis drei Meter; sie steigen jetzt gleichmässig. Die Brücke des Grischunawegs ist eben, und unter den Brücken ragt kein Gras mehr durch die Fahrbahn. Die Bahnlinie nach Monstein fällt gleichmässig, wie in der Vermessung. Die Kronen der Stütz- und Gartenmauern laufen ruhig durch, und Mauern aus Bruchstein haben auch unterhalb von Davos unregelmässige Steine.',
          en: 'In Filisur and on the Hofstrasse some streets jumped by two to three metres; they now climb evenly. The bridge of the Grischunaweg is level, and no grass comes up through the decks of the bridges any more. The railway towards Monstein falls evenly, as in the survey. The tops of the retaining and garden walls run on smoothly, and walls of rubble stone have irregular stones below Davos too.'
        }
      },
      {
        id: 'tunnelportale', shots: ['tunnelportale-filisur'],
        title: { de: 'Tunnelportale aus Bruchstein', en: 'Tunnel portals of rubble stone' },
        text: {
          de: 'Die alten Tunnels zwischen Wiesen und Filisur haben gemauerte Portale mit Gewölbesteinen und Abdeckplatte. Zwei Tunnels beginnen jetzt an der Felswand statt ein paar Meter davor, und das Gleis oberhalb von Filisur steigt gleichmässig. Die Masten der Fahrleitung stehen auch auf diesem Abschnitt dort, wo die Vermessung sie zeigt.',
          en: 'The old tunnels between Wiesen and Filisur have masonry portals with arch stones and a coping. Two tunnels now begin at the rock face instead of a few metres before it, and the track above Filisur climbs evenly. The masts of the overhead line stand where the survey shows them on this stretch too.'
        }
      },
      {
        id: 'ski-in-der-stadt', fresh: 'news', shots: ['ski-in-der-stadt-snowboard'],
        title: { de: 'Mit Ski und Snowboard unterwegs', en: 'On the way with skis and snowboards' },
        text: {
          de: 'Im Winter sind in der Stadt tagsüber Leute auf dem Weg zu den Bahnen und zurück. Sie tragen Skischuhe, die Ski auf der Schulter und die Stöcke in der anderen Hand, oder das Snowboard unter dem Arm.',
          en: 'In winter, people are on their way through the town to the lifts and back during the day. They wear ski boots and carry their skis on the shoulder with the poles in the other hand, or a snowboard under the arm.'
        }
      },
      {
        id: 'postauto', fresh: 'news', shots: ['postauto-crossway'],
        title: { de: 'PostAuto und Busse nach Fahrplan', en: 'PostAuto and buses by the timetable' },
        text: {
          de: 'PostAuto fährt jetzt durch die Landschaft Davos: mit dem Setra ins Sertig und im Sommer über den Flüelapass, mit dem Iveco Crossway nach Wiesen und Lenzerheide, nach Monstein und von Filisur nach Tiefencastel. Beide Busse sind nach Fotos gebaut. Auch die Linien der VBD sind vollständig, mit Bussen ins Dischma, zur Pischabahn und in der Nacht. Alle fahren an den Endstationen zu den Zeiten des Fahrplans ab. Für die Sommerlinien über den Flüela und zum Dürrboden sind die Zeiten geschätzt. Die neuen Haltestellen werden angesagt.',
          en: 'PostAuto now runs through the Davos valley: the Setra to the Sertig and, in summer, over the Flüela pass, the Iveco Crossway to Wiesen and Lenzerheide, to Monstein, and from Filisur to Tiefencastel. Both buses are built after photographs. The VBD lines are complete as well, with buses to the Dischma, to the Pischabahn and at night. All of them leave their termini at the times of the timetable. For the summer lines over the Flüela and to the Dürrboden the times are estimated. The new stops are announced.'
        },
        sounds: [
          { file: 'voices/de/bus-flueela-ospiz', name: { de: 'Ansage im PostAuto: Flüela, Ospiz', en: 'Announcement in the PostAuto: Flüela, Ospiz' } },
          { file: 'voices/de/bus-chappali', name: { de: 'Ansage im PostAuto: Schmitten, Chappali', en: 'Announcement in the PostAuto: Schmitten, Chappali' } },
          { file: 'voices/de/train-next-laret', name: { de: 'Ansage im Zug: Davos Laret', en: 'Announcement in the train: Davos Laret' } }
        ]
      },
      {
        id: 'laret', fresh: 'news',
        title: { de: 'Laret', en: 'Laret' },
        text: {
          de: 'Laret liegt jetzt ganz auf der Karte: das Dorf mit 172 weiteren Häusern, der Schwarzsee, die Prättigauerstrasse in ihrer vermessenen Breite und die Station Davos Laret, an der die Züge nach Davos und Filisur halten.',
          en: 'The whole of Laret is now on the map: the village with 172 more houses, the Schwarzsee, the Prättigauerstrasse at its surveyed width, and the station Davos Laret, where the trains to Davos and Filisur stop.'
        }
      },
      {
        id: 'parsennbahn-innen', fresh: 'news', shots: ['parsennbahn-innen-halle', 'parsennbahn-innen-schifer'],
        title: { de: 'Parsennbahn: Stationen von innen', en: 'Parsennbahn: the stations from the inside' },
        text: {
          de: 'Die Stationen der Parsennbahn sind begehbar. In Davos Dorf führt der Weg von der Kasse durch die Drehkreuze und die Warteschlange zum Perron. Auf dem Höhenweg steigt man in der Halle um und kommt über eine Treppe ins Restaurant. Auf dem Weissfluhjoch gehen Gänge zur Gipfelbahn, zur Schiferbahn und hinaus auf die Terrasse. Im Winter haben die Wartenden Ski und Snowboards dabei. Fotos gab es nicht für alle Räume: Schalterhalle, Restaurants und Gänge sind frei gestaltet.',
          en: 'The stations of the Parsennbahn can be walked through. In Davos Dorf the way leads from the ticket desk through the turnstiles and the queue to the platform. At the Höhenweg one changes trains inside the hall and takes a flight of stairs to the restaurant. On the Weissfluhjoch passages lead to the Gipfelbahn, to the Schiferbahn and out onto the terrace. In winter those waiting have their skis and snowboards with them. There were no photographs of every room: the ticket hall, the restaurants and the passages are freely designed.'
        }
      },
      {
        id: 'bahnhof-filisur', shots: ['bahnhof-filisur-perron'],
        title: { de: 'Bahnhof Filisur', en: 'Filisur station' },
        text: {
          de: 'Der Bahnhof Filisur ist nach Fotos, Luftbild und Vermessung gebaut: das Stationsgebäude mit Schindeln, grünen Läden und Ziegeldach, zwei Perrons mit Dächern aus hellem Holz, der Warteraum und die Laube vor dem Haus. Eine Unterführung mit Treppen und Rampe führt zu den Zügen. Auf dem Bahnhofplatz stehen Brunnen, Bänke und parkierte Autos, und nachts brennt Licht unter den Dächern.',
          en: 'Filisur station is built after photographs, the aerial picture and the survey: the house with its shingles, green shutters and tiled roof, two platforms under roofs of light timber, the waiting room and the veranda. A subway with stairs and a ramp leads to the trains. A fountain, benches and parked cars stand on the square, and at night there is light under the roofs.'
        }
      },
      {
        id: 'landwasserviadukt', fresh: 'news', shots: ['landwasserviadukt-tunnel', 'filisur-wende'],
        title: { de: 'Landwasserviadukt und Filisur', en: 'Landwasser viaduct and Filisur' },
        text: {
          de: 'Die Karte reicht jetzt bis Filisur. Der Landwasserviadukt steht nach Fotos und Vermessung da: sechs Bögen auf schlanken Pfeilern, 65 Meter über dem Fluss, und am Ende führt das Gleis direkt in die Felswand. Auf der Albulalinie fährt ein eigener Zug darüber, in Filisur und beim Viadukt kann man einsteigen. Die Züge aus Davos halten in Filisur am Perron und fahren von dort zurück.',
          en: 'The map now reaches as far as Filisur. The Landwasser viaduct stands as in photographs and the survey: six arches on slender piers, 65 metres above the river, and at its end the track runs straight into the cliff. A train of its own crosses it on the Albula line, and one can board it in Filisur and by the viaduct. The trains from Davos stop at the platform in Filisur and go back from there.'
        }
      },
      {
        id: 'weissfluhjoch-neu', shots: ['weissfluhjoch-gipfelbahn'],
        title: { de: 'Weissfluhjoch', en: 'Weissfluhjoch' },
        text: {
          de: 'Die Häuser auf dem Weissfluhjoch standen bis zu 25 Meter zu hoch da, und das Restaurant steckte in einem weissen Block. Jetzt haben alle Dächer die Höhe aus der Laservermessung von swisstopo, und die Fassaden folgen Fotos: das Bergrestaurant mit Terrasse, Steinpfeilern und roten Fenstern, das Institut für Schnee- und Lawinenforschung mit seinen Solarbändern und dem grauen Turm, das gelbe Haus und die Gipfelbahn, deren Kabinen in zwei rote Türme einfahren.',
          en: 'The houses on the Weissfluhjoch stood up to 25 metres too high, and the restaurant was stuck in a white block. Now every roof has its height from the laser survey by swisstopo, and the fronts follow photographs: the restaurant with its terrace, stone piers and red windows, the institute for snow and avalanche research with its bands of solar panels and the grey tower, the yellow house, and the Gipfelbahn, whose cabins enter two red towers.'
        }
      },
      {
        id: 'parsennhuette', fresh: 'news', shots: ['mungga-huette', 'schifer'],
        title: { de: 'Parsennhütte, Totalp und Obersäss', en: 'Parsennhütte, Totalp and Obersäss' },
        text: {
          de: 'Die Nordseite der Parsenn gehört jetzt zur Karte. Die Parsennhütte, die Mungga Hütta und die Station Obersäss der Schiferbahn sind nach Fotos und Vermessung gebaut. Die Parsennhüttenbahn, der Sessellift Totalp, die Schiferbahn und der Lift im Meierhofertäli nehmen Gäste mit.',
          en: 'The north side of the Parsenn is now part of the map. The Parsennhütte, the Mungga Hütta and the Schiferbahn\'s station Obersäss are built after photographs and the survey. The Parsennhüttenbahn, the Totalp chair lift, the Schiferbahn and the lift in the Meierhofertäli take guests along.'
        }
      },
      {
        id: 'lampen-masten', shots: ['lampen-masten-quartier'],
        title: { de: 'Strassenlampen', en: 'Street lamps' },
        text: {
          de: 'Die Strassenlampen sind nach neuen Fotos und nach Lasermessungen von swisstopo gebaut. An den Hauptstrassen biegt sich ein schlanker Mast über die Fahrbahn, in den Quartieren steht ein gerader Mast mit kurzem Kopf. An vier Stellen tragen die Masten zwei oder vier Leuchten, wie auf den Fotos.',
          en: 'The street lamps are built after new photographs and laser measurements by swisstopo. On the main streets a slim mast bends out over the roadway, in the quarters a straight mast carries a short head. In four places the masts have two or four lights, as in the photographs.'
        }
      },
      {
        id: 'teerfugen',
        title: { de: 'Strassenbelag ohne dunkle Ringe', en: 'Road surface without dark rings' },
        text: {
          de: 'Auf dem Asphalt lagen überall dunkle Ringe. Gemeint waren sie als vergossene Risse. Jetzt sind es dünne, leicht krumme Teerfugen, und die Schachtdeckel sind aus grauem Gusseisen.',
          en: 'There were dark rings all over the asphalt, meant to be cracks filled with tar. Now they are thin, slightly crooked seams, and the manhole covers are grey cast iron.'
        }
      },
      {
        id: 'strasse-belvedere', shots: ['strasse-belvedere-rampe'],
        title: { de: 'Strasse vor dem Belvédère', en: 'The street before the Belvédère' },
        text: {
          de: 'Vor dem Grandhotel Belvédère lagen die Promenade und die Obere Strasse auf gleicher Höhe. In Wirklichkeit steigt die Obere Strasse hinter einer bis zu vier Meter hohen Mauer an. Mauer, Geländer, Rampe und Parkplatz stehen jetzt nach der amtlichen Vermessung und dem Höhenmodell von swisstopo. Die Bruchsteinmauern im ganzen Tal haben unregelmässige Steine statt eines Gitters.',
          en: 'Before the Grandhotel Belvédère the Promenade and the Obere Strasse lay at the same height. In reality the Obere Strasse climbs behind a wall up to four metres high. Wall, railing, ramp and car park now stand as in the cadastral survey and the height model by swisstopo. The rubble walls all over the valley have irregular stones instead of a grid.'
        }
      },
      {
        id: 'weg-wiesen',
        title: { de: 'Weg neben dem Gleis bei Wiesen', en: 'The way beside the track near Wiesen' },
        text: {
          de: 'Vor Wiesen begann die Böschung direkt am Schotter, und der Weg lief schräg durch den Hang. Jetzt liegt er eben neben dem Gleis, und der Hang beginnt dahinter.',
          en: 'Before Wiesen the bank began right at the ballast, and the way ran aslant through the slope. Now it lies level beside the track, and the slope begins behind it.'
        }
      },
      {
        id: 'ferne-luftbild', shots: ['ferne-luftbild-langwies'],
        title: { de: 'Luftbild rund um die Karte', en: 'Aerial picture round the map' },
        text: {
          de: 'Ausserhalb der Karte war die Landschaft in zwei Grüntönen gemalt, mit einer harten Kante am Rand. Jetzt liegt dort bis zu vier Kilometer weit das Luftbild von swisstopo, im Winter verschneit wie der Rest. Die Berge dahinter sind weiterhin gemalt, aber in den gemessenen Farben von Wiese, Wald und Fels, und der Wald steht dort, wo er auch in Wirklichkeit eher wächst: an steilen Hängen und unter der Baumgrenze.',
          en: 'Outside the map the land was painted in two shades of green, with a hard line at the edge. Now the aerial picture by swisstopo lies there for up to four kilometres, under snow in winter like the rest. The mountains beyond are still painted, but in the measured colours of meadow, wood and rock, and the woods stand where they tend to grow in reality: on steep slopes and below the tree line.'
        }
      },
      {
        id: 'kartenrand', shots: ['kartenrand-wiesner-alp'],
        title: { de: 'Landschaft am Kartenrand', en: 'The land at the edge of the map' },
        text: {
          de: 'Ausserhalb der vermessenen Karte lagen Bahn, Strassen und Wälder auf der Höhe des Kartenrands statt auf dem Hang. Sie steckten im Berg oder schwebten, die Bahn im Mittel um fünfzig Meter. Jetzt liegen sie auf der gezeichneten Landschaft. Die westlichen Hütten der Wiesner Alp stehen am Hang statt darin, und der Gipfel der Weissfluh ist auch auf der Nordseite im Sommer schneefrei.',
          en: 'Outside the surveyed map the railway, roads and woods lay at the height of the edge of the map instead of on the hillside. They were buried in the mountain or floated, the railway by fifty metres on average. Now they lie on the land as drawn. The western huts of the Wiesner Alp stand on the slope instead of in it, and the summit of the Weissfluh is free of snow in summer on its north side too.'
        }
      },
      {
        id: 'gleisbett', shots: ['gleisbett-portal'],
        title: { de: 'Gleisbett der Rhätischen Bahn', en: 'Track bed of the Rhaetian Railway' },
        text: {
          de: 'An vielen Stellen ragte der Boden durch den Schotter und deckte Schwellen und Schienen zu, am stärksten beim Bahnhof Wiesen und vor dem Tunnel daneben. Jetzt liegt das Gleis fast überall quer eben, und die Buckel auf der Strecke sind weg.',
          en: 'In many places the ground stuck out through the ballast and covered sleepers and rails, most of all by Wiesen station and before the tunnel next to it. Now the track lies level across nearly everywhere, and the humps along the line are gone.'
        }
      },
      {
        id: 'loipe-clavadel',
        title: { de: 'Loipe durch die Unterführung Clavadel', en: 'Cross-country trail through the Clavadel underpass' },
        text: {
          de: 'Im Winter endete die gespurte Loipe vor der Unterführung und lief daneben gegen die Strasse. Jetzt führt sie unter der Clavadelerstrasse durch. Vor der Öffnung wird sie schmaler, damit beide klassischen Spuren und die Skatingspur zwischen den Mauern Platz haben.',
          en: 'In winter the groomed trail ended before the underpass and ran up against the road beside it. Now it goes through under the Clavadelerstrasse. Before the opening it becomes narrower, so that both classic tracks and the skating lane fit between the walls.'
        }
      },
      {
        id: 'oberleitung', shots: ['oberleitung-dorf', 'oberleitung-langwies'],
        title: { de: 'Oberleitung der Rhätischen Bahn', en: 'Overhead line of the Rhaetian Railway' },
        text: {
          de: 'Die Masten der Bahn stehen jetzt dort, wo die Laservermessung sie zeigt, in engen Kurven dichter als auf der Geraden. Wo die Vermessung nichts hergibt, sind sie nach derselben Regel ergänzt. In den Bahnhöfen überspannen Joche mit Gitterträgern die Gleise. Der Fahrdraht lag in Kurven bis zu fünf Meter neben dem Gleis, jetzt verläuft er darüber. Er hängt an einem Tragseil, und zuoberst laufen die Speiseleitungen mit.',
          en: 'The masts of the railway now stand where the laser survey shows them, closer together in tight curves than on the straight. Where the survey has none they are added by the same rule. In the stations gantries with lattice beams span the tracks. In curves the contact wire lay up to five metres beside the track, now it runs above it. It hangs from a catenary wire, and the feeder lines run along at the very top.'
        }
      },
      {
        id: 'unterfuehrung-clavadel',
        title: { de: 'Wiese in der Unterführung Clavadel', en: 'Meadow in the Clavadel underpass' },
        text: {
          de: 'In der Unterführung Clavadel wuchs das Gras durch Weg und Mauern, und einzelne Halme standen in der Luft. Der Weg ist in Wirklichkeit eine Wiese. Jetzt wächst das Gras auf der Rampe und den Böschungen, unter der Strasse liegt Erde.',
          en: 'In the Clavadel underpass the grass grew through the way and the walls, and single blades stood in the air. The way is a meadow in reality. Now the grass grows on the ramp and the banks, and earth lies under the road.'
        }
      },
      {
        id: 'berge-geroell', shots: ['berge-geroell-schwarzhorn'],
        title: { de: 'Geröll auf den Gipfeln', en: 'Scree on the summits' },
        text: {
          de: 'Im Sommer standen die Wanderer oben in den Bergen auf einer weissen, verschwommenen Fläche, aus der sogar weisses Gras wuchs. Jetzt liegen dort Steine, der Boden hat die Helligkeit von Fels, und das Gras bleibt auf den Matten. Auch auf dem Handy.',
          en: 'In summer hikers high up in the mountains stood on a white blurred surface, with even white grass growing out of it. Now stones lie there, the ground is as bright as rock is, and the grass keeps to the turf. On the phone too.'
        }
      },
      {
        id: 'felswand-viadukt',
        title: { de: 'Fels in der Schlucht', en: 'Rock in the gorge' },
        text: {
          de: 'An sehr steilen Hängen war das Luftbild zu langen Schlieren verzogen, am stärksten unter dem Wiesener Viadukt. Jetzt steht dort Fels nach dem Foto einer echten Felswand, mit Rissen und Simsen, auf denen im Winter der Schnee liegt.',
          en: 'On very steep slopes the aerial photograph was drawn out into long smears, worst of all under the Wiesen viaduct. Now rock made from the photograph of a real cliff stands there, with cracks and ledges on which the snow lies in winter.'
        }
      },
      {
        id: 'treppenhaus-skistrasse',
        title: { de: 'Treppenhäuser an der Skistrasse', en: 'Staircases on the Skistrasse' },
        text: {
          de: 'An den Häusern Skistrasse 9 und 11 schauten neben dem verglasten Treppenhaus halbe Fensterläden hervor, weil dahinter noch gewöhnliche Fenster gezeichnet waren. Jetzt steht das Glas allein in der Wand.',
          en: 'On the houses at Skistrasse 9 and 11 halves of shutters stuck out beside the glazed staircase, because ordinary windows were still drawn behind it. Now the glass stands alone in the wall.'
        }
      },
      {
        id: 'startseite-filme', fresh: 'text',
        title: { de: 'Neue Filme auf der Startseite', en: 'New films on the front page' },
        text: {
          de: 'Die beiden Trailer und die Filme zuoberst auf der Startseite sind neu im Spiel gedreht, im Sommer und im Winter. Auch viele Bilder sind ausgetauscht.',
          en: 'Both trailers and the films at the top of the front page were shot anew in the game, in summer and in winter. Many of the pictures have been replaced as well.'
        }
      },
      {
        id: 'stehen-und-schlagschuss', fresh: 'text',
        title: { de: 'Ruhiger stehen, sauberer schiessen', en: 'Standing calmly, shooting cleanly' },
        text: {
          de: 'Wer herumsteht, wechselt ab und zu die Haltung. Dabei sprangen Kopf und Arme in einem einzigen Bild um, jetzt geht eine Bewegung fliessend in die nächste über. Beim Eishockey schlug der linke Arm vor dem Schlagschuss um. Jetzt schwingt er mit dem Stock durch. Auch beim Schwingen kippen keine Ellbogen mehr um, und wer aufsteht und sich umdreht, verdreht dabei die Beine nicht mehr.',
          en: 'People standing about change their posture now and then. Head and arms used to jump over in a single picture, now one movement flows into the next. In ice hockey the left arm flipped over before the slap shot. Now it swings through with the stick. In Swiss wrestling no elbow flips over any more either, and whoever gets up and turns round no longer twists their legs.'
        }
      },
      {
        id: 'gras-wiese', shots: ['gras-waldboden'],
        title: { de: 'Gras auf den Wiesen, Nadeln im Wald', en: 'Grass on the meadows, needles in the woods' },
        text: {
          de: 'Aus der Nähe waren die Wiesen nur ein verschwommenes Luftbild. Am Computer stehen jetzt im Sommer Halme darauf, vor den Häusern kurz gemäht, draussen hoch und mit einzelnen Blumen. Sie bewegen sich im Wind und legen sich unter den Füssen und Rädern um. Der Waldboden war fast schwarz, jetzt liegen dort Nadeln, Erde und Moos, auch auf dem Handy.',
          en: 'From close by the meadows were nothing but a blurred aerial photograph. On a computer blades now stand on them in summer, mown short in front of the houses, tall and with a flower here and there further out. They move in the wind and bend down under feet and wheels. The floor of the woods was nearly black, now needles, earth and moss lie there, on the phone too.'
        }
      },
      {
        id: 'winter-randsteine', fresh: 'text',
        title: { de: 'Keine schwarzen Linien mehr im Schnee', en: 'No more black lines in the snow' },
        text: {
          de: 'Die Seiten der Randsteine blieben im Winter dunkel und liefen als schwarze Striche den verschneiten Strassen entlang. Jetzt liegt auch an ihnen Schnee. Der graue Schleier am unteren Bildrand ist viel schwächer.',
          en: 'The sides of the kerbs stayed dark in winter and ran as black strokes along the snowy streets. Now snow lies against them too. The grey veil at the lower edge of the picture is much weaker.'
        }
      },
      {
        id: 'gang-in-kurven', fresh: 'text',
        title: { de: 'Sicherer Gang in Kurven und am Hang', en: 'A surer walk in bends and on slopes' },
        text: {
          de: 'In engen Kurven setzen die Figuren die Füsse wieder vor sich auf und drehen sich mit dem Weg, statt ihm nachzuhinken. Quer zum Hang liegen die Sohlen flach auf dem Boden, bergauf und bergab knicken die Knie nicht mehr ruckartig. Auch rückwärts, beim Anhalten und vor einer Wand stimmen die Schritte.',
          en: 'In tight bends the figures set their feet down ahead of them again and turn with the way instead of lagging behind it. Across a slope the soles lie flat on the ground, uphill and downhill the knees no longer snap. The steps are right backwards, when stopping and in front of a wall as well.'
        }
      },
      {
        id: 'parsennbahn-viadukt', shots: ['parsennbahn-viadukt-nah'],
        title: { de: 'Das Viadukt der Parsennbahn', en: 'The viaduct of the Parsennbahn' },
        text: {
          de: 'Man sah durch die Vorderseiten der Pfeiler hindurch auf ihre Rückwände, dazu standen Mauerstücke frei in der Luft. Jetzt sind Pfeiler und Bögen geschlossen, die Bögen rund und mit einem Kranz aus behauenen Steinen, und das Mauerwerk läuft in Schichten durch.',
          en: 'One looked through the fronts of the piers at their far walls, and pieces of masonry stood free in the air. Now piers and arches are closed, the arches round with a ring of cut stones, and the masonry runs through in courses.'
        }
      }
    ]
  },
  {
    date: '2026-12-31',
    models: [
      {
        id: 'startseite-bilder', fresh: 'text',
        title: { de: 'Neue Bilder auf der Startseite', en: 'New pictures on the front page' },
        text: {
          de: 'Alle 48 Bilder der Startseite sind neu im Spiel aufgenommen und zeigen Davos, wie es jetzt aussieht: mit den neuen Figuren, Fenstern, Perrondächern und Spiegelungen, im Sommer und im Winter.',
          en: 'All 48 pictures of the front page were taken anew in the game and show Davos as it looks now: with the new figures, windows, platform roofs and reflections, in summer and in winter.'
        }
      },
      {
        id: 'seile-ueber-pisten',
        title: { de: 'Seile, die über der Piste hängen', en: 'Ropes that hang over the piste' },
        text: {
          de: 'Wo ein Seil einer Bahn aus der Sicht der Kamera vor einer Piste oder einer Loipe hing, war es wie abgeschnitten und schien im Schnee zu verschwinden. Jetzt ist es durchgehend zu sehen, ebenso die Stromleitungen.',
          en: 'Where the rope of a lift hung before a piste or a cross-country trail as the camera saw it, it was cut off and seemed to vanish into the snow. Now it can be seen all the way, and so can the power lines.'
        }
      },
      {
        id: 'rueckwaerts-fahren', fresh: 'text',
        title: { de: 'Rückwärts mit der Schneefräse und allen anderen Fahrzeugen', en: 'Backwards with the snow blower and every other vehicle' },
        text: {
          de: 'Auf dem Handy hielt die Bremse das Fahrzeug nur an, zurück ging es erst nach einem zweiten Druck. Wer sie gedrückt hält, fährt jetzt nach einem kurzen Halt rückwärts, wie mit S auf der Tastatur. Beim Schneeverlad kommt die Fräse ausserdem wieder vom Lastwagen weg, wenn sie ihn berührt hat.',
          en: 'On the phone the brake only stopped the vehicle, it backed up after a second press. Keep it pressed and it now backs up after a short halt, as with S on the keyboard. When loading snow, the blower also gets away from the truck again once it has touched it.'
        }
      },
      {
        id: 'kirche-st-johann', shots: ['kirche-st-johann-turm'],
        title: { de: 'Die Kirche St. Johann, ganz nach Fotos', en: 'The church of St. Johann, all of it after photographs' },
        text: {
          de: 'Bisher stimmte nur der Turm. Jetzt stehen auch das Schiff mit dem grünen Blechdach und den Rundbogenfenstern, der Chor mit den Spitzbogenfenstern, das alte Türmchen aus Bruchstein mit seinem Kranz aus dunklen Brettern, die Anbauten und das Giebelhaus zum Rathaus hin. Der Friedhof liegt eben hinter seiner Bruchsteinmauer. Der grosse Turm ist nach dem Laserscan von swisstopo 8 Meter tiefer. Die Nordseite war auf den Fotos nur zum Teil zu sehen.',
          en: 'So far only the tower was right. Now there is the nave with its green metal roof and round-arched windows, the choir with its pointed ones, the small old tower of rubble stone with its crown of dark boards, the low parts and the gabled house towards the town hall. The churchyard lies level behind its rubble wall. The large tower is 8 metres lower, after the laser scan of swisstopo. The north side was only partly to be seen in the photographs.'
        }
      },
      {
        id: 'bahnhofsuhren',
        title: { de: 'Bahnhofsuhren, die laufen', en: 'Station clocks that run' },
        text: {
          de: 'Auf den Perrons von Davos Platz und Davos Dorf hängen jetzt zehn richtige Bahnhofsuhren statt drei flacher Bilder, die immer zehn nach zehn zeigten. Stunden- und Minutenzeiger zeigen die Zeit im Spiel, der rote Sekundenzeiger wartet oben auf die volle Minute. Nachts leuchten die Zifferblätter.',
          en: 'On the platforms of Davos Platz and Davos Dorf there now hang ten real station clocks in place of three flat pictures that always showed ten past ten. The hour and minute hands show the time in the game, the red second hand waits at the top for the full minute. At night the dials are lit.'
        }
      },
      {
        id: 'haus-skistrasse',
        title: { de: 'Das Haus mit dem Sportgeschäft an der Talstrasse', en: 'The house with the sports shop on the Talstrasse' },
        text: {
          de: 'Nach Fotos von 2021 und 2026: keine Fensterläden, dafür vier durchgehende Balkone aus verwitterten Brettern, ein dunkles, weit vorstehendes Dach, das Schaufenster um die Ecke und der Eingang zu den Wohnungen. Dort ist jetzt auch die Tür zum Studio.',
          en: 'After photographs of 2021 and 2026: no shutters but four balconies of weathered boards right across the front, a dark roof that stands well out, the shop window round the corner and the way in to the flats. The door to the studio is there now too.'
        }
      },
      {
        id: 'unterfuehrungen', shots: ['unterfuehrungen-paluedastrasse', 'unterfuehrungen-clavadel'],
        title: { de: 'Unterführungen zum Durchgehen', en: 'Underpasses to walk through' },
        text: {
          de: 'Achtzehn Unterführungen und kurze Tunnel, die bisher fehlten oder zugeschüttet waren, sind jetzt offen: an den Bahnhöfen Davos Platz und Davos Dorf mit Treppen, Rampen und Licht, am See, in Wolfgang, an der oberen Palüdastrasse, an der Clavadelerstrasse, in Monstein, an der Flüelastrasse, unter der Parsennbahn, bei Wiesen und an der alten Zügenstrasse. Lage und Breite stammen aus der amtlichen Vermessung und dem Höhenmodell; wo die Tiefe nicht vermessen ist, ist sie geschätzt. Bei der Clavadelerstrasse führt im Winter die Loipe unten durch.',
          en: 'Eighteen underpasses and short tunnels that were missing or filled in are open now: at the stations Davos Platz and Davos Dorf with stairs, ramps and light, by the lake, in Wolfgang, in the upper Palüdastrasse, in the Clavadelerstrasse, in Monstein, in the Flüelastrasse, under the Parsennbahn, near Wiesen and on the old Zügenstrasse. Place and width come from the cadastral survey and the height model; where the depth is not surveyed it is estimated. At the Clavadelerstrasse the cross-country trail goes through below in winter.'
        }
      },
      {
        id: 'durchfahrten', shots: ['durchfahrten-hofstrasse'],
        title: { de: 'Freie Fahrt unter der Parsennbahn und in der Hofstrasse', en: 'A clear way under the Parsennbahn and in the Hofstrasse' },
        text: {
          de: 'In der Stockenstrasse und der Palüdastrasse stand je ein Pfeiler der Parsennbahn auf der Fahrbahn. Die Bögen sind jetzt so verteilt, dass die Strasse mitten durch einen davon führt. In der Unterführung der Hofstrasse liegt kein Gras mehr auf dem Asphalt, und an der Büdemjistrasse ist der Weg unter der Bahn frei.',
          en: 'In the Stockenstrasse and the Palüdastrasse a pier of the Parsennbahn stood on the roadway. The arches are now spaced so that the street runs through the middle of one. In the underpass of the Hofstrasse no grass lies on the asphalt any more, and in the Büdemjistrasse the way under the railway is clear.'
        }
      },
      {
        id: 'haeuser-zwei-waende', fresh: 'text',
        title: { de: 'Zwei weitere Häuser geschlossen', en: 'Two more houses closed' },
        text: {
          de: 'An einem Haus an der Dischmastrasse fehlte die Giebelwand über der Fensterreihe, an einem an der Seewiesenstrasse klaffte ein Schlitz im Giebel. Beide sind jetzt zu.',
          en: 'On a house in the Dischmastrasse the gable wall over the row of windows was missing, on one in the Seewiesenstrasse there was a slit in the gable. Both are closed now.'
        }
      },
      {
        id: 'perrondaecher', shots: ['perrondaecher-dorf'],
        title: { de: 'Perrondächer in Davos Platz und Davos Dorf', en: 'Platform roofs in Davos Platz and Davos Dorf' },
        text: {
          de: 'Die Dächer über den Perrons sind nach Fotos und den vermessenen Höhen neu gebaut. In Davos Platz tragen helle Betonstützen, die oben im Bogen in die Träger übergehen, ein Dach mit weissen Brettern und Kupferrand. Auch der Mittelperron hat jetzt eines. In Davos Dorf ist es eine dunkle Stahlkonstruktion, deren Dach zu beiden Rändern ansteigt. Darunter hängen Bahnhofsuhren und blaue Ortsschilder, und nachts erhellen Leuchtröhren die Perrons. Zudem stehen keine unsichtbaren Wände mehr vor den Bahnhöfen.',
          en: 'The roofs over the platforms are built anew after photographs and the surveyed heights. In Davos Platz pale concrete posts that curve into their beams carry a roof with white boards and a copper edge. The island platform now has one too. In Davos Dorf it is a dark steel frame whose roof rises towards both edges. Station clocks and blue name boards hang beneath, and at night light tubes brighten the platforms. There are also no more unseen walls in front of the stations.'
        }
      },
      {
        id: 'trottoir-asphalt', shots: ['trottoir-asphalt-talstrasse'],
        title: { de: 'Trottoirs im Belag der Strasse', en: 'Pavements in the surface of the street' },
        text: {
          de: 'Die Trottoirs haben jetzt denselben Asphalt wie die Strasse daneben. Vorher waren sie heller und wirkten gepflästert. Getrennt werden beide durch den Randstein, und bei Regen liegen auch auf dem Trottoir Pfützen, die spiegeln.',
          en: 'The pavements now have the same asphalt as the street beside them. Before, they were paler and looked cobbled. The kerb sets the two apart, and in the rain there are puddles on the pavement too that mirror.'
        }
      },
      {
        id: 'haeuser-holzkeile', shots: ['haeuser-dachwand', 'haeuser-stall'],
        title: { de: 'Häuser ohne Holzkeile und offene Wände', en: 'Houses without timber wedges and open walls' },
        text: {
          de: 'An einem Haus an der Mattastrasse zogen sich dunkle Holzkeile durch die weisse Fassade; jetzt ist nur noch der Giebel aus Holz. Bei sechs Häusern fehlte ein Stück Wand und man sah durch das Haus hindurch: am Bordweg, an der Mattastrasse, am Esplanade, an der alten Kinderklinik, am Haus Sunnesyn und am Viehstall an der Prättigauerstrasse. Diese Wände stehen jetzt.',
          en: 'On a house in the Mattastrasse dark timber wedges ran through the white front; now only the gable is timber. On six houses a piece of wall was missing and one saw right through the house: in the Bordweg, in the Mattastrasse, on the Esplanade, on the old clinic for children, on the house Sunnesyn and on the cattle barn in the Prättigauerstrasse. These walls now stand.'
        }
      },
      {
        id: 'kleider-wetter', shots: ['kleider-wetter-trottoir'],
        title: { de: 'Passanten passend zum Wetter angezogen, mit Regenschirm', en: 'Passers-by dressed for the weather, with umbrellas' },
        text: {
          de: 'Die Leute auf der Strasse tragen jetzt, was zu Jahreszeit und Wetter passt: T-Shirt, kurze Hosen und Sonnenbrille an einem schönen Sommertag, Pulli oder leichte Jacke, wenn es kühl ist, Regenjacke und Stiefel im Regen, Daunenjacke, Mütze und Handschuhe im Winter. Regnet es, geht ein Schirm nach dem anderen auf. Niemand zieht sich vor den Augen der anderen um: Wer im Bild ist, bleibt wie er ist, und die Strasse kommt nach und nach nach.',
          en: 'The people in the street now wear what suits the season and the weather: a T-shirt, shorts and sunglasses on a fine summer day, a sweater or a light jacket when it is cool, a rain jacket and boots in the rain, a down jacket, hat and gloves in winter. When it rains, one umbrella after the other goes up. Nobody changes in front of everybody: whoever is in sight stays as they are, and the street follows bit by bit.'
        }
      },
      {
        id: 'pfuetzen',
        title: { de: 'Pfützen spiegeln wieder', en: 'Puddles mirror again' },
        text: {
          de: 'Seit dem feineren Asphalt waren die Pfützen bei Regen schwarze Flecken. Jetzt spiegeln sie wieder den Himmel und die Häuser.',
          en: 'Since the finer asphalt, puddles had been black patches in the rain. Now they mirror the sky and the houses again.'
        }
      },
      {
        id: 'handy-pisten', shots: ['handy-pisten-loipe'],
        title: { de: 'Pisten und Loipen am Handy im ganzen Tal', en: 'Runs and cross-country trails on the phone throughout the valley' },
        text: {
          de: 'Am Handy gab es präparierte Pisten, Loipen und Winterwanderwege nur in der Nähe des Startpunkts. Wer mit der Bahn auf den Berg fuhr, stand dort im leeren Schnee. Jetzt kommen sie überall mit, wohin man geht.',
          en: 'On the phone there were groomed runs, cross-country trails and winter hiking trails only near the starting point. Whoever took a lift up the mountain found nothing but empty snow. Now they come along wherever you go.'
        }
      },
      {
        id: 'strassenluecken',
        title: { de: 'Lücken in den Strassen geschlossen', en: 'Gaps in the streets closed' },
        text: {
          de: 'In engen Kurven und an Kreuzungen klafften kleine Schlitze im Belag, durch die Gras zu sehen war, zum Beispiel beim Seehof in Davos Dorf. Sie sind im ganzen Tal geschlossen, rund tausend Stellen auf Strassen und Wegen.',
          en: 'In tight bends and at junctions there were small slots in the paving with grass showing through, for example by the Seehof in Davos Dorf. They are closed throughout the valley, about a thousand of them on streets and paths.'
        }
      },
      {
        id: 'sterne-wolken',
        title: { de: 'Wolken verdecken Sterne und Mond', en: 'Clouds hide the stars and the moon' },
        text: {
          de: 'Nachts schienen die Sterne durch die Wolken hindurch. Jetzt sind sie nur noch dort zu sehen, wo der Himmel offen ist. Hinter einer Wolke bleibt vom Mond ein schwacher Schein.',
          en: 'At night the stars shone right through the clouds. Now they are only to be seen where the sky is open. Behind a cloud, a faint glow is left of the moon.'
        }
      },
      {
        id: 'loipe-weg',
        title: { de: 'Keine Wege mehr in der Loipe', en: 'No more paths in the cross-country trails' },
        text: {
          de: 'Wo eine Loipe über einem Wanderweg liegt, ragten graue Stücke des Weges durch die Spur, am Handy besonders deutlich. Der Weg liegt im Winter dort jetzt unter dem Schnee.',
          en: 'Where a cross-country trail runs over a hiking path, grey pieces of the path stood through the track, most of all on the phone. In winter the path now lies under the snow there.'
        }
      },
      {
        id: 'ladeanzeige', fresh: 'text',
        title: { de: 'Ladeanzeige zählt mit', en: 'The loading screen counts along' },
        text: {
          de: 'Beim ersten Start richtet der Browser die Grafik ein, das kann über eine Minute dauern. Bisher sah das aus, als hinge das Spiel. Jetzt zeigt der Ladebildschirm den Fortschritt in Prozent.',
          en: 'On the first start the browser prepares the graphics, which can take over a minute. Until now it looked as if the game had stopped. The loading screen now shows the progress in per cent.'
        }
      },
      {
        id: 'seilschatten',
        title: { de: 'Seile werfen Schatten', en: 'Ropes cast shadows' },
        text: {
          de: 'Die Seile der Gondelbahnen, Luftseilbahnen, Sessel- und Skilifte zeichnen jetzt ihren Schatten auf den Schnee. Vorher lagen dort nur die Schatten der Masten und Kabinen. Gilt am Computer.',
          en: 'The ropes of the gondolas, cable cars, chairlifts and ski lifts now draw their shadows on the snow. Before, only the pylons and cabins had one. On computers.'
        }
      },
      {
        id: 'spiegelungen-zug', shots: ['spiegelungen-wefheli'],
        title: { de: 'Spiegelungen auch an Zug, Kabinen und Helikoptern', en: 'Trains, cabins and helicopters mirror their surroundings too' },
        text: {
          de: 'Nach den Autos spiegeln nun auch der Zug der Rhätischen Bahn, die Kabinen der Gondel- und Standseilbahnen, die Helikopter vom WEF und die eigenen ihre Umgebung. Die Helikopter der Armee bleiben matt. Gilt am Computer.',
          en: 'After the cars, the train of the Rhaetian Railway, the cabins of the gondolas and funiculars, the WEF helicopters and those you own now mirror what is around them. The helicopters of the air force stay dull. On computers.'
        }
      },
      {
        id: 'thermik',
        title: { de: 'Sichtbare Thermik beim Gleitschirmfliegen', en: 'Thermals to be seen when paragliding' },
        text: {
          de: 'Aufwinde stehen jetzt als leuchtende Säulen über den Hängen: orange die schwachen, rot die starken, genau so breit, wie der Schirm darin steigt. Ein Pfeil im Instrument zeigt zur nächsten Thermik. Mit T oder dem Knopf «Thermik» lässt sich die Anzeige aus- und einschalten. Die Aufwinde sind ausserdem etwas stärker und breiter.',
          en: 'Rising air now stands over the slopes as glowing columns: orange where it is weak, red where it is strong, exactly as wide as the wing climbs in it. An arrow on the instrument points to the nearest thermal. T or the button “Thermals” switches the display off and on. The thermals are a little stronger and wider, too.'
        }
      },
      {
        id: 'spiegelungen', shots: ['spiegelungen-heli'],
        title: { de: 'Fahrzeuge spiegeln ihre Umgebung', en: 'Vehicles mirror what is around them' },
        text: {
          de: 'Lack und Scheiben von Autos, Bussen, Lastwagen und vom Rega-Helikopter zeigen jetzt die Häuser, den Boden und die Berge ringsum. Vorher spiegelte sich fast nur der Himmel, und der Lack wirkte matt. Gilt am Computer.',
          en: 'The paint and panes of cars, buses, lorries and the Rega helicopter now show the houses, the ground and the mountains about them. Before, there was hardly more than the sky in them, and the paint looked dull. On computers.'
        }
      },
      {
        id: 'grafik-ultra', fresh: 'text',
        title: { de: 'Grafikstufe Ultra', en: 'Ultra graphics' },
        text: {
          de: 'Im Menü gibt es unter «Grafik» neu die Stufe Ultra für schnelle Computer und für Filmaufnahmen: mehr Bildpunkte, feinere Schatten, mehr Details in der Ferne und ausserhalb der Orte ein doppelt so scharfes Luftbild. Sie gilt ab dem nächsten Start.',
          en: 'The menu has a new setting under “Graphics”: Ultra, for fast computers and for filming. More pixels, finer shadows, more detail in the distance and, outside the towns, an aerial picture twice as sharp. It comes with the next start.'
        }
      },
      {
        id: 'wald-schnee',
        title: { de: 'Weisser Waldboden im Winter', en: 'White forest floor in winter' },
        text: {
          de: 'Zwischen den Bäumen liegt jetzt richtig Schnee. Vorher war der Boden im Wald grau, besonders neben den Loipen.',
          en: 'There is proper snow between the trees now. Before, the forest floor was grey, most of all beside the cross-country trails.'
        }
      },
      {
        id: 'im-schnee', shots: ['im-schnee-raupe'],
        title: { de: 'Menschen und Fahrzeuge stehen richtig im Schnee', en: 'People and vehicles stand properly in the snow' },
        text: {
          de: 'Auf Pisten, Loipen, Trottoirs und Plätzen steht man jetzt genau auf dem sichtbaren Boden. Vorher steckten die Füsse bis zu 20 cm im Schnee und schimmerten durch, auf offenen Wiesen schwebte man leicht. Räder und Raupen passen sich Buckeln an und sinken ein wenig ein.',
          en: 'On runs, cross-country trails, pavements and squares one now stands exactly on the ground one sees. Before, feet were up to 20 cm deep in the snow and showed through it, and over open meadows one floated a little. Wheels and tracks follow the bumps and sink in a little.'
        }
      },
      {
        id: 'wolken', shots: ['wolken-abend'],
        title: { de: 'Wolken über dem Tal', en: 'Clouds over the valley' },
        text: {
          de: 'Am Himmel stehen jetzt Haufenwolken mit flachem, dunklem Boden und hellen Kuppen, darüber dünne Schleier. Sie ziehen mit dem Wind, werden mit dem Wetter dichter und färben sich am Abend. Vorher war der Himmel fast leer.',
          en: 'Heaped clouds now stand in the sky, flat and dark below, bright on top, with thin veils above them. They drift with the wind, thicken with the weather and take the colours of the evening. Before, the sky was almost empty.'
        }
      },
      {
        id: 'schnee-trottoirs',
        title: { de: 'Trottoirs und Plätze im Winter', en: 'Pavements and squares in winter' },
        text: {
          de: 'Trottoirs, Vorplätze und Verkehrsinseln liegen im Winter unter demselben festgetretenen Schnee wie die Strassen. Vorher blieben viele davon grau, mit harten Kanten neben dem weissen Schnee.',
          en: 'In winter the pavements, forecourts and traffic islands lie under the same trodden snow as the streets. Before, many of them stayed grey, with hard edges beside the white snow.'
        }
      },
      {
        id: 'fenster-bogen', shots: ['fenster-bogen-podium', 'fenster-bogen-band'],
        title: { de: 'Rundbogen und Fensterbänder mit Tiefe', en: 'Arched and ribbon windows with depth' },
        text: {
          de: 'Auch die Fenster von 18 bekannten Häusern sitzen jetzt in der Mauer, mit Laibung, Sims und Schatten: Rundbogen am Hotel Meierhof, am Central Sporthotel, am Montana und auf der Schatzalp, Fensterbänder an der Talstation der Parsennbahn und am Schulhaus Bünda. Dazu kommen unter anderem das Belvédère, die Hochgebirgsklinik und das Weissfluhjoch.',
          en: 'The windows of 18 well-known houses now sit in the wall too, with reveal, sill and shadow: round arches at the Hotel Meierhof, the Central Sporthotel, the Montana and on the Schatzalp, ribbons at the Parsennbahn valley station and the Bünda school. The Belvédère, the Hochgebirgsklinik and the Weissfluhjoch are among the others.'
        }
      },
      {
        id: 'strassenlampen', shots: ['strassenlampen-dorf'],
        title: { de: 'Strassenlampen nur noch, wo es sie gibt', en: 'Street lamps only where there are any' },
        text: {
          de: 'Rund 900 Strassenlampen statt 4700: Sie stehen jetzt dort, wo Strassenbilder oder die Laserdaten von swisstopo einen Mast zeigen. Dazu kommen einzelne in kurzen Lücken einer Reihe. Wo der Mast gemessen ist, stimmt auch seine Höhe. Viele Quartiere sind nachts deshalb dunkler.',
          en: 'Some 900 street lamps instead of 4700: they now stand where street pictures or swisstopo’s laser data show a mast, plus single ones in short gaps of a row. Where the mast was measured, its height is right too. Many quarters are darker at night for it.'
        }
      },
      {
        id: 'trottoirs',
        title: { de: 'Trottoirs, Plätze und Verkehrsinseln nach Vermessung', en: 'Pavements, squares and traffic islands as surveyed' },
        text: {
          de: 'Die Trottoirs folgen jetzt den Umrissen der amtlichen Vermessung, um die Ecken und über die Plätze hinweg. Einmündungen und Vorplätze haben ihre wahre Form, die Verkehrsinseln sind da, und der Asphalt, der auf Gärten und Wiesen lag, ist weg.',
          en: 'The pavements now follow the outlines of the cadastral survey, round the corners and across the squares. Street mouths and forecourts have their true shape, the traffic islands are there, and the asphalt that lay on gardens and lawns is gone.'
        }
      },
      {
        id: 'mauern', shots: ['mauern-strela'],
        title: { de: 'Garten- und Stützmauern in ganz Davos', en: 'Garden and retaining walls all over Davos' },
        text: {
          de: 'Fast hundert Kilometer Mauern stehen jetzt um Gärten, Höfe und Terrassen, dort und so dick, wie die amtliche Vermessung sie eingemessen hat: Beton zwischen den Häusern, Bruchstein am Hang. Dazu kommen hundert Treppen im Freien, von Laret bis Wiesen.',
          en: 'Nearly a hundred kilometres of walls now stand round gardens, yards and terraces, where and as thick as the cadastral survey measured them: concrete among the houses, rubble stone on the slope. A hundred outdoor stairs come with them, from Laret to Wiesen.'
        }
      }
    ]
  },
  {
    date: '2026-12-30',
    models: [
      {
        id: 'lawinenverbauung', shots: ['lawinenverbauung-dorfberg'],
        title: { de: 'Lawinenverbauungen am Schiahorn und am Dorfberg', en: 'Avalanche barriers on the Schiahorn and the Dorfberg' },
        text: {
          de: 'Rund 30 Kilometer Schneebrücken stehen jetzt an den Hängen über Davos, jede Reihe dort, wo die amtliche Vermessung sie eingemessen hat: rostbraune Stahlwerke, graue Einzelwerke und niedrige Böcke gegen das Schneegleiten. Im Winter liegt der Schnee bergseits an den Rosten.',
          en: 'Some 30 kilometres of snow bridges now stand on the slopes over Davos, each row where the cadastral survey measured it: rusty steel works, grey single ones and low trestles against gliding snow. In winter the snow lies against their uphill side.'
        }
      },
      {
        id: 'fenster', shots: ['fenster-sims'],
        title: { de: 'Fenster mit Tiefe, Fassaden mit Struktur', en: 'Windows with depth, façades with texture' },
        text: {
          de: 'Die Fenster sitzen jetzt in der Wand statt darauf, mit Laibung und vorstehendem Sims, an den Häusern im ganzen Ort. Auf dem Computer haben Putz, Holz und Asphalt eine feine Struktur, und wo Bauteile zusammenstossen, liegt ein weicher Schatten.',
          en: 'The windows now sit in the wall instead of on it, with a reveal and a sill that stands out, on houses all over town. On the computer plaster, wood and asphalt have a fine grain, and a soft shadow lies where parts meet.'
        }
      },
      {
        id: 'haus-dorf', shots: ['haus-edelweiss', 'haus-junkerboden'],
        title: { de: 'Geschlossene Häuser, ganze Fenster', en: 'Closed houses, whole windows' },
        text: {
          de: 'An vielen Häusern fehlte die Wand, wo ein Dach über einem anderen steht, und man sah hinein. Diese Wände sind jetzt da. Fenster, die ein Dach, der Boden oder die Hausecke angeschnitten hat, sind gekürzt oder weggelassen.',
          en: 'Many houses had no wall where one roof stands over another, and one could see inside. Those walls are there now. Windows that a roof, the ground or the corner of the house cut into are shortened or left out.'
        }
      }
    ]
  },
  {
    date: '2026-12-29',
    models: [
      {
        id: 'fahrersitz', shots: ['fahrersitz-seite'],
        title: { de: 'Fahrersitz hinter den Scheiben', en: 'The driver\'s seat behind the panes' },
        text: {
          de: 'Wer am Steuer sitzt, hat jetzt einen Sitz mit Lehne und Kopfstütze. Von hinten sah man durch die Heckscheibe bisher den ganzen Rücken.',
          en: 'Whoever is at the wheel now has a seat with a backrest and a headrest. From behind one used to see their whole back through the rear window.'
        }
      }
    ]
  },
  {
    date: '2026-12-28',
    models: [
      {
        id: 'toene', fresh: 'text',
        sounds: [
          { file: 'effects/church-bells', name: { de: 'Kirchenglocken', en: 'Church bells' } },
          { file: 'effects/funicular-horn', name: { de: 'Horn der Standseilbahn', en: 'Funicular horn' } },
          { file: 'effects/mountain-stream', name: { de: 'Bergbach', en: 'Mountain stream' } }
        ],
        title: { de: 'Über hundert neue Töne', en: 'More than a hundred new sounds' },
        text: {
          de: 'Motoren, Schritte, Sirenen, Bahnen, Applaus, Wasser und Wetter haben jetzt eigene Geräusche, erzeugt mit KI und von Hand geschnitten. Die Kirchen schlagen die Stunden, und ein Aufprall tönt nach dem, was getroffen wird. Drei davon zum Anhören:',
          en: 'Engines, steps, sirens, lifts, applause, water and weather now have sounds of their own, made with AI and cut by hand. The churches strike the hours, and a crash sounds like what is hit. Three of them to listen to:'
        }
      },
      {
        id: 'schneeschuhe',
        title: { de: 'Schneeschuhe', en: 'Snowshoes' },
        text: {
          de: 'Die Schneeschuhe sind nach Fotos eines Modells von MSR neu gebaut: gezackter Rahmen, rote Bindung mit Netz und Fersenriemen, Krallen unter dem Fussballen. Beim Gehen hängt das Heck nach und schleift im Schnee. Die Figur geht damit breiter und trägt Wanderschuhe.',
          en: 'The snowshoes are rebuilt after photographs of a model by MSR: a toothed frame, a red binding with a net and a heel strap, claws under the ball of the foot. In walking the tail hangs behind and drags in the snow. The figure walks with its feet further apart and wears hiking boots.'
        }
      },
      {
        id: 'rettungsschlitten', shots: ['rettungsschlitten-kleider', 'rettungsschlitten-ruecken', 'rettungsschlitten-wand'],
        title: { de: 'Rettungsschlitten und Kleidung des SOS-Teams', en: 'Rescue sledge and clothes of the SOS team' },
        text: {
          de: 'Der Schlitten der Mission «SOS Jakobshorn» ist nach Fotos der Schlitten an der Gipfelstation neu gebaut: genietete rote Schale, Holzleisten, lange Holme mit Seilknoten, Ketten und Gurte. Weitere lehnen jetzt an der Wand der Station. Das Team trägt die rote Jacke mit «SOS» auf dem Rücken, dazu Helm, Funkgerät und weisse Tourenschuhe.',
          en: 'The sledge of the mission “SOS Jakobshorn” is rebuilt after photographs of those at the summit station: a riveted red shell, wooden strips, long shafts tied with rope, chains and straps. More of them now lean against the station\'s wall. The team wears the red jacket with “SOS” on its back, a helmet, a radio and white touring boots.'
        }
      },
      {
        id: 'eishockey', shots: ['eishockey-ausholen'],
        title: { de: 'Eishockey: Bewegungen und Stöcke', en: 'Ice hockey: movements and sticks' },
        text: {
          de: 'Beim Eishockey holen die Spieler mit dem ganzen Körper aus und schwingen nach dem Schuss durch. Sie übersetzen in den Kurven, stoppen mit quer gestellten Kufen und führen den Puck auf Vor- und Rückhand. Die Stöcke haben jetzt Griffband, Aufdruck und eine gebogene, getapte Kelle, die Torhüter einen eigenen breiten Stock.',
          en: 'In ice hockey the players wind up with the whole body and follow through after the shot. They cross over in the turns, stop with the skates across and lead the puck on the forehand and the backhand. The sticks now have a taped grip, a print and a curved, taped blade, the goalkeepers a broad stick of their own.'
        }
      },
      {
        id: 'ski-salto', shots: ['ski-hocke'],
        title: { de: 'Sprünge und Kurven auf Ski und Snowboard', en: 'Jumps and turns on skis and snowboard' },
        text: {
          de: 'In der Luft zieht sich die Figur zusammen und dreht sich um die Körpermitte statt um die Füsse. Vor der Landung streckt sie die Beine. In der Hocke legt sie sich jetzt in die Kurve.',
          en: 'In the air the figure pulls itself together and turns about the middle of its body instead of its feet. Before landing it stretches its legs. In the tuck it now leans into the turn.'
        }
      },
      {
        id: 'jackenkragen', shots: ['jackenkragen-helm'],
        title: { de: 'Jacken und Skihelme', en: 'Jackets and ski helmets' },
        text: {
          de: 'Die Kragen aller Jacken stehen jetzt rundum gleichmässig, im Nacken etwas höher als vorne. Unten fallen die Jacken frei über die Beine, statt wie eine Hose anzuliegen. Die Skihelme haben eine kürzere Schale mit Lüftung, weiche Ohrpolster und einen Kinnriemen. Die Brille lässt sich auch hochgeschoben tragen.',
          en: 'The collars of all jackets now stand evenly all round, a little higher at the nape than in front. At the bottom the jackets hang freely over the legs instead of clinging to them like trousers. The ski helmets have a shorter shell with vents, soft ear pads and a chin strap. The goggles can also be worn pushed up.'
        }
      },
      {
        id: 'figuren', shots: ['figuren-spielfigur', 'figuren-velo', 'figuren-ski', 'figuren-langlauf'],
        title: { de: 'Eine Figur für alle Menschen im Spiel', en: 'One figure for everybody in the game' },
        text: {
          de: 'Spielfigur, Passanten, Sportler und die Leute der Missionen sind jetzt nach demselben Grundmodell gebaut: Frauen, Männer und Kinder mit eigenen Gesichtern, Frisuren und Kleidern. Hände, Schultern und Füsse bewegen sich mit, vom Gehen bis zum Skaten. Für jeden Sport gibt es die passenden Schuhe und Helme.',
          en: 'The player, passers-by, athletes and the people of the missions are now built on the same base model: women, men and children with faces, hair and clothes of their own. Hands, shoulders and feet move along, from walking to skating. Every sport has its own boots and helmets.'
        }
      },
      {
        id: 'figuren-editor', fresh: 'news', shots: ['figuren-editor-kleider', 'figuren-editor-mimik'],
        title: { de: 'Stell deine eigene Figur zusammen', en: 'Put together your own figure' },
        text: {
          de: 'Gesicht, Haut, Augen, Haare und Kleider wählst du selbst, für den Alltag, die Piste, die Loipe und das Velo. Deine Figur ist auch in den Missionen dabei. Sie blinzelt, spricht mit bewegtem Mund, strengt sich an und freut sich über einen Sieg.',
          en: 'You choose the face, skin, eyes, hair and clothes, for every day, the piste, the Loipe and the bicycle. Your figure takes part in the missions too. It blinks, moves its mouth when it speaks, strains and is glad about a win.'
        }
      },
      {
        id: 'fahrer', shots: ['cockpit-haende'],
        title: { de: 'Fahrer hinter den Scheiben, Hände am Lenkrad', en: 'Drivers behind the panes, hands on the wheel' },
        text: {
          de: 'In den fahrenden Autos, Bussen und Lastwagen sitzt jetzt jemand am Steuer, in deinem Fahrzeug deine eigene Figur. In der Sicht aus dem Cockpit siehst du deine Hände: Sie halten Lenkrad, Lenker oder Hebel und gehen beim Lenken mit. Parkierte Autos bleiben leer.',
          en: 'Somebody now sits at the wheel of the cars, buses and lorries in the traffic, and your own figure in your vehicle. In the view from the cockpit you see your hands: they hold the wheel, the bars or the levers and go along as you steer. Parked cars stay empty.'
        }
      },
      {
        id: 'feuerwehrhelm',
        title: { de: 'Feuerwehrhelme', en: 'Fire helmets' },
        text: {
          de: 'Die Helme der Feuerwehr haben jetzt eine geschlossene Schale mit Kante, reflektierende Streifen, Gehörschutz, Lampe und Kinnriemen. Der Nackenschutz liegt über dem Kragen.',
          en: 'The fire brigade\'s helmets now have a closed shell with a rim, reflecting stripes, ear protection, a lamp and a chin strap. The neck guard lies over the collar.'
        }
      }
    ]
  },
  {
    date: '2026-12-27',
    models: [
      {
        id: 'ski-carving', shots: ['ski-carving-b'],
        title: { de: 'Ski, Skihaltung und Skibrillen', en: 'Skis, stance and goggles' },
        text: {
          de: 'In der Kurve bleiben beide Ski auf dem Schnee: Das innere Bein ist gebeugt, das äussere gestreckt, der Oberkörper bleibt über dem Aussenski. Die Ski sind tailliert, mit aufgebogener Schaufel und Bindung. Die Brille hat eine gewölbte, spiegelnde Scheibe im Rahmen.',
          en: 'In a turn both skis stay on the snow: the inside leg bent, the outside leg stretched, the trunk over the outside ski. The skis have a waist, a shovel turned up and a binding. The goggles have a curved, mirrored pane in a frame.'
        }
      },
      {
        id: 'hockey-visier', shots: ['hockey-visier-gast'],
        title: { de: 'Hockeyhelme mit klarem Visier', en: 'Hockey helmets with a clear visor' },
        text: {
          de: 'Statt eines grauen Balkens tragen die Spieler ein gewölbtes, durchsichtiges Visier. Man sieht ihre Augen, und das Licht der Halle spiegelt sich darin.',
          en: 'Instead of a grey bar the players wear a curved, clear visor. You can see their eyes, and the lights of the hall are reflected in it.'
        }
      },
      {
        id: 'snowboard-winter',
        title: { de: 'Snowboards', en: 'Snowboards' },
        text: {
          de: 'Die Bretter sind tailliert und an beiden Enden rund und aufgebogen, mit einer Zeichnung auf der Oberseite. Die Bindungen haben Riemen und eine Rückenstütze.',
          en: 'The boards have a waist and round ends turned up, with a drawing on the top. The bindings have straps and a highback.'
        }
      },
      {
        id: 'islen-bruecken', shots: ['islen-bruecken-loipe'],
        title: { de: 'Die Brücken über das Landwasser bei Islen', en: 'The bridges over the Landwasser at Islen' },
        text: {
          de: 'Loipe und Feldweg gehen am Südufer unter der Bahnbrücke und der Holzbrücke der Hofstrasse durch, der Dammweg am Nordufer, mit einer gemauerten Rampe zur Strasse. Die Strassenbrücke ist so schmal wie auf dem Luftbild, und ab hier gilt bis in den Höf das Fahrverbot für Motorfahrzeuge.',
          en: 'The Loipe and the track pass under the railway bridge and the Hofstrasse\'s timber bridge on the south bank, the Dammweg on the north bank, with a ramp of masonry up to the street. The road bridge is as narrow as on the aerial picture, and from here to the Höf the street is closed to motor vehicles.'
        }
      },
      {
        id: 'seehorn-galerie', shots: ['seehorn-galerie-portal'],
        title: { de: 'Lawinengalerie Seehorn', en: 'The Seehorn avalanche gallery' },
        text: {
          de: 'Am Drussetschaweg fährt die RhB durch die Lawinengalerie Seehorn, nach Fotos der Baufirmen: Beton mit offenen Feldern zum Tal hin und überschüttetem Dach.',
          en: 'By the Drussetschaweg the RhB runs through the Seehorn avalanche gallery, after photographs by its builders: concrete, with open bays towards the valley and earth over its roof.'
        }
      },
      {
        id: 'rhb-scheinwerfer', fresh: 'news',
        title: { de: 'Die RhB fährt schneller, mit Licht und Radio', en: 'The RhB runs faster, with headlamps and radio' },
        text: {
          de: 'Im Führerstand: bis 80 km/h, Scheinwerfer mit Fernlicht, Radio und die Ansagen der nächsten Halte. Mit T läuft die Fahrt im Zeitraffer, bis kurz vor dem nächsten Halt. Muss ein Gegenzug die Einspurstrecke räumen, beeilt er sich.',
          en: 'In the cab: up to 80 km/h, headlamps with high beam, the radio and the announcements of the next stops. T runs the journey in time lapse until just before the next stop. A train coming the other way hurries to clear the single track.'
        }
      },
      {
        id: 'plonta-chesa',
        title: { de: 'Der Giebel der Plonta Chesa', en: 'The gable of the Plonta Chesa' },
        text: {
          de: 'Im Dach des Hauses an der Ecke Mühlestrasse und Museumstrasse klaffte ein Loch. Dort steht jetzt der verglaste Quergiebel unter seinem weiten Vordach, nach Strassenbildern, dem Luftbild und dem Oberflächenmodell von swisstopo.',
          en: 'There was a hole in the roof of the house on the corner of Mühlestrasse and Museumstrasse. Now the glazed cross gable stands there under its wide roof, after street views, the aerial picture and the surface model by swisstopo.'
        }
      }
    ]
  },
  {
    date: '2026-12-26',
    models: [
      {
        id: 'waldstrassen', shots: ['waldstrassen-wanderweg'],
        title: { de: 'Waldstrassen und Wanderwege', en: 'Forest roads and hiking paths' },
        text: {
          de: 'Waldstrassen lagen als grüne Dämme auf dem Hang. Jetzt haben sie ihr Bett im Gelände, nach dem 2-Meter-Höhenmodell von swisstopo, mit Stützmauern und Felsanschnitten, wo das Modell eine Stufe zeigt. Wanderwege folgen dem Hang, ihre Böschung ist noch eine Hand hoch.',
          en: 'Forest roads lay on the slopes as green dykes. Now they have their bed in the ground, after the 2 metre elevation model by swisstopo, with retaining walls and rock cuttings where the model has a step. Hiking paths follow the slope, their bank is only a hand high.'
        }
      },
      {
        id: 'bergbeizen-jatz', shots: ['bergbeizen-jatzmeder', 'bergbeizen-strelapass', 'bergbeizen-gipfel', 'bergbeizen-clavadel', 'bergbeizen-pischa'],
        title: { de: 'Bergbeizen in den Skigebieten', en: 'Mountain restaurants in the ski areas' },
        text: {
          de: 'Neun Bergrestaurants nach Fotos und Luftbild: die Jatzhütte als Blockhaus mit grosser Terrasse, Bar und Palmen, Jatzmeder und Wunder-Bar am Rinerhorn, das Berghaus Strelapass mit seinem Schriftzug, die rote Glasgalerie auf dem Weissfluhgipfel, die Clavadeleralp, das Bergrestaurant Pischa mit seinem Walmdach, dazu die Terrassen von Hubelhütte und Fuxägufer. Auf die Terrassen kannst du hinauf, ausser bei der Pischa. Die Seiten zum Hang sind geschätzt.',
          en: 'Nine mountain restaurants after photographs and the aerial picture: the Jatzhütte as a log house with a large terrace, a bar and palms, Jatzmeder and the Wunder-Bar on the Rinerhorn, the Berghaus Strelapass with its lettering, the red glass gallery on the Weissfluhgipfel, the Clavadeleralp, the Pischa restaurant with its hipped roof, and the terraces of the Hubelhütte and the Fuxägufer. You can walk on the terraces, except at the Pischa. The sides towards the slope are guessed.'
        }
      },
      {
        id: 'chalet-gueggel', shots: ['chalet-gueggel-bahn'],
        title: { de: 'Châlet Güggel und Güggelbahn', en: 'Châlet Güggel and the Güggelbahn' },
        text: {
          de: 'Das Berghaus unter dem Jakobshorn nach Luftbildern des Restaurants: Blockbau über weissem Sockel, Lukarne, niedrige Quergiebel und die Sonnenterrassen auf drei Ebenen mit Bar, Tischen und roten Schirmen. Die Talstation der Bahn ist das weisse Haus mit dem steilen Pultdach und dem Bruchsteinsockel. Die Bahn hat jetzt nur noch eine Kabine, und diese hält am Podest statt in der Hauswand.',
          en: 'The mountain restaurant below the Jakobshorn after the restaurant\'s pictures from the air: logs over a white foot, a dormer, low cross gables and the sun terraces on three levels with their bar, tables and red parasols. The lift\'s valley station is the white house with the steep lean-to roof and the foot of field stones. The lift now has a single cabin, and it stops at the landing instead of inside the wall.'
        }
      },
      {
        id: 'garage-unold', shots: ['garage-unold-strasse'],
        title: { de: 'Die Garage Nino Unold in Davos Dorf', en: 'The Nino Unold garage in Davos Dorf' },
        text: {
          de: 'Die Garage beim Bahnübergang nach Strassenbildern, Drohnenfotos und dem Luftbild: zwei Wohnblöcke in Lachsrosa mit roten Glaserkern und Blechgiebeln, dazwischen der Ausstellungsraum unter dem langen weissen Vordach, dazu die Terrasse, die Werkstatt, die Ladeplätze und die Stele an der Flüelastrasse. Die Wände zum Bach sind geschätzt.',
          en: 'The garage by the level crossing after street views, drone pictures and the aerial picture: two salmon blocks of flats with red glazed bays and sheet-metal gables, the showroom between them under its long white canopy, the terrace, the workshop, the charging bays and the pylon on Flüelastrasse. The walls towards the stream are guessed.'
        }
      },
      {
        id: 'zonen-und-schilder', shots: ['zonen-boje', 'zonen-surfbrett'], fresh: 'news',
        title: { de: 'Schilder und Zonen für Bahnen, Surfen und Segeln', en: 'Signs and zones for lifts, windsurfing and sailing' },
        text: {
          de: 'Wo du in eine Bahn einsteigst oder Surfbrett, Jolle und Wakeboard nimmst, steht jetzt ein blaues Schild über einer Zone am Boden. Stehst du richtig, leuchtet sie grün; ist geschlossen, ist sie grau. Auf der Karte findest du dieselben Schilder. Am Strandbad gibt es Tafeln, einen Windsack und Schwimmwesten, die Segel haben Latten und Nähte, und um drei Bojen segelst du auf Zeit.',
          en: 'Where you get on a lift or take a windsurf board, a dinghy or a wakeboard, a blue sign now stands over a zone on the ground. Stand in the right place and it lights up green; when closed it is grey. The map shows the same signs. The Strandbad has boards, a windsock and life vests, the sails have battens and seams, and you can race the clock round three buoys.'
        }
      },
      {
        id: 'davosersee-segeln', shots: ['davosersee-surfen', 'davosersee-strandbad'], fresh: true,
        title: { de: 'Surfen und Segeln auf dem Davosersee', en: 'Windsurfing and sailing on the Davosersee' },
        text: {
          de: 'Im Sommer liegen beim Strandbad Windsurfbretter und Jollen bereit. Gegen Mittag kommt der Talwind auf, dann gehts hart am Wind, halb am Wind oder im Gleiten über den See. Du steuerst, holst dicht oder fierst, hältst mit dem Körper dagegen und richtest nach dem Kentern wieder auf. Die Stege, das Floss und die Bootsplätze sind nach dem Luftbild gebaut.',
          en: 'In summer windsurf boards and dinghies lie ready at the Strandbad. Towards noon the valley wind gets up, and off you go close-hauled, on a beam reach or planing across the lake. You steer, haul in or let fly, hold against it with your weight and right her after a capsize. The jetties, the raft and the moorings follow the aerial picture.'
        }
      },
      {
        id: 'wake-weeks', shots: ['wake-weeks-anlage', 'wake-weeks-tube'], fresh: true,
        title: { de: 'Die Wake Weeks in der Salezerbucht', en: 'The Wake Weeks in the Salezerbucht' },
        text: {
          de: 'Den ganzen Sommer läuft das Wakeboard-Seil mit Kicker, Box, Rooftop und Tube, vermessen auf dem Luftbild, daneben die Lounge aus zwei Containern. Am Startsteg fährst du jederzeit mit. Am siebten Tag ist Contest mit Publikum: zwei Läufe, Tricks in Ketten, die erst an der Wende gesichert sind.',
          en: 'All summer the wakeboard cable runs with its kicker, box, rooftop and tube, measured on the aerial picture, and the lounge of two containers beside it. At the start dock you can ride at any time. On the seventh day there is a contest with a crowd: two runs, tricks in chains that are banked only at the turn.'
        }
      },
      {
        id: 'drohnenwache', shots: ['drohnenwache-netz', 'drohnenwache-traeger'], fresh: true,
        title: { de: 'Drohnenwache in Frauenkirch', en: 'Drone watch at Frauenkirch' },
        text: {
          de: 'Während des WEF ist der Himmel über Davos gesperrt. Vom Posten über Frauenkirch aus wehrst du fünf Wellen Drohnen ab: mit dem Störsender, dessen Akku rasch leer ist, und mit dem Netz, das Vorhalt braucht. Fernsehen, Rega und Steinadler dürfen fliegen. Wer mit dem Gleitschirm selbst in die Sperrzone fliegt, wird von der Luftwaffe herausgeholt.',
          en: 'During the WEF the sky over Davos is closed. From the post over Frauenkirch you hold off five waves of drones: with the jammer, whose battery soon runs dry, and with the net, which has to be aimed ahead. The television, the Rega and the golden eagle are allowed to fly. Whoever flies into the closed airspace on a paraglider is taken out of it by the air force.'
        }
      },
      {
        id: 'oberhoefji',
        title: { de: 'Oberhöfji', en: 'Oberhöfji' },
        text: {
          de: 'Die Häuser am Eingang zum Flüelatal nach Fotos von der Loipe: das Blockhaus mit dem verglasten Giebel und den zwei Gauben, das weisse Haus mit dem dunklen Giebel und die drei Häuser dahinter mit ihren Balkonen und Läden. Auf der Terrasse des Blockhauses liegt im Winter ein kleines Eisfeld.',
          en: 'The houses at the mouth of the Flüela valley after photographs from the cross-country trail: the log chalet with its glazed gable and two dormers, the white house with the dark gable, and the three houses behind with their balconies and shutters. In winter there is a small ice rink on the log chalet\'s terrace.'
        }
      },
      {
        id: 'stall-flueelastrasse',
        title: { de: 'Der Stall vor dem Oberhöfji', en: 'The cowshed before Oberhöfji' },
        text: {
          de: 'Der Stall an der Flüelastrasse ist ganz aus rotbraunen Brettern, mit weissen Türen und blauen Vorhängen zum Laufhof, in dem die Kühe stehen. Am Giebel liegt das Brennholz.',
          en: 'The cowshed on the Flüelastrasse is all red-brown boards, with white doors and blue curtains to the yard where the cows stand. The firewood is stacked along its gable.'
        }
      },
      {
        id: 'schlepplifte',
        title: { de: 'Die Masten der Schlepplifte', en: 'The T-bars\' towers' },
        text: {
          de: 'Die Masten von zehn Schleppliften stehen jetzt dort, wo sie auf dem Luftbild von swisstopo stehen, und in der richtigen Höhe auf dem Boden. Die Bügel schleifen nicht mehr durch den Schnee. Auch die Ski liegen nun überall auf der Piste auf, am Bünda steckten sie darin.',
          en: 'The towers of ten T-bar lines now stand where swisstopo\'s aerial picture shows them, and at the right height on the ground. The bars no longer drag through the snow. Skis now lie on the run everywhere too; at the Bünda they were buried in it.'
        }
      },
      {
        id: 'bruecke-dischmastrasse',
        title: { de: 'Die Brücke an der Dischmastrasse', en: 'The bridge on Dischmastrasse' },
        text: {
          de: 'Strasse und Trottoir laufen jetzt ohne Absatz auf die Brücke und wieder hinunter. Vorher ragte die Platte schräg aus der Fahrbahn, und daneben lag Schnee auf dem Asphalt.',
          en: 'The road and the pavement now run onto the bridge and off it again without a step. Before, the slab stuck out of the carriageway at an angle, with snow lying on the asphalt beside it.'
        }
      },
      {
        id: 'davos-nordic', shots: ['davos-nordic-start', 'davos-nordic-ziel'], fresh: true,
        title: { de: 'Davos Nordic: der Skating-Sprint', en: 'Davos Nordic: the skating sprint' },
        text: {
          de: 'Statt des langen Rennens gibt es jetzt den Sprint auf der offiziellen Strecke in der Bünda: eine Runde, je sechs am Start, Viertelfinal, Halbfinal und Final. Es zählen die Reaktion beim Startschuss, der Windschatten, die Linie in den Kurven und die Kraft für die Zielgerade.',
          en: 'The long race has given way to the sprint on the official course at the Bünda: one lap, six at the start, quarter-final, semi-final and final. What counts is the reaction to the gun, the slipstream, the line through the bends and the strength left for the finishing straight.'
        }
      },
      {
        id: 'flueela-lager', shots: ['flueela-lager-haus'],
        title: { de: 'Die Betonlager und der Weiler am Flüela', en: 'The concrete stores and the hamlet in the Flüela valley' },
        text: {
          de: 'An der Loipe ins Flüelatal standen fünf erfundene Ställe. Nach einem Film sind es jetzt die langen Lager aus rohem Beton mit Flachdach, Toren und Rampe, davor die Holzwand des Schneelagers. Auch das Wohnhaus, der Stall und die Scheune weiter oben sind dem Film angepasst.',
          en: 'Five invented barns stood beside the trail into the Flüela valley. After a film they are now the long stores of raw concrete with their flat roofs, gates and ledge, and the timber wall of the snow store before them. The house, the stable and the barn further up follow the film too.'
        }
      },
      {
        id: 'loipe-dischma', shots: ['loipe-dischma-huette'],
        title: { de: 'Die Loipen', en: 'The cross-country trails' },
        text: {
          de: 'Die Loipen sehen jetzt aus wie auf einer gefilmten Abfahrt im Dischma: Schneewälle am Rand, Rillen vom Pistenfahrzeug, runde Kurven und schlanke Pfosten. Auch fünf Häuser und Ställe am Weg sind dem Film nachgebaut, etwa die dunkle Blockhütte gleich neben der Spur.',
          en: 'The trails now look as they do in a film of a run down the Dischma: banks of snow at the edges, the groomer\'s corduroy, round bends and slim posts. Five houses and barns on the way were rebuilt after the film too, such as the dark log cabin right beside the track.'
        }
      },
      {
        id: 'slopestyle', shots: ['slopestyle-rail', 'slopestyle-kicker'], fresh: true,
        title: { de: 'Slopestyle im JatzPark', en: 'Slopestyle in the JatzPark' },
        text: {
          de: 'Im JatzPark stehen den ganzen Winter Rails, Boxen und drei Kicker. In der Mission zählt der bessere von zwei Läufen: auf dem Rail das Gleichgewicht halten, über den Kickern drehen und jeden Trick nur einmal zeigen. Mit einem Brett oder Ski fährt man den Park auch einfach so, und Tricks gehen jetzt auf jeder Piste.',
          en: 'Rails, boxes and three kickers stand in the JatzPark all winter. In the mission the better of two runs counts: keep your balance on the rail, spin over the kickers and show every trick only once. With a board or skis the park can be ridden just like that too, and tricks now work on every piste.'
        }
      },
      {
        id: 'big-air-bolgen', shots: [], fresh: true,
        title: { de: 'Big Air am Bolgen', en: 'Big air at the Bolgen' },
        text: {
          de: 'Der grosse Kicker steht nicht mehr oben im JatzPark, sondern am Hang über der Bolgen Plaza, mit Blick auf die ganze Stadt. Drei Sprünge zählen, die Jury sitzt daneben auf dem Gerüst.',
          en: 'The big kicker no longer stands up in the JatzPark but on the slope above the Bolgen Plaza, with the whole town below. Three jumps count, and the judges sit beside it on their scaffold.'
        }
      },
      {
        id: 'schatzalp-station', shots: [],
        title: { de: 'Die Bergstation der Schatzalpbahn', en: 'The top station of the Schatzalpbahn' },
        text: {
          de: 'Oben an der Schatzalpbahn stand ein beliebiger weisser Block. Jetzt fährt die Bahn durch den Rundbogen in die Station, davor sind Kiosk und Panorama-Restaurant aus Holz, und der weisse gedeckte Gang führt zum Hotel.',
          en: 'An ordinary white block stood at the top of the Schatzalpbahn. Now the car runs through the round arch into the station, the kiosk and the Panorama restaurant in timber stand before it, and the white covered way leads to the hotel.'
        }
      },
      {
        id: 'schatzalp-solarien', shots: ['schatzalp-solarien-ost'],
        title: { de: 'Die Pavillons der Schatzalp', en: 'The pavilions of the Schatzalp' },
        text: {
          de: 'Neben dem Hotel schwebten vier Pyramiden in der Luft. Es waren die Dächer der beiden Solarien. Jetzt stehen die Häuser darunter: weisse Bretter, rot gerahmte Fenster und rote Turmdächer.',
          en: 'Four pyramids floated in the air beside the hotel. They were the roofs of the two solaria. Now the houses stand beneath them: white boards, windows framed in red and red roofs on the towers.'
        }
      },
      {
        id: 'snow-blower-rolba', shots: ['snow-blower-rolba-front'],
        title: { de: 'Die Schneeschleuder der Gemeinde', en: 'The municipality’s snow blower' },
        text: {
          de: 'Die Schneeschleuder ist nach Fotos des Werkbetriebs Davos neu gebaut: rote Kabine, Schneeketten, die Trommel mit ihren Scheiben und der hohe Kamin aus Stahl.',
          en: 'The snow blower is rebuilt after photographs of the Davos works department’s machine: red cab, snow chains, the drum with its discs and the tall steel chute.'
        }
      },
      {
        id: 'road-widths', shots: ['road-widths-track'],
        title: { de: 'Strassen und Waldwege so breit wie in Wirklichkeit', en: 'Roads and forest tracks as wide as they really are' },
        text: {
          de: 'Bei fast 700 Strassen und Wegen stimmt jetzt die Breite, draussen im Tal und in der Stadt. Sie richtet sich nach den Klassen von swisstopo, in den Quartieren zusätzlich nach dem Luftbild. Viele Quartier- und Alpstrassen waren mit sechs Metern viel zu breit, einige Waldstrassen zu schmal.',
          en: 'The width is now right on almost 700 roads and tracks, out in the valley and in the town. It follows the classes of swisstopo, and in the residential quarters the aerial photo too. Many side streets and alpine roads were far too wide at six metres, some forest roads too narrow.'
        }
      },
      {
        id: 'house-heights', shots: ['house-heights-station'],
        title: { de: 'Die Häuser sind nicht mehr zu hoch', en: 'The houses are no longer too tall' },
        text: {
          de: 'Fast alle Häuser in Davos standen rund drei Meter zu hoch, ein ganzes Stockwerk. Jetzt sind ihre Dächer so hoch, wie swisstopo sie aus der Luft gemessen hat, auch bei den Bahnhöfen Dorf und Platz. Man sieht wieder die Kirchtürme und die Berge darüber.',
          en: 'Almost every house in Davos stood about three metres too tall, a whole storey. Their roofs are now as high as swisstopo measured them from the air, at the stations of Dorf and Platz too. The church towers and the mountains show above them again.'
        }
      },
      {
        id: 'kongress-hotel', shots: [],
        title: { de: 'Das Kongress Hotel', en: 'The Kongress Hotel' },
        text: {
          de: 'Das Kongress Hotel ist nach Fotos neu gebaut: mit Balkonen, dem Holz unter dem Dach, dem flachen Vorbau und dem blauen Zeichen an der Wand.',
          en: 'The Kongress Hotel is rebuilt after photographs: with its balconies, the timber under the roof, the low front building and the blue sign on the wall.'
        }
      },
      {
        id: 'berufsfachschule', shots: [],
        title: { de: 'Die Berufsfachschule neben dem Grischa', en: 'The vocational school beside the Grischa' },
        text: {
          de: 'Neben dem Hotel Grischa stand ein beliebiger weisser Block. Jetzt ist es die Berufsfachschule: Beton, dunkelgrünes Glas, Holz und der gefaltete Turm an der Strasse.',
          en: 'An ordinary white block stood beside the Hotel Grischa. Now it is the vocational school: concrete, dark green glass, timber and the folded tower on the street.'
        }
      },
      {
        id: 'davoserhof', shots: [],
        title: { de: 'Der Davoserhof am Berglistutz', en: 'The Davoserhof on the Berglistutz' },
        text: {
          de: 'Der Davoserhof hat seine gelbe Fassade mit den weissen Bändern, den Vorbau des Restaurants und die Schrift auf dem Dach bekommen. Daneben steht neu das Davoser Hüsli.',
          en: 'The Davoserhof has its yellow front with the white bands, the restaurant built out before it and the lettering on the roof. The Davoser Hüsli now stands beside it.'
        }
      },
      {
        id: 'hoehenklinik', shots: [],
        title: { de: 'Die Höhenklinik', en: 'The Höhenklinik' },
        text: {
          de: 'Die ehemalige Höhenklinik war ein flacher Klotz. Jetzt steht der lange, geknickte Bau mit seinen Liegebalkonen am Hang.',
          en: 'The former Höhenklinik was a low lump. Now the long, bent building stands on the slope with its balconies for the rest cure.'
        }
      },
      {
        id: 'valbella', shots: [],
        title: { de: 'Die Valbella', en: 'The Valbella' },
        text: {
          de: 'Das alte Sanatorium Valbella hat seine Balkonreihen nach Süden und den Treppenturm mit den roten Feldern.',
          en: 'The old Valbella sanatorium has its rows of balconies to the south and the stair tower with the red panels.'
        }
      },
      {
        id: 'gkb-davos', shots: [],
        title: { de: 'Der neue Sitz der Kantonalbank', en: 'The new seat of the cantonal bank' },
        text: {
          de: 'Am Platz stand noch das alte Hochhaus der Graubündner Kantonalbank. Jetzt steht dort der Neubau von 2021.',
          en: 'The old tower of the Graubündner Kantonalbank still stood in Platz. Now the new building of 2021 is there.'
        }
      },
      {
        id: 'studio-dischma', shots: [],
        title: { de: 'Das rote Atelier im Dischma', en: 'The red studio in the Dischma' },
        text: {
          de: 'Das Atelier von Ruth Senn an der Dischmastrasse ist jetzt aus roten Brettern, wie in Wirklichkeit.',
          en: 'Ruth Senn\'s studio on the Dischmastrasse is of red boards now, as it really is.'
        }
      },
      {
        id: 'chueggelibahn-trail', shots: [],
        title: { de: 'Die Chüggelibahn', en: 'The Chüggelibahn' },
        text: {
          de: 'Der Flowtrail von der Ischalp hinunter zum Bolgen steht jetzt den ganzen Sommer da, nicht nur im Rennen: mit Steilwänden, Wellen und Sprüngen. Roll mit dem Velo hinein und fahr ihn, wann du willst.',
          en: 'The flow trail from the Ischalp down to Bolgen is there all summer now, not just in the race: with its banked walls, rollers and jumps. Roll onto it on a bike and ride it whenever you like.'
        }
      },
      {
        id: 'eichhoernchen', shots: ['eichhoernchen-winter'],
        title: { de: 'Die Eichhörnchen vom Davosersee', en: 'The squirrels by the Davosersee' },
        text: {
          de: 'Die sechs vom Eichhörnliplatz sind jetzt richtige europäische Eichhörnchen: schmal, mit weissem Bauch und buschigem Schwanz, von fuchsrot bis fast schwarz. Im Winter tragen sie lange Ohrpinsel. Sie rennen in Sprüngen und klettern kopfüber den Stamm hinunter.',
          en: 'The six of the Eichhörnliplatz are proper European red squirrels now: slight, with a white belly and a bushy tail, from fox red to nearly black. In winter they have long ear tufts. They run in bounds and climb down the trunk head first.'
        }
      },
      {
        id: 'rinerhorn-run', shots: [],
        title: { de: 'Der Schlittelweg am Rinerhorn', en: 'The sled run at the Rinerhorn' },
        text: {
          de: 'Das Hornschlittenrennen hat eine richtige Bahn bekommen: Schneewände in jeder Kurve, Wellen und Sprünge, dazu Stangen und Leute am Rand. Einem Masten der Rinerhornbahn weicht sie jetzt aus. Sie steht den ganzen Winter da: Oben wartet ein Schlitten, mit dem du auch ohne Rennen hinunterfährst.',
          en: 'The horn sledge race has a proper run now: snow walls in every bend, waves and jumps, stakes and people beside it. It also swings out round a pylon of the Rinerhornbahn. It is there all winter: a sledge waits at the top, to ride down without a race too.'
        }
      },
      {
        id: 'schatzalpbahn-top', shots: [],
        title: { de: 'Schatzalpbahn: die Einfahrt in die Bergstation', en: 'Schatzalpbahn: into the top station' },
        text: {
          de: 'Vor der Bergstation lagen bis zu drei Meter Schnee und Boden über dem Gleis. Jetzt fährt die Bahn in einem Einschnitt mit Betonmauern ein, unter dem Steg hindurch.',
          en: 'Up to three metres of snow and ground lay over the track before the top station. Now the cars run in through a cutting with concrete walls, under the footbridge.'
        }
      },
      {
        id: 'jakobshornbahn-valley', shots: [],
        title: { de: 'Jakobshornbahn: die Ausfahrt aus der Talstation', en: 'Jakobshornbahn: out of the valley station' },
        text: {
          de: 'Drei Fahnen standen mitten in der Fahrspur, und die Kabinen streiften den roten Rahmen. Die Fahnen stehen jetzt neben dem Eingang, und die Öffnung passt.',
          en: 'Three flags stood right in the lane, and the cabins brushed the red frame. The flags are beside the entrance now, and the mouth fits.'
        }
      },
      {
        id: 'chueggelibahn', shots: ['chueggelibahn-jump'],
        title: { de: 'Die Chüggelibahn am Jakobshorn', en: 'The Chüggelibahn on the Jakobshorn' },
        text: {
          de: 'Im Bikerennen ist aus dem flachen Weg ein Flowtrail geworden: 47 Steilwandkurven, 87 Wellen und 17 Sprünge auf Holzrampen, von der Ischalp bis zur Bolgen Plaza.',
          en: 'In the bike race the flat path has become a flow trail: 47 banked bends, 87 waves and 17 jumps off wooden lips, from the Ischalp down to Bolgen Plaza.'
        }
      },
      {
        id: 'casino-davos', shots: ['casino-davos-night'],
        title: { de: 'Das Casino am Arkadenplatz', en: 'The casino on the Arkadenplatz' },
        text: {
          de: 'Das Casino Davos steht jetzt dort, wo es seit Dezember 2025 ist: im Nordflügel am Arkadenplatz, mit schwarzer Front, Glastür und Licht unter den Arkaden. Drinnen gibt es Roulette, Black Jack und Automaten, gespielt wird mit dem Geld aus dem Spiel. Vom Hotel Europe ist der alte Schriftzug verschwunden.',
          en: 'The Casino Davos now stands where it has been since December 2025: in the north wing on the Arkadenplatz, with its black front, the glass door and light under the arcade. Inside there are roulette, blackjack and slot machines, played with the money from the game. The old lettering is gone from the Hotel Europe.'
        }
      },
      {
        id: 'wef-helis', shots: ['wef-helis-army'],
        title: { de: 'Die Helikopter am WEF', en: 'The helicopters at the WEF' },
        text: {
          de: 'Durch die Scheiben sieht man jetzt ins Cockpit. Dazu kommen Türen mit Griffen, Rotorköpfe mit hängenden Blättern, Antennen, Scheibenwischer und Kennzeichen. Auf dem Feld liegen Bremsklötze und rote Schutzhüllen, und ein Tankwagen steht bereit.',
          en: 'One can now look through the panes into the cockpit. There are doors with handles, rotor heads with blades that hang, aerials, wipers and registrations. On the field lie chocks and red covers, and a fuel lorry stands ready.'
        }
      },
      {
        id: 'hofstrasse-underpass', shots: ['hofstrasse-underpass-inside'],
        title: { de: 'Hofstrasse: die Unterführung unter der Bahn', en: 'Hofstrasse: the underpass beneath the railway' },
        text: {
          de: 'In der Fahrbahn stand ein Pfeiler, und quer durch den Tunnel hing ein Geländer. Jetzt ist die Strasse frei: Mauern, die der Kurve folgen, Betonbalken unter den Gleisen, Lampen und ein Geländer oben am Bahnhofplatz.',
          en: 'A pier stood in the carriageway and a railing hung across the tunnel. Now the street is clear: walls that follow the bend, concrete beams under the tracks, lamps, and a railing up on the station yard.'
        }
      },
      {
        id: 'dischma-nr2', shots: ['dischma-nr2-winter'],
        title: { de: 'Dischmastrasse: das schwarze Haus Nummer 2', en: 'Dischmastrasse: the black house, number 2' },
        text: {
          de: 'Nach Fotos vom Dezember 2026 neu gebaut: schwarze Rundschindeln über dem verputzten Erdgeschoss, das braune Garagentor, die Holztreppe zur Haustür, Lattenzaun und Trockenmauer. Vorher stand hier ein weisser Block, gut zwei Meter zu hoch.',
          en: 'Rebuilt after photographs of December 2026: black round-cut shingles over the rendered ground floor, the brown garage door, the wooden stair to the front door, picket fence and dry stone wall. A white block stood here before, a good two metres too tall.'
        }
      },
      {
        id: 'dischma-chalet',
        title: { de: 'Das alte Chalet am Bahnübergang', en: 'The old chalet by the level crossing' },
        text: {
          de: 'Braune Balken mit geschnitzter Inschrift, die verglaste Laube unter ihrem eigenen Giebel, die Aussentreppe und die geschmiedeten Fenstergitter, nach Fotos vom Dezember 2026.',
          en: 'Brown logs with a carved inscription, the glazed porch under its own gable, the outside stair and the wrought window grilles, after photographs of December 2026.'
        }
      },
      {
        id: 'walserhuus', shots: ['walserhuus-north'],
        title: { de: 'Walserhuus Sertig', en: 'Walserhuus Sertig' },
        text: {
          de: 'Das Hotel zuhinterst im Tal sieht jetzt aus wie auf den Fotos: eine weisse und eine Hälfte aus Holz, der Eingang mit dem Bogen, Terrassen und Balkone gegen Süden.',
          en: 'The hotel at the head of the valley now looks as it does in photographs: one white half and one of logs, the arched entrance, terraces and balconies to the south.'
        }
      },
      {
        id: 'sertig-doerfli', shots: ['sertig-church', 'sertig-bergfuehrer'],
        title: { de: 'Sertig Dörfli', en: 'Sertig Dörfli' },
        text: {
          de: 'Das Kirchlein hat seinen viereckigen Turm mit dem geschweiften Spitzhelm bekommen, der Bergführer seinen verglasten Speisesaal. Die Häuser haben Farben nach Fotos und sind zwei bis drei Meter niedriger, wie vermessen.',
          en: 'The little church has its square tower with the flared spire, the Bergführer its glazed dining room. The houses have their colours from photographs and stand two to three metres lower, as surveyed.'
        }
      }
    ]
  },
  {
    date: '2026-12-25',
    models: [
      {
        id: 'rope-carriages', shots: ['rope-carriages-jakobshorn'],
        title: { de: 'Seilbahnen: Das Laufwerk folgt dem Seil', en: 'Cable cars: the carriage follows the rope' },
        text: {
          de: 'Die Rollen über der Kabine lagen bisher immer waagrecht, auch wo das Seil steil steigt. Jetzt neigt sich das Laufwerk mit dem Seil, und die Kabine hängt weiter senkrecht darunter. Dasselbe gilt für die Klemmen der Gondeln und Sessel. Ausserdem stehen keine Bäume mehr in den Schneisen der Bahnen.',
          en: 'The wheels above the cabin used to lie level even where the rope climbs steeply. Now the carriage tilts with the rope while the cabin still hangs plumb below it, and so do the grips of the gondolas and chairs. There are no trees left in the lifts\' lanes either.'
        }
      },
      {
        id: 'flags-wave',
        title: { de: 'Fahnen wehen im Wind', en: 'Flags wave in the wind' },
        text: {
          de: 'Die Fahnen auf den Häusern, an den Anlässen und in den Missionen waren meist steife Tafeln. Jetzt wehen sie: an ruhigen Tagen leicht, im Gewitter kräftig.',
          en: 'The flags on the houses, at the events and in the missions were mostly stiff boards. Now they wave: a little on calm days, hard in a thunderstorm.'
        }
      },
      {
        id: 'heli-avalanche', shots: ['heli-avalanche-cloud'],
        title: { de: 'Lawinensprengen mit dem Heli: eine richtige Schneebrettlawine', en: 'Avalanche blasting by helicopter: a proper slab avalanche' },
        text: {
          de: 'Nach der Sprengung reisst das Schneebrett jetzt sichtbar an. Schollen rutschen ab, die Staubwolke folgt der Sturzbahn, und Anriss, Gleitfläche und Ablagerung bleiben liegen. Die Kamera schaut dabei auf den Hang. Den Flug vom Jakobshorn hinüber zur Parsenn zeigt ein Zeitraffer.',
          en: 'After the blast the slab now visibly breaks away. Blocks slide off, the powder cloud follows the path, and the crown, the bed and the debris remain. The camera watches the slope meanwhile. The flight from the Jakobshorn across to the Parsenn goes by in a time lapse.'
        }
      },
      {
        id: 'ladder-fire',
        title: { de: 'Drehleiter: mehr Feuer am Haus', en: 'Turntable ladder: more fire at the house' },
        text: {
          de: 'Bisher rauchte es beim Einsatz mit der Drehleiter nur. Jetzt schlagen Flammen aus Fenstern und Balkonen, und je länger der Einsatz dauert, desto mehr werden es.',
          en: 'The turntable ladder\'s call used to have nothing but smoke. Now flames come out of windows and balconies, and there are more of them the longer it takes.'
        }
      },
      {
        id: 'ski-helmet',
        title: { de: 'Skifahren mit Helm und Skibrille', en: 'Skiing with a helmet and goggles' },
        text: {
          de: 'Wer sich im Skigebiet Ski oder ein Snowboard nimmt, trägt jetzt Helm und Skibrille. Auch das Fahren ist neu: Die Kamera folgt weicher, im Schnee bleibt eine Spur, und im Tiefschnee gleiten die Ski wie auf der Skitour aufs Pischahorn.',
          en: 'Whoever takes skis or a snowboard in the ski area now wears a helmet and goggles. The skiing is new as well: the camera follows more softly, a track stays in the snow, and in deep snow the skis glide as they do on the tour to the Pischahorn.'
        }
      },
      {
        id: 'pischa-top-hall',
        title: { de: 'Pischabahn: Einfahrt in die Bergstation', en: 'Pischabahn: rolling into the top station' },
        text: {
          de: 'Die Kabine fuhr bisher durch die geschlossene Vorderwand der Halle, und auf dem Perron lag Schnee. Jetzt sind die beiden Fahrspuren offen, wie es das ansteigende Seil verlangt. In der Skitour aufs Pischahorn bremst die Kabine gleichmässig ab, und du siehst sie von aussen einfahren.',
          en: 'The cabin used to pass through the closed front wall of the hall, and snow lay on the platform. Now both lanes are open, as the climbing rope needs them. On the ski tour to the Pischahorn the cabin slows down evenly, and you see it roll in from outside.'
        }
      },
      {
        id: 'tour-coaches', shots: ['tour-coaches-street'],
        title: { de: 'Tour de Suisse: Teambusse und Mannschaftsfahrzeuge', en: 'Tour de Suisse: team coaches and support vehicles' },
        text: {
          de: 'Hinter dem Ziel hat jetzt jedes der vier Teams seine eigene Gasse: ein Reisebus in den Teamfarben mit Markise, Rollentrainern und Verpflegungstisch, gegenüber der offene Werkstattwagen mit Velos auf den Montageständern, dazu das Teamauto mit Velos auf dem Dach und ein Kleinbus. In der Mission lässt sich der Fahrer jetzt wirklich nach links und rechts lenken.',
          en: 'Behind the finish each of the four teams now has a lane of its own: a coach in the team\'s colours with its awning, rollers and food table, opposite it the open workshop lorry with bikes on their stands, and with them the team car with bikes on its roof and a minibus. In the mission the rider can now really be steered left and right.'
        }
      },
      {
        id: 'camper-roof-t3', shots: ['camper-roof-pv5'],
        title: { de: 'VW T3 und Kia PV5 mit Schlafdach', en: 'VW T3 and Kia PV5 with a pop-up roof' },
        text: {
          de: 'Bei den Campern geht das Dach jetzt auf, und du kannst darin schlafen: anhalten, T drücken, und die Nacht zieht im Zeitraffer vorbei. Auf den Campingplätzen am Davosersee, in Glaris, in Frauenkirch und beim Sunstar ist das erlaubt. Überall sonst kostet es eine Busse, wenn nachts gerade eine Streife vorbeifährt und dich sieht.',
          en: 'The roof of the camper vans now goes up, and you can sleep under it: stop, press T, and the night passes as a time-lapse. On the campsites by Lake Davos, in Glaris, in Frauenkirch and at the Sunstar this is allowed. Anywhere else it costs a fine if a patrol happens to drive past at night and sees you.'
        }
      },
      {
        id: 'cockpit-navi', shots: ['cockpit-navi-suv'],
        title: { de: 'Cockpit: Navi mit der echten Karte, Radio mit dem Sender', en: 'Cockpit: the real map on the navigation, the station on the radio' },
        text: {
          de: 'In der Sicht vom Fahrersitz zeigt das Navi jetzt die Karte rund um dein Fahrzeug, die Strasse, auf der du bist, und den Weg zum Ziel der Mission. Im Radio steht der Sender. Ein Klick aufs Radio schaltet weiter, ein Klick auf die Karte öffnet die grosse. Der VW T3 und die Lastwagen haben dafür ein kleines Navi an der Scheibe.',
          en: 'From the driver\'s seat the navigation now shows the map round your vehicle, the street you are on and the way to the mission\'s goal. The radio shows its station. A click on the radio goes on to the next one, a click on the map opens the big one. The VW T3 and the lorries have a small navigation at the windscreen for it.'
        }
      },
      {
        id: 'craft-beer-stand', shots: ['craft-beer-stand-winter'], fresh: 'news',
        title: { de: 'Davoser Craft Beer an allen Anlässen', en: 'Davoser Craft Beer at every event' },
        text: {
          de: 'Von der Tour de Suisse bis zum Saisonschluss steht jetzt der Stand von Davoser Craft Beer: dunkelblaues Dach mit dem gelben Logo, Zapfanlage, Bierfässer, Harassen und Eichenfässer zum Anstehen. Auf der Tafel stehen die Biere der Brauerei: Blonde, Mountain Pale Ale, IPA und Sunset Amber, im Sommer dazu das Bündner Arvenbier, im Winter das Bündner Winterbier.',
          en: 'From the Tour de Suisse to the season\'s end there is now the stand of Davoser Craft Beer: a navy canopy with the yellow logo, taps, kegs, crates and oak barrels to stand at. The board lists the brewery\'s beers: Blonde, Mountain Pale Ale, IPA and Sunset Amber, with the Bündner Arvenbier in summer and the Bündner Winterbier in winter.'
        }
      },
      {
        id: 'davoser-jahr', fresh: 'news',
        title: { de: 'Neu: Das Davoser Jahr', en: 'New: The Davos year' },
        text: {
          de: 'Die Stadt wechselt jetzt durch das ganze Jahr: 16 Spieltage, acht im Sommer und acht im Winter, mit sieben Anlässen. Auf die Tour de Suisse folgen die X-Trails, das Sertig-Schwinget, der 1. August, der Spengler Cup, das WEF und der Saisonschluss am Bolgen. An ihren Tagen stehen Zelte, Bühnen und Tribünen, Strassen sind gesperrt, der Verkehr fährt anders, und manche Missionen gibt es nur dann. Mit «Zum nächsten Anlass» beim Vorspulen bist du sofort dort.',
          en: 'The town now changes all through the year: 16 game days, eight of summer and eight of winter, with seven events. The Tour de Suisse is followed by the X-Trails, the Sertig Schwinget, 1 August, the Spengler Cup, the WEF and the season\'s end at the Bolgen. On their days there are tents, stages and stands, streets are closed, the traffic runs differently, and some missions exist only then. "To the next event" in the fast-forward menu takes you straight there.'
        }
      },
      {
        id: 'wef-checkpoints', shots: ['wef-checkpoint-dorf'], fresh: 'news',
        title: { de: 'WEF: zwei Checkpoints und eine wache Polizei', en: 'WEF: two checkpoints and police on the alert' },
        text: {
          de: 'In Davos Dorf und an der Scalettastrasse stehen Checkpoints nach Pressebildern: Schranke, Anzeigetafel, Kontrollposten, Polizei und Armee. Die Eskorte fährst du im richtigen Streifenwagen durch beide hindurch zum Kongresszentrum. Wer die Sperre durchbricht, wird abgedrängt und erst gestellt, wenn das Auto steht. Das ganze Jahr gilt: Sieht eine Streife, dass du jemanden gefährdest, fährt sie dir nach.',
          en: 'In Davos Dorf and at the Scalettastrasse stand checkpoints built after press pictures: a boom, a message board, control posts, police and army. You drive the escort in a real patrol car through both of them to the Congress Centre. Whoever breaks through is pushed aside, and only caught once the car stands still. All year round: if a patrol sees you endanger somebody, it comes after you.'
        }
      },
      {
        id: 'silberberg-abenteuer',
        shots: ['silberberg-ader', 'silberberg-wasserrad'],
        title: { de: 'Silberberg: das Bergwerk als Abenteuer', en: 'Silberberg: the mine as an adventure' },
        text: {
          de: 'Statt der engen Stollen nach Vermessung gibt es ein geräumiges Bergwerk mit Kammern, Wasserrad, See und Steg. Beim Erz füllst du Pulver ein, zündest die Lunte, sammelst unter fallenden Steinen und fährst mit dem Wagen hinaus. Bei der Führung bricht der Steg: Folge im Dunkeln Jöris Klopfen, befreie ihn und lauf vor dem Wasser davon.',
          en: 'Instead of the narrow surveyed galleries there is a roomy mine with chambers, a water wheel, a lake and a footbridge. For the ore you fill in the powder, light the fuse, gather under falling stones and ride the cart out. On the tour the bridge breaks: follow Jöri\'s knocking in the dark, free him and run from the water.'
        }
      },
      {
        id: 'anlass-leute',
        title: { de: 'Die Leute an den Anlässen leben', en: 'The people at the events come alive' },
        text: {
          de: 'Am WEF, im Festzelt, am 1. August und an allen anderen Anlässen haben die Leute jetzt Gesichter. Sie reden miteinander, trinken, schauen sich nach dir um, machen Platz und springen weg, wenn ein Auto kommt. Danach gehen sie an ihren Platz zurück.',
          en: 'At the WEF, in the marquee, on 1 August and at every other event the people now have faces. They talk to each other, drink, look round at you, step aside and leap out of the way of a car. Then they walk back to their place.'
        }
      },
      {
        id: 'sertig-schwinget',
        shots: ['schwinget-handschlag', 'schwinget-sieger'],
        fresh: 'news',
        title: { de: 'Neu: Das Sertig-Schwinget', en: 'New: The Sertig Schwinget' },
        text: {
          de: 'Am fünften Tag wird im Sertig geschwungen: vier Sägemehlringe, Tribüne und Bänke, Festzelt, Gabentempel, Alphörner, Fahnenschwinger und ein Muni. Auf den Tüchern hängen NETNODE, Kraftwerk AI und schlussgang.ch. Neue Mission: Griff fassen, den Gegner lesen, im richtigen Moment ziehen, sechs Gänge bis zum Schlussgang. Wer gewinnt, wird auf den Schultern getragen.',
          en: 'On the fifth day there is Swiss wrestling in the Sertig: four rings of sawdust, a stand and benches, a marquee, the table of prizes, alphorns, flag throwers and a bull. NETNODE, Kraftwerk AI and schlussgang.ch hang on the banners. New mission: take the grip, read your opponent, swing at the right moment, six bouts up to the final. The winner is carried on the shoulders.'
        }
      },
      {
        id: 'erster-august',
        shots: ['drohnenshow', 'erster-august-abend'],
        fresh: 'news',
        title: { de: 'Neu: 1. August am Seehofseeli mit Drohnenshow', en: 'New: 1 August by the Seehofseeli, with a drone show' },
        text: {
          de: 'Am sechsten Tag feiert Davos: Festplatz auf dem Wasser, Bühne, Musikgesellschaft, Stände auf der Promenade, Lampions und Höhenfeuer. Ab 22:15 Uhr steigen 300 Drohnen auf und zeichnen Schweizerkreuz, Steinbock, Tinzenhorn, NETNODE und das K von Kraftwerk AI in den Nachthimmel. Neue Mission: Leite die Show im Takt der Musik, halte den Wind aus und wechsle die Akkus rechtzeitig.',
          en: 'On the sixth day Davos celebrates: a festival deck on the water, a stage, the brass band, stalls on the Promenade, paper lanterns and fires on the heights. From 22:15 on, 300 drones rise and draw the Swiss cross, an ibex, the Tinzenhorn, NETNODE and the K of Kraftwerk AI into the night sky. New mission: run the show to the beat of the music, hold it against the wind and change the batteries in time.'
        }
      },
      {
        id: 'tour-de-suisse',
        shots: ['tour-ziel', 'tour-fans'],
        fresh: 'news',
        title: { de: 'Neu: Die Tour de Suisse kommt nach Davos', en: 'New: The Tour de Suisse comes to Davos' },
        text: {
          de: 'Am zweiten Tag des Jahres endet die Etappe auf der Talstrasse: Zielportal mit Uhr, Videowand, Banden voller Leute, Podium, Teambusse und die Werbekarawane. An der Flüelastrasse stehen die Fans. Neue Mission: im gelben Trikot als Ausreisser vom Flüela herunter, Windschatten nutzen, die Kraft einteilen und im Sprint vor dem Feld im Ziel sein.',
          en: 'On the second day of the year the stage ends on the Talstrasse: the finish gantry with its clock, a video wall, barriers full of people, the podium, the team buses and the publicity caravan. The fans stand along the Flüela road. New mission: in the yellow jersey, in the breakaway down from the Flüela, sit in the slipstream, spare your strength and win the sprint before the bunch is back.'
        }
      },
      {
        id: 'x-trails',
        shots: ['x-trails-platz', 'x-trails-podium'],
        fresh: 'news',
        title: { de: 'Neu: Die Davos X-Trails', en: 'New: The Davos X-Trails' },
        text: {
          de: 'Am vierten Tag laufen 420 Leute vom Stadion hinauf nach Clavadel und zurück. Start und Ziel stehen beim Sportzentrum, dazu Bühne, Festgelände, Hüpfburgen und unterwegs ein Verpflegungsposten. Die Talstrasse ist gesperrt, der Verkehr nimmt die Promenade.',
          en: 'On the fourth day 420 people run from the stadium up to Clavadel and back. Start and finish stand at the sports centre, with a stage, a festival ground, bouncy castles and an aid station on the way. The Talstrasse is closed, the traffic takes the Promenade.'
        }
      },
      {
        id: 'saisonschluss', shots: ['saisonschluss-anlauf'], fresh: 'news',
        title: { de: 'Saisonschluss am Bolgen', en: 'The season\'s end at the Bolgen' },
        text: {
          de: 'Am letzten Tag des Winters steht am Fuss des Bolgen ein Becken voll Eiswasser: Anlauf aus Schnee, blaue Blache, Liegestühle, Iglu-Bar und Musik, nach Bildern des Contests auf Parsenn. Neue Mission: der Waterslide-Contest, sechs Leute, jede Runde weniger Anlauf, mit Gerät und Kostüm nach Wahl.',
          en: 'On winter\'s last day a basin of ice water stands at the foot of the Bolgen: a run-in of snow, the blue tarpaulin, deckchairs, igloo bar and music, after pictures of the contest on the Parsenn. New mission: the waterslide contest, six riders, less run-in every round, device and costume of your choice.'
        }
      }
    ]
  },
  {
    date: '2026-12-24',
    models: [
      {
        id: 'netnode-haus', shots: ['netnode-haus-nacht'], fresh: 'news',
        title: { de: 'NETNODE am WEF', en: 'NETNODE at the WEF' },
        text: {
          de: 'Am Hang neben dem Hilton, gegenüber vom Kongresszentrum, steht für die Dauer des WEF das Haus von NETNODE. Auf dem Dach leuchtet das Logo aus massiven Buchstaben, fast 24 m breit.',
          en: 'On the slope beside the Hilton, across from the Congress Centre, the house of NETNODE stands for the length of the WEF. On its roof the logo shines in solid letters, almost 24 m wide.'
        }
      },
      {
        id: 'kraftwerk-anbau', shots: ['kraftwerk-anbau-nacht'], fresh: 'news',
        title: { de: 'Kraftwerk AI am Kirchner Museum', en: 'Kraftwerk AI at the Kirchner Museum' },
        text: {
          de: 'Das Kirchner Museum hat vier Kuben, am WEF kommt ein fünfter dazu: der Anbau von Kraftwerk AI. Auf jeder Seite leuchtet das K aus 256 Punkten. Es denkt, arbeitet und hakt ab, wie auf der Website. Der Fussweg zum Kurpark führt darunter durch.',
          en: 'The Kirchner Museum has four cubes, and for the WEF it gets a fifth: the annexe of Kraftwerk AI. On every side shines the K in 256 dots. It thinks, works and ticks things off, as on the website. The footpath to the Kurpark goes through underneath.'
        }
      },
      {
        id: 'wef', shots: ['wef-kihuesli', 'wef-misanthropic', 'wef-heliport'], fresh: 'news',
        title: { de: 'Das WEF baut die Promenade um', en: 'The WEF rebuilds the Promenade' },
        text: {
          de: 'Zwei Tage lang tragen die Läden der Promenade fremde Namen, dazu kommen Pavillons, Schleusen, Gitter und das Loft 23. Vorlage waren Bilder vom Januar 2026, die Firmen sind Parodien, ausser NETNODE und Kraftwerk AI. Strassen sind gesperrt, drei Buslinien fahren anders; wer durch eine Schranke fährt, hat die Polizei hinter sich. Neue Mission: Einweiser auf dem Heliport am See.',
          en: 'For two days the Promenade\'s shops carry other names, with pavilions, checkpoints, fences and the Loft 23. Pictures from January 2026 were the model, the companies are parodies, except NETNODE and Kraftwerk AI. Streets are closed and three bus lines run differently; whoever drives through a gate has the police behind them. New mission: marshaller on the heliport by the lake.'
        }
      },
      {
        id: 'spengler-cup', shots: ['spengler-dorf', 'spengler-loft'], fresh: 'news',
        title: { de: 'Der Spengler Cup steht in der Stadt', en: 'The Spengler Cup stands in the town' },
        text: {
          de: 'An den Spieltagen des Cups steht neben der Eishalle das grosse Festzelt, davor das Dorf mit Ständen, Fahnen und Medien, im Kurpark das Loft 23. Alles ist nach Aufnahmen vom Dezember 2025 gebaut. Ein Shuttlebus fährt ab Seeparkplatz. Neue Mission: eine Schicht im Zelt, mit vollem Tablett durchs Gedränge.',
          en: 'On the days of the cup the big tent stands beside the arena, before it the village of stalls, flags and media, and the Loft 23 in the Kurpark. All of it is built after pictures from December 2025. A shuttle bus runs from the car park by the lake. New mission: a shift in the tent, a full tray through the crowd.'
        }
      },
      {
        id: 'biogas', shots: ['biogas-hof'],
        title: { de: 'Biogasanlage bei der Duchli Ranch', en: 'The biogas plant at the Duchli Ranch' },
        text: {
          de: 'Nach einem Foto vom Dezember 2026 neu gebaut: der Gärbehälter in braunem Blech unter seiner schwarzen Gashaube, das runde Betonbecken im Hang, die flache Halle mit dem Stahlkamin. Vorher stand dort ein Turm mit Fenstern. Bauernhaus und Hangscheune dahinter haben ihre echte Höhe und Farbe, und der Duchliweg ist asphaltiert.',
          en: 'Rebuilt after a photo from December 2026: the digester in brown sheet under its black gas dome, the round concrete tank in the slope, the flat hall with the steel chimney. A tower with windows stood there before. The farmhouse and the barn behind have their real height and colour, and the Duchliweg is asphalt.'
        }
      },
      {
        id: 'buegellift',
        title: { de: 'Bügellifte', en: 'T-bar lifts' },
        text: {
          de: 'Das Gehänge läuft voraus, das Seil zieht schräg am Bügel hinter den beiden. Am Hauptertäli fasst du als Liftwart den Bügel, ziehst ihn herunter und setzt ihn, bevor das Seil sich strafft. Auch an den anderen Bügelliften fahren im Winter jetzt Leute mit.',
          en: 'The hanger runs ahead, the cord pulls at a slant on the bar behind the two. At the Hauptertäli you are the attendant: take the bar, pull it down and set it before the cord tightens. People now ride the other T-bars in winter too.'
        }
      },
      {
        id: 'lawinenwerfer', fresh: 'news',
        title: { de: 'Lawinensprengen mit dem Avalancheur', en: 'Avalanche control with the Avalancheur' },
        text: {
          de: 'Mit dem Gaswerfer schiesst du zehn Pfeile auf sieben Hänge. Der Wind trägt sie ab, und wenn Tourengänger im Hang sind, wartest du.',
          en: 'With the gas launcher you fire ten arrows at seven slopes. The wind carries them off, and while ski tourers are on the slope you hold your fire.'
        }
      },
      {
        id: 'eisschnelllauf',
        title: { de: 'Eisschnelllauf: 1000 Meter im Paar', en: 'Speed skating: 1000 metres in pairs' },
        text: {
          de: 'Du läufst gegen einen Gegner, stösst dich im Rhythmus ab und wechselst auf der Gegengeraden die Bahn. Am Rand stehen Zuschauer.',
          en: 'You race a rival, push off in rhythm and change lanes on the back straight. Spectators stand along the track.'
        }
      },
      {
        id: 'curling',
        title: { de: 'Curling: Mixed Doubles', en: 'Curling: mixed doubles' },
        text: {
          de: 'Aus dem einzelnen Stein ist ein Match geworden, gegen ein Paar, das mitdenkt. Du bestimmst Kraft und Drall und wischst den Stein ins Haus.',
          en: 'The single stone has become a match against a pair that thinks along. You choose weight and turn and sweep the stone into the house.'
        }
      },
      {
        id: 'dischma-nacht',
        title: { de: 'Nachtschicht auf der Dischma-Loipe', en: 'Night shift on the Dischma trail' },
        text: {
          de: 'Du präparierst die Loipe in der Dämmerung. Das Tempo richtet sich nach dem Schnee, an Feldwegen hebst du die Fräse, und späte Langläufer sind noch unterwegs.',
          en: 'You groom the trail at dusk. The snow sets the pace, you lift the tiller at farm tracks, and late skiers are still out.'
        }
      },
      {
        id: 'raclette-theke', fresh: 'news',
        title: { de: 'Raclette bei Käch', en: 'Raclette at Käch' },
        text: {
          de: 'Du stehst jetzt selbst an der Theke: drei halbe Laibe, zwei Plätze unter dem Grill, und alle wollen etwas anderes. Zieh das Messer im richtigen Moment über den Käse und bediene ganze Runden zusammen.',
          en: 'You now stand at the counter yourself: three half wheels, two places under the grill, and everybody wants something else. Draw the knife at the right moment and serve whole parties together.'
        }
      },
      {
        id: 'ex-bar', fresh: 'news',
        title: { de: 'Ex Bar', en: 'Ex Bar' },
        text: {
          de: 'Hinter der Bar statt davor: einschenken, anzünden und den brennenden Shot die lange Theke hinunterschieben, genau in die Hand des Gasts.',
          en: 'Behind the bar instead of in front of it: pour, light and slide the burning shot down the long counter, right into the guest’s hand.'
        }
      },
      {
        id: 'gipfeli-velo', fresh: 'news',
        title: { de: 'Weber-Gipfeli mit dem Velo', en: 'Weber croissants by bike' },
        text: {
          de: 'Zur Zvieri-Zeit fährst du mit dem Velo durch Davos Dorf und wirfst die Säckli in voller Fahrt den Leuten vor den Häusern zu.',
          en: 'At Zvieri time you ride through Davos Dorf by bike and throw the bags at full speed to the people in front of their houses.'
        }
      },
      {
        id: 'bolgenschanze',
        title: { de: 'Après-Ski in der Bolgenschanze', en: 'Après-ski at the Bolgenschanze' },
        text: {
          de: 'Du führst die Hütte an: links, rechts, springen, Takte aus dem Gedächtnis nachtanzen und vor dem Drop alle in die Knie. Je besser du triffst, desto mehr Leute tanzen mit.',
          en: 'You lead the hut: left, right, jump, dance bars back from memory, and everybody down before the drop. The better you hit, the more people dance along.'
        }
      },
      {
        id: 'rutsche', fresh: 'news',
        title: { de: 'Rutsche im eau-là-là', en: 'The slide at the eau-là-là' },
        text: {
          de: 'Die Röhre ist stellenweise durchsichtig, das Wasser läuft mit, und am Ende landest du im Becken der Halle. Wer über die Lichter fährt, wird schneller.',
          en: 'The tube is see-through in places, the water runs along with you, and you land in the pool of the hall. Ride over the lights to go faster.'
        }
      },
      {
        id: 'steinbock',
        title: { de: 'Steinböcke', en: 'Ibex' },
        text: {
          de: 'Die Steinböcke haben jetzt den richtigen Körperbau und Hörner, an deren Knoten du das Alter abzählen kannst. Bei der Jagd am Schiawang sprichst du sie durch das Spektiv an und pirschst dich gegen den Wind heran.',
          en: 'The ibex now have the right build and horns whose knots tell their age. On the hunt at the Schiawang you judge them through the spotting scope and stalk them against the wind.'
        }
      },
      {
        id: 'pilze',
        title: { de: 'Pilze im Dischmawald', en: 'Mushrooms in the Dischma forest' },
        text: {
          de: 'Neun Pilzarten mit Röhren, Leisten, Lamellen, Netz und Ring, zum Umdrehen und Aufschneiden. So lassen sich Steinpilz und Gallenröhrling wirklich unterscheiden. Mehr als zwei Kilo dürfen nicht in den Korb.',
          en: 'Nine kinds of mushrooms with pores, ridges, gills, net and ring, to turn over and cut open. A porcino and a bitter bolete can really be told apart. No more than two kilos may go into the basket.'
        }
      },
      {
        id: 'eichhoernli', fresh: 'news',
        title: { de: 'Die sechs vom Eichhörnliplatz', en: 'The six of the Eichhörnliplatz' },
        text: {
          de: 'Die Eichhörnchen am Davosersee haben ein Fell, Pinselohren und einen buschigen Schwanz. Es gibt rote, braune und schwarze, und jedes ist anders mutig. Halte die Hand ruhig, dann fressen sie dir daraus.',
          en: 'The squirrels by the Davosersee have fur, tufted ears and a bushy tail. There are red, brown and black ones, each with its own courage. Hold your hand still and they eat from it.'
        }
      },
      {
        id: 'biogas-tour', fresh: 'news',
        title: { de: 'Küchenabfälle zur Biogasanlage', en: 'Kitchen waste to the biogas plant' },
        text: {
          de: 'Du holst sechs Fässer ab, greifst vom Rost, was nicht verrottet, und fährst sie so, dass keines kippt. An der neuen Anlage fütterst du den Gärbehälter gleichmässig.',
          en: 'You collect six barrels, pick what does not rot off the grate and drive so that none tips over. At the new plant you feed the digester evenly.'
        }
      },
      {
        id: 'see-winter', shots: ['see-winter-ufer'],
        title: { de: 'Davosersee im Winter', en: 'Lake Davos in winter' },
        text: {
          de: 'Der See speist im Winter das Kraftwerk, darum sinkt sein Spiegel nun über die Wintertage um rund 14 Meter. Die Ufer fallen trocken, Eisschollen bleiben am Hang liegen, und das Eis hat blanke Stellen und Risse. Der Seegrund folgt den Tiefenlinien der Landeskarte. Auf dem Eis kannst du gehen und fahren, es ist aber glatt.',
          en: 'In winter the lake feeds the power station, so its level now sinks by about 14 metres over the winter days. The shores fall dry, floes stay behind on the slope, and the ice has bare patches and cracks. The lake bed follows the depth contours of the national map. You can walk and drive on the ice, but it is slippery.'
        }
      },
      {
        id: 'bruecken', shots: ['bruecken-viadukt', 'bruecken-strasse'],
        title: { de: 'Brücken über Landwasser und Bäche', en: 'Bridges over the Landwasser and the streams' },
        text: {
          de: 'Rund 300 Brücken sind neu gebaut. Holzstege haben Bohlen und ein offenes Geländer, Strassenbrücken Staketen oder Leitplanken und Widerlager. Die Bahn fährt über Stahlträger und in der Schlucht über gemauerte Bögen, wo vorher bloss ein dünnes Band hing.',
          en: 'About 300 bridges have been rebuilt. Wooden footbridges have planks and an open railing, road bridges have bars or guard rails and abutments. The railway runs over steel girders and, in the gorge, over masonry arches where only a thin ribbon hung before.'
        }
      },
      {
        id: 'handbremse', fresh: 'news',
        title: { de: 'Handbremse und neue Fahrphysik', en: 'Handbrake and new driving physics' },
        text: {
          de: 'Mit der Leertaste ziehst du die Handbremse, und das Heck kommt herum. Vorder- und Hinterräder haften jetzt getrennt, Gas und Bremse verlagern das Gewicht. Der T3 bricht gern aus, moderne Autos fangen sich selbst, Lastwagen rutschen kaum.',
          en: 'The space bar pulls the handbrake, and the tail comes round. Front and rear wheels now grip separately, gas and brakes shift the weight. The T3 likes to slide, modern cars catch themselves, lorries hardly budge.'
        }
      },
      {
        id: 'pischa-parkdeck', shots: ['pischa-parkdeck-rampe'],
        title: { de: 'Parkdeck der Pischabahn', en: 'The Pischabahn’s parking deck' },
        text: {
          de: 'Zwischen Flüelastrasse und Hof lag bloss schräger Asphalt. Jetzt steht dort das Betondeck mit seinen zwei Knicken, nach Luftbild und Höhenmodell von swisstopo: Oben parkieren die Autos auf dem Dach, unten zwischen den Stützen. Beide Ebenen sind befahrbar, dazu gibt es die Rampe vom Hof und die Treppe.',
          en: 'Between the Flüela road and the yard there was only sloping asphalt. Now the concrete deck with its two kinks stands there, after swisstopo’s aerial photo and height model: cars park on its roof and between the columns below. You can drive on both levels, with the ramp from the yard and the stairs.'
        }
      },
      {
        id: 'rega-lawine', fresh: true, shots: ['rega-lawine-graben', 'rega-lawine-hund'],
        title: { de: 'Rega: Lawine am Hanengretji', en: 'Rega: avalanche at the Hanengretji' },
        text: {
          de: 'Ein Schneebrett hat Leute verschüttet, und jede Minute zählt. Du fliegst den Helikopter an den Hang, suchst mit Hund und Gerät, gräbst sie aus und holst sie mit der Winde heraus.',
          en: 'A slab has buried people, and every minute counts. You fly the helicopter to the slope, search with dog and transceiver, dig them out and lift them off with the winch.'
        }
      },
      {
        id: 'verfolgung', fresh: true,
        title: { de: 'Polizei: Verfolgung in der Nacht', en: 'Police: chase at night' },
        text: {
          de: 'Ein roter Wagen flieht durch die Stadt. Mit Blaulicht bleibst du an ihm dran.',
          en: 'A red car flees through the town. With the blue lights on, you stay behind it.'
        }
      },
      {
        id: 'skitour-pischahorn', fresh: true, shots: ['skitour-grat', 'skitour-abfahrt'],
        title: { de: 'Skitour aufs Pischahorn', en: 'Ski tour up the Pischahorn' },
        text: {
          de: 'Mit der Pischabahn hinauf, Felle aufziehen und auf der Route der Landeskarte auf 2979 Meter. In der Kabine liest du das Lawinenbulletin und planst, welche Hänge du umgehst. Den Grat gehst du zu Fuss mit den Ski auf dem Rucksack, oben liegt das Nebelmeer, und dann warten über tausend Höhenmeter Pulver.',
          en: 'Up with the Pischabahn, skins on, and along the route of the national map to 2979 metres. In the cabin you read the avalanche bulletin and plan which slopes to go round. The ridge is walked with the skis on the pack, a sea of fog lies below the summit, and then more than a thousand metres of powder are waiting.'
        }
      },
      {
        id: 'drehleiter', fresh: true, shots: ['drehleiter-korb', 'drehleiter-boden'],
        title: { de: 'Feuerwehr: Rettung mit der Drehleiter', en: 'Fire brigade: rescue with the turntable ladder' },
        text: {
          de: 'Rauch im Treppenhaus eines Blocks im Herti, und auf den Balkonen warten die Leute. Vom Korb aus drehst, hebst und schiebst du die Leiter selbst: Drei haben Platz, je mehr mitfahren, desto weniger weit reicht sie, und bei Böen schwankt sie.',
          en: 'Smoke in the stairwell of a block in the Herti quarter, and people waiting on the balconies. From the basket you turn, raise and run out the ladder yourself: it holds three, reaches less far the more are aboard, and sways in the gusts.'
        }
      },
      {
        id: 'oelsperre', fresh: true, shots: ['oelsperre-boot', 'oelsperre-ring'],
        title: { de: 'Feuerwehr: Öl auf dem Davosersee', en: 'Fire brigade: oil on the Davosersee' },
        text: {
          de: 'Ein Ölfilm treibt über den See. Mit dem Arbeitsboot legst du die schwimmende Sperre darum, bevor er das Ufer erreicht. Fährst du zu schnell, schlüpft das Öl darunter durch. Danach schöpfst du es ab, und die Enten schickst du mit der Hupe in Sicherheit.',
          en: 'An oil slick drifts across the lake. With the workboat you lay the floating barrier round it before it reaches the shore. Go too fast, and the oil slips under. Then you skim it off, and send the ducks to safety with the horn.'
        }
      },
      {
        id: 'herzalarm', fresh: true, shots: ['herzalarm-fahrt', 'herzalarm-analyse'],
        title: { de: 'Ambulanz: Herzalarm im Sertig', en: 'Ambulance: cardiac arrest in the Sertig' },
        text: {
          de: 'Mit Blaulicht ins Sertigtal, dann zählt der Takt: dreissigmal drücken, zweimal beatmen. Du schickst die Gaffer zurück, damit der Defibrillator bereit wird, und beim Schock darf niemand den Patienten berühren.',
          en: 'With blue lights up the Sertig valley, and then the beat counts: thirty compressions, two breaths. You send the onlookers back so that the defibrillator can be made ready, and nobody may touch the patient when the shock is given.'
        }
      },
      {
        id: 'schlittenunfall', fresh: true, shots: ['schlittenunfall-feld', 'schlittenunfall-ambulanz'],
        title: { de: 'Ambulanz: Schlittenunfall in der Dischma', en: 'Ambulance: sleigh accident in the Dischma' },
        text: {
          de: 'Ein Pferdeschlitten ist umgekippt, und du bist als Erster bei acht Leuten. Wer kann gehen, wer atmet wie, wer gibt Antwort? Du verteilst Rot, Gelb und Grün, und der Lauteste ist nicht der Schlimmste. Einer fehlt, seine Spuren führen durch den Schnee.',
          en: 'A horse sleigh has tipped over, and you are the first to reach eight people. Who can walk, how do they breathe, who answers? You hand out red, yellow and green, and the loudest is not the worst off. One is missing, his tracks lead through the snow.'
        }
      },
      {
        id: 'heustock', fresh: true, shots: ['heustock-rettung', 'heustock-glut'],
        title: { de: 'Feuerwehr: Brand im Heustock', en: 'Fire brigade: the hay barn on fire' },
        text: {
          de: 'Vom Stützpunkt in Davos Platz mit dem Tanklöschfahrzeug durch den Verkehr zum brennenden Stall an der Clavadelerstrasse. Mit dem Strahlrohr kühlst du die Tür, holst die Bäuerin und ihr Kalb heraus und hältst das Feuer auf, bevor es das Dach nimmt. Der Tank ist bald leer, der Hydrant nicht.',
          en: 'From the station in Davos Platz with the fire engine through the traffic to the burning barn on the Clavadelerstrasse. With the nozzle you cool the door, bring out the farmer and her calf and hold the fire before it takes the roof. The tank is soon empty, the hydrant is not.'
        }
      },
      {
        id: 'schneeschaufeln', shots: ['schneefraese-mission'],
        title: { de: 'Schnee räumen: Schaufel, Fräse und Pflug', en: 'Clearing snow: shovel, blower and plough' },
        text: {
          de: 'Beim Schaufeln stand die Figur mit hängenden Armen hinter einem Brett. Jetzt hält sie die Schaufel mit beiden Händen, und du wirfst den Schnee gezielt in den Garten, baust dem Nachbarskind einen Schneemann und weichst Dachlawinen aus. Die Schneefräse will auf Volllast laufen, verstopft in den Schneewehen und darf weder Fenster noch Leute treffen. Der Pflug bricht am Wolfgang durch Schneewehen, und jeder saubere Abschnitt zählt mehr als der letzte.',
          en: 'With the shovel the figure used to stand behind a board with its arms hanging. Now it holds the scoop in both hands, you aim the snow into the garden, build the neighbour’s child a snowman and get out of the way of snow from the roof. The snow blower wants to run at full load, jams in the drifts and must hit neither windows nor people. On the Wolfgang the plough breaks through drifts, and each clean section counts more than the last.'
        }
      },
      {
        id: 'eisstadion-publikum',
        title: { de: 'Publikum im Eisstadion', en: 'The crowd in the ice stadium' },
        text: {
          de: 'In der Drittelpause sassen die Zuschauer reglos im Dunkeln. Jetzt sind die Ränge beleuchtet und voller besetzt, das Publikum springt auf, jubelt mit erhobenen Armen und lässt eine Welle durchs Stadion laufen, beim Hockey wie bei der Fahrt mit der Eismaschine.',
          en: 'In the intermission the spectators used to sit in the dark without moving. The stands are now lit and fuller, the crowd jumps up, cheers with raised arms and sends a wave round the stadium, in the hockey match as well as on the ice resurfacer.'
        }
      },
      {
        id: 'strelaberg', shots: ['strelaberg-station'],
        title: { de: 'Liftstationen am Strelaberg', en: 'Lift stations at the Strelaberg' },
        text: {
          de: 'Wo du die Alpenrosen pflückst, standen ein erfundenes Blockhaus und ein grauer Klotz. Nach Fotos von 2012 stehen dort jetzt die Bretterhalle des Bügellifts zum Strelapass und das weisse Kassenhaus. Die Sesselbahn hat ihre rote Haube bekommen, und ein falscher Turm ist weg.',
          en: 'Where you pick the Alpenrosen stood an invented log house and a grey block. After photographs from 2012 the boarded hall of the T-bar to the Strelapass and the white ticket house stand there now. The chair lift has its red hood, and a tower that never existed is gone.'
        }
      },
      {
        id: 'kehrichtwagen', shots: ['kehrichtwagen-front'],
        title: { de: 'Kehrichtwagen und Lader', en: 'Refuse truck and loaders' },
        text: {
          de: 'Der Wagen hat ein neues Fahrerhaus, ein verripptes Heck und zwei Lader auf den Trittbrettern. An jedem Halt springen sie ab, holen die Säcke und werfen sie ein. Bremst du zu hart, laufen sie dir hinterher.',
          en: 'The truck has a new cab, a ribbed tail and two loaders on the footboards. At every stop they jump off, fetch the bags and throw them in. Brake too hard, and they run after you.'
        }
      },
      {
        id: 'rasenmaeher',
        title: { de: 'Rasenmäher im Kurpark', en: 'The mower in the Kurpark' },
        text: {
          de: 'Aus dem roten Kasten ist ein Frontmäher geworden, mit Mähwerk, Überrollbügel und Fangkorb. Das Mähwerk hebst du zum Wenden, und gerade Bahnen geben mehr Punkte.',
          en: 'The red box has become a front mower, with a cutting deck, a roll bar and a grass box. You lift the deck to turn, and straight lanes score more.'
        }
      },
      {
        id: 'motorradunfall',
        title: { de: 'Motorradunfall an der Flüelastrasse', en: 'Motorbike crash on the Flüela road' },
        text: {
          de: 'Das Motorrad bestand aus Quadern, der Fahrer aus Kapseln. Jetzt liegt eine Maschine mit Rahmen, Gabel und Koffer auf der Strasse, mit Bremsspur und Trümmern, und jemand kniet beim Verletzten.',
          en: 'The motorbike was made of blocks, its rider of capsules. Now a machine with frame, fork and top case lies on the road, with skid marks and debris, and someone kneels by the casualty.'
        }
      },
      {
        id: 'rega-rettung',
        title: { de: 'Rega: eine Kufe am Hang', en: 'Rega: one skid on the slope' },
        text: {
          de: 'Der Helikopter setzt nur eine Kufe auf, während die Crew den Verletzten einlädt. Die alte Rettung spielte auf der Piste. Für das Vorher-Bild stehen ihre Figuren am neuen Ort.',
          en: 'The helicopter sets down only one skid while the crew loads the casualty. The old rescue took place on the piste. For the picture before, its figures stand at the new place.'
        }
      },
      {
        id: 'hockey', shots: ['hockey-weiher'],
        title: { de: 'Hockey im Eisstadion und auf dem Seehofseeli', en: 'Hockey in the stadium and on the Seehofseeli' },
        text: {
          de: 'Im Eisstadion schoss man fünf Penaltys vor leeren Rängen. Jetzt spielst du dort mit dem HC Davos drei gegen drei gegen die ZSC Lions, über drei Drittel, mit Goalies, Ausrüstung in den Farben der Teams und Publikum. Auch auf dem Seehofseeli wird nach den neuen Regeln gespielt: mit Sprint, Pass, Direktschuss und Checks, und die Teams tragen Blau und Orange.',
          en: 'In the stadium you used to take five penalties in front of empty stands. Now you play there for HC Davos, three against three against the ZSC Lions, over three periods, with goalies, kit in the teams’ colours and a crowd. The Seehofseeli plays by the new rules too: with sprints, passes, one-timers and checks, and the teams wear blue and orange.'
        }
      },
      {
        id: 'baeume', shots: ['baeume-winter', 'baeume-hang'],
        title: { de: 'Bäume und Wälder', en: 'Trees and forests' },
        text: {
          de: 'Aus der Nähe hatten die Fichten Zweige wie schwarze Farne, und von weitem bestand der Wald aus Kegeln wie aus Karton. Jetzt haben Fichten, Lärchen und Arven feine Nadelzweige und spitze Wipfel, und jeder Baum sieht auf Distanz so aus wie von nahem, samt Stamm. Im Winter liegt der Schnee auf den Ästen, und die Lärchen stehen kahl.',
          en: 'Up close the spruces had twigs like black ferns, and from afar the forest was made of cardboard cones. Spruces, larches and stone pines now have fine needled twigs and pointed tops, and each tree looks the same from a distance as it does up close, trunk included. In winter the snow lies on the boughs, and the larches stand bare.'
        }
      }
    ]
  },
  {
    date: '2026-12-23',
    models: [
      {
        id: 'nacht', shots: ['nacht-strasse'],
        title: { de: 'Die Nacht und ihre Lichter', en: 'The night and its lights' },
        text: {
          de: 'Nachts lag Davos ab hundert Metern Entfernung im Dunkeln. Jetzt leuchten alle rund 4700 Strassenlampen im ganzen Tal, erhellen Schnee und Fassaden und sind auch vom Berg aus zu sehen, erstmals auch auf dem Handy. Darüber stehen der Vollmond und die Sterne, wie sie zur Uhrzeit und Jahreszeit über Davos stehen, und die Scheinwerfer leuchten die Strasse breiter aus.',
          en: 'At night Davos used to lie in the dark from a hundred metres away. Now all of the valley’s 4700 or so street lamps shine, light up snow and house fronts and can be seen from the mountains, for the first time on phones too. Above them are the full moon and the stars as they stand over Davos at that hour and season, and headlights light more of the road.'
        }
      },
      {
        id: 'brauerei',
        title: { de: 'Brauerei Davoser Craft Beer', en: 'Davoser Craft Beer brewery' },
        text: {
          de: 'Der alte Schlachthof hinter dem Bahnhof Davos Platz sah aus wie ein Wohnblock mit Holzbalkonen. Jetzt hat er sein blaues Rolltor mit dem Wildmannli, nach einem Foto gebaut. In der Bierlieferung geht es auf und zeigt die Sudkessel, die Kisten sind voller Flaschen, und an den Türen der Bars wartet jemand auf die Lieferung.',
          en: 'The old slaughterhouse behind Davos Platz station looked like a block of flats with timber balconies. It now has its blue roller gate with the brewery’s Wildmannli, built after a photograph. In the beer round it rolls up and shows the brewing vessels, the crates are full of bottles, and someone waits for the delivery at each bar’s door.'
        }
      },
      {
        id: 'langlauf', shots: ['langlauf-skating'],
        title: { de: 'Langläuferinnen und Langläufer', en: 'Cross-country skiers' },
        text: {
          de: 'Auf den Loipen wird jetzt richtig gelaufen: Im klassischen Stil streckt sich das Bein nach dem Abstoss ganz durch, beim Skaten liegt das Gewicht über dem gleitenden Ski, und bergab geht es in die Hocke. Steile Stücke werden im Grätenschritt genommen, wer wartet, steht aufrecht. Dazu haben sie richtige Gesichter, Sportbrillen, Bommelmützen, Kragen und Trinkgurte bekommen, und wer an dir vorbeikommt, schaut kurz herüber.',
          en: 'The skiers on the trails now move as they should: in the classic style the leg stretches right out after the kick, when skating the weight is over the gliding ski, and downhill they tuck. Steep stretches are climbed in a herringbone, and whoever waits stands upright. They also have proper faces, sports glasses, bobble hats, collars and drinks belts, and those who pass you glance across.'
        }
      },
      {
        id: 'cockpit-bus', shots: ['cockpit-t3', 'cockpit-hatch', 'cockpit-train', 'cockpit-heli', 'cockpit-gt', 'cockpit-van', 'cockpit-groomer', 'cockpit-taxi'],
        title: { de: 'Armaturen der Fahrzeuge', en: 'The vehicles’ dashboards' },
        text: {
          de: 'Bisher sass man überall vor demselben grauen Kasten. Jetzt hat jede Fahrzeugart ihre eigenen Armaturen, nach Fotos echter Cockpits: der Linienbus sein rundes Pult, der Zug den Führertisch, der Helikopter drei Bildschirme, dazu Taxi, Sportwagen, Lastwagen, Schneepflug und Pistenfahrzeug. Im VW T3 sitzen Tacho, Drehzahlmesser und Digitaluhr wie im Original, und die Uhr zeigt die Spielzeit.',
          en: 'Until now every driver sat behind the same grey box. Each kind of vehicle now has its own dashboard, after photographs of real cockpits: the line bus its curved desk, the train its driver’s desk, the helicopter three displays, and likewise the taxi, the sports car, the lorry, the snow plough and the groomer. In the VW T3 the speedometer, the rev counter and the digital clock sit as in the original, and the clock shows the game’s time.'
        }
      },
      {
        id: 'crash', shots: ['crash-bus'],
        title: { de: 'Schäden und Fahrverhalten', en: 'Damage and handling' },
        text: {
          de: 'Ein Aufprall hinterlässt jetzt Spuren, auch in den Missionen: Beulen, Kratzer, kaputte Lampen und gesprungene Scheiben, am eigenen Auto, an gerammten Autos und am Linienbus. Ein beschädigtes Fahrzeug zieht und bremst schlechter, repariert wird es gegen Franken in den Garagen auf der Karte. Neu spüren die Fahrzeuge auch den Hang, je nach Motor und Gewicht, heben über Kuppen kurz ab und können umkippen. Auch der Rega-Helikopter nimmt bei harten Landungen und Zusammenstössen Schaden.',
          en: 'An impact now leaves its marks, in the missions too: dents, scratches, broken lamps and cracked windows, on your own car, on cars you ram and on the line bus. A damaged vehicle pulls and brakes less well, and the garages on the map repair it for francs. Vehicles now also feel the slope, depending on their engine and weight, take off briefly over crests and can tip over. The Rega helicopter takes damage from hard landings and collisions too.'
        }
      },
      {
        id: 'tour-reto', shots: ['tour-board', 'tour-sunrise'],
        title: { de: 'Chörbschhorn und Schwarzhorn', en: 'Chörbschhorn and Schwarzhorn' },
        text: {
          de: 'Auf dem Chörbschhorn und dem Schwarzhorn sind jetzt richtige Personen mit Rucksack, Stöcken und Helm unterwegs. Reto geht sichtbar mit dir auf Skitour, und am Schwarzhorn setzt du dich oben hin und schaust der Sonne beim Aufgehen zu.',
          en: 'Real people with rucksack, poles and helmet are now out on the Chörbschhorn and the Schwarzhorn. Reto visibly comes along on the ski tour, and at the top of the Schwarzhorn you sit down and watch the sun come up.'
        }
      },
      {
        id: 't3', shots: ['t3-rear'],
        title: { de: 'VW T3', en: 'VW T3' },
        text: {
          de: 'Der VW-Bus ist nach Fotos des echten T3 neu gebaut: Karosserie mit Sicken und Schiebetür, richtige Fenster, dahinter Sitze und Fahrer. Neu gibt es ihn auch zweifarbig und als Camper, und das Cockpit sieht aus wie das echte.',
          en: 'The VW bus was rebuilt after photos of the real T3: a body with creases and a sliding door, real windows with seats and a driver behind them. It now also comes in two colours and as a camper, and the cockpit looks like the real one.'
        }
      },
      {
        id: 'bus-stop',
        title: { de: 'Fahrgäste an den Haltestellen', en: 'Passengers at the bus stops' },
        text: {
          de: 'An den Haltestellen warten jetzt richtige Personen statt blauer Einheitsfiguren. Sie schauen dem Bus entgegen und steigen nacheinander ein, sobald die Türen offen sind.',
          en: 'Real people now wait at the stops instead of identical blue figures. They look towards the bus and get in one after the other once the doors are open.'
        }
      },
      {
        id: 'river', shots: ['river-bridge'],
        title: { de: 'Landwasser und Bäche', en: 'Landwasser and streams' },
        text: {
          de: 'Das Landwasser liegt jetzt in einem vertieften Bachbett statt auf gleicher Höhe mit der Wiese, dazu Dischmabach, Flüelabach, Sertigbach und die Dorfbäche. Tiefe und Ufer stammen aus dem Höhenmodell von swisstopo. Am Ufer liegen Blocksteine, und unter den Brücken ist Luft.',
          en: 'The Landwasser now runs in a sunken bed instead of level with the meadow, and so do the Dischmabach, Flüelabach, Sertigbach and the village streams. Depth and banks come from swisstopo’s height model. Stone blocks line the banks, and there is air under the bridges.'
        }
      }
    ]
  },
  {
    date: '2026-12-22',
    models: [
      {
        id: 'jakobshorn-cabin', shots: ['jakobshorn-station'],
        title: { de: 'Jakobshornbahn', en: 'Jakobshorn cable car' },
        text: {
          de: 'Die Kabinen haben jetzt schräge Glasfronten, den grossen Schriftzug und das geknickte Gehänge, nach Fotos der echten Bahn. In der Talstation stehen Technik und Bahnsteige im roten Rahmen, davor Eingang und Fahnen.',
          en: 'The cabins now have slanted glass fronts, the large lettering and the kinked hanger, after photos of the real ones. The valley station shows its machinery and platforms inside the red frame, with entrance and flags in front.'
        }
      },
      {
        id: 'parsennbahn', shots: ['parsennbahn-upper', 'schatzalpbahn'],
        title: { de: 'Parsennbahn und Schatzalpbahn', en: 'Parsenn and Schatzalp funiculars' },
        text: {
          de: 'Beide Standseilbahnen sind nach Fotos neu gebaut: Wagen mit Innenraum, Gleise mit Schwellen, Seil und Rollen, dazu Treppen und Geländer. Die Parsennbahn fährt oben über gemauerte Bögen statt über Betonpfeiler.',
          en: 'Both funiculars were rebuilt after photos: cars with an interior, tracks with sleepers, rope and rollers, plus stairs and railings. The upper Parsennbahn now runs over masonry arches instead of concrete piers.'
        }
      },
      {
        id: 'crossing', shots: ['crossing-path'],
        title: { de: 'Bahnübergänge', en: 'Level crossings' },
        text: {
          de: 'Alle 27 Bahnübergänge der RhB sind neu, nach Fotos echter Schweizer Übergänge: Blinklicht im schwarzen Dreieck, rot-weisse Schranken mit Gegengewicht, Gummimatten zwischen den Schienen. An Wegen steht das Andreaskreuz. Autos und Velos warten, bis der Zug durch ist.',
          en: 'All 27 level crossings of the RhB are new, after photos of real Swiss ones: flashing lights in the black triangle, red and white barriers with counterweights, rubber mats between the rails. Paths have the St Andrew’s cross. Cars and bicycles wait until the train has passed.'
        }
      },
      {
        id: 'lift-station', shots: ['chair', 'lift-top'],
        title: { de: 'Sesselbahnen', en: 'Chair lifts' },
        text: {
          de: 'Jede Sesselbahn hat ihre eigenen Sessel und Stationen, nach Fotos der echten Anlagen: der Clavadeler Bubble mit Hauben, der Jatz Quattro mit roten Sitzen. Die Stützen haben Rollen, Podest und Leiter, und im Winter fahren Skifahrer mit.',
          en: 'Every chair lift has its own chairs and stations, after photos of the real ones: the Clavadeler Bubble with its hoods, the Jatz Quattro with red seats. The pylons have rollers, a walkway and a ladder, and in winter skiers ride along.'
        }
      },
      {
        id: 'gondola', shots: ['rinerhorn-station'],
        title: { de: 'Rinerhornbahn', en: 'Rinerhorn gondola' },
        text: {
          de: 'Aus dem roten Würfel wurde die Gondel der Rinerhornbahn, aus dem Pfosten ein Gittermast. Die Talstation ist jetzt das Holzhaus mit dem Schriftzug statt eines Bürogebäudes.',
          en: 'The red cube became the Rinerhorn’s gondola, the post a lattice mast. The valley station is now the timber house with its lettering instead of an office block.'
        }
      },
      {
        id: 'pischa-station', shots: ['tbar'],
        title: { de: 'Pischabahn und Bügellifte', en: 'Pischa cable car and T-bars' },
        text: {
          de: 'Die Pischa-Talstation steht als offene Betonhalle an der Flüelastrasse, die Seile laufen hinein. Die Bügellifte haben Gittermasten mit gepolstertem Fuss, wie am Bolgen.',
          en: 'The Pischa valley station stands by the Flüela road as an open concrete hall, the ropes running into it. The T-bars have lattice masts with a padded foot, as at the Bolgen.'
        }
      },
      {
        id: 'paraglider-air',
        title: { de: 'Gleitschirm', en: 'Paraglider' },
        text: {
          de: 'Ein gewölbter Schirm mit 46 Zellen, gefächerten Leinen und einem Piloten im Gurtzeug. Er liegt am Start im Gras, füllt sich beim Anlaufen und fällt nach der Landung zusammen.',
          en: 'An arched wing with 46 cells, branching lines and a pilot in a harness. It lies in the grass at the start, fills as you run and collapses after landing.'
        }
      },
      {
        id: 'bike', shots: ['cyclist'],
        title: { de: 'E-Bike und Velofahrer', en: 'E-bike and cyclists' },
        text: {
          de: 'Das eigene Velo ist jetzt ein E-Bike mit Akku im Rahmen, Speichen, Kette und Licht. Im Verkehr fahren E-Bikes, Mountainbikes und Rennvelos, alle mit Helm und den Händen am Lenker.',
          en: 'Your own bike is now an e-bike with its battery in the frame, spokes, a chain and lamps. In the traffic there are e-bikes, mountain bikes and racing bikes, all riders with a helmet and their hands on the bars.'
        }
      },
      {
        id: 'mtb', shots: ['cargo-bike'],
        title: { de: 'Mountainbike und Lastenvelo', en: 'Mountain bike and cargo bike' },
        text: {
          de: 'Das Mountainbike federt vorne und hinten und rollt auf Stollenreifen. Das Lastenvelo der Apotheke bekam Räder, Bremsen und Antrieb nach demselben Vorbild.',
          en: 'The mountain bike has suspension front and rear and rolls on knobbly tyres. The pharmacy’s cargo bike got its wheels, brakes and drive to the same standard.'
        }
      },
      {
        id: 'police',
        title: { de: 'Streifenwagen der Kantonspolizei', en: 'Cantonal police patrol car' },
        text: {
          de: 'Weiss mit leuchtorangem Feld, schwarzem Schriftzug und den drei Kantonssprachen an der Tür, nach Fotos aus Graubünden.',
          en: 'White with the luminous orange field, black lettering and the canton’s three languages on the door, after photos from Graubünden.'
        }
      },
      {
        id: 'ambulance', shots: ['ambulance-rear'],
        title: { de: 'Ambulanz aus Davos', en: 'Ambulance from Davos' },
        text: {
          de: 'Neu gebaut nach dem Davoser Rettungswagen: kurze runde Haube, grosser Lebensstern, die Nummer 144 und das rot-gelbe Warnmuster an den Hecktüren.',
          en: 'Rebuilt after the Davos ambulance: a short rounded bonnet, the big star of life, the number 144 and the red and yellow chevrons on the rear doors.'
        }
      },
      {
        id: 'estate', shots: ['hatch', 'suv'],
        title: { de: 'Autos im Verkehr', en: 'Cars in the traffic' },
        text: {
          de: 'Früher teilten sich alle denselben kantigen Umriss. Kombi, Kompaktwagen und SUV haben jetzt eigene, heutige Formen mit schmalen Scheinwerfern, getönten Scheiben und neuen Felgen.',
          en: 'They used to share one angular outline. Estate, hatchback and SUV now have present-day shapes of their own, with slim headlamps, tinted glass and new rims.'
        }
      },
      {
        id: 'taxi',
        title: { de: 'Taxi', en: 'Taxi' },
        text: {
          de: 'Ein eigener, längerer Wagen, immer dunkel und mit leuchtendem Schild auf dem Dach. Fahrgäste nehmen nur Taxis mit.',
          en: 'A longer car of its own, always dark, with a lit sign on the roof. Only taxis take passengers.'
        }
      },
      {
        id: 'lorry',
        title: { de: 'Lastwagen', en: 'Lorry' },
        text: {
          de: 'Hohe Kabine mit Windabweiser, Kofferaufbau im Aluminiumrahmen, Hebebühne und Zwillingsräder. Unterwegs in sechs Farben, auch mit grüner Plane.',
          en: 'A tall cab with a roof deflector, a box body in an aluminium frame, a tail lift and twin wheels. On the road in six colours, also with a green curtain side.'
        }
      },
      {
        id: 'plough',
        title: { de: 'Schneepflug', en: 'Snow plough' },
        text: {
          de: 'Ein richtiger Winterdienst-Lastwagen: gewölbter Schild mit Fähnchen, Warnstreifen, Lichtbalken und Salzstreuer auf der Brücke.',
          en: 'A proper winter service lorry: a curved blade with marker flags, warning stripes, a light bar and a salt spreader on the bed.'
        }
      },
      {
        id: 'bio-truck',
        title: { de: 'Grüngut-Laster', en: 'Green-waste lorry' },
        text: {
          de: 'Die Bioabfall-Tour fährt mit der neuen Kabine und grünen Bordwänden.',
          en: 'The bio-waste round now runs with the new cab and green dropsides.'
        }
      },
      {
        id: 'groomer',
        title: { de: 'Pistenfahrzeug mit Spurgerät', en: 'Snow groomer with a track setter' },
        text: {
          de: 'Nach Fotos von Loipenfahrzeugen neu gebaut: Kabine mit grossen Scheiben und Fahrer, Ladebrücke statt Winde, gelber Finisher. Neu ist das klassische Spurgerät. Mit T gesenkt, drücken seine zwei Platten die Langlaufspuren in den frischen Schnee.',
          en: 'Rebuilt after photos of Loipe groomers: a cab with big panes and a driver, a load platform instead of the winch, a yellow finisher. New is the classic track setter. Lowered with T, its two plates press the cross-country tracks into the fresh snow.'
        }
      },
      {
        id: 'bus-rear', shots: ['bus-front'],
        title: { de: 'Linienbus der VBD', en: 'VBD line bus' },
        text: {
          de: 'Nach Fotos aus Davos neu gebaut. Hinten läuft die Anzeige über die ganze Scheibe, vorne steht das Ziel einzeilig in Orange. Türen, Fensterband, Leuchten, Felgen und Wagennummern sitzen wie beim Vorbild.',
          en: 'Rebuilt after photos from Davos. At the back the display runs across the whole pane, at the front the destination stands in one amber line. Doors, window band, lamps, rims and fleet numbers sit as on the real ones.'
        }
      },
      {
        id: 'van',
        title: { de: 'Kia PV5 statt Minibus', en: 'Kia PV5 instead of the minibus' },
        text: {
          de: 'Der namenlose Minibus ist weg. An seiner Stelle fährt der elektrische PV5 in sechs Aufbauten: Personenbus, Kastenwagen, Hochdach, Koffer, Pritsche und Camper.',
          en: 'The nameless minibus is gone. In its place drives the electric PV5 in six bodies: passenger van, panel van, high roof, box, pickup and camper.'
        }
      },
      {
        id: 'gt',
        title: { de: 'Gran Turismo', en: 'Gran Turismo' },
        text: {
          de: 'Der Wagen zum Penthouse war ein roter Kombi. Jetzt ist er ein flaches Coupé mit langer Haube, breiten Hüften und runden Rückleuchten.',
          en: 'The car that goes with the penthouse was a red estate. Now it is a low coupé with a long bonnet, broad haunches and round tail lamps.'
        }
      },
      {
        id: 'train',
        title: { de: 'RhB Capricorn', en: 'RhB Capricorn' },
        text: {
          de: 'Der Zug nach Davos ist jetzt der Capricorn der Rhätischen Bahn, mit runder Front, Zielanzeige und durchgehendem Fensterband.',
          en: 'The train to Davos is now the Rhaetian Railway’s Capricorn, with its rounded front, destination display and continuous window band.'
        }
      }
    ]
  }
];
