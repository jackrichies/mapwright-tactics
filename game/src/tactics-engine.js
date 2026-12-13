// MAPWRIGHT tactics engine: pure battle logic, no DOM.
// Terrain painting, Dijkstra move ranges over terrain costs, attack
// diamonds, telegraphed enemy intents (the exact plan each enemy will
// execute), greedy enemy AI that respects painted terrain, objectives.
// Loads in the browser (window.MW_ENGINE) and in Node for playtests.
(function (root) {
  'use strict';
  var UNITS = root.MW_UNITS;
  var MAPDATA = root.MW_MAPS;
  var W = MAPDATA.GRID_W, H = MAPDATA.GRID_H;
  var CHAR_TERRAIN = { '.': 'plain', 'F': 'forest', 'H': 'hill', '~': 'water', 'M': 'mire', 'X': 'exit' };

  function key(x, y) { return x + ',' + y; }
  function inGrid(x, y) { return x >= 0 && y >= 0 && x < W && y < H; }
  function kindOf(unit) { return UNITS.ALL_KINDS[unit.kind]; }
  function sizeOf(unit) { return kindOf(unit).size || 1; }

  function footprint(unit, ax, ay) {
    var s = sizeOf(unit), tiles = [];
    var x = ax === undefined ? unit.x : ax, y = ay === undefined ? unit.y : ay;
    for (var dy = 0; dy < s; dy++) for (var dx = 0; dx < s; dx++) tiles.push([x + dx, y + dy]);
    return tiles;
  }

  function baseTerrain(battle, x, y) {
    return CHAR_TERRAIN[battle.def.terrain[y].charAt(x)] || 'plain';
  }
  // Painted terrain overrides the printed map: that is the whole game.
  function terrainAt(battle, x, y) {
    var painted = battle.painted[key(x, y)];
    return painted || baseTerrain(battle, x, y);
  }

  function moveCost(battle, unit, x, y) {
    var t = terrainAt(battle, x, y);
    if (t === 'water' || t === 'wall') return Infinity;
    if (t === 'forest' || t === 'hill') return 2;
    if (t === 'mire') return unit.kind === 'scout' ? 1 : 3;
    return 1; // plain, bridge, exit
  }

  function unitAt(battle, x, y) {
    for (var i = 0; i < battle.units.length; i++) {
      var u = battle.units[i];
      if (u.hp <= 0) continue;
      var tiles = footprint(u);
      for (var j = 0; j < tiles.length; j++) if (tiles[j][0] === x && tiles[j][1] === y) return u;
    }
    return null;
  }
  function alive(battle, side) {
    return battle.units.filter(function (u) { return u.hp > 0 && (!side || u.side === side); });
  }
  function byUid(battle, uid) {
    return battle.units.filter(function (u) { return u.uid === uid; })[0] || null;
  }

  function moveOf(unit) {
    var m = kindOf(unit).move;
    if (unit.kind === 'atlasEater' && unit.enraged) m += 1;
    return m;
  }
  function dmgOf(unit) {
    var d = kindOf(unit).dmg;
    if (unit.kind === 'atlasEater' && unit.enraged) d += 2;
    return d;
  }
  // Standing on a hill stretches your range by one tile.
  function rangeOf(battle, unit, ax, ay) {
    var r = kindOf(unit).range;
    var tiles = footprint(unit, ax, ay);
    for (var i = 0; i < tiles.length; i++) {
      if (terrainAt(battle, tiles[i][0], tiles[i][1]) === 'hill') return r + 1;
    }
    return r;
  }
  function distBetween(aTiles, bTiles) {
    var best = Infinity;
    aTiles.forEach(function (a) {
      bTiles.forEach(function (b) {
        var d = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
        if (d < best) best = d;
      });
    });
    return best;
  }

  // Dijkstra over terrain costs. Allies may be passed through, enemies
  // block, nobody may stop on an occupied tile. Returns Map key->cost.
  function reachableTiles(battle, unit) {
    var budget = moveOf(unit);
    var dist = new Map();
    var start = key(unit.x, unit.y);
    dist.set(start, 0);
    var frontier = [[unit.x, unit.y, 0]];
    while (frontier.length) {
      frontier.sort(function (a, b) { return a[2] - b[2]; });
      var cur = frontier.shift();
      if (cur[2] > dist.get(key(cur[0], cur[1]))) continue;
      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (var i = 0; i < dirs.length; i++) {
        var nx = cur[0] + dirs[i][0], ny = cur[1] + dirs[i][1];
        var tiles = footprint(unit, nx, ny);
        var fits = tiles.every(function (t) { return inGrid(t[0], t[1]); });
        if (!fits) continue;
        var step = 0, blocked = false;
        for (var j = 0; j < tiles.length; j++) {
          var c = moveCost(battle, unit, tiles[j][0], tiles[j][1]);
          if (!isFinite(c)) { blocked = true; break; }
          if (c > step) step = c;
          var occ = unitAt(battle, tiles[j][0], tiles[j][1]);
          if (occ && occ !== unit && occ.side !== unit.side) { blocked = true; break; }
        }
        if (blocked) continue;
        var nd = cur[2] + step;
        if (nd > budget) continue;
        var k = key(nx, ny);
        if (dist.has(k) && dist.get(k) <= nd) continue;
        dist.set(k, nd);
        frontier.push([nx, ny, nd]);
      }
    }
    // Destinations must be unoccupied (passing through allies is fine).
    var result = new Map();
    dist.forEach(function (cost, k) {
      var parts = k.split(','), x = +parts[0], y = +parts[1];
      var free = footprint(unit, x, y).every(function (t) {
        var occ = unitAt(battle, t[0], t[1]);
        return !occ || occ === unit;
      });
      if (free) result.set(k, cost);
    });
    return result;
  }

  // The attack diamond from a (possibly hypothetical) position.
  function attackTilesFrom(battle, unit, ax, ay) {
    var r = rangeOf(battle, unit, ax, ay);
    var mine = footprint(unit, ax, ay);
    var tiles = [];
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var d = distBetween(mine, [[x, y]]);
      if (d >= 1 && d <= r) tiles.push([x, y]);
    }
    return tiles;
  }
  function canAttackFrom(battle, unit, ax, ay, target) {
    var d = distBetween(footprint(unit, ax, ay), footprint(target));
    return d >= 1 && d <= rangeOf(battle, unit, ax, ay);
  }

  // Fixed damage, then terrain and ability modifiers. Minimum 1.
  function damageAgainst(battle, attacker, target) {
    var d = dmgOf(attacker);
    var dist = distBetween(footprint(attacker), footprint(target));
    if (attacker.kind === 'archer' && dist === 3) d += 2; // Longshot
    var tTiles = footprint(target);
    var inForest = tTiles.some(function (t) { return terrainAt(battle, t[0], t[1]) === 'forest'; });
    if (inForest && attacker.kind !== 'hexer') d -= 2; // forest cover
    if (target.side === 'hero' && target.kind !== 'knight') {
      var guarded = alive(battle, 'hero').some(function (u) {
        return u.kind === 'knight' && distBetween(footprint(u), tTiles) === 1;
      });
      if (guarded) d -= 1; // Shieldwall
    }
    if (target.kind === 'warden') d -= 2; // Bulwark
    return Math.max(1, d);
  }

  function applyDamage(battle, target, amount, events, sourceUid) {
    target.hp = Math.max(0, target.hp - amount);
    events.push({ type: 'hit', uid: target.uid, amount: amount, hpLeft: target.hp, sourceUid: sourceUid });
    if (target.kind === 'atlasEater' && !target.enraged && target.hp > 0 && target.hp <= target.maxHp / 2) {
      target.enraged = true;
      events.push({ type: 'enrage', uid: target.uid });
    }
    if (target.hp <= 0) events.push({ type: 'death', uid: target.uid, kind: target.kind, side: target.side });
  }

  // A hero (or enemy) attack, including Mage Inkfire splash.
  function applyAttack(battle, attacker, target) {
    var events = [];
    var dmg = damageAgainst(battle, attacker, target);
    applyDamage(battle, target, dmg, events, attacker.uid);
    if (attacker.kind === 'mage') {
      alive(battle, 'enemy').forEach(function (e) {
        if (e !== target && distBetween(footprint(e), footprint(target)) === 1) {
          applyDamage(battle, e, 2, events, attacker.uid);
        }
      });
    }
    checkEnd(battle);
    return events;
  }

  function applyHeal(battle, healer, target) {
    var amount = Math.min(6, target.maxHp - target.hp);
    target.hp += amount;
    return [{ type: 'heal', uid: target.uid, amount: amount, hpLeft: target.hp, sourceUid: healer.uid }];
  }

  // Painting: once per player turn, from a limited ink stock, only onto
  // the terrain each brush belongs on, never under a unit.
  function paintError(battle, brushId, x, y) {
    var brush = UNITS.BRUSHES[brushId];
    if (!brush) return 'Unknown brush.';
    if (battle.phase !== 'player') return 'Paint during your turn.';
    if (battle.paintUsed) return 'Already painted this turn.';
    if ((battle.ink[brushId] || 0) <= 0) return 'Out of ' + brush.name + ' ink.';
    if (!inGrid(x, y)) return 'Off the page.';
    if (unitAt(battle, x, y)) return 'A unit stands there.';
    if (battle.painted[key(x, y)]) return 'Already painted.';
    if (baseTerrain(battle, x, y) !== brush.paintsOn) {
      return brush.name + ' paints on ' + brush.paintsOn + ' only.';
    }
    return null;
  }
  function paintTile(battle, brushId, x, y) {
    var err = paintError(battle, brushId, x, y);
    if (err) return { ok: false, error: err };
    battle.painted[key(x, y)] = brushId;
    battle.ink[brushId] -= 1;
    battle.paintUsed = true;
    battle.tilesPainted += 1;
    battle.freshPaint = key(x, y);
    return { ok: true };
  }

  function heroMove(battle, unit, x, y) {
    var reach = reachableTiles(battle, unit);
    if (!reach.has(key(x, y))) return { ok: false, error: 'Out of move range.' };
    unit.x = x; unit.y = y; unit.moved = true;
    checkEnd(battle); // reach-the-exit resolves the moment you arrive
    return { ok: true };
  }

  // The enemy plan IS the telegraphed intent: same code decides both, so
  // the badge above an enemy never lies. Painting a wall or bridge
  // re-routes the plan instantly because intents recompute every render.
  function planEnemy(battle, enemy) {
    if (enemy.kind === 'sapper') {
      var mine = footprint(enemy);
      var adjacentPaint = Object.keys(battle.painted).filter(function (k) {
        var p = k.split(',');
        return distBetween(mine, [[+p[0], +p[1]]]) === 1;
      })[0];
      if (adjacentPaint) {
        var pp = adjacentPaint.split(',');
        return { action: 'unmake', tile: [+pp[0], +pp[1]], brush: battle.painted[adjacentPaint] };
      }
    }
    var reach = reachableTiles(battle, enemy);
    var heroes = alive(battle, 'hero');
    var best = null;
    reach.forEach(function (cost, k) {
      var p = k.split(','), x = +p[0], y = +p[1];
      heroes.forEach(function (hero) {
        if (!canAttackFrom(battle, enemy, x, y, hero)) return;
        var ghost = Object.assign({}, enemy, { x: x, y: y });
        var dmg = damageAgainst(battle, ghost, hero);
        var score = dmg * 100 - hero.hp - cost;
        if (!best || score > best.score) {
          best = { action: 'attack', x: x, y: y, targetUid: hero.uid, dmg: dmg, score: score };
        }
      });
    });
    if (best) return best;
    // No hero in reach: advance on the nearest, respecting painted terrain.
    var nearest = null, nearestDist = Infinity;
    heroes.forEach(function (hero) {
      var d = distBetween(footprint(enemy), footprint(hero));
      if (d < nearestDist) { nearestDist = d; nearest = hero; }
    });
    if (!nearest) return { action: 'wait' };
    var bestTile = null;
    reach.forEach(function (cost, k) {
      var p = k.split(','), x = +p[0], y = +p[1];
      var d = distBetween(footprint(enemy, x, y), footprint(nearest));
      var score = d * 100 + cost;
      if (!bestTile || score < bestTile.score) bestTile = { x: x, y: y, score: score, dist: d };
    });
    if (bestTile && (bestTile.x !== enemy.x || bestTile.y !== enemy.y)) {
      return { action: 'advance', x: bestTile.x, y: bestTile.y, targetUid: nearest.uid };
    }
    return { action: 'wait', targetUid: nearest.uid };
  }

  function computeIntents(battle) {
    var intents = {};
    alive(battle, 'enemy').forEach(function (e) { intents[e.uid] = planEnemy(battle, e); });
    return intents;
  }

  function executeEnemy(battle, enemy) {
    var events = [];
    if (enemy.hp <= 0 || battle.phase === 'won' || battle.phase === 'lost') return events;
    var plan = planEnemy(battle, enemy);
    if (plan.action === 'unmake') {
      delete battle.painted[key(plan.tile[0], plan.tile[1])];
      events.push({ type: 'unmake', uid: enemy.uid, tile: plan.tile, brush: plan.brush });
      return events;
    }
    if ((plan.action === 'attack' || plan.action === 'advance') &&
        (plan.x !== enemy.x || plan.y !== enemy.y)) {
      events.push({ type: 'move', uid: enemy.uid, from: [enemy.x, enemy.y], to: [plan.x, plan.y] });
      enemy.x = plan.x; enemy.y = plan.y;
    }
    if (plan.action === 'attack') {
      var target = byUid(battle, plan.targetUid);
      if (target && target.hp > 0) {
        events = events.concat(applyAttack(battle, enemy, target));
      }
    }
    checkEnd(battle);
    return events;
  }

  function checkEnd(battle) {
    if (battle.phase === 'won' || battle.phase === 'lost') return battle.phase;
    if (alive(battle, 'hero').length === 0) battle.phase = 'lost';
    else if (battle.def.objective.type === 'rout' && alive(battle, 'enemy').length === 0) battle.phase = 'won';
    else if (battle.def.objective.type === 'boss' &&
             !alive(battle, 'enemy').some(function (e) { return e.kind === 'atlasEater'; })) battle.phase = 'won';
    else if (battle.def.objective.type === 'reach' &&
             alive(battle, 'hero').some(function (h) { return terrainAt(battle, h.x, h.y) === 'exit'; })) battle.phase = 'won';
    return battle.phase;
  }

  // After the enemy phase: new turn, heroes refresh, survive resolves.
  function startPlayerTurn(battle) {
    battle.turn += 1;
    battle.paintUsed = false;
    battle.freshPaint = null;
    alive(battle, 'hero').forEach(function (h) { h.acted = false; h.moved = false; });
    if (battle.def.objective.type === 'survive' && battle.turn > battle.def.objective.turns) {
      battle.phase = 'won';
    } else if (battle.phase !== 'lost') {
      battle.phase = 'player';
    }
    checkEnd(battle);
    return battle.phase;
  }

  var uidCounter = 1;
  function makeUnit(kind, x, y, hpOverride) {
    var def = UNITS.ALL_KINDS[kind];
    return {
      uid: uidCounter++, kind: kind, side: def.side, x: x, y: y,
      hp: hpOverride === undefined ? def.hp : hpOverride,
      maxHp: def.hp, acted: false, moved: false, enraged: false
    };
  }

  // heroHp: optional {kind: hp} carried across the campaign. Fallen
  // heroes are redrawn at half HP on the next page; survivors mend 40%.
  function createBattle(mapIndex, heroHp) {
    var def = MAPDATA.MAPS[mapIndex];
    var units = [];
    UNITS.HERO_ORDER.forEach(function (kind, i) {
      var hp = UNITS.HERO_KINDS[kind].hp;
      if (heroHp && heroHp[kind] !== undefined) {
        hp = heroHp[kind] <= 0
          ? Math.ceil(hp / 2)
          : Math.min(hp, heroHp[kind] + Math.ceil(hp * 0.4));
      }
      units.push(makeUnit(kind, def.heroes[i][0], def.heroes[i][1], hp));
    });
    def.enemies.forEach(function (e) { units.push(makeUnit(e[0], e[1], e[2])); });
    var ink = Object.assign({}, def.ink);
    var cartographer = units.filter(function (u) { return u.kind === 'cartographer'; })[0];
    if (cartographer && cartographer.hp > 0) {
      Object.keys(ink).forEach(function (b) { ink[b] += 1; }); // Inkwell
    }
    return {
      mapIndex: mapIndex, def: def, turn: 1, phase: 'player',
      painted: {}, ink: ink, paintUsed: false, freshPaint: null,
      tilesPainted: 0, units: units
    };
  }

  var api = {
    key: key, inGrid: inGrid, kindOf: kindOf, sizeOf: sizeOf, footprint: footprint,
    baseTerrain: baseTerrain, terrainAt: terrainAt, moveCost: moveCost,
    unitAt: unitAt, alive: alive, byUid: byUid,
    moveOf: moveOf, dmgOf: dmgOf, rangeOf: rangeOf, distBetween: distBetween,
    reachableTiles: reachableTiles, attackTilesFrom: attackTilesFrom,
    canAttackFrom: canAttackFrom, damageAgainst: damageAgainst,
    applyAttack: applyAttack, applyHeal: applyHeal,
    paintError: paintError, paintTile: paintTile, heroMove: heroMove,
    planEnemy: planEnemy, computeIntents: computeIntents, executeEnemy: executeEnemy,
    checkEnd: checkEnd, startPlayerTurn: startPlayerTurn, createBattle: createBattle
  };
  root.MW_ENGINE = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
