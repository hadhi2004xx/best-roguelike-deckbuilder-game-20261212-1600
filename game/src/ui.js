// ASHLEDGER rendering: DOM built from engine state each frame of change.
// Cards are real buttons, nodes are real buttons, intents are priced in
// the open. No canvas: type stays crisp at screenshot size.
import { CARDS, RELICS } from './data.js';
import { cardValue, deckStats, forecast, hitDamage, reachable } from './engine.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const KIND_LABEL = { battle: 'BATTLE', elite: 'ELITE', shop: 'SHOP', rest: 'REST', event: 'EVENT', boss: 'BOSS' };
const KIND_GLYPH = { battle: 'X', elite: 'E', shop: '$', rest: 'R', event: '?', boss: 'B' };

export function cardHtml(run, cardId, opts = {}) {
  const card = CARDS[cardId];
  const c = run.combat;
  const target = c ? c.foes.find((f) => f.hp > 0) : null;
  const value = c ? cardValue(run, cardId, target) : null;
  const afford = !c || card.cost <= c.energy;
  const perEnergy = card.cost > 0 && value !== null ? (value / card.cost).toFixed(1) : 'free';
  return `<button class="card kind-${card.kind} ${opts.cls || ''} ${afford ? '' : 'dim'}"
      data-action="${opts.action || ''}" data-idx="${opts.idx ?? ''}" ${opts.disabled ? 'disabled' : ''}
      aria-label="${esc(card.name)}, cost ${card.cost}. ${esc(card.text)}">
    <span class="card-cost">${card.cost}</span>
    <span class="card-name">${esc(card.name)}</span>
    <span class="card-kind">${card.kind.toUpperCase()}${card.exhaust ? ' · EXHAUST' : ''}</span>
    <span class="card-art art-${card.kind}"><i></i></span>
    <span class="card-text">${esc(card.text)}</span>
    ${value !== null ? `<span class="card-ev">EV ${value} · ${perEnergy}/energy</span>` : ''}
  </button>`;
}

function enemySvg(e) {
  const t = e.tint;
  const shapes = {
    husk: `<path d="M50 8 L78 30 L70 92 L30 92 L22 30 Z" fill="${t}"/><circle cx="50" cy="38" r="13" fill="#090A0D"/><circle cx="45" cy="38" r="3" fill="#FFB000"/><circle cx="55" cy="38" r="3" fill="#FFB000"/><path d="M30 92 L18 60 M70 92 L82 60" stroke="${t}" stroke-width="7" stroke-linecap="round"/>`,
    moth: `<ellipse cx="26" cy="42" rx="24" ry="34" fill="${t}" opacity=".85" transform="rotate(-24 26 42)"/><ellipse cx="74" cy="42" rx="24" ry="34" fill="${t}" opacity=".85" transform="rotate(24 74 42)"/><ellipse cx="50" cy="55" rx="11" ry="30" fill="#2A2118"/><circle cx="50" cy="24" r="10" fill="#2A2118"/><circle cx="46" cy="24" r="2.6" fill="#FFB000"/><circle cx="54" cy="24" r="2.6" fill="#FFB000"/><path d="M44 16 Q34 2 26 4 M56 16 Q66 2 74 4" stroke="${t}" stroke-width="3" fill="none"/>`,
    warden: `<rect x="24" y="18" width="52" height="74" rx="6" fill="${t}"/><rect x="36" y="34" width="28" height="8" fill="#090A0D"/><circle cx="50" cy="62" r="11" fill="none" stroke="#090A0D" stroke-width="5"/><rect x="47" y="62" width="6" height="14" fill="#090A0D"/><path d="M24 30 L8 52 M76 30 L92 52" stroke="${t}" stroke-width="8" stroke-linecap="round"/>`,
    imp: `<circle cx="50" cy="32" r="20" fill="${t}"/><path d="M34 18 L24 2 L42 12 M66 18 L76 2 L58 12" fill="${t}"/><path d="M32 94 Q34 56 50 52 Q66 56 68 94 Z" fill="${t}"/><circle cx="50" cy="72" r="9" fill="#FFB000"/><path d="M46 72 h8" stroke="#090A0D" stroke-width="3"/><circle cx="43" cy="32" r="3" fill="#090A0D"/><circle cx="57" cy="32" r="3" fill="#090A0D"/><path d="M42 44 Q50 50 58 44" stroke="#090A0D" stroke-width="3" fill="none"/><path d="M34 62 L16 78 M66 62 L84 78" stroke="${t}" stroke-width="7" stroke-linecap="round"/>`,
    brute: `<path d="M22 92 L26 40 Q28 14 50 12 Q72 14 74 40 L78 92 Z" fill="${t}"/><circle cx="50" cy="34" r="14" fill="#3A1D16"/><circle cx="45" cy="34" r="3" fill="#FF7A00"/><circle cx="55" cy="34" r="3" fill="#FF7A00"/><path d="M26 48 L6 78 M74 48 L94 78" stroke="${t}" stroke-width="11" stroke-linecap="round"/><path d="M38 70 h24 M38 80 h24" stroke="#090A0D" stroke-width="4"/>`,
    auditor: `<path d="M50 4 L84 26 L76 96 L24 96 L16 26 Z" fill="${t}"/><rect x="30" y="30" width="40" height="52" fill="#090A0D"/><path d="M36 42 h28 M36 52 h28 M36 62 h18" stroke="#FFB000" stroke-width="4"/><circle cx="50" cy="18" r="6" fill="#FF7A00"/><path d="M20 60 L4 84 M80 60 L96 84" stroke="${t}" stroke-width="7" stroke-linecap="round"/>`,
  };
  return `<svg viewBox="0 0 100 100" class="foe-art" aria-hidden="true">${shapes[e.shape] || shapes.husk}</svg>`;
}

function intentHtml(run, e) {
  const m = e.intent;
  const c = run.combat;
  if (m.kind === 'attack') {
    const per = hitDamage(m.dmg, e, c);
    const total = per * (m.hits || 1);
    return `<span class="intent atk" title="${esc(m.label)}">ATK ${per}${m.hits ? ` x${m.hits}` : ''} <b>= ${total}</b></span>`;
  }
  if (m.kind === 'buff') return `<span class="intent buff">${esc(m.label.toUpperCase())} +${m.strength || 0} STR${m.block ? ` +${m.block} BLK` : ''}</span>`;
  if (m.kind === 'defend') return `<span class="intent def">BLOCK +${m.block}</span>`;
  return `<span class="intent deb">${esc(m.label.toUpperCase())}${m.weak ? ` WEAK ${m.weak}` : ''}${m.vuln ? ` VULN ${m.vuln}` : ''}</span>`;
}

function statusChips(e) {
  const chips = [];
  if (e.block > 0) chips.push(`<span class="chip blk">BLK ${e.block}</span>`);
  if (e.poison > 0) chips.push(`<span class="chip poi">POISON ${e.poison}</span>`);
  if (e.weak > 0) chips.push(`<span class="chip">WEAK ${e.weak}</span>`);
  if (e.vuln > 0) chips.push(`<span class="chip vul">VULN ${e.vuln}</span>`);
  if (e.strength > 0) chips.push(`<span class="chip str">STR +${e.strength}</span>`);
  return chips.join('');
}

function hud(run) {
  const stats = deckStats(run);
  const relics = run.relics.map((r) => `<span class="relic" title="${esc(RELICS[r].text)}">${esc(RELICS[r].name)}</span>`).join('');
  return `<header class="hud">
    <span class="brand">ASHLEDGER</span>
    <span class="hud-item hp">HP <b>${run.hp}/${run.maxHp}</b></span>
    <span class="hud-item gold">GOLD <b>${run.gold}</b></span>
    <span class="hud-item">FLOOR <b>${run.floor || '-'} / 9</b></span>
    <button class="hud-item deckbtn" data-action="deck">DECK <b>${stats.size}</b> cards · avg ${stats.avgCost} · ${stats.dmgPerEnergy} dmg/energy</button>
    <span class="hud-item seed">SEED ${run.seed}</span>
    <span class="relics">${relics}</span>
  </header>`;
}

function deckOverlay(run) {
  if (!run.showDeck) return '';
  const counts = {};
  for (const id of run.deck) counts[id] = (counts[id] || 0) + 1;
  const rows = Object.entries(counts).sort((a, b) => CARDS[a[0]].cost - CARDS[b[0]].cost)
    .map(([id, n]) => `<div class="deck-row"><span class="deck-cost">${CARDS[id].cost}</span><span>${esc(CARDS[id].name)}</span><span class="deck-n">x${n}</span><span class="deck-text">${esc(CARDS[id].text)}</span></div>`).join('');
  const stats = deckStats(run);
  return `<div class="overlay"><div class="panel deck-panel">
    <h2>YOUR DECK · ${stats.size} CARDS</h2>
    <p class="panel-sub">${stats.kinds.attack} attacks · ${stats.kinds.skill} skills · ${stats.kinds.power} powers · avg cost ${stats.avgCost} · ${stats.dmgPerEnergy} damage per energy</p>
    <div class="deck-list">${rows}</div>
    <button class="btn" data-action="deck">CLOSE [D]</button>
  </div></div>`;
}

function titleScreen(run) {
  return `<div class="title-wrap">
    <p class="kicker">A ROGUELIKE DECKBUILDER · EVERY NUMBER ON THE TABLE</p>
    <h1>ASH<span>LEDGER</span></h1>
    <p class="title-sub">Climb 9 floors of the counting house. Build a deck, read every
    enemy intent, and see the exact damage coming before you commit a single card.
    The Auditor waits at the top with your account open.</p>
    <div class="title-stats">
      <span><b>19</b> cards</span><span><b>6</b> enemy kinds</span><span><b>9</b> floors</span><span><b>1</b> boss</span><span><b>6</b> relics</span>
    </div>
    <button class="btn big" data-action="start">OPEN THE LEDGER [ENTER]</button>
    <p class="controls">Mouse: click cards, then click a target. Keys: 1-9 play card · E end turn · D deck · M map</p>
  </div>`;
}

function mapScreen(run) {
  const open = new Set(reachable(run));
  const W = 760, H = 584;
  const pos = (n) => ({ x: 90 + (n.cols === 1 ? 0.5 : n.col / (n.cols - 1)) * (W - 180), y: H - 44 - n.row * ((H - 96) / 8) });
  let edges = '';
  for (const n of run.map.nodes) {
    for (const nextId of n.next) {
      const a = pos(n), b = pos(run.map.nodes[nextId]);
      const live = run.at === n.id && open.has(nextId);
      edges += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="edge ${live ? 'live' : ''} ${n.done ? 'walked' : ''}"/>`;
    }
  }
  const nodes = run.map.nodes.map((n) => {
    const p = pos(n);
    const state = n.done ? 'done' : open.has(n.id) ? 'open' : run.at === n.id ? 'here' : '';
    return `<button class="node kind-${n.kind} ${state}" style="left:${p.x}px;top:${p.y}px"
      data-action="node" data-idx="${n.id}" ${open.has(n.id) ? '' : 'disabled'}
      aria-label="${KIND_LABEL[n.kind]} floor ${n.row + 1}"><span>${KIND_GLYPH[n.kind]}</span><small>${KIND_LABEL[n.kind]}</small></button>`;
  }).join('');
  const stats = deckStats(run);
  return `<div class="map-wrap">
    <div class="map-board">
      <h2>THE COUNTING HOUSE · CHOOSE YOUR NEXT ROOM</h2>
      <div class="map-field" style="width:${W}px;height:${H}px">
        <svg width="${W}" height="${H}" class="map-edges">${edges}</svg>${nodes}
      </div>
    </div>
    <aside class="side">
      <h3>RUN LEDGER</h3>
      <p>HP <b>${run.hp}/${run.maxHp}</b> · Gold <b>${run.gold}</b></p>
      <p>Deck <b>${stats.size}</b> cards · avg cost <b>${stats.avgCost}</b></p>
      <p>Damage per energy <b>${stats.dmgPerEnergy}</b></p>
      <p>${stats.kinds.attack} attacks / ${stats.kinds.skill} skills / ${stats.kinds.power} powers</p>
      <h3>ROOMS</h3>
      <ul class="legend">
        <li><b>X</b> Battle: gold + pick 1 of 3 cards</li>
        <li><b>E</b> Elite: harder, drops a relic</li>
        <li><b>$</b> Shop: buy cards, relics, removal</li>
        <li><b>R</b> Rest: heal 30% or upgrade</li>
        <li><b>?</b> Event: a priced gamble</li>
        <li><b>B</b> THE AUDITOR: ends the run</li>
      </ul>
      <button class="btn" data-action="deck">VIEW DECK [D]</button>
    </aside>
  </div>`;
}

function combatScreen(run) {
  const c = run.combat;
  const fc = forecast(run);
  const foes = c.foes.map((e, i) => {
    if (e.hp <= 0) return `<div class="foe dead"><span class="foe-name">${esc(e.name)}</span><span class="dead-tag">SETTLED</span></div>`;
    const pct = Math.max(0, Math.round((e.hp / e.maxHp) * 100));
    const targeted = c.selected >= 0;
    return `<button class="foe ${targeted ? 'targetable' : ''}" data-action="target" data-idx="${i}"
        aria-label="${esc(e.name)}, ${e.hp} of ${e.maxHp} HP">
      ${intentHtml(run, e)}
      ${enemySvg(e)}
      <span class="foe-name">${esc(e.name)}</span>
      <span class="hpbar"><i style="width:${pct}%"></i><b>${e.hp}/${e.maxHp}</b></span>
      <span class="chips">${statusChips(e)}</span>
    </button>`;
  }).join('');
  const hand = c.hand.map((id, i) => cardHtml(run, id, {
    action: 'card', idx: i, cls: c.selected === i ? 'selected' : '',
  })).join('');
  const pips = Array.from({ length: c.maxEnergy }, (_, i) =>
    `<i class="pip ${i < c.energy ? 'on' : ''}"></i>`).join('');
  return `<div class="combat">
    <div class="arena">
      <div class="hero">
        <svg viewBox="0 0 100 100" class="hero-art" aria-hidden="true">
          <path d="M50 4 Q76 16 72 44 L76 96 L24 96 L28 44 Q24 16 50 4 Z" fill="#E8E3D5"/>
          <ellipse cx="50" cy="32" rx="14" ry="16" fill="#090A0D"/>
          <circle cx="45" cy="32" r="2.6" fill="#FF7A00"/><circle cx="55" cy="32" r="2.6" fill="#FF7A00"/>
          <rect x="34" y="56" width="32" height="26" rx="3" fill="#FF7A00"/>
          <path d="M50 56 v26 M39 64 h7 M54 64 h7 M39 72 h7 M54 72 h7" stroke="#160B00" stroke-width="3"/>
          <path d="M28 52 L12 72 M72 52 L88 72" stroke="#E8E3D5" stroke-width="7" stroke-linecap="round"/>
        </svg>
        <span class="foe-name">THE CLERK (YOU)</span>
        <span class="hpbar hero-hp"><i style="width:${Math.round((run.hp / run.maxHp) * 100)}%"></i><b>${run.hp}/${run.maxHp}</b></span>
        <span class="chips">
          ${c.block > 0 ? `<span class="chip blk">BLOCK ${c.block}</span>` : ''}
          ${c.strength > 0 ? `<span class="chip str">STR +${c.strength}</span>` : ''}
          ${c.weak > 0 ? `<span class="chip">WEAK ${c.weak}</span>` : ''}
          ${c.vuln > 0 ? `<span class="chip vul">VULN ${c.vuln}</span>` : ''}
        </span>
      </div>
      <div class="forecast ${fc.through > 0 ? 'danger' : 'safe'}">
        <span class="fc-label">FORECAST · TURN ${c.turn}</span>
        <span class="fc-main">Incoming <b>${fc.incoming}</b> · Block <b>${c.block}</b></span>
        <span class="fc-hit">${fc.through > 0 ? `YOU TAKE ${fc.through}` : 'FULLY BLOCKED'}</span>
        <span class="fc-log">${esc(run.log[run.log.length - 1] || '')}</span>
      </div>
      <div class="foes">${foes}</div>
    </div>
    ${c.banner ? `<div class="banner">${esc(c.banner)}</div>` : ''}
    <div class="hand-row">
      <div class="pile draw"><b>${c.drawPile.length}</b><span>DRAW<br>PILE</span></div>
      <div class="energy"><span class="energy-num">${c.energy}<small>/${c.maxEnergy}</small></span><span class="pips">${pips}</span><span class="energy-label">ENERGY</span></div>
      <div class="hand">${hand || '<p class="empty-hand">Hand empty. End the turn.</p>'}</div>
      <div class="pile discard"><b>${c.discard.length}</b><span>DISCARD</span><small>${c.exhaust.length} exhausted</small></div>
      <button class="btn end-turn" data-action="end">END<br>TURN [E]</button>
    </div>
    <p class="hint">${c.selected >= 0 ? 'Now click an enemy to strike it. Click the card again to cancel.' : 'Click a card to play it. Attack cards then ask for a target. Keys 1-9 work too.'} ${esc(run.message)}</p>
  </div>`;
}

function rewardScreen(run) {
  const r = run.reward;
  const cards = r.cards.map((id, i) => cardHtml(run, id, { action: 'reward', idx: i, cls: 'big-card' })).join('');
  const stats = deckStats(run);
  return `<div class="center-wrap">
    <h2>ACCOUNT SETTLED · +${r.gold} GOLD</h2>
    <p class="panel-sub">Choose 1 card for your deck${r.relic ? ` · Elite drop: <b>${esc(RELICS[r.relic].name)}</b> (${esc(RELICS[r.relic].text)})` : ''}</p>
    <div class="reward-row">${cards}</div>
    <button class="btn" data-action="skip-reward">SKIP · KEEP THE DECK LEAN</button>
    <p class="reward-deck">Deck now: <b>${stats.size} cards</b> · avg cost <b>${stats.avgCost}</b> ·
      <b>${stats.dmgPerEnergy}</b> damage per energy · ${stats.kinds.attack} attacks / ${stats.kinds.skill} skills / ${stats.kinds.power} powers
      · HP <b>${run.hp}/${run.maxHp}</b> · next floor <b>${run.floor + 1} / 9</b></p>
  </div>`;
}

function shopScreen(run) {
  const s = run.shop;
  const items = s.cards.map((item, i) => `<div class="shop-item">
      ${cardHtml(run, item.id, { cls: 'big-card' })}
      <button class="btn" data-action="buy" data-idx="${i}" ${item.sold || run.gold < item.price ? 'disabled' : ''}>
      ${item.sold ? 'SOLD' : `BUY · ${item.price} GOLD`}</button></div>`).join('');
  return `<div class="center-wrap">
    <h2>THE MARGIN MARKET · YOU HOLD ${run.gold} GOLD</h2>
    <div class="reward-row">${items}</div>
    <div class="shop-row">
      ${s.relic ? `<button class="btn" data-action="buy-relic" ${s.relicSold || run.gold < s.relicPrice ? 'disabled' : ''}>
        ${s.relicSold ? 'RELIC SOLD' : `${esc(RELICS[s.relic].name)} · ${s.relicPrice} GOLD`}</button>
        <span class="shop-note">${esc(RELICS[s.relic].text)}</span>` : ''}
      <button class="btn" data-action="remove-mode" ${s.removed || run.gold < s.removePrice ? 'disabled' : ''}>
        ${s.removed ? 'REMOVAL USED' : `REMOVE A CARD · ${s.removePrice} GOLD`}</button>
      <button class="btn primary" data-action="leave">LEAVE SHOP</button>
    </div>
    ${run.removeMode ? `<div class="remove-list">${run.deck.map((id, i) =>
      `<button class="btn small" data-action="remove" data-idx="${i}">${esc(CARDS[id].name)} (${CARDS[id].cost})</button>`).join('')}</div>` : ''}
  </div>`;
}

function restScreen(run) {
  return `<div class="center-wrap">
    <h2>A QUIET LEDGER ROOM</h2>
    <p class="panel-sub">HP ${run.hp}/${run.maxHp}. The ink dries. Choose one.</p>
    <div class="choice-row">
      <button class="choice" data-action="rest-heal"><b>REST</b><span>Heal ${Math.round(run.maxHp * 0.3)} HP (30%)</span></button>
      <button class="choice" data-action="rest-upgrade"><b>REWRITE</b><span>Trade a Ledger Cut for a heavy card</span></button>
    </div>
  </div>`;
}

function eventScreen(run) {
  const ev = run.event;
  return `<div class="center-wrap">
    <h2>${esc(ev.title.toUpperCase())}</h2>
    <p class="event-body">${esc(ev.body)}</p>
    <div class="choice-row">${ev.choices.map((ch, i) =>
      `<button class="choice" data-action="event" data-idx="${i}"><span>${esc(ch.label)}</span></button>`).join('')}</div>
  </div>`;
}

function endScreen(run) {
  const stats = deckStats(run);
  return `<div class="center-wrap end-wrap">
    <p class="kicker">${run.won ? 'THE AUDITOR IS SETTLED' : 'YOUR ACCOUNT IS CLOSED'}</p>
    <h2 class="end-title">${run.won ? 'RUN COMPLETE' : 'RUN ENDED'} · FLOOR ${run.floor}/9</h2>
    <div class="end-stats">
      <span>Enemies settled <b>${run.kills}</b></span>
      <span>Cards played <b>${run.cardsPlayed}</b></span>
      <span>Final deck <b>${stats.size}</b> cards</span>
      <span>Gold held <b>${run.gold}</b></span>
      <span>Relics <b>${run.relics.length}</b></span>
      <span>Seed <b>${run.seed}</b></span>
    </div>
    <button class="btn big" data-action="restart">NEW RUN [ENTER]</button>
  </div>`;
}

export function render(run, root) {
  const screens = {
    title: titleScreen, map: mapScreen, combat: combatScreen, reward: rewardScreen,
    shop: shopScreen, rest: restScreen, event: eventScreen, end: endScreen,
  };
  root.innerHTML = `${run.screen === 'title' ? '' : hud(run)}
    <main class="stage">${screens[run.screen](run)}</main>${deckOverlay(run)}`;
}
