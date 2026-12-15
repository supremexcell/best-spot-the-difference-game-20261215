'use strict';
/* Double Take — difference data.
   Every level is a list of differences. A difference carries the id the
   scene painter checks, the centre and radius used for click detection
   (in the 372x320 scene coordinate space), the sentence shown when it is
   found, and the short label shown in the found-differences checklist.
   The same data drives the altered right-hand picture, the click test
   and the checklist, so the three can never disagree. */

const SCENE_W = 372, SCENE_H = 320;   // scene coordinate space

function makeDifference(id, x, y, radius, label, shortLabel) {
  return { id, x, y, r: radius, label, short: shortLabel };
}

function makeLevel(name, seconds, seed, differences) {
  return { name, time: seconds, seed, diffs: differences };
}

const LEVELS = [
  makeLevel('Morning Market', 120, 1101, [
    makeDifference('sun',    326, 40,  24, 'the sun is gone', 'sun'),
    makeDifference('sign',   96,  104, 26, 'the sign changed', 'sign'),
    makeDifference('awning', 196, 146, 24, 'the awning changed colour', 'awning'),
    makeDifference('price',  62,  214, 18, 'the price tag changed', 'price tag'),
    makeDifference('cat',    302, 242, 22, 'the cat is gone', 'cat'),
  ]),
  makeLevel('The Workshop', 150, 2202, [
    makeDifference('clock',   308, 56,  22, 'the clock shows a new time', 'clock'),
    makeDifference('poster',  70,  60,  26, 'the poster word changed', 'poster'),
    makeDifference('toolbox', 128, 238, 22, 'the toolbox changed colour', 'toolbox'),
    makeDifference('mug',     238, 200, 18, 'a mug appeared', 'mug'),
    makeDifference('driver',  190, 138, 15, 'the screwdriver is gone', 'screwdriver'),
    makeDifference('tires',   330, 262, 24, 'one tyre is missing', 'tyres'),
    makeDifference('lamp',    52,  170, 20, 'the lamp grew', 'lamp'),
  ]),
  makeLevel('Park & Pond', 180, 3303, [
    makeDifference('duck',    158, 252, 18, 'a duck is gone', 'duck'),
    makeDifference('kite',    292, 56,  22, 'the kite changed colour', 'kite'),
    makeDifference('lilies',  268, 256, 18, 'a lily pad is missing', 'lily pad'),
    makeDifference('sign',    52,  150, 24, 'the park sign changed', 'park sign'),
    makeDifference('bfly',    262, 150, 18, 'a butterfly appeared', 'butterfly'),
    makeDifference('apples',  330, 120, 22, 'two apples are gone', 'apples'),
    makeDifference('frog',    66,  272, 18, 'the frog is gone', 'frog'),
    makeDifference('cushion', 176, 196, 20, 'the bench cushion changed colour', 'cushion'),
    makeDifference('cloud',   96,  44,  24, 'a cloud covered the sun', 'cloud'),
  ]),
  makeLevel('Cozy Kitchen', 210, 4404, [
    makeDifference('kettle',   96,  196, 20, 'the kettle changed colour', 'kettle'),
    makeDifference('magnets',  312, 122, 18, 'a fridge magnet is missing', 'magnet'),
    makeDifference('jars',     206, 100, 18, 'a shelf jar is gone', 'shelf jar'),
    makeDifference('cat',      218, 232, 20, 'the cat is gone', 'cat'),
    makeDifference('rug',      226, 292, 24, 'the rug pattern changed', 'rug'),
    makeDifference('fruit',    256, 200, 18, 'an apple is missing', 'apple'),
    makeDifference('pans',     56,  96,  20, 'a hanging pan is gone', 'pan'),
    makeDifference('calendar', 336, 64,  18, 'the calendar day changed', 'calendar'),
    makeDifference('pot',      330, 262, 18, 'the plant pot changed colour', 'plant pot'),
    makeDifference('mitt',     150, 150, 18, 'an oven mitt appeared', 'oven mitt'),
    makeDifference('picture',  240, 60,  22, 'the wall picture changed', 'picture'),
  ]),
  makeLevel('Harbor at Dusk', 240, 5505, [
    makeDifference('sun',     70,  122, 22, 'the sun is gone', 'sun'),
    makeDifference('moon',    322, 42,  18, 'the moon appeared', 'moon'),
    makeDifference('beam',    262, 112, 26, 'the lighthouse beam lit up', 'light beam'),
    makeDifference('gull',    182, 60,  18, 'a gull appeared', 'gull'),
    makeDifference('sail',    168, 172, 22, 'the sail changed colour', 'sail'),
    makeDifference('flag',    268, 154, 16, 'the boat flag is gone', 'flag'),
    makeDifference('buoys',   150, 230, 17, 'a buoy is missing', 'buoy'),
    makeDifference('sign',    56,  232, 24, 'the harbour sign changed', 'sign'),
    makeDifference('barrels', 122, 254, 20, 'a barrel is missing', 'barrel'),
    makeDifference('hat',     196, 240, 16, 'the fisherman hat changed', 'hat'),
    makeDifference('lantern', 238, 238, 16, 'the lantern changed colour', 'lantern'),
    makeDifference('cat',     296, 284, 20, 'the cat is gone', 'cat'),
    makeDifference('anchor',  344, 282, 18, 'the anchor grew', 'anchor'),
  ]),
  makeLevel('Lantern Night Market', 270, 6606, [
    makeDifference('moon',      326, 36,  18, 'the moon appeared', 'moon'),
    makeDifference('sign',      186, 58,  26, 'the sign changed', 'sign'),
    makeDifference('lanternL',  64,  86,  18, 'the lantern changed colour', 'lantern'),
    makeDifference('lanternR',  306, 88,  18, 'a lantern is gone', 'lantern'),
    makeDifference('lanternMid',186, 96,  16, 'a small lantern is gone', 'small lantern'),
    makeDifference('awning',    74,  140, 24, 'the awning changed colour', 'awning'),
    makeDifference('banner',    186, 128, 20, 'the banner changed', 'banner'),
    makeDifference('steam',     54,  182, 20, 'the steam is gone', 'steam'),
    makeDifference('dumplings', 186, 198, 18, 'two dumplings are gone', 'dumplings'),
    makeDifference('teapot',    306, 200, 18, 'the teapot changed colour', 'teapot'),
    makeDifference('price',     100, 218, 16, 'the price tag changed', 'price tag'),
    makeDifference('hat',       238, 198, 16, 'the hat changed colour', 'hat'),
    makeDifference('floorLamp', 140, 262, 18, 'the floor lantern grew', 'floor lantern'),
    makeDifference('dog',       44,  268, 18, 'a dog appeared', 'dog'),
    makeDifference('cat',       330, 262, 20, 'the cat is gone', 'cat'),
  ]),
  makeLevel('Snowy Village', 300, 7707, [
    makeDifference('sun',       54,  40,  20, 'the sun is gone', 'sun'),
    makeDifference('bird',      200, 50,  16, 'a bird appeared', 'bird'),
    makeDifference('smoke',     96,  64,  18, 'the chimney smoke is gone', 'smoke'),
    makeDifference('star',      330, 108, 16, 'a star appeared on the tree', 'tree star'),
    makeDifference('roof',      186, 118, 24, 'the roof changed colour', 'roof'),
    makeDifference('icicles',  262, 130, 18, 'an icicle is missing', 'icicle'),
    makeDifference('window',    48,  137, 16, 'the window went dark', 'window'),
    makeDifference('wreath',    77,  150, 15, 'the wreath is gone', 'wreath'),
    makeDifference('sign',      186, 168, 24, 'the village sign changed', 'sign'),
    makeDifference('catWin',    325, 137, 15, 'a cat appeared in the window', 'window cat'),
    makeDifference('lamp',      238, 180, 18, 'the lamp changed colour', 'lamp'),
    makeDifference('hat',       296, 196, 15, 'the snowman hat changed', 'snowman hat'),
    makeDifference('nose',      307, 211, 14, 'the carrot nose is gone', 'carrot nose'),
    makeDifference('buttons',   296, 233, 15, 'a snowman button is missing', 'button'),
    makeDifference('sled',      150, 272, 20, 'the sled changed colour', 'sled'),
    makeDifference('prints',    110, 294, 18, 'the footprints changed', 'footprints'),
    makeDifference('gift',      340, 284, 18, 'a gift appeared', 'gift'),
  ]),
  makeLevel('Beach Boardwalk', 330, 8808, [
    makeDifference('sun',       48,  36,  20, 'the sun is gone', 'sun'),
    makeDifference('gulls',     180, 42,  18, 'another gull appeared', 'gull'),
    makeDifference('kite',      298, 48,  20, 'the kite changed colour', 'kite'),
    makeDifference('kiteTail',  286, 92,  16, 'two kite bows are gone', 'kite bows'),
    makeDifference('sail',      150, 122, 22, 'the big sail changed colour', 'sail'),
    makeDifference('sail2',     262, 118, 20, 'the small sail shrank', 'small sail'),
    makeDifference('towerFlag', 82,  124, 14, 'the tower flag is gone', 'tower flag'),
    makeDifference('roof',      82,  150, 17, 'the tower roof changed colour', 'tower roof'),
    makeDifference('umbrella',  142, 196, 22, 'the umbrella stripes changed', 'umbrella'),
    makeDifference('cartSign',  200, 218, 22, 'the cart sign changed', 'cart sign'),
    makeDifference('scoop',     218, 200, 15, 'the ice-cream scoop changed colour', 'scoop'),
    makeDifference('umbrella2', 302, 192, 22, 'the far umbrella changed colour', 'far umbrella'),
    makeDifference('coconut',   348, 128, 17, 'a coconut is gone', 'coconut'),
    makeDifference('bucket',    140, 264, 16, 'the bucket changed colour', 'bucket'),
    makeDifference('castleFlag',98,  240, 15, 'the sandcastle flag is gone', 'castle flag'),
    makeDifference('starfish',  228, 266, 16, 'a starfish appeared', 'starfish'),
    makeDifference('towel',     196, 292, 22, 'the towel pattern changed', 'towel'),
    makeDifference('beachBall', 262, 290, 20, 'the beach ball changed colour', 'beach ball'),
    makeDifference('crab',      322, 272, 18, 'a crab appeared', 'crab'),
  ]),
];

function levelCount() { return LEVELS.length; }

function differencesOf(levelIndex) { return LEVELS[levelIndex].diffs; }

function totalDifferences() {
  return LEVELS.reduce((sum, lv) => sum + lv.diffs.length, 0);
}

function differenceById(levelIndex, id) {
  return LEVELS[levelIndex].diffs.find(d => d.id === id) || null;
}

function modificationSet(levelIndex) {
  return new Set(LEVELS[levelIndex].diffs.map(d => d.id));
}
