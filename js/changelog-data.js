// js/changelog-data.js — what changelog.html shows: the 3D models that were rebuilt, newest first, each with a picture
// before and after (assets/changelog/<id>-before.webp and -after.webp, 1600 x 900, taken by tools/changelog-shots.mjs from
// the same place with the same camera). `shots`: further pairs of the same model. Every text German and English.
export const CHANGELOG = [
  {
    date: '2026-12-24',
    models: [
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
        id: 'crash', shots: ['crash-bus'],
        title: { de: 'Schäden und Fahrverhalten', en: 'Damage and handling' },
        text: {
          de: 'Ein Aufprall hinterlässt jetzt Spuren, auch in den Missionen: Beulen, Kratzer, kaputte Lampen und gesprungene Scheiben, am eigenen Auto, an gerammten Autos und am Linienbus. Ein beschädigtes Fahrzeug zieht und bremst schlechter, repariert wird es gegen Franken in den Garagen auf der Karte. Neu spüren die Fahrzeuge auch den Hang, je nach Motor und Gewicht, heben über Kuppen kurz ab und können umkippen. Auch der Rega-Helikopter nimmt bei harten Landungen und Zusammenstössen Schaden.',
          en: 'An impact now leaves its marks, in the missions too: dents, scratches, broken lamps and cracked windows, on your own car, on cars you ram and on the line bus. A damaged vehicle pulls and brakes less well, and the garages on the map repair it for francs. Vehicles now also feel the slope, depending on their engine and weight, take off briefly over crests and can tip over. The Rega helicopter takes damage from hard landings and collisions too.'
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
      }
    ]
  },
  {
    date: '2026-12-22',
    models: [
      {
        id: 'river', shots: ['river-bridge'],
        title: { de: 'Landwasser und Bäche', en: 'Landwasser and streams' },
        text: {
          de: 'Das Landwasser liegt jetzt in einem vertieften Bachbett statt auf gleicher Höhe mit der Wiese, dazu Dischmabach, Flüelabach, Sertigbach und die Dorfbäche. Tiefe und Ufer stammen aus dem Höhenmodell von swisstopo. Am Ufer liegen Blocksteine, und unter den Brücken ist Luft.',
          en: 'The Landwasser now runs in a sunken bed instead of level with the meadow, and so do the Dischmabach, Flüelabach, Sertigbach and the village streams. Depth and banks come from swisstopo’s height model. Stone blocks line the banks, and there is air under the bridges.'
        }
      },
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
