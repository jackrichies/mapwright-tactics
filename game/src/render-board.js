// MAPWRIGHT board renderer: parchment atlas grid, procedural SVG glyph
// tokens that fill their tile, terrain art, move/attack/paint overlays,
// telegraphed intent badges, and the gold glow of fresh paint.
(function (root) {
  'use strict';
  var E = root.MW_ENGINE;
  var UNITS = root.MW_UNITS;

  // One bold glyph per unit kind, drawn as inline SVG (no image files).
  var GLYPHS = {
    compass: '<circle cx="24" cy="24" r="17" fill="none" stroke="currentColor" stroke-width="4"/><polygon points="24,9 29,24 24,39 19,24" fill="currentColor"/><circle cx="24" cy="24" r="3.5" fill="currentColor"/>',
    shield: '<path d="M24 5 L41 11 V24 C41 35 33 41 24 44 C15 41 7 35 7 24 V11 Z" fill="currentColor"/><path d="M24 12 L34 15.5 V24 C34 31 29.5 35.5 24 37.5 C18.5 35.5 14 31 14 24 V15.5 Z" fill="rgba(255,255,255,.35)"/>',
    bow: '<path d="M14 5 C30 14 30 34 14 43" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><line x1="14" y1="5" x2="14" y2="43" stroke="currentColor" stroke-width="2.5"/><line x1="12" y1="24" x2="40" y2="24" stroke="currentColor" stroke-width="4"/><polygon points="40,24 31,19 31,29" fill="currentColor"/>',
    flame: '<path d="M24 4 C28 14 38 18 38 30 A14 14 0 1 1 10 30 C10 20 18 16 20 8 C22 13 24 15 26 16 C25 11 24 8 24 4 Z" fill="currentColor"/>',
    leaf: '<path d="M40 8 C22 8 10 20 10 38 C28 38 40 26 40 8 Z" fill="currentColor"/><path d="M13 35 C20 26 28 18 37 11" stroke="rgba(255,255,255,.55)" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
    wing: '<path d="M6 36 C14 18 28 8 44 6 C42 22 32 34 14 40 L6 42 Z" fill="currentColor"/><path d="M12 34 C20 24 30 16 40 12" stroke="rgba(255,255,255,.5)" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
    axe: '<path d="M28 6 L42 14 L34 28 L24 20 Z" fill="currentColor"/><rect x="10" y="26" width="8" height="18" rx="3" transform="rotate(38 14 35)" fill="currentColor"/>',
    spear: '<polygon points="24,3 31,18 24,24 17,18" fill="currentColor"/><rect x="21.5" y="22" width="5" height="22" rx="2" fill="currentColor"/>',
    hex: '<polygon points="24,4 41,14 41,34 24,44 7,34 7,14" fill="currentColor"/><circle cx="24" cy="24" r="7" fill="rgba(255,255,255,.45)"/><circle cx="24" cy="24" r="3" fill="currentColor"/>',
    fist: '<rect x="10" y="16" width="28" height="24" rx="8" fill="currentColor"/><rect x="12" y="8" width="7" height="14" rx="3.5" fill="currentColor"/><rect x="21" y="6" width="7" height="16" rx="3.5" fill="currentColor"/><rect x="30" y="8" width="7" height="14" rx="3.5" fill="currentColor"/>',
    wolf: '<polygon points="8,6 18,16 30,16 40,6 42,24 32,40 24,44 16,40 6,24" fill="currentColor"/><circle cx="17" cy="25" r="3" fill="rgba(255,255,255,.7)"/><circle cx="31" cy="25" r="3" fill="rgba(255,255,255,.7)"/><polygon points="20,34 28,34 24,40" fill="rgba(255,255,255,.7)"/>',
    hammer: '<rect x="8" y="8" width="26" height="13" rx="3" fill="currentColor"/><rect x="19" y="18" width="7" height="25" rx="3" transform="rotate(-18 22 30)" fill="currentColor"/>',
    tower: '<path d="M12 44 V14 h6 V8 h5 v6 h5 V8 h5 v6 h5 v30 Z" fill="currentColor"/><rect x="20" y="28" width="8" height="16" rx="4" fill="rgba(255,255,255,.45)"/>',
    eye: '<path d="M3 24 C12 10 36 10 45 24 C36 38 12 38 3 24 Z" fill="currentColor"/><circle cx="24" cy="24" r="9" fill="rgba(255,255,255,.5)"/><circle cx="24" cy="24" r="4.5" fill="#2a0f0f"/>'
  };

  function glyphSvg(kindId, cls) {
    var kind = UNITS.ALL_KINDS[kindId];
    return '<svg class="glyph ' + (cls || '') + '" viewBox="0 0 48 48" aria-hidden="true">' +
      (GLYPHS[kind.glyph] || GLYPHS.compass) + '</svg>';
  }

  // Printed-atlas terrain art: pines, contour hills, wave rules, planks.
  var TERRAIN_ART = {
    forest: '<svg class="tart" viewBox="0 0 64 64"><polygon points="20,8 32,34 8,34" fill="#2e6b4f"/><polygon points="42,16 54,42 30,42" fill="#255c43"/><polygon points="24,30 36,54 12,54" fill="#357a59"/><rect x="18" y="34" width="4" height="8" fill="#5b4232"/><rect x="40" y="42" width="4" height="8" fill="#5b4232"/></svg>',
    hill: '<svg class="tart" viewBox="0 0 64 64" fill="none" stroke="#a97e4f" stroke-width="3"><path d="M8 48 C20 30 44 30 56 48"/><path d="M16 48 C24 37 40 37 48 48"/><path d="M25 48 C29 42 35 42 39 48"/></svg>',
    water: '<svg class="tart" viewBox="0 0 64 64" fill="none" stroke="rgba(255,255,255,.65)" stroke-width="3.5" stroke-linecap="round"><path d="M6 20 q7 -6 14 0 q7 6 14 0 q7 -6 14 0 q5 4 10 1"/><path d="M6 38 q7 -6 14 0 q7 6 14 0 q7 -6 14 0 q5 4 10 1"/><path d="M12 54 q7 -6 14 0 q7 6 14 0"/></svg>',
    bridge: '<svg class="tart" viewBox="0 0 64 64"><rect x="2" y="14" width="60" height="36" rx="4" fill="#9a6b43"/><g stroke="#6e4a2c" stroke-width="3"><line x1="14" y1="14" x2="14" y2="50"/><line x1="26" y1="14" x2="26" y2="50"/><line x1="38" y1="14" x2="38" y2="50"/><line x1="50" y1="14" x2="50" y2="50"/></g><rect x="2" y="14" width="60" height="6" fill="#b58555"/><rect x="2" y="44" width="60" height="6" fill="#b58555"/></svg>',
    wall: '<svg class="tart" viewBox="0 0 64 64"><rect x="6" y="12" width="52" height="40" rx="3" fill="#7d7468"/><g stroke="#575046" stroke-width="3"><line x1="6" y1="25" x2="58" y2="25"/><line x1="6" y1="38" x2="58" y2="38"/><line x1="22" y1="12" x2="22" y2="25"/><line x1="42" y1="12" x2="42" y2="25"/><line x1="32" y1="25" x2="32" y2="38"/><line x1="22" y1="38" x2="22" y2="52"/><line x1="42" y1="38" x2="42" y2="52"/></g></svg>',
    mire: '<svg class="tart" viewBox="0 0 64 64"><ellipse cx="22" cy="26" rx="15" ry="9" fill="#5c6644"/><ellipse cx="42" cy="42" rx="16" ry="10" fill="#4d5739"/><ellipse cx="40" cy="20" rx="9" ry="6" fill="#6b7550"/><circle cx="26" cy="24" r="3" fill="#8a9468"/><circle cx="44" cy="40" r="3.5" fill="#8a9468"/></svg>',
    exit: '<svg class="tart" viewBox="0 0 64 64"><g stroke="#b8860b" stroke-width="8" stroke-linecap="round"><line x1="16" y1="16" x2="48" y2="48"/><line x1="48" y1="16" x2="16" y2="48"/></g></svg>',
    plain: ''
  };

  function intentBadge(battle, enemy, intent) {
    if (!intent || battle.phase !== 'player') return '';
    if (intent.action === 'attack') {
      var target = E.byUid(battle, intent.targetUid);
      var tName = target ? UNITS.ALL_KINDS[target.kind].short : '?';
      return '<div class="intent attack" title="Will hit ' + tName + ' for ' + intent.dmg + '">HIT ' +
        intent.dmg + '&rarr;' + tName + '</div>';
    }
    if (intent.action === 'unmake') {
      return '<div class="intent unmake" title="Will destroy your painted ' + intent.brush + '">UNMAKE!</div>';
    }
    if (intent.action === 'advance') {
      return '<div class="intent advance" title="Advancing">&raquo; ADVANCE</div>';
    }
    return '<div class="intent advance" title="Holding position">&#183;&#183;&#183;</div>';
  }

  function unitToken(battle, unit, state, intents) {
    var kind = UNITS.ALL_KINDS[unit.kind];
    var size = E.sizeOf(unit);
    var hpPct = Math.max(0, Math.round(100 * unit.hp / unit.maxHp));
    var classes = ['unit', unit.side];
    if (size > 1) classes.push('boss');
    if (unit.uid === state.selectedUid) classes.push('selected');
    if (unit.side === 'hero' && unit.acted) classes.push('acted');
    if (unit.enraged) classes.push('enraged');
    if (state.flashUid === unit.uid) classes.push('flash');
    var badge = unit.side === 'enemy' ? intentBadge(battle, unit, intents[unit.uid]) : '';
    return '<div class="' + classes.join(' ') + '" data-uid="' + unit.uid + '">' +
      badge +
      '<div class="token">' + glyphSvg(unit.kind) + '</div>' +
      '<div class="uname">' + kind.name.toUpperCase() + '</div>' +
      '<div class="hpbar"><div class="hpfill" style="width:' + hpPct + '%"></div>' +
      '<span class="hpnum">' + unit.hp + '</span></div>' +
      '</div>';
  }

  // state: {selectedUid, brushMode, moveTiles:Set, attackTiles:Set,
  //         paintTiles:Set, healTiles:Set, flashUid}
  function renderBoard(state) {
    var battle = state.battle;
    var intents = battle.phase === 'player' ? E.computeIntents(battle) : {};
    var html = '<div class="board-frame">';
    html += '<div class="ruler-top">' + 'ABCDEFGHIJK'.split('').map(function (c) {
      return '<span>' + c + '</span>';
    }).join('') + '</div>';
    html += '<div class="board-rows">';
    html += '<div class="ruler-left">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) {
      return '<span>' + n + '</span>';
    }).join('') + '</div>';
    html += '<div class="board" id="board">';
    for (var y = 0; y < 9; y++) {
      for (var x = 0; x < 11; x++) {
        var k = E.key(x, y);
        var terrain = E.terrainAt(battle, x, y);
        var painted = battle.painted[k];
        var classes = ['tile', 't-' + terrain];
        if ((x + y) % 2 === 0) classes.push('checker');
        if (painted) classes.push('painted');
        if (battle.freshPaint === k) classes.push('fresh');
        if (state.moveTiles && state.moveTiles.has(k)) classes.push('can-move');
        if (state.attackTiles && state.attackTiles.has(k)) classes.push('can-attack');
        if (state.healTiles && state.healTiles.has(k)) classes.push('can-heal');
        if (state.paintTiles && state.paintTiles.has(k)) classes.push('can-paint');
        html += '<div class="' + classes.join(' ') + '" data-x="' + x + '" data-y="' + y + '">' +
          (TERRAIN_ART[terrain] || '') +
          (painted ? '<div class="paint-stamp" title="Painted ' + painted + '">&#9998;</div>' : '') +
          '</div>';
      }
    }
    // Units overlay the grid so the 2x2 boss can span its footprint.
    E.alive(battle).forEach(function (unit) {
      var size = E.sizeOf(unit);
      html += '<div class="unit-slot" style="left:' + (unit.x * 64) + 'px;top:' + (unit.y * 64) +
        'px;width:' + (size * 64) + 'px;height:' + (size * 64) + 'px">' +
        unitToken(battle, unit, state, intents) + '</div>';
    });
    html += '</div></div></div>';
    return html;
  }

  root.MW_BOARD = { renderBoard: renderBoard, glyphSvg: glyphSvg, GLYPHS: GLYPHS };
})(typeof window !== 'undefined' ? window : globalThis);
