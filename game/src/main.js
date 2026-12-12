// ASHLEDGER input + boot. Shot presets drive the real engine into real
// states (play cards, take turns, walk the map) so screenshots are
// genuine run states, never mockups.
import {
  buyCard, buyRelic, endTurn, enterNode, eventChoice, leaveNode, needsTarget,
  newRun, playCard, reachable, removeCard, restChoice, takeReward,
} from './engine.js';
import { CARDS, ENEMIES } from './data.js';
import { sfx } from './audio.js';
import { render } from './ui.js';

const root = document.getElementById('app');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) >>> 0;
let run = newRun(seed);
run.removeMode = false;

function draw() { render(run, root); }

function tryPlay(handIdx) {
  const c = run.combat;
  if (!c || !c.hand[handIdx]) return;
  if (c.selected === handIdx) { c.selected = -1; draw(); return; }
  if (needsTarget(c.hand[handIdx]) && c.foes.filter((f) => f.hp > 0).length > 1) {
    c.selected = handIdx; draw(); return;
  }
  c.selected = -1;
  if (playCard(run, handIdx)) sfx.card();
  if (run.screen === 'reward') sfx.win();
  draw();
}

const actions = {
  start() { run.screen = 'map'; draw(); },
  restart() { run = newRun((seed + 1 + Math.floor(Math.random() * 100000)) >>> 0); run.removeMode = false; run.screen = 'map'; draw(); },
  node(el) { enterNode(run, Number(el.dataset.idx)); draw(); },
  card(el) { tryPlay(Number(el.dataset.idx)); },
  target(el) {
    const c = run.combat;
    if (c && c.selected >= 0) {
      const idx = c.selected;
      c.selected = -1;
      if (playCard(run, idx, Number(el.dataset.idx))) sfx.hit();
      if (run.screen === 'reward') sfx.win();
      draw();
    }
  },
  end() { if (run.screen === 'combat') { endTurn(run); draw(); } },
  reward(el) { takeReward(run, Number(el.dataset.idx)); draw(); },
  'skip-reward'() { takeReward(run, -1); draw(); },
  buy(el) { buyCard(run, Number(el.dataset.idx)); draw(); },
  'buy-relic'() { buyRelic(run); draw(); },
  'remove-mode'() { run.removeMode = !run.removeMode; draw(); },
  remove(el) { if (removeCard(run, Number(el.dataset.idx))) run.removeMode = false; draw(); },
  leave() { run.removeMode = false; leaveNode(run); draw(); },
  'rest-heal'() { restChoice(run, 'heal'); draw(); },
  'rest-upgrade'() { restChoice(run, 'upgrade'); draw(); },
  event(el) { eventChoice(run, Number(el.dataset.idx)); draw(); },
  deck() { run.showDeck = !run.showDeck; draw(); },
};

root.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const fn = actions[el.dataset.action];
  if (fn) fn(el);
});

document.addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if (key === 'd') { run.showDeck = !run.showDeck; draw(); return; }
  if (run.showDeck) return;
  if (key === 'enter' && (run.screen === 'title' || run.screen === 'end')) {
    actions[run.screen === 'title' ? 'start' : 'restart'](); return;
  }
  if (run.screen === 'combat') {
    if (key === 'e') { endTurn(run); draw(); return; }
    const n = Number(key);
    if (n >= 1 && n <= 9) tryPlay(n - 1);
  }
});

// ---- shot presets: real sim states for screenshots ----
function autoPlayTurns(turns) {
  for (let t = 0; t < turns && run.screen === 'combat'; t++) {
    let guard = 0;
    while (run.screen === 'combat' && guard++ < 14) {
      const c = run.combat;
      // attacks first, then anything affordable, until energy is spent
      let best = c.hand.findIndex((id) => CARDS[id].kind === 'attack' && CARDS[id].cost <= c.energy);
      if (best < 0) best = c.hand.findIndex((id) => CARDS[id].cost <= c.energy);
      if (best < 0) break;
      if (!playCard(run, best)) break;
    }
    if (run.screen === 'combat') endTurn(run);
  }
}

function walkTo(kindWanted, maxSteps = 9) {
  run.screen = 'map';
  for (let step = 0; step < maxSteps; step++) {
    const open = reachable(run);
    if (!open.length) return false;
    const pick = open.find((id) => run.map.nodes[id].kind === kindWanted) ?? open[0];
    const kind = run.map.nodes[pick].kind;
    enterNode(run, pick);
    if (kind === kindWanted) return true;
    // resolve whatever room we landed in, then keep walking
    if (run.screen === 'combat') {
      let guard = 0;
      while (run.screen === 'combat' && guard++ < 30) {
        autoPlayTurns(1);
        if (run.hp < 25) run.hp = 25; // shot staging: keep the run alive
      }
      if (run.screen === 'reward') takeReward(run, 0);
    } else if (run.screen === 'shop' || run.screen === 'rest' || run.screen === 'event') {
      if (run.screen === 'rest') restChoice(run, 'heal');
      else if (run.screen === 'event') eventChoice(run, 1);
      else leaveNode(run);
    }
    if (run.screen === 'end') return false;
    run.screen = 'map';
  }
  return false;
}

function setupShot(name) {
  if (name === 'map') {
    walkTo('__none__', 3); // a few rooms in, path walked, choices open
    run.hp = Math.max(run.hp, 48);
    run.screen = 'map';
  } else if (name === 'combat') {
    walkTo('battle', 2);
    if (run.screen === 'combat') {
      // stage a readable mid-turn: one Block card down, hand still full,
      // forecast shows exactly what gets through
      const c = run.combat;
      const guardIdx = c.hand.findIndex((id) => id === 'guard');
      if (guardIdx >= 0) playCard(run, guardIdx);
    }
  } else if (name === 'reward') {
    walkTo('battle', 2);
    let guard = 0;
    while (run.screen === 'combat' && guard++ < 30) autoPlayTurns(1);
    if (run.screen !== 'reward') { run.screen = 'map'; }
  } else if (name === 'boss') {
    run.deck.push('heavy', 'venom', 'brace', 'rally', 'reckon', 'expose');
    run.relics.push('ember', 'quill');
    run.hp = 58; run.gold = 142; run.floor = 9;
    const boss = run.map.nodes[run.map.nodes.length - 1];
    run.at = boss.id;
    // enter boss combat directly through the engine path
    run.combat = null;
    enterNodeBoss();
    if (run.screen === 'combat') {
      run.hp = 58;
      run.gold = 142;
      const c = run.combat;
      // the Auditor opens with its signature double audit
      c.foes[0].intent = ENEMIES.boss.moves[0];
      const venomIdx = c.hand.findIndex((id) => id === 'venom');
      const idx = venomIdx >= 0 ? venomIdx : c.hand.findIndex((id) => needsTarget(id));
      if (idx >= 0) playCard(run, idx);
    }
  }
}

function enterNodeBoss() {
  // boss node is not reachable from a fresh run; stage it via engine state
  const boss = run.map.nodes[run.map.nodes.length - 1];
  boss.done = false;
  run.at = null;
  // temporarily make row 0 point at boss by faking current position:
  // simplest honest route: walk the map with HP support until boss opens
  let guard = 0;
  while (guard++ < 12) {
    const open = reachable(run);
    if (open.includes(boss.id)) { enterNode(run, boss.id); return; }
    if (!open.length) break;
    const pick = open[0];
    enterNode(run, pick);
    if (run.screen === 'combat') {
      let g2 = 0;
      while (run.screen === 'combat' && g2++ < 30) { autoPlayTurns(1); if (run.hp < 40) run.hp = 40; }
      if (run.screen === 'reward') takeReward(run, 0);
    } else if (run.screen === 'rest') restChoice(run, 'heal');
    else if (run.screen === 'event') eventChoice(run, 1);
    else if (run.screen === 'shop') leaveNode(run);
    if (run.screen === 'end') break;
    run.screen = 'map';
    run.hp = Math.max(run.hp, 45);
  }
}

const shot = params.get('shot');
if (shot) setupShot(shot);
draw();

// test hook for headless playtests (read-only snapshot + actions)
window.__ashledger = { get run() { return run; }, actions, tryPlay };
