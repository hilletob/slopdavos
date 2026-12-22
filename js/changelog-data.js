// js/changelog-data.js — what changelog.html shows: the 3D models that were rebuilt, newest first, each with a picture
// before and after (assets/changelog/<id>-before.webp and -after.webp, 1600 x 900, taken by tools/changelog-shots.mjs from
// the same place with the same camera). `shots`: further pairs of the same model. Every text German and English.
export const CHANGELOG = [
  {
    date: '2026-12-22',
    models: [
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
