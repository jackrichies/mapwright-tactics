// MAPWRIGHT main: campaign flow, input (mouse + keyboard), enemy-phase
// sequencing, tiny WebAudio blips, and deterministic ?shot= staging used
// to take the entry screenshots through the real game code.
(function () {
  'use strict';
  var E = window.MW_ENGINE;
  var UNITS = window.MW_UNITS;
  var BOARD = window.MW_BOARD;
  var PANELS = window.MW_PANELS;
  var stage = document.getElementById('stage');

  var state = {
    screen: 'atlas',
    helpOpen: false,
    battle: E.createBattle(0, null),
    selectedUid: null,
    brushMode: null,
    log: ['The atlas opens. Paint well.'],
    flashUid: null,
    toast: null,
    campaign: freshCampaign()
  };

  function freshCampaign() {
    return { cleared: 0, heroHp: {}, totalTurns: 0, tilesPainted: 0, survivors: 6 };
  }

  // ---------- tiny sound (optional, never blocks play) ----------
  var audioCtx = null;
  function blip(freq, dur, type) {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      var osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = type || 'sine'; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(); osc.stop(audioCtx.currentTime + dur);
    } catch (err) { /* silence is fine */ }
  }

  function logLine(text) {
    state.log.push(text);
    if (state.log.length > 30) state.log.shift();
  }
  function showToast(text) {
    state.toast = text;
    render();
    setTimeout(function () { if (state.toast === text) { state.toast = null; render(); } }, 2200);
  }
  function nameOf(unit) { return UNITS.ALL_KINDS[unit.kind].name; }

  function describeEvents(events) {
    events.forEach(function (ev) {
      var unit = E.byUid(state.battle, ev.uid);
      if (ev.type === 'hit' && unit) {
        state.flashUid = ev.uid;
        logLine(nameOf(unit) + ' takes ' + ev.amount + ' (' + ev.hpLeft + ' HP left).');
        blip(unit.side === 'hero' ? 160 : 320, 0.16, 'square');
      } else if (ev.type === 'death' && unit) {
        logLine(nameOf(unit) + ' falls!');
        blip(90, 0.35, 'sawtooth');
      } else if (ev.type === 'heal' && unit) {
        logLine(nameOf(unit) + ' mended +' + ev.amount + ' HP.');
        blip(660, 0.2);
      } else if (ev.type === 'unmake' && unit) {
        logLine('Sapper unmakes your painted ' + ev.brush + '!');
        blip(220, 0.25, 'triangle');
      } else if (ev.type === 'enrage') {
        logLine('The Atlas Eater ENRAGES: +2 DMG, move 3!');
        blip(70, 0.5, 'sawtooth');
      }
    });
  }

  // ---------- overlays for the selected hero / armed brush ----------
  function overlaySets() {
    var battle = state.battle;
    var sets = { moveTiles: new Set(), attackTiles: new Set(), healTiles: new Set(), paintTiles: new Set() };
    if (state.brushMode && battle.phase === 'player') {
      for (var y = 0; y < 9; y++) for (var x = 0; x < 11; x++) {
        if (!E.paintError(battle, state.brushMode, x, y)) sets.paintTiles.add(E.key(x, y));
      }
      return sets;
    }
    var unit = state.selectedUid ? E.byUid(battle, state.selectedUid) : null;
    if (!unit || unit.hp <= 0 || unit.side !== 'hero' || unit.acted || battle.phase !== 'player') return sets;
    if (!unit.moved) {
      E.reachableTiles(battle, unit).forEach(function (cost, k) {
        if (k !== E.key(unit.x, unit.y)) sets.moveTiles.add(k);
      });
    }
    E.attackTilesFrom(battle, unit, unit.x, unit.y).forEach(function (t) {
      var k = E.key(t[0], t[1]);
      var occ = E.unitAt(battle, t[0], t[1]);
      if (occ && occ.side === 'enemy') sets.attackTiles.add(k);
      else if (occ && occ.side === 'hero') {
        if (unit.kind === 'cleric' && occ !== unit && occ.hp < occ.maxHp) sets.healTiles.add(k);
      } else if (!sets.moveTiles.has(k)) sets.attackTiles.add(k);
    });
    return sets;
  }

  function render() {
    var sets = overlaySets();
    var view = Object.assign({}, state, sets);
    var foot = '<div class="board-foot"><span><b>FOREST</b> cover -2 dmg</span>' +
      '<span><b>HILL</b> +1 range</span><span><b>MIRE</b> cost 3</span>' +
      '<span><b>WATER</b> needs a bridge</span>' +
      '<span><b>GOLD</b> = painted by you</span></div>';
    var html = '<div class="mid">' + PANELS.renderLeftPanel(view) +
      '<div class="center">' + PANELS.renderRibbon(view) + BOARD.renderBoard(view) + foot + '</div>' +
      PANELS.renderRightPanel(view) + '</div>';
    if (state.screen === 'atlas') html += PANELS.renderAtlas(state);
    else if (state.screen !== 'battle') html += PANELS.renderEndScreen(state);
    if (state.helpOpen) html += PANELS.renderHelp();
    if (state.toast) html += '<div class="toast">' + state.toast + '</div>';
    stage.innerHTML = html;
    fitStage();
  }

  function fitStage() {
    var scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    stage.style.transform = 'scale(' + scale + ')';
  }
  window.addEventListener('resize', fitStage);

  // ---------- campaign flow ----------
  function startMap(mapIndex) {
    state.battle = E.createBattle(mapIndex, state.campaign.heroHp);
    state.screen = 'battle';
    state.brushMode = null;
    state.log = ['Map ' + (mapIndex + 1) + ': ' + state.battle.def.name + ' — ' +
      state.battle.def.objective.text + '.'];
    selectFirstHero();
    render();
  }
  function selectFirstHero() {
    var hero = E.alive(state.battle, 'hero').filter(function (h) { return !h.acted; })[0];
    state.selectedUid = hero ? hero.uid : null;
  }
  function onBattleEnd() {
    var battle = state.battle;
    if (battle.phase === 'won') {
      var c = state.campaign;
      c.cleared = Math.max(c.cleared, battle.mapIndex + 1);
      c.totalTurns += battle.turn;
      c.tilesPainted += battle.tilesPainted;
      c.survivors = E.alive(battle, 'hero').length;
      E.alive(battle, 'hero').concat(
        battle.units.filter(function (u) { return u.side === 'hero' && u.hp <= 0; })
      ).forEach(function (h) { c.heroHp[h.kind] = h.hp; });
      state.screen = battle.mapIndex === 6 ? 'victory' : 'map-clear';
      blip(523, 0.25); setTimeout(function () { blip(784, 0.4); }, 160);
    } else if (battle.phase === 'lost') {
      state.screen = 'defeat';
      blip(110, 0.6, 'sawtooth');
    }
    render();
  }
  function afterHeroAction() {
    if (state.battle.phase === 'won' || state.battle.phase === 'lost') { onBattleEnd(); return; }
    var selected = state.selectedUid ? E.byUid(state.battle, state.selectedUid) : null;
    if (!selected || selected.acted || selected.hp <= 0) selectFirstHero();
    render();
  }

  // ---------- player actions ----------
  function tryPaint(x, y) {
    var result = E.paintTile(state.battle, state.brushMode, x, y);
    if (!result.ok) { showToast(result.error); return; }
    logLine('Painted ' + UNITS.BRUSHES[state.brushMode].name.toLowerCase() +
      ' at ' + 'ABCDEFGHIJK'.charAt(x) + (y + 1) + '. Intents re-route!');
    state.brushMode = null;
    blip(880, 0.18, 'triangle');
    render();
  }

  function clickTile(x, y) {
    var battle = state.battle;
    if (state.screen !== 'battle' || battle.phase !== 'player') return;
    if (state.brushMode) { tryPaint(x, y); return; }
    var clicked = E.unitAt(battle, x, y);
    var selected = state.selectedUid ? E.byUid(battle, state.selectedUid) : null;
    if (selected && selected.side === 'hero' && !selected.acted && clicked) {
      if (clicked.side === 'enemy' && E.canAttackFrom(battle, selected, selected.x, selected.y, clicked)) {
        logLine(nameOf(selected) + ' attacks ' + nameOf(clicked) + '!');
        describeEvents(E.applyAttack(battle, selected, clicked));
        selected.acted = true;
        afterHeroAction();
        return;
      }
      if (selected.kind === 'cleric' && clicked.side === 'hero' && clicked !== selected &&
          clicked.hp < clicked.maxHp &&
          E.canAttackFrom(battle, selected, selected.x, selected.y, clicked)) {
        describeEvents(E.applyHeal(battle, selected, clicked));
        selected.acted = true;
        afterHeroAction();
        return;
      }
    }
    if (clicked) { state.selectedUid = clicked.uid; render(); return; }
    if (selected && selected.side === 'hero' && !selected.acted && !selected.moved) {
      var result = E.heroMove(battle, selected, x, y);
      if (result.ok) {
        blip(440, 0.08);
        if (battle.phase === 'won') { onBattleEnd(); return; }
        render();
        return;
      }
      showToast(result.error);
    }
  }

  function endTurn() {
    var battle = state.battle;
    if (state.screen !== 'battle' || battle.phase !== 'player') return;
    battle.phase = 'enemy';
    state.brushMode = null;
    state.selectedUid = null;
    logLine('— Enemy turn ' + battle.turn + ' —');
    render();
    var queue = E.alive(battle, 'enemy').slice();
    function step() {
      if (battle.phase === 'won' || battle.phase === 'lost') { onBattleEnd(); return; }
      var enemy = queue.shift();
      if (!enemy) {
        E.startPlayerTurn(battle);
        if (battle.phase === 'won' || battle.phase === 'lost') { onBattleEnd(); return; }
        logLine('— Your turn ' + battle.turn + ': paint one tile —');
        selectFirstHero();
        render();
        return;
      }
      if (enemy.hp > 0) {
        state.flashUid = null;
        describeEvents(E.executeEnemy(battle, enemy));
        render();
      }
      setTimeout(step, 430);
    }
    setTimeout(step, 350);
  }

  function doAction(action, el) {
    if (action === 'start-map') startMap(state.campaign.cleared);
    else if (action === 'to-atlas') { state.screen = 'atlas'; render(); }
    else if (action === 'retry-map') startMap(state.battle.mapIndex);
    else if (action === 'restart') { state.campaign = freshCampaign(); state.screen = 'atlas'; render(); }
    else if (action === 'help') { state.helpOpen = !state.helpOpen; render(); }
    else if (action === 'end-turn') endTurn();
    else if (action === 'wait') {
      var selected = state.selectedUid ? E.byUid(state.battle, state.selectedUid) : null;
      if (selected && selected.side === 'hero' && !selected.acted && state.battle.phase === 'player') {
        selected.acted = true;
        logLine(nameOf(selected) + ' waits.');
        afterHeroAction();
      }
    } else if (action === 'brush') {
      var brush = el.getAttribute('data-brush');
      if (state.battle.paintUsed) { showToast('Already painted this turn.'); return; }
      if ((state.battle.ink[brush] || 0) <= 0) { showToast('Out of ' + UNITS.BRUSHES[brush].name + ' ink.'); return; }
      state.brushMode = state.brushMode === brush ? null : brush;
      render();
    } else if (action === 'select') {
      var uid = +el.getAttribute('data-uid');
      var unit = E.byUid(state.battle, uid);
      if (unit && unit.hp > 0) { state.selectedUid = uid; state.brushMode = null; render(); }
    }
  }

  stage.addEventListener('click', function (ev) {
    var actionEl = ev.target.closest('[data-action]');
    if (actionEl) { doAction(actionEl.getAttribute('data-action'), actionEl); return; }
    var tile = ev.target.closest('.tile');
    if (tile) clickTile(+tile.getAttribute('data-x'), +tile.getAttribute('data-y'));
  });

  document.addEventListener('keydown', function (ev) {
    var k = ev.key.toLowerCase();
    if (k === 'h') { state.helpOpen = !state.helpOpen; render(); return; }
    if (state.helpOpen) { if (k === 'escape') { state.helpOpen = false; render(); } return; }
    if (state.screen !== 'battle') {
      if (k === 'enter' || k === ' ') {
        if (state.screen === 'atlas') startMap(state.campaign.cleared);
        else if (state.screen === 'map-clear') { state.screen = 'atlas'; render(); }
        else if (state.screen === 'defeat') startMap(state.battle.mapIndex);
        else if (state.screen === 'victory') { state.campaign = freshCampaign(); state.screen = 'atlas'; render(); }
      }
      return;
    }
    if (k === 'tab') {
      ev.preventDefault();
      var heroes = E.alive(state.battle, 'hero').filter(function (h) { return !h.acted; });
      if (!heroes.length) return;
      var idx = heroes.findIndex(function (h) { return h.uid === state.selectedUid; });
      state.selectedUid = heroes[(idx + 1) % heroes.length].uid;
      state.brushMode = null;
      render();
    } else if (k >= '1' && k <= '6') {
      var hero = E.alive(state.battle, 'hero')[+k - 1];
      if (hero) { state.selectedUid = hero.uid; state.brushMode = null; render(); }
    } else if (k === 'z' || k === 'x' || k === 'c' || k === 'v') {
      var brush = { z: 'bridge', x: 'wall', c: 'forest', v: 'mire' }[k];
      doAction('brush', { getAttribute: function () { return brush; } });
    } else if (k === 'e') endTurn();
    else if (k === 'w') doAction('wait', null);
    else if (k === 'escape') { state.brushMode = null; render(); }
  });

  // ---------- deterministic screenshot staging (?shot=...) ----------
  function place(battle, kind, x, y, hp) {
    var unit = battle.units.filter(function (u) { return u.kind === kind; })[0];
    unit.x = x; unit.y = y;
    if (hp !== undefined) unit.hp = hp;
    return unit;
  }
  function stageShot(shot) {
    if (shot === 'cover') {
      state.campaign.cleared = 4;
      state.battle = E.createBattle(4, null);
      var b = state.battle;
      b.turn = 4; b.tilesPainted = 5; b.paintUsed = true;
      b.painted['5,4'] = 'bridge'; b.painted['6,4'] = 'bridge';
      b.ink.bridge -= 2; b.freshPaint = '6,4';
      place(b, 'cartographer', 3, 3); place(b, 'knight', 5, 4, 19);
      var archer = place(b, 'archer', 4, 5); place(b, 'mage', 7, 5);
      var cleric = place(b, 'cleric', 2, 6, 12); cleric.acted = true;
      place(b, 'scout', 7, 4, 13);
      place(b, 'raider', 7, 3, 9); place(b, 'spearman', 8, 4);
      place(b, 'bowman', 9, 2); place(b, 'brute', 9, 7, 21);
      place(b, 'hexer', 8, 6); place(b, 'wolf', 7, 1); place(b, 'sapper', 4, 4);
      state.selectedUid = archer.uid;
      state.log = ['Painted bridge at G5. Intents re-route!',
        'Scout and Mage are across — Sapper slipped west to unmake it.',
        'Archer covers the bridgehead.'];
      state.screen = 'battle';
    } else if (shot === 'campaign') {
      state.campaign.cleared = 4;
      state.campaign.heroHp = { cartographer: 14, knight: 19, archer: 11, mage: 13, cleric: 12, scout: 13 };
      state.screen = 'atlas';
    } else if (shot === 'boss') {
      state.campaign.cleared = 6;
      state.battle = E.createBattle(6, null);
      var bb = state.battle;
      bb.turn = 6; bb.tilesPainted = 4; bb.paintUsed = true;
      bb.painted['6,3'] = 'wall'; bb.painted['6,4'] = 'wall';
      bb.ink.wall -= 2; bb.freshPaint = '6,4';
      place(bb, 'cartographer', 2, 3); place(bb, 'knight', 6, 5, 17);
      place(bb, 'archer', 3, 2); place(bb, 'mage', 3, 5);
      place(bb, 'cleric', 2, 6, 11); place(bb, 'scout', 5, 3);
      var boss = place(bb, 'atlasEater', 8, 3, 28); boss.enraged = true;
      place(bb, 'warden', 7, 5, 22); place(bb, 'bowman', 9, 7);
      state.selectedUid = boss.uid;
      state.log = ['Painted wall at G5 — the Eater must go around.',
        'Atlas Eater ENRAGES: +2 DMG, move 3!',
        'Knight holds the gap. Finish the page.'];
      state.screen = 'battle';
    } else if (shot === 'victory') {
      state.campaign = { cleared: 7, heroHp: {}, totalTurns: 38, tilesPainted: 21, survivors: 5 };
      state.battle = E.createBattle(6, null);
      state.screen = 'victory';
    }
  }

  var params = new URLSearchParams(window.location.search);
  if (params.get('shot')) stageShot(params.get('shot'));
  else if (params.get('map')) startMap(Math.min(6, Math.max(0, +params.get('map') - 1)));
  render();
})();
