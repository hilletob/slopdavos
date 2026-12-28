// js/character/wardrobe.js
// What people wear: the pieces a garment consists of (js/character/library.js), what of the skin it leaves to see, and the
// outfits made of them. Everybody always wears a top (or a suit), something on the legs and shoes: person() sees to it.

/** hem: down to where it hides the trousers' waist (y, m); arms / legs: what stays bare; suit: the legs come with it */
export const TOPS = {
  tee: { label: 'T-Shirt', hem: 0.925, arms: true }, longsleeve: { label: 'Langarmshirt', hem: 0.89 }, shirt: { label: 'Hemd', hem: 0.905 }, blouse: { label: 'Bluse', hem: 0.96 },
  sweater: { label: 'Pullover', hem: 0.94 }, hoodie: { label: 'Kapuzenpulli', hem: 0.92 }, softshell: { label: 'Softshelljacke', hem: 0.93 }, fieldJacket: { label: 'Feldjacke', hem: 0.87 }, suitJacket: { label: 'Veston', hem: 0.85 },
  skiJacket: { label: 'Skijacke', hem: 0.87 }, downJacket: { label: 'Daunenjacke', hem: 0.93 }, jersey: { label: 'Velotrikot', hem: 0.94, arms: true }, hockeyJersey: { label: 'Hockeytrikot', hem: 0.84 },
  raceSuit: { label: 'Rennanzug', suit: true }, wetsuit: { label: 'Neoprenanzug', suit: true }, dungarees: { label: 'Latzhose', suit: true, arms: true }
};
export const BOTTOMS = {
  jeans: { label: 'Jeans' }, suitTrousers: { label: 'Stoffhose' }, sportPants: { label: 'Trainerhose' }, skiPants: { label: 'Skihose' }, tights: { label: 'Tights' },
  shorts: { label: 'Kurze Hose', legs: true }, hockeyPants: { label: 'Hockeyhose', over: 'tights' }, skirt: { label: 'Jupe', over: 'tights' }, // (over: worn on top of these)
  drill: { label: 'Schwingerhose', piece: 'shorts', over: 'jeans' } // (the wrestlers' breeches of drill)
};
export const SHOES = { sneakers: { label: 'Turnschuhe', pieces: ['sneakers'] }, leatherShoes: { label: 'Lederschuhe', pieces: ['leatherShoes'] }, hikingShoes: { label: 'Wanderschuhe', pieces: ['hikingShoes'] }, boots: { label: 'Winterstiefel', pieces: ['hikingShoes', 'bootLegs'], high: 0.26 },
  // (made: by js/character/footwear.js; high: trousers go into them from there down)
  skiBoots: { label: 'Skischuhe', pieces: [], made: true, high: 0.31 }, snowboardBoots: { label: 'Snowboardschuhe', pieces: [], made: true, high: 0.27 }, skates: { label: 'Schlittschuhe', pieces: [], made: true, high: 0.2 }, nordicBoots: { label: 'Langlaufschuhe', pieces: [], made: true, high: 0.2 } };
export const HATS = { none: { label: 'Ohne' }, beanie: { label: 'Mütze' }, pompom: { label: 'Bommelmütze' }, headband: { label: 'Stirnband' }, cap: { label: 'Dächlikappe' }, skiHelmet: { label: 'Skihelm mit Brille' }, skiHelmetUp: { label: 'Skihelm, Brille oben' }, bikeHelmet: { label: 'Velohelm Strasse' }, mtbHelmet: { label: 'Velohelm Mountainbike' }, hockeyHelmet: { label: 'Hockeyhelm' }, fireHelmet: { label: 'Feuerwehrhelm' }, sunglasses: { label: 'Sonnenbrille' } };
export const HAIR = { none: { label: 'Kahl' }, short: { label: 'Kurz' }, messy: { label: 'Wuschel' }, fringe: { label: 'Seitenscheitel' }, slick: { label: 'Zurückgekämmt' }, curly: { label: 'Kraushaar' }, bob: { label: 'Bob' }, bobSide: { label: 'Asymmetrischer Bob' }, long: { label: 'Lang' }, ponytail: { label: 'Rossschwanz' }, braid: { label: 'Zopf' }, bun: { label: 'Dutt', piece: 'ponytail', bun: true }, buzz: { label: 'Stoppeln', piece: null }, mohawk: { label: 'Irokese', piece: null, crest: true } }; // (piece: another's, or only painted on)

export const SKIN_TONES = [0xd29a7c, 0xc48a68, 0xb97f59, 0x99633f, 0x70442a, 0x4a2d1e];
export const HAIR_COLOURS = { schwarz: 0x17130f, dunkelbraun: 0x31231b, braun: 0x4f382a, kastanie: 0x5a3425, dunkelblond: 0x7d6446, blond: 0xb08e5e, hellblond: 0xd2bb8c, rot: 0x8a4a2a, grau: 0x7b7874, weiss: 0xb5b1aa };

/** An outfit: { top, topColours: [main, second, accent], bottom, bottomColours, shoes, shoeColours, gloves (colour), hat, hatColours } */
const O = (top, topColours, bottom, bottomColours, shoes, shoeColours, more = {}) => ({ top, topColours, bottom, bottomColours, shoes, shoeColours, ...more });
export const OUTFITS = {
  alltag: O('tee', [0x35607e], 'jeans', [0x3b5474], 'sneakers', [0xd9d6cf, 0xe9e6e0]),
  hemd: O('shirt', [0x9fb4c9], 'jeans', [0x2a3444], 'leatherShoes', [0x4a2f1e, 0x26282c]),
  herbst: O('fieldJacket', [0x59603f, 0xc9c0ad], 'jeans', [0x38506e], 'hikingShoes', [0x6a4a30, 0x3a3a38]),
  pullover: O('sweater', [0xb8ab90, 0x7b2d2a], 'jeans', [0x2b3a50], 'boots', [0x4b3423, 0x23201d]),
  hoodie: O('hoodie', [0x596472], 'jeans', [0x262a31], 'sneakers', [0x23272d, 0xe5e2dc]),
  geschaeft: O('suitJacket', [0x23262d, 0xeceae4, 0x7a1f2b], 'suitTrousers', [0x23262d], 'leatherShoes', [0x1d1a18, 0x1b1c20]),
  buero: O('blouse', [0xd8d3c8], 'skirt', [0x2b2f3a], 'leatherShoes', [0x1e1a19, 0x1b1c20], { under: 0x1a1b20 }),
  winter: O('downJacket', [0x24557d], 'jeans', [0x25303f], 'boots', [0x54382a, 0x2a2523], { hat: 'pompom', hatColours: [0xb23a2e, 0xece7dc], gloves: 0x22252b }),
  ski: O('skiJacket', [0xc9341f, 0x1d232c], 'skiPants', [0x20252e, 0x15181d], 'skiBoots', [0xe9e9e4, 0xc9341f], { hat: 'skiHelmet', hatColours: [0xf0f0ec, 0xe06a1c], gloves: 0x17191d }),
  snowboard: O('skiJacket', [0x3f7d6a, 0xe0b13a], 'skiPants', [0x6a5a46, 0x40382e], 'snowboardBoots', [0x2b2c30, 0xe3dfd4], { hat: 'beanie', hatColours: [0xe0b13a, 0x25282d], gloves: 0x26231f }),
  langlauf: O('raceSuit', [0x1b3f94, 0xe9382a], null, [], 'nordicBoots', [0x1b1d22, 0xe9382a], { hat: 'headband', hatColours: [0xe9382a, 0xffffff], gloves: 0x17191d }),
  wandern: O('softshell', [0x3b8a62, 0x20262b], 'sportPants', [0x3b3a36], 'hikingShoes', [0x7a5636, 0x3c3c3a], { hat: 'cap', hatColours: [0xb9482a, 0x2a2a2a] }),
  velo: O('jersey', [0xd8b21c, 0x17191c], 'shorts', [0x17181b, 0x17181b], 'sneakers', [0xf0f0ee, 0xf0f0ee], { hat: 'bikeHelmet', hatColours: [0xf1f1ee, 0xd8b21c], gloves: 0x1a1b1e }),
  mountainbike: O('jersey', [0x2f6f73, 0x1d2226], 'shorts', [0x3a3d3f, 0x3a3d3f], 'sneakers', [0x2a2c2e, 0xc9c5bb], { hat: 'mtbHelmet', hatColours: [0x4d7f74, 0x1b1f22], gloves: 0x1a1b1e }),
  hockey: O('hockeyJersey', [0xe7bf1d, 0x17408f, 0xf4f4f0], 'hockeyPants', [0x15264e, 0xf0f0ec], 'skates', [0x17181b, 0xe4e2dc], { hat: 'hockeyHelmet', hatColours: [0x17408f, 0xf0f0ec], gloves: 0x17408f, under: 0xe7bf1d }),
  feuerwehr: O('fieldJacket', [0x20242e, 0x2a2f3b], 'sportPants', [0x20242e, 0x2a2f3b], 'boots', [0x14151a, 0x1b1c20], { hat: 'fireHelmet', hatColours: [0xd8df2c, 0xc4c8cc], gloves: 0x2b2d31 }),
  rettung: O('fieldJacket', [0xc8201f, 0xe3e23a], 'sportPants', [0xc8201f, 0x7a1414], 'boots', [0x14151a, 0x1b1c20]),
  arbeit: O('fieldJacket', [0xe8641c, 0x3a3d42, 0xd9dcd8], 'sportPants', [0x2b3242], 'boots', [0x4a3524, 0x1f1c1a], { gloves: 0x3a332a }),
  wasser: O('wetsuit', [0x15171a, 0x1f86ad], null, [], 'sneakers', [0x15171a, 0x15171a]),
  werkstatt: O('dungarees', [0x2f5288, 0xe6e3da], null, [], 'boots', [0x3a2c22, 0x25211e]),
  sommer: O('tee', [0xe7e2d6], 'shorts', [0x6a6450, 0x57523f], 'sneakers', [0xf0eeea, 0xf0eeea], { hat: 'sunglasses', hatColours: [0x17181b, 0x17181b] })
};
