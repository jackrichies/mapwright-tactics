// MAPWRIGHT campaign data: 7 hand-drawn maps on an 11x9 atlas grid.
// Terrain letters: . plain   F forest (cover)   H hill (+1 range)
//                  ~ water    M mire (slow)      X exit tile
// Objectives mix rout / survive N turns / reach the exit / slay the boss,
// so the campaign bends differently on every page and then it ends.
(function (root) {
  'use strict';

  var MAPS = [
    {
      name: 'The Inkwell Ford',
      objective: { type: 'rout', text: 'Rout the ford guard' },
      ink: { bridge: 2, wall: 1, forest: 1, mire: 1 },
      terrain: [
        '....F~.....',
        '..F..~..F..',
        '.....~.....',
        '.H...~...H.',
        '.....~.....',
        '..F..~..F..',
        '.....~.....',
        '.F...~...F.',
        '....F~.....'
      ],
      heroes: [[1, 3], [2, 4], [1, 5], [2, 2], [1, 6], [2, 6]],
      enemies: [
        ['raider', 8, 3], ['spearman', 9, 4], ['bowman', 9, 2], ['raider', 8, 6]
      ],
      intro: 'A river with no crossing. Paint one.'
    },
    {
      name: 'Pineledger Wood',
      objective: { type: 'rout', text: 'Rout the pine ambush' },
      ink: { bridge: 0, wall: 2, forest: 2, mire: 2 },
      terrain: [
        '.FF...FF...',
        'FF..H..FF..',
        '.F.....F.H.',
        '...FF.F....',
        '.H.F...F.F.',
        '....F.FF...',
        '..F....H.F.',
        '.FF..F...F.',
        '...F...FF..'
      ],
      heroes: [[1, 3], [2, 4], [1, 5], [2, 2], [1, 6], [3, 4]],
      enemies: [
        ['raider', 8, 2], ['wolf', 9, 4], ['spearman', 8, 5],
        ['bowman', 10, 3], ['hexer', 9, 6], ['raider', 7, 7]
      ],
      intro: 'Cover is everywhere. Hexers ignore it.'
    },
    {
      name: 'Hill of Margins',
      objective: { type: 'survive', turns: 5, text: 'Survive 5 turns on the hill' },
      ink: { bridge: 0, wall: 3, forest: 1, mire: 3 },
      terrain: [
        '...........',
        '.F..F.F..F.',
        '....HHH....',
        '.F..HHH..F.',
        '....H.H....',
        '.F..HHH..F.',
        '....HHH....',
        '.F..F.F..F.',
        '...........'
      ],
      heroes: [[5, 3], [4, 4], [6, 4], [5, 5], [4, 3], [6, 5]],
      enemies: [
        ['wolf', 0, 0], ['raider', 10, 0], ['bowman', 5, 0],
        ['brute', 0, 8], ['raider', 10, 8], ['wolf', 10, 4], ['spearman', 0, 4]
      ],
      intro: 'Hold the high margin. Paint the approaches shut.'
    },
    {
      name: 'The Drowned Causeway',
      objective: { type: 'reach', text: 'Reach the exit tile (gold X)' },
      ink: { bridge: 3, wall: 1, forest: 1, mire: 1 },
      terrain: [
        '....~~...FX',
        '..F.~~..F..',
        '....~~.....',
        '~~~~~~..~~~',
        '....F......',
        '..~~....F..',
        '..~~..~~...',
        '~~~~..~~~~~',
        '.....F.....'
      ],
      heroes: [[0, 8], [1, 8], [2, 8], [3, 8], [6, 8], [7, 8]],
      enemies: [
        ['spearman', 6, 2], ['bowman', 8, 1], ['hexer', 4, 4],
        ['wolf', 9, 5], ['sapper', 5, 6]
      ],
      intro: 'The road drowned. Redraw it, tile by tile.'
    },
    {
      name: 'Ford of the Rust Guard',
      objective: { type: 'rout', text: 'Rout the Rust Guard' },
      ink: { bridge: 3, wall: 2, forest: 2, mire: 2 },
      terrain: [
        '...F.~~..F.',
        '.H...~~....',
        '....F~~.H..',
        '..F..~~....',
        '.....~~.F..',
        '.H...~~....',
        '....F~~..F.',
        '..F..~~.H..',
        '...F.~~....'
      ],
      heroes: [[2, 3], [3, 4], [2, 5], [1, 4], [2, 6], [4, 4]],
      enemies: [
        ['raider', 8, 3], ['spearman', 9, 4], ['bowman', 10, 2],
        ['brute', 8, 6], ['hexer', 9, 7], ['wolf', 7, 1], ['sapper', 9, 5]
      ],
      intro: 'Two tiles of river, one painted bridge, no retreat.'
    },
    {
      name: 'The Mire Atlas',
      objective: { type: 'survive', turns: 6, text: 'Survive 6 turns in the mire' },
      ink: { bridge: 1, wall: 2, forest: 2, mire: 2 },
      terrain: [
        '..M....M...',
        '.F..MM..F..',
        '....M......',
        '.M..FF..M..',
        '....FF.....',
        '..M....M.F.',
        '.F..MM.....',
        '....M..M...',
        '..M....F...'
      ],
      heroes: [[4, 3], [5, 4], [4, 5], [3, 4], [5, 3], [6, 4]],
      enemies: [
        ['sapper', 0, 2], ['warden', 10, 4], ['brute', 9, 7],
        ['hexer', 10, 1], ['bowman', 0, 7], ['wolf', 10, 8],
        ['raider', 0, 0], ['sapper', 9, 0]
      ],
      intro: 'Sappers unmake your work. Guard the wet ink.'
    },
    {
      name: 'Where the Atlas Ends',
      objective: { type: 'boss', text: 'Slay the Atlas Eater' },
      ink: { bridge: 2, wall: 3, forest: 2, mire: 2 },
      terrain: [
        '...F~......',
        '.H..~..F...',
        '....~......',
        '..F.~...F..',
        '...........',
        '..F.~...F..',
        '....~......',
        '.H..~..F...',
        '...F~......'
      ],
      heroes: [[1, 3], [2, 4], [1, 5], [2, 2], [1, 6], [3, 4]],
      enemies: [
        ['atlasEater', 8, 3], ['warden', 7, 5], ['hexer', 10, 1],
        ['bowman', 10, 7], ['sapper', 6, 2], ['spearman', 7, 6]
      ],
      intro: 'It eats maps. Wall it in and finish the page.'
    }
  ];

  var api = { MAPS: MAPS, GRID_W: 11, GRID_H: 9 };
  root.MW_MAPS = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
