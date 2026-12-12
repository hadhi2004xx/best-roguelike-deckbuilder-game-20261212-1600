// ASHLEDGER run engine: pure state + rules, no DOM. The UI renders this
// state and forwards clicks; the forecast math lives here so the numbers
// on screen are the numbers that resolve.
import { CARDS, ENEMIES, RELICS, REWARD_POOL, STARTER_DECK } from './data.js';
import { makeRng } from './rng.js';

export const ROWS = 8; // map rows before the boss row

export function newRun(seed) {
  const rng = makeRng(seed);
  const run = {
    seed, rng, screen: 'title',
    hp: 80, maxHp: 80, gold: 60, floor: 0,
    deck: STARTER_DECK.slice(), relics: [],
    map: buildMap(rng), at: null, // current node id
    combat: null, reward: null, shop: null, event: null,
    log: [], kills: 0, cardsPlayed: 0, won: false, showDeck: false,
    message: '',
  };
  return run;
}

// Branching map: ROWS rows of 2-4 nodes, edges to the row above, boss on top.
export function buildMap(rng) {
  const nodes = [];
  const rows = [];
  for (let r = 0; r < ROWS; r++) {
    const count = r === 0 ? 3 : rng.int(2, 4);
    const row = [];
    for (let i = 0; i < count; i++) {
      const kind = r === 0 ? 'battle' : pickKind(rng, r);
      const node = { id: nodes.length, row: r, col: i, cols: count, kind, next: [], done: false };
      nodes.push(node); row.push(node);
    }
    rows.push(row);
  }
  const boss = { id: nodes.length, row: ROWS, col: 0, cols: 1, kind: 'boss', next: [], done: false };
  nodes.push(boss); rows.push([boss]);
  for (let r = 0; r < ROWS; r++) {
    for (const node of rows[r]) {
      const above = rows[r + 1];
      const near = above.filter((n) => Math.abs(n.col / Math.max(1, n.cols - 1 || 1) - node.col / Math.max(1, node.cols - 1 || 1)) < 0.75);
      const targets = near.length ? near : above;
      const picks = new Set([rng.pick(targets).id]);
      if (targets.length > 1 && rng.chance(0.55)) picks.add(rng.pick(targets).id);
      node.next = [...picks];
    }
    // guarantee every node above is reachable from somewhere below
    for (const up of rows[r + 1]) {
      if (!rows[r].some((n) => n.next.includes(up.id))) {
        rng.pick(rows[r]).next.push(up.id);
      }
    }
  }
  return { nodes, rows };
}

function pickKind(rng, row) {
  const roll = rng.next();
  if (row >= 3 && roll < 0.14) return 'elite';
  if (roll < 0.52) return 'battle';
  if (roll < 0.66) return 'event';
  if (roll < 0.78) return 'shop';
  if (roll < 0.90) return 'rest';
  return 'battle';
}

export function reachable(run) {
  if (run.at === null) return run.map.rows[0].map((n) => n.id);
  const cur = run.map.nodes[run.at];
  return cur.done ? cur.next : [];
}

export function enterNode(run, id) {
  if (!reachable(run).includes(id)) return false;
  const node = run.map.nodes[id];
  run.at = id;
  run.floor = node.row + 1;
  run.message = '';
  if (node.kind === 'battle' || node.kind === 'elite' || node.kind === 'boss') {
    startCombat(run, node.kind);
  } else if (node.kind === 'shop') {
    run.shop = makeShop(run);
    run.screen = 'shop';
  } else if (node.kind === 'rest') {
    run.screen = 'rest';
  } else {
    run.event = makeEvent(run);
    run.screen = 'event';
  }
  return true;
}

function finishNode(run) {
  const node = run.map.nodes[run.at];
  node.done = true;
  if (node.kind === 'boss') { run.won = true; run.screen = 'end'; return; }
  run.screen = 'map';
}

// ---------- combat ----------

function spawnEnemy(run, key, scale = 1) {
  const base = ENEMIES[key];
  const hp = Math.round(run.rng.int(base.hp[0], base.hp[1]) * scale);
  const e = {
    key, name: base.name, shape: base.shape, tint: base.tint,
    hp, maxHp: hp, block: 0, poison: 0, weak: 0, vuln: 0, strength: 0,
    moveIdx: run.rng.int(0, base.moves.length - 1), intent: null,
  };
  rollIntent(run, e);
  return e;
}

function rollIntent(run, e) {
  const moves = ENEMIES[e.key].moves;
  e.intent = moves[e.moveIdx % moves.length];
  e.moveIdx += 1;
  if (run.rng.chance(0.3)) e.moveIdx += run.rng.int(0, moves.length - 1);
}

export function startCombat(run, kind) {
  const tier = run.floor;
  let foes;
  if (kind === 'boss') foes = [spawnEnemy(run, 'boss')];
  else if (kind === 'elite') foes = [spawnEnemy(run, run.rng.pick(['brute', 'warden']), 1.15)];
  else {
    const pool = tier <= 2 ? ['husk', 'moth', 'imp'] : ['husk', 'moth', 'imp', 'warden'];
    const count = tier <= 3 ? 2 : run.rng.int(2, 3);
    foes = Array.from({ length: count }, () => spawnEnemy(run, run.rng.pick(pool), 1 + tier * 0.02));
  }
  run.combat = {
    kind, foes, turn: 1, energy: 3, maxEnergy: 3,
    drawPile: run.rng.shuffle(run.deck), hand: [], discard: [], exhaust: [],
    block: run.relics.includes('ember') ? 6 : 0,
    strength: run.relics.includes('quill') ? 1 : 0,
    weak: 0, vuln: 0, blockNext: 0, selected: -1,
    banner: kind === 'boss' ? 'THE AUDITOR' : kind === 'elite' ? 'ELITE' : '',
  };
  drawCards(run, 5 + (run.relics.includes('lens') ? 1 : 0));
  run.screen = 'combat';
  run.log = [`${foes.map((f) => f.name).join(' + ')} block the way.`];
}

export function drawCards(run, n) {
  const c = run.combat;
  for (let i = 0; i < n; i++) {
    if (!c.drawPile.length) {
      if (!c.discard.length) return;
      c.drawPile = run.rng.shuffle(c.discard);
      c.discard = [];
    }
    if (c.hand.length < 10) c.hand.push(c.drawPile.pop());
    else c.discard.push(c.drawPile.pop());
  }
}

// Exact damage one hit deals after strength / weak / vulnerable.
export function hitDamage(base, attacker, defender) {
  let dmg = base + (attacker.strength || 0);
  if (attacker.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (defender && defender.vuln > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

// Forecast: total incoming next enemy turn, and what lands after block.
// Poison ticks before an enemy acts, so a foe poisoned to death this turn
// contributes nothing: the forecast already knows it.
export function forecast(run) {
  const c = run.combat;
  if (!c) return { incoming: 0, through: 0 };
  let incoming = 0;
  for (const e of c.foes) {
    if (e.hp <= 0) continue;
    const m = e.intent;
    if (m.kind === 'attack') incoming += hitDamage(m.dmg, e, c) * (m.hits || 1);
    if (e.poison > 0 && e.hp - e.poison <= 0) {
      // poison kills before it acts: its intent never lands
      if (m.kind === 'attack') incoming -= hitDamage(m.dmg, e, c) * (m.hits || 1);
    }
  }
  return { incoming, through: Math.max(0, incoming - c.block) };
}

// Expected value of a card in hand, in rough HP-equivalent points, so the
// player can price plays against each other. Deterministic, no RNG.
export function cardValue(run, cardId, target) {
  const card = CARDS[cardId];
  const c = run.combat;
  let v = 0;
  if (card.dmg) {
    const per = hitDamage(card.dmg, c, target);
    const targets = card.all ? c.foes.filter((f) => f.hp > 0).length : 1;
    v += per * (card.hits || 1) * targets;
    if (card.finisher && target && target.hp <= target.maxHp / 2) v += card.finisher;
  }
  if (card.dmgPerPoison && target) v += card.dmgPerPoison * target.poison;
  if (card.block) v += card.block * 0.9;
  if (card.blockNext) v += card.blockNext * 0.8;
  if (card.poison) v += card.poison * 1.6;
  if (card.vuln) v += 6;
  if (card.weak) v += 5;
  if (card.strength) v += card.strength * 4;
  if (card.draw) v += card.draw * 3;
  if (card.energy) v += card.energy * 3;
  if (card.gold) v += card.gold * 0.4;
  return Math.round(v * 10) / 10;
}

export function deckStats(run) {
  const cards = run.deck.map((id) => CARDS[id]);
  const avgCost = cards.reduce((s, c) => s + c.cost, 0) / Math.max(1, cards.length);
  const dmg = cards.reduce((s, c) => s + (c.dmg ? c.dmg * (c.hits || 1) : 0), 0);
  const energy = cards.reduce((s, c) => s + c.cost, 0);
  const kinds = { attack: 0, skill: 0, power: 0 };
  for (const c of cards) kinds[c.kind] += 1;
  return {
    size: cards.length,
    avgCost: Math.round(avgCost * 100) / 100,
    dmgPerEnergy: energy ? Math.round((dmg / energy) * 10) / 10 : 0,
    kinds,
  };
}

export function needsTarget(cardId) {
  const card = CARDS[cardId];
  return !card.all && (card.dmg || card.poison || card.vuln || card.weak || card.dmgPerPoison);
}

export function playCard(run, handIdx, targetIdx = -1) {
  const c = run.combat;
  const cardId = c.hand[handIdx];
  if (!cardId) return false;
  const card = CARDS[cardId];
  if (card.cost > c.energy) { run.message = 'Not enough energy.'; return false; }
  const living = c.foes.filter((f) => f.hp > 0);
  let target = targetIdx >= 0 ? c.foes[targetIdx] : living[0];
  if (needsTarget(cardId) && (!target || target.hp <= 0)) return false;
  c.energy -= card.cost;
  c.hand.splice(handIdx, 1);
  run.cardsPlayed += 1;
  const poisonBonus = run.relics.includes('fang') ? 1 : 0;
  const strike = (foe, base) => {
    let dmg = hitDamage(base, c, foe);
    const blocked = Math.min(foe.block, dmg);
    foe.block -= blocked; dmg -= blocked;
    foe.hp -= dmg;
    return dmg;
  };
  if (card.all && card.dmg) for (const foe of living) strike(foe, card.dmg);
  else if (card.dmg) {
    let base = card.dmg;
    if (card.finisher && target.hp <= target.maxHp / 2) base += card.finisher;
    for (let h = 0; h < (card.hits || 1); h++) if (target.hp > 0) strike(target, base);
  }
  if (card.dmgPerPoison && target) strike(target, card.dmgPerPoison * target.poison);
  if (card.poison && target) target.poison += card.poison + poisonBonus;
  if (card.vuln && target) target.vuln += card.vuln;
  if (card.weak && target) target.weak += card.weak;
  if (card.block) c.block += card.block;
  if (card.blockNext) c.blockNext += card.blockNext;
  if (card.strength) c.strength += card.strength;
  if (card.energy) c.energy += card.energy;
  if (card.gold) run.gold += card.gold;
  if (card.draw) drawCards(run, card.draw);
  (card.exhaust ? c.exhaust : c.discard).push(cardId);
  run.log.push(`Played ${card.name}.`);
  if (c.foes.every((f) => f.hp <= 0)) winCombat(run);
  return true;
}

function winCombat(run) {
  const c = run.combat;
  run.kills += c.foes.length;
  const gold = c.kind === 'boss' ? 0 : run.rng.int(18, 32) + (c.kind === 'elite' ? 30 : 0);
  run.gold += gold;
  if (c.kind === 'boss') { finishNode(run); return; }
  const picks = run.rng.shuffle(REWARD_POOL).slice(0, 3);
  run.reward = { cards: picks, gold, relic: c.kind === 'elite' ? rollRelic(run) : null };
  run.screen = 'reward';
}

function rollRelic(run) {
  const left = Object.keys(RELICS).filter((r) => !run.relics.includes(r));
  return left.length ? run.rng.pick(left) : null;
}

export function takeReward(run, idx) {
  if (idx >= 0 && run.reward.cards[idx]) run.deck.push(run.reward.cards[idx]);
  if (run.reward.relic) gainRelic(run, run.reward.relic);
  run.reward = null;
  finishNode(run);
}

export function gainRelic(run, id) {
  if (!id || run.relics.includes(id)) return;
  run.relics.push(id);
  if (id === 'purse') run.gold += 35;
  if (id === 'heart') { run.maxHp += 12; run.hp = Math.min(run.maxHp, run.hp + 12); }
}

export function endTurn(run) {
  const c = run.combat;
  c.discard.push(...c.hand);
  c.hand = [];
  c.selected = -1;
  for (const e of c.foes) {
    if (e.hp <= 0) continue;
    if (e.poison > 0) {
      e.hp -= e.poison;
      e.poison -= 1;
      run.log.push(`${e.name} takes poison.`);
      if (e.hp <= 0) continue;
    }
    const m = e.intent;
    if (m.kind === 'attack') {
      for (let h = 0; h < (m.hits || 1); h++) {
        let dmg = hitDamage(m.dmg, e, c);
        const blocked = Math.min(c.block, dmg);
        c.block -= blocked; dmg -= blocked;
        run.hp -= dmg;
      }
      run.log.push(`${e.name}: ${m.label}.`);
    } else if (m.kind === 'buff') {
      if (m.strength) e.strength += m.strength;
      if (m.block) e.block += m.block;
      run.log.push(`${e.name}: ${m.label}.`);
    } else if (m.kind === 'defend') {
      e.block += m.block;
      run.log.push(`${e.name}: ${m.label}.`);
    } else if (m.kind === 'debuff') {
      if (m.weak) c.weak += m.weak;
      if (m.vuln) c.vuln += m.vuln;
      run.log.push(`${e.name}: ${m.label}.`);
    }
    if (e.weak > 0) e.weak -= 1;
    if (e.vuln > 0) e.vuln -= 1;
    rollIntent(run, e);
  }
  if (run.hp <= 0) { run.hp = 0; run.won = false; run.screen = 'end'; return; }
  if (c.foes.every((f) => f.hp <= 0)) { winCombat(run); return; }
  c.turn += 1;
  c.energy = c.maxEnergy;
  c.block = c.blockNext;
  c.blockNext = 0;
  if (c.weak > 0) c.weak -= 1;
  if (c.vuln > 0) c.vuln -= 1;
  drawCards(run, 5);
}

// ---------- shop / rest / event ----------

function makeShop(run) {
  const discount = run.relics.includes('purse') ? 0.8 : 1;
  const cards = run.rng.shuffle(REWARD_POOL).slice(0, 4).map((id) => ({
    id, price: Math.round((45 + CARDS[id].cost * 25 + run.rng.int(0, 20)) * discount), sold: false,
  }));
  const relic = rollRelic(run);
  return { cards, relic, relicPrice: Math.round(150 * discount), relicSold: false, removePrice: 75, removed: false };
}

export function buyCard(run, idx) {
  const item = run.shop.cards[idx];
  if (!item || item.sold || run.gold < item.price) return false;
  run.gold -= item.price; item.sold = true; run.deck.push(item.id);
  return true;
}

export function buyRelic(run) {
  const s = run.shop;
  if (!s.relic || s.relicSold || run.gold < s.relicPrice) return false;
  run.gold -= s.relicPrice; s.relicSold = true; gainRelic(run, s.relic);
  return true;
}

export function removeCard(run, deckIdx) {
  const s = run.shop;
  if (s.removed || run.gold < s.removePrice || !run.deck[deckIdx]) return false;
  run.gold -= s.removePrice; s.removed = true; run.deck.splice(deckIdx, 1);
  return true;
}

export function restChoice(run, choice) {
  if (choice === 'heal') run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.3));
  if (choice === 'upgrade') {
    // upgrade = add a strong card and trim a starter, net deck quality up
    const idx = run.deck.indexOf('cut');
    if (idx >= 0) run.deck.splice(idx, 1);
    run.deck.push(run.rng.pick(['heavy', 'reckon', 'execute']));
  }
  finishNode(run);
}

function makeEvent(run) {
  const events = [
    {
      title: 'A Clerk With No Face',
      body: 'It offers a sealed page. "Sign, and the numbers improve. Refuse, and nothing changes. Probably."',
      choices: [
        { label: 'Sign: lose 8 HP, gain a relic', apply: (r) => { r.hp -= 8; gainRelic(r, rollRelic(r)); } },
        { label: 'Refuse: gain 25 gold', apply: (r) => { r.gold += 25; } },
      ],
    },
    {
      title: 'Flooded Counting Room',
      body: 'Coins glitter under black water. Something down there is counting back.',
      choices: [
        { label: 'Wade in: 50% +70 gold, 50% lose 10 HP', apply: (r) => { if (r.rng.chance(0.5)) r.gold += 70; else r.hp -= 10; } },
        { label: 'Skim the edge: +20 gold', apply: (r) => { r.gold += 20; } },
      ],
    },
    {
      title: 'The Margin Shrine',
      body: 'Notes in a dead hand: every debt here was once a person. The shrine accepts payment in either currency.',
      choices: [
        { label: 'Pay 40 gold: heal 20 HP', apply: (r) => { if (r.gold >= 40) { r.gold -= 40; r.hp = Math.min(r.maxHp, r.hp + 20); } } },
        { label: 'Read the margins: gain a rare card', apply: (r) => { r.deck.push(r.rng.pick(['rally', 'execute', 'venom2'])); } },
      ],
    },
  ];
  return run.rng.pick(events);
}

export function eventChoice(run, idx) {
  const ev = run.event;
  if (!ev || !ev.choices[idx]) return;
  ev.choices[idx].apply(run);
  run.event = null;
  if (run.hp <= 0) { run.hp = 0; run.won = false; run.screen = 'end'; return; }
  finishNode(run);
}

export function leaveNode(run) { finishNode(run); }
