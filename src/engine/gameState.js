/**
 * 《霓虹尖塔：过载协议》全局局内状态机（含 localStorage 自动断点续玩）
 */

import { createStarterDeck, rollRewardCards, resolveCard } from '../data/cards.js';
import { rollRelic } from '../data/relics.js';
import { rollEvent } from '../data/events.js';
import { generateMap, findNode, getAvailableNodeIds } from './mapGenerator.js';
import { createCombatState } from './combatEngine.js';

const SAVE_KEY = 'neon_spire_save_v1';

export function createNewRun() {
  const state = {
    screen: 'map', // 'title' | 'map' | 'combat' | 'reward' | 'shop' | 'rest' | 'event' | 'victory' | 'defeat'
    floor: 0,
    gold: 90,
    player: {
      name: 'K-09 幽灵骇客',
      hp: 75,
      maxHp: 75
    },
    deck: createStarterDeck(),
    relics: ['thermal_core'],
    map: generateMap(),
    combat: null,
    reward: null,
    shop: null,
    activeEvent: null,
    eventResult: null,
    seenEvents: [],
    removeCardCount: 0,
    stats: {
      combatsWon: 0,
      elitesWon: 0,
      overclocksUsed: 0
    }
  };
  saveRun(state);
  return state;
}

export function saveRun(state) {
  try {
    if (!state || state.screen === 'title') return;
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // 忽略隐私模式存储限制
  }
}

export function loadSavedRun() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.map || !parsed.player) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSavedRun() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

export function enterMapNode(state, nodeId) {
  const available = getAvailableNodeIds(state.map);
  if (!available.includes(nodeId)) return false;

  const node = findNode(state.map, nodeId);
  if (!node) return false;

  node.visited = true;
  state.map.currentNodeId = node.id;
  state.floor = node.layer;

  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
    state.combat = createCombatState(state, node.type, node.layer);
    state.screen = 'combat';
  } else if (node.type === 'shop') {
    state.shop = createShopInventory(state);
    state.screen = 'shop';
  } else if (node.type === 'rest') {
    state.screen = 'rest';
  } else if (node.type === 'event') {
    const ev = rollEvent(state.seenEvents);
    state.seenEvents.push(ev.id);
    state.activeEvent = ev.id;
    state.eventResult = null;
    state.screen = 'event';
  }

  saveRun(state);
  return true;
}

export function finalizeCombatVictory(state) {
  const combat = state.combat;
  if (!combat || combat.status !== 'victory') return;

  // 同步剩余血量并结算散热核心
  state.player.hp = combat.player.hp;
  let healed = 0;
  if (state.relics.includes('thermal_core')) {
    const before = state.player.hp;
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + 6);
    healed = state.player.hp - before;
  }

  state.stats.combatsWon += 1;
  if (combat.nodeType === 'elite') state.stats.elitesWon += 1;

  if (combat.nodeType === 'boss') {
    state.combat = null;
    state.screen = 'victory';
    clearSavedRun();
    return;
  }

  const isElite = combat.nodeType === 'elite';
  const goldGain = isElite
    ? 48 + Math.floor(Math.random() * 14)
    : 22 + Math.floor(Math.random() * 12);
  state.gold += goldGain;

  let relicDrop = null;
  if (isElite) {
    const r = rollRelic(state.relics);
    if (r) {
      relicDrop = r.id;
      state.relics.push(r.id);
    }
  }

  state.reward = {
    goldGain,
    healed,
    relicDrop,
    cards: rollRewardCards(3, isElite),
    rerolled: false,
    rerollCost: 20,
    picked: false,
    isElite
  };
  state.combat = null;
  state.screen = 'reward';
  saveRun(state);
}

export function finalizeCombatDefeat(state) {
  state.player.hp = 0;
  state.combat = null;
  state.screen = 'defeat';
  clearSavedRun();
}

export function rerollRewardCards(state) {
  if (!state.reward || state.reward.rerolled || state.reward.picked) return false;
  if (state.gold < state.reward.rerollCost) return false;
  state.gold -= state.reward.rerollCost;
  state.reward.cards = rollRewardCards(3, state.reward.isElite);
  state.reward.rerolled = true;
  saveRun(state);
  return true;
}

export function pickRewardCard(state, cardUid) {
  if (!state.reward || state.reward.picked) return false;
  const card = state.reward.cards.find((c) => c.uid === cardUid);
  if (!card) return false;
  state.deck.push(card);
  state.reward.picked = true;
  state.reward = null;
  state.screen = 'map';
  saveRun(state);
  return true;
}

export function skipReward(state) {
  state.reward = null;
  state.screen = 'map';
  saveRun(state);
}

export function getShopDiscount(state) {
  return state.relics.includes('black_market_vip') ? 0.75 : 1;
}

export function getRemoveCardPrice(state) {
  const base = 65 + state.removeCardCount * 25;
  return Math.round(base * getShopDiscount(state));
}

export function createShopInventory(state) {
  const discount = getShopDiscount(state);
  const cards = rollRewardCards(4, true).map((c) => {
    const resolved = resolveCard(c);
    const basePrice =
      resolved.rarity === 'rare' ? 115 : resolved.rarity === 'uncommon' ? 75 : 48;
    return {
      card: c,
      price: Math.round(basePrice * discount),
      sold: false
    };
  });

  const relic1 = rollRelic(state.relics);
  const relic2 = rollRelic([...state.relics, ...(relic1 ? [relic1.id] : [])]);
  const relics = [relic1, relic2]
    .filter(Boolean)
    .map((r) => ({
      relicId: r.id,
      price: Math.round((r.rarity === 'rare' ? 145 : r.rarity === 'uncommon' ? 115 : 90) * discount),
      sold: false
    }));

  return {
    cards,
    relics,
    removedThisShop: false
  };
}

export function buyShopCard(state, cardUid) {
  const item = state.shop?.cards.find((x) => x.card.uid === cardUid && !x.sold);
  if (!item || state.gold < item.price) return false;
  state.gold -= item.price;
  item.sold = true;
  state.deck.push(item.card);
  saveRun(state);
  return true;
}

export function buyShopRelic(state, relicId) {
  const item = state.shop?.relics.find((x) => x.relicId === relicId && !x.sold);
  if (!item || state.gold < item.price) return false;
  state.gold -= item.price;
  item.sold = true;
  state.relics.push(item.relicId);
  saveRun(state);
  return true;
}

export function removeCardInShop(state, cardUid) {
  if (!state.shop || state.shop.removedThisShop || state.deck.length <= 5) return false;
  const price = getRemoveCardPrice(state);
  if (state.gold < price) return false;
  const idx = state.deck.findIndex((c) => c.uid === cardUid);
  if (idx < 0) return false;
  state.gold -= price;
  state.deck.splice(idx, 1);
  state.removeCardCount += 1;
  state.shop.removedThisShop = true;
  saveRun(state);
  return true;
}

export function restHeal(state) {
  const healAmt = Math.round(state.player.maxHp * 0.32);
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + healAmt);
  state.screen = 'map';
  saveRun(state);
  return healAmt;
}

export function restUpgradeCard(state, cardUid) {
  const card = state.deck.find((c) => c.uid === cardUid && !c.upgraded);
  if (!card) return false;
  card.upgraded = true;
  state.screen = 'map';
  saveRun(state);
  return true;
}
