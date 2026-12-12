// ASHLEDGER card / enemy / relic tables. Every number here is the game's
// real balance; the HUD forecast reads the same fields, so what the
// player sees priced is what resolves.

export const CARDS = {
  // starter deck
  cut:      { name: 'Ledger Cut',    cost: 1, kind: 'attack', dmg: 7,  text: 'Deal 7 damage.' },
  guard:    { name: 'Iron Entry',    cost: 1, kind: 'skill',  block: 6, text: 'Gain 6 Block.' },
  // reward pool
  cleave:   { name: 'Wide Audit',    cost: 1, kind: 'attack', dmg: 4, all: true, text: 'Deal 4 damage to ALL enemies.' },
  heavy:    { name: 'Final Balance', cost: 2, kind: 'attack', dmg: 14, text: 'Deal 14 damage.' },
  twin:     { name: 'Double Entry',  cost: 1, kind: 'attack', dmg: 4, hits: 2, text: 'Deal 4 damage twice.' },
  venom:    { name: 'Red Ink',       cost: 1, kind: 'skill',  poison: 4, text: 'Apply 4 Poison.' },
  venom2:   { name: 'Slow Ruin',     cost: 2, kind: 'skill',  poison: 9, exhaust: true, text: 'Apply 9 Poison. Exhaust.' },
  brace:    { name: 'Vault Door',    cost: 2, kind: 'skill',  block: 12, text: 'Gain 12 Block.' },
  shrug:    { name: 'Shrug It Off',  cost: 1, kind: 'skill',  block: 8, draw: 1, text: 'Gain 8 Block. Draw 1 card.' },
  expose:   { name: 'Open Books',    cost: 1, kind: 'skill',  vuln: 2, text: 'Apply 2 Vulnerable.' },
  sap:      { name: 'Tax Their Arm', cost: 1, kind: 'skill',  weak: 2, text: 'Apply 2 Weak.' },
  rally:    { name: 'Compound',      cost: 1, kind: 'power',  strength: 2, exhaust: true, text: 'Gain 2 Strength. Exhaust.' },
  surge:    { name: 'Cash Flow',     cost: 0, kind: 'skill',  energy: 1, exhaust: true, text: 'Gain 1 Energy. Exhaust.' },
  skim:     { name: 'Skim the Till', cost: 0, kind: 'attack', dmg: 3, gold: 4, text: 'Deal 3 damage. Gain 4 gold.' },
  reckon:   { name: 'Reckoning',     cost: 2, kind: 'attack', dmg: 9, draw: 2, text: 'Deal 9 damage. Draw 2 cards.' },
  wall:     { name: 'Stone Ledger',  cost: 1, kind: 'skill',  block: 4, blockNext: 4, text: 'Gain 4 Block now and 4 next turn.' },
  bleed:    { name: 'Paper Cut',     cost: 0, kind: 'attack', dmg: 2, poison: 2, text: 'Deal 2 damage. Apply 2 Poison.' },
  execute:  { name: 'Close Account', cost: 2, kind: 'attack', dmg: 8, finisher: 10, text: 'Deal 8 damage. +10 if the target is below half HP.' },
  interest: { name: 'Interest Due',  cost: 1, kind: 'attack', dmgPerPoison: 2, text: 'Deal 2 damage per Poison on the target.' },
};

export const REWARD_POOL = [
  'cleave', 'heavy', 'twin', 'venom', 'venom2', 'brace', 'shrug', 'expose',
  'sap', 'rally', 'surge', 'skim', 'reckon', 'wall', 'bleed', 'execute', 'interest',
];

export const STARTER_DECK = [
  'cut', 'cut', 'cut', 'cut', 'cut', 'guard', 'guard', 'guard', 'guard', 'bleed',
];

// Enemy move tables: each move is an intent the player can price exactly.
export const ENEMIES = {
  husk: {
    name: 'Husk Collector', hp: [24, 30], shape: 'husk', tint: '#C96F2E',
    moves: [
      { kind: 'attack', dmg: 7, label: 'Swipe' },
      { kind: 'attack', dmg: 5, hits: 2, label: 'Twin Swipe' },
      { kind: 'buff', strength: 2, label: 'Gather' },
    ],
  },
  moth: {
    name: 'Ledger Moth', hp: [18, 24], shape: 'moth', tint: '#D8B45A',
    moves: [
      { kind: 'attack', dmg: 6, label: 'Bite' },
      { kind: 'debuff', weak: 1, label: 'Dust' },
      { kind: 'attack', dmg: 9, label: 'Dive' },
    ],
  },
  warden: {
    name: 'Vault Warden', hp: [38, 46], shape: 'warden', tint: '#8FA3B8',
    moves: [
      { kind: 'attack', dmg: 10, label: 'Slam' },
      { kind: 'defend', block: 10, label: 'Seal' },
      { kind: 'attack', dmg: 6, hits: 2, label: 'Double Seal' },
    ],
  },
  imp: {
    name: 'Coin Imp', hp: [20, 26], shape: 'imp', tint: '#7FB069',
    moves: [
      { kind: 'attack', dmg: 8, label: 'Stab' },
      { kind: 'attack', dmg: 4, hits: 3, label: 'Flurry' },
      { kind: 'debuff', vuln: 1, label: 'Mark' },
    ],
  },
  brute: {
    name: 'Ash Brute', hp: [52, 62], shape: 'brute', tint: '#B84A39',
    moves: [
      { kind: 'attack', dmg: 14, label: 'Crush' },
      { kind: 'buff', strength: 3, label: 'Stoke' },
      { kind: 'attack', dmg: 8, label: 'Backhand' },
    ],
  },
  boss: {
    name: 'THE AUDITOR', hp: [108, 108], shape: 'auditor', tint: '#E8E3D5',
    moves: [
      { kind: 'attack', dmg: 11, hits: 2, label: 'Audit' },
      { kind: 'debuff', weak: 2, vuln: 1, label: 'Findings' },
      { kind: 'attack', dmg: 18, label: 'Final Notice' },
      { kind: 'buff', strength: 2, block: 12, label: 'Reassess' },
    ],
  },
};

export const RELICS = {
  ember:  { name: 'Ember Seal',    text: 'Start each combat with 6 Block.' },
  quill:  { name: 'Iron Quill',    text: '+1 Strength in every combat.' },
  purse:  { name: 'Deep Purse',    text: '+35 gold now. Shops cost 20% less.' },
  heart:  { name: 'Paper Heart',   text: '+12 Max HP, heal 12.' },
  lens:   { name: 'Forecast Lens', text: 'Draw 1 extra card on turn 1.' },
  fang:   { name: 'Venom Fang',    text: 'Your Poison applies +1.' },
};
