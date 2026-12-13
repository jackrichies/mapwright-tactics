// MAPWRIGHT unit data: 6 hero classes + 9 enemy kinds = 15 unit kinds.
// Every kind carries HP / MOVE / RANGE / DMG and one named ability the
// engine actually implements (see tactics-engine.js for the rules).
(function (root) {
  'use strict';

  var HERO_KINDS = {
    cartographer: {
      id: 'cartographer', name: 'Cartographer', short: 'CAR', side: 'hero',
      hp: 16, move: 4, range: 1, dmg: 4,
      ability: 'Inkwell', abilityText: 'Starts every map with +1 ink of each brush.',
      glyph: 'compass', blurb: 'Draws the battlefield, then fights on it.'
    },
    knight: {
      id: 'knight', name: 'Knight', short: 'KNI', side: 'hero',
      hp: 24, move: 3, range: 1, dmg: 5,
      ability: 'Shieldwall', abilityText: 'Adjacent allies take 1 less damage.',
      glyph: 'shield', blurb: 'A wall that walks where you point it.'
    },
    archer: {
      id: 'archer', name: 'Archer', short: 'ARC', side: 'hero',
      hp: 14, move: 4, range: 3, dmg: 5,
      ability: 'Longshot', abilityText: '+2 damage when the target is exactly 3 tiles away.',
      glyph: 'bow', blurb: 'Reads distance like a ruler.'
    },
    mage: {
      id: 'mage', name: 'Mage', short: 'MAG', side: 'hero',
      hp: 13, move: 3, range: 2, dmg: 6,
      ability: 'Inkfire', abilityText: 'Splashes 2 damage onto enemies beside the target.',
      glyph: 'flame', blurb: 'Burns with bottled midnight.'
    },
    cleric: {
      id: 'cleric', name: 'Cleric', short: 'CLE', side: 'hero',
      hp: 15, move: 4, range: 2, dmg: 3,
      ability: 'Mend', abilityText: 'Click a wounded ally in range to heal 6 instead of attacking.',
      glyph: 'leaf', blurb: 'Stitches heroes and maps alike.'
    },
    scout: {
      id: 'scout', name: 'Scout', short: 'SCO', side: 'hero',
      hp: 16, move: 5, range: 1, dmg: 4,
      ability: 'Swift', abilityText: 'Move 5, and mire never slows the Scout.',
      glyph: 'wing', blurb: 'First over every bridge you paint.'
    }
  };

  var ENEMY_KINDS = {
    raider: {
      id: 'raider', name: 'Raider', short: 'RAI', side: 'enemy',
      hp: 14, move: 4, range: 1, dmg: 4,
      ability: 'Rush', abilityText: 'Charges the nearest hero.',
      glyph: 'axe', blurb: 'Rust-red and impatient.'
    },
    spearman: {
      id: 'spearman', name: 'Spearman', short: 'SPE', side: 'enemy',
      hp: 16, move: 3, range: 2, dmg: 4,
      ability: 'Reach', abilityText: 'Strikes from 2 tiles away.',
      glyph: 'spear', blurb: 'Keeps heroes at spear length.'
    },
    bowman: {
      id: 'bowman', name: 'Bowman', short: 'BOW', side: 'enemy',
      hp: 12, move: 3, range: 3, dmg: 4,
      ability: 'Volley', abilityText: 'Shoots from 3 tiles away.',
      glyph: 'bow', blurb: 'A rust bow on the far bank.'
    },
    hexer: {
      id: 'hexer', name: 'Hexer', short: 'HEX', side: 'enemy',
      hp: 12, move: 3, range: 2, dmg: 5,
      ability: 'Piercing Hex', abilityText: 'Ignores forest cover.',
      glyph: 'hex', blurb: 'Curses slip between the pines.'
    },
    brute: {
      id: 'brute', name: 'Brute', short: 'BRU', side: 'enemy',
      hp: 26, move: 3, range: 1, dmg: 7,
      ability: 'Crush', abilityText: 'Slow, enormous hits.',
      glyph: 'fist', blurb: 'All shoulders, no mercy.'
    },
    wolf: {
      id: 'wolf', name: 'Wolf', short: 'WOL', side: 'enemy',
      hp: 12, move: 6, range: 1, dmg: 3,
      ability: 'Lunge', abilityText: 'Move 6 — it is already behind you.',
      glyph: 'wolf', blurb: 'Fast teeth on the margin.'
    },
    sapper: {
      id: 'sapper', name: 'Sapper', short: 'SAP', side: 'enemy',
      hp: 13, move: 4, range: 1, dmg: 3,
      ability: 'Unmake', abilityText: 'Destroys an adjacent painted tile instead of attacking.',
      glyph: 'hammer', blurb: 'Hates your handwriting.'
    },
    warden: {
      id: 'warden', name: 'Warden', short: 'WAR', side: 'enemy',
      hp: 30, move: 2, range: 1, dmg: 6,
      ability: 'Bulwark', abilityText: 'Takes 2 less damage from every hit.',
      glyph: 'tower', blurb: 'A gatehouse with opinions.'
    },
    atlasEater: {
      id: 'atlasEater', name: 'Atlas Eater', short: 'EATER', side: 'enemy',
      hp: 54, move: 2, range: 2, dmg: 8, size: 2,
      ability: 'Devour the Margin', abilityText: '2x2 boss. At half HP it enrages: +2 damage, move 3.',
      glyph: 'eye', blurb: 'It eats maps. Yours is next.'
    }
  };

  var BRUSHES = {
    bridge: {
      id: 'bridge', name: 'Bridge', key: 'Z', paintsOn: 'water',
      text: 'Paint on water. Anyone may cross it.'
    },
    wall: {
      id: 'wall', name: 'Wall', key: 'X', paintsOn: 'plain',
      text: 'Paint on plain. Blocks movement completely.'
    },
    forest: {
      id: 'forest', name: 'Forest', key: 'C', paintsOn: 'plain',
      text: 'Paint on plain. Cover: -2 damage taken, costs 2 to enter.'
    },
    mire: {
      id: 'mire', name: 'Mire', key: 'V', paintsOn: 'plain',
      text: 'Paint on plain. Costs 3 to enter. Slows a charge cold.'
    }
  };

  var api = {
    HERO_KINDS: HERO_KINDS,
    ENEMY_KINDS: ENEMY_KINDS,
    ALL_KINDS: Object.assign({}, HERO_KINDS, ENEMY_KINDS),
    BRUSHES: BRUSHES,
    HERO_ORDER: ['cartographer', 'knight', 'archer', 'mage', 'cleric', 'scout']
  };
  root.MW_UNITS = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
