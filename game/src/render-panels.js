// MAPWRIGHT panels: turn-order ribbon, brush palette with ink stock,
// selected-unit card, intent legend, campaign atlas, end screens, help.
// Every system is named in the HUD so a screenshot reads at a glance.
(function (root) {
  'use strict';
  var E = root.MW_ENGINE;
  var UNITS = root.MW_UNITS;
  var MAPS = root.MW_MAPS.MAPS;
  var glyphSvg = root.MW_BOARD.glyphSvg;

  var BRUSH_ICONS = { bridge: '&#8776;', wall: '&#9638;', forest: '&#9650;', mire: '&#9679;' };

  // Turn order: heroes in squad order, then the enemy force. The active
  // hero glows, acted heroes dim, dead units cross out.
  function renderRibbon(state) {
    var battle = state.battle;
    var order = E.alive(battle, 'hero').concat(
      battle.units.filter(function (u) { return u.side === 'hero' && u.hp <= 0; }),
      E.alive(battle, 'enemy')
    );
    var chips = order.map(function (u) {
      var kind = UNITS.ALL_KINDS[u.kind];
      var cls = ['chip', u.side];
      if (u.uid === state.selectedUid) cls.push('active');
      if (u.side === 'hero' && u.acted) cls.push('acted');
      if (u.hp <= 0) cls.push('dead');
      return '<div class="' + cls.join(' ') + '" data-action="select" data-uid="' + u.uid + '">' +
        glyphSvg(u.kind, 'chip-glyph') +
        '<span class="chip-name">' + kind.short + '</span>' +
        '<span class="chip-hp">' + Math.max(0, u.hp) + '</span></div>';
    }).join('');
    var phaseLabel = battle.phase === 'player' ? 'YOUR TURN'
      : battle.phase === 'enemy' ? 'ENEMY TURN' : battle.phase.toUpperCase();
    return '<div class="ribbon"><div class="ribbon-turn">TURN ' + battle.turn +
      '<span class="ribbon-phase">' + phaseLabel + '</span></div>' +
      '<div class="ribbon-chips">' + chips + '</div></div>';
  }

  function renderLeftPanel(state) {
    var battle = state.battle;
    var def = battle.def;
    var objective = def.objective.text;
    if (def.objective.type === 'survive') {
      objective += ' — ' + Math.max(0, def.objective.turns - battle.turn + 1) + ' to go';
    }
    var brushes = Object.keys(UNITS.BRUSHES).map(function (id) {
      var brush = UNITS.BRUSHES[id];
      var ink = battle.ink[id] || 0;
      var cls = ['brush'];
      if (state.brushMode === id) cls.push('armed');
      if (ink <= 0 || battle.paintUsed) cls.push('spent');
      return '<button class="' + cls.join(' ') + '" data-action="brush" data-brush="' + id + '">' +
        '<span class="brush-icon brush-' + id + '">' + BRUSH_ICONS[id] + '</span>' +
        '<span class="brush-name">' + brush.name + '</span>' +
        '<span class="brush-ink">INK ' + ink + '</span>' +
        '<span class="brush-key">' + brush.key + '</span></button>';
    }).join('');
    var paintState = battle.paintUsed
      ? '<div class="paint-state done">Painted this turn &#10003;</div>'
      : '<div class="paint-state">Paint ONE tile this turn</div>';
    return '<aside class="panel left">' +
      '<div class="logo">MAP<span>WRIGHT</span></div>' +
      '<div class="logo-sub">paint the battlefield</div>' +
      '<div class="map-card"><div class="map-count">MAP ' + (battle.mapIndex + 1) + ' / 7</div>' +
      '<div class="map-name">' + def.name + '</div>' +
      '<div class="objective">&#9873; ' + objective + '</div>' +
      '<div class="map-intro">' + def.intro + '</div></div>' +
      '<div class="brush-title">TERRAIN BRUSHES</div>' + brushes + paintState +
      '<div class="brush-help">' + (state.brushMode
        ? UNITS.BRUSHES[state.brushMode].text + ' Click a glowing tile.'
        : 'Arm a brush, then click a tile. Painted terrain changes ranges, cover and enemy paths at once.') +
      '</div>' +
      '<div class="campaign-mini">' + MAPS.map(function (m, i) {
        var cls = i < state.campaign.cleared ? 'done' : i === battle.mapIndex ? 'now' : 'todo';
        return '<span class="pip ' + cls + '" title="' + m.name + '">' + (i + 1) + '</span>';
      }).join('') + '<span class="pip-label">CAMPAIGN</span></div>' +
      '</aside>';
  }

  function statRow(label, value) {
    return '<div class="stat"><span>' + label + '</span><b>' + value + '</b></div>';
  }

  function renderRightPanel(state) {
    var battle = state.battle;
    var unit = state.selectedUid ? E.byUid(battle, state.selectedUid) : null;
    var card;
    if (unit && unit.hp > 0) {
      var kind = UNITS.ALL_KINDS[unit.kind];
      var hpPct = Math.round(100 * unit.hp / unit.maxHp);
      card = '<div class="unit-card ' + unit.side + '">' +
        '<div class="unit-card-head">' + glyphSvg(unit.kind, 'card-glyph') +
        '<div><div class="unit-card-name">' + kind.name + '</div>' +
        '<div class="unit-card-class">' + (unit.side === 'hero' ? 'HERO' : 'ENEMY') +
        (unit.enraged ? ' · ENRAGED' : '') + '</div></div></div>' +
        '<div class="card-hpbar"><div class="card-hpfill" style="width:' + hpPct + '%"></div>' +
        '<span>HP ' + unit.hp + ' / ' + unit.maxHp + '</span></div>' +
        '<div class="stats">' +
        statRow('MOVE', E.moveOf(unit)) +
        statRow('RANGE', E.rangeOf(battle, unit)) +
        statRow('DMG', E.dmgOf(unit)) +
        '</div>' +
        '<div class="ability"><b>' + kind.ability + '</b> — ' + kind.abilityText + '</div>' +
        '<div class="blurb">' + kind.blurb + '</div></div>';
    } else {
      card = '<div class="unit-card empty">Select a hero to see move range and attack diamond.</div>';
    }
    var log = state.log.slice(-5).map(function (line) {
      return '<div class="log-line">' + line + '</div>';
    }).join('');
    return '<aside class="panel right">' + card +
      '<div class="legend"><div class="legend-title">ENEMY INTENTS</div>' +
      '<div><span class="intent attack sample">HIT 5&rarr;KNI</span> will hit that hero for 5</div>' +
      '<div><span class="intent unmake sample">UNMAKE!</span> sapper destroys painted tile</div>' +
      '<div><span class="intent advance sample">&raquo; ADVANCE</span> advancing, no target yet</div>' +
      '<div class="legend-note">Intents recompute the instant you paint.</div></div>' +
      '<div class="log">' + log + '</div>' +
      '<div class="actions">' +
      '<button class="btn wait" data-action="wait">Wait <span>W</span></button>' +
      '<button class="btn end" data-action="end-turn">End Turn <span>E</span></button>' +
      '<button class="btn help" data-action="help">Help <span>H</span></button>' +
      '</div>' +
      '<div class="controls-hint">Click hero &rarr; blue move &rarr; red attack &middot; Tab next hero &middot; 1-6 select &middot; Z X C V brushes</div>' +
      '</aside>';
  }

  // The campaign atlas: seven pages, cleared ones stamped, next glowing.
  function renderAtlas(state) {
    var cleared = state.campaign.cleared;
    var pages = MAPS.map(function (m, i) {
      var cls = i < cleared ? 'cleared' : i === cleared ? 'next' : 'locked';
      var stamp = i < cleared ? '<div class="stamp">CLEARED</div>'
        : i === cleared ? '<div class="stamp next-stamp">NEXT PAGE</div>' : '';
      return '<div class="atlas-page ' + cls + '">' +
        '<div class="atlas-num">MAP ' + (i + 1) + ' / 7</div>' +
        '<div class="atlas-name">' + m.name + '</div>' +
        '<div class="atlas-obj">&#9873; ' + m.objective.text + '</div>' +
        '<div class="atlas-intro">' + m.intro + '</div>' + stamp + '</div>';
    }).join('');
    var squad = UNITS.HERO_ORDER.map(function (kindId) {
      var kind = UNITS.HERO_KINDS[kindId];
      var hp = state.campaign.heroHp[kindId];
      var shown = hp === undefined ? kind.hp : Math.max(0, hp);
      return '<div class="squad-chip">' + glyphSvg(kindId, 'chip-glyph') +
        '<span>' + kind.name + '</span><b>HP ' + shown + '/' + kind.hp + '</b></div>';
    }).join('');
    return '<div class="screen atlas"><div class="logo big">MAP<span>WRIGHT</span></div>' +
      '<div class="logo-sub big">paint one tile of terrain every turn to bend the battlefield</div>' +
      '<div class="atlas-grid">' + pages + '</div>' +
      '<div class="squad-row">' + squad + '</div>' +
      '<button class="btn end big-btn" data-action="start-map">' +
      (cleared === 0 ? 'Open Map 1 — The Inkwell Ford' : 'Continue — Map ' + (cleared + 1)) +
      '</button>' +
      '<div class="controls-hint">Survivors mend 40% between maps. Fallen heroes are redrawn at half HP.</div></div>';
  }

  function renderEndScreen(state) {
    var c = state.campaign;
    if (state.screen === 'victory') {
      var rating = c.tilesPainted >= 18 ? 'S — Master Cartographer'
        : c.tilesPainted >= 12 ? 'A — Atlas Wright'
        : c.tilesPainted >= 7 ? 'B — Field Sketcher' : 'C — Margin Doodler';
      var strip = MAPS.map(function (m, i) {
        return '<div class="atlas-page cleared"><div class="atlas-num">MAP ' + (i + 1) + ' / 7</div>' +
          '<div class="atlas-name">' + m.name + '</div><div class="stamp">CLEARED</div></div>';
      }).join('');
      return '<div class="screen end victory"><div class="end-title">THE ATLAS IS WHOLE</div>' +
        '<div class="end-sub">The Atlas Eater is slain. Every page you painted still holds.</div>' +
        '<div class="atlas-strip">' + strip + '</div>' +
        '<div class="end-stats">' +
        statRow('MAPS CLEARED', '7 / 7') +
        statRow('TOTAL TURNS', c.totalTurns) +
        statRow('TILES PAINTED', c.tilesPainted) +
        statRow('HEROES STANDING', c.survivors + ' / 6') +
        statRow('RATING', rating) +
        '</div><button class="btn end big-btn" data-action="restart">Draw a new atlas</button></div>';
    }
    if (state.screen === 'defeat') {
      return '<div class="screen end defeat"><div class="end-title">THE PAGE IS TORN</div>' +
        '<div class="end-sub">Your squad fell on Map ' + (state.battle.mapIndex + 1) +
        ' — ' + state.battle.def.name + '. The ink remembers. Try again.</div>' +
        '<div class="end-stats">' +
        statRow('MAP REACHED', (state.battle.mapIndex + 1) + ' / 7') +
        statRow('TILES PAINTED', c.tilesPainted) +
        statRow('TOTAL TURNS', c.totalTurns) +
        '</div><button class="btn end big-btn" data-action="retry-map">Retry this map</button></div>';
    }
    if (state.screen === 'map-clear') {
      return '<div class="screen end clear"><div class="end-title">PAGE COMPLETE</div>' +
        '<div class="end-sub">' + state.battle.def.name + ' is yours. ' +
        state.campaign.survivors + ' heroes standing, ' + state.battle.tilesPainted +
        ' tiles painted this map.</div>' +
        '<button class="btn end big-btn" data-action="to-atlas">Back to the atlas</button></div>';
    }
    return '';
  }

  function renderHelp() {
    return '<div class="screen help-screen"><div class="end-title">HOW TO PLAY</div>' +
      '<div class="help-cols">' +
      '<div><h3>Your turn</h3><p>Each hero acts once: click a hero, click a blue tile to move, then click a red-ringed enemy to attack — or press W to Wait. Tab cycles heroes, 1-6 selects directly.</p>' +
      '<h3>Paint terrain</h3><p>Once per turn, arm a brush (Z Bridge, X Wall, C Forest, V Mire) and click a glowing tile. Bridges cross water, walls block paths, forests give cover (-2 damage), mire costs 3 to enter. Ink is limited per map; the Cartographer brings +1 of each.</p></div>' +
      '<div><h3>Read intents</h3><p>The badge above each enemy is its exact plan: damage and target, UNMAKE for sappers about to destroy your paint, or advancing. Paint a wall and watch intents re-route instantly.</p>' +
      '<h3>Terrain</h3><p>Forest: cover, cost 2. Hill: +1 range, cost 2. Water: impassable without a bridge. Sappers destroy adjacent painted tiles. The Atlas Eater enrages at half HP.</p>' +
      '<h3>Campaign</h3><p>7 maps: rout, survive, reach the exit, slay the boss. Survivors mend 40% between maps; the fallen return at half HP. E ends your turn, H toggles this help.</p></div>' +
      '</div><button class="btn end big-btn" data-action="help">Back to the battle</button></div>';
  }

  root.MW_PANELS = {
    renderRibbon: renderRibbon,
    renderLeftPanel: renderLeftPanel,
    renderRightPanel: renderRightPanel,
    renderAtlas: renderAtlas,
    renderEndScreen: renderEndScreen,
    renderHelp: renderHelp
  };
})(typeof window !== 'undefined' ? window : globalThis);
