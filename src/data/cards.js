/**
 * 《霓虹尖塔：过载协议》卡牌配置表（共24张，支持升级+）
 * 数值设计严格对标《杀戮尖塔》铁甲战士基准，并围绕「过载协议」与「缓存槽」建立三大构筑流派。
 */

export const CARD_DEFS = {
  // ===== 初始牌组 (Starter) =====
  pulse_strike: {
    id: 'pulse_strike',
    name: '脉冲打击',
    type: 'attack',
    rarity: 'starter',
    archetype: 'core',
    cost: 1,
    target: 'enemy',
    icon: 'bolt',
    damage: 6,
    upgrade: { damage: 9 },
    getDesc: (c, preview) => `造成 ${preview.damage ?? c.damage} 点伤害。`
  },
  firewall: {
    id: 'firewall',
    name: '防火墙',
    type: 'skill',
    rarity: 'starter',
    archetype: 'defense',
    cost: 1,
    target: 'self',
    icon: 'shield',
    block: 5,
    upgrade: { block: 8 },
    getDesc: (c, preview) => `获得 ${preview.block ?? c.block} 点护盾。`
  },
  armor_pierce: {
    id: 'armor_pierce',
    name: '破甲突刺',
    type: 'attack',
    rarity: 'starter',
    archetype: 'offense',
    cost: 2,
    target: 'enemy',
    icon: 'spear',
    damage: 8,
    vulnerable: 2,
    upgrade: { damage: 10, vulnerable: 3 },
    getDesc: (c, preview) => `造成 ${preview.damage ?? c.damage} 点伤害，施加 ${c.vulnerable} 层【易伤】。`
  },
  overclock_inject: {
    id: 'overclock_inject',
    name: '超频注入',
    type: 'skill',
    rarity: 'starter',
    archetype: 'overclock',
    cost: 0,
    target: 'self',
    icon: 'overclock',
    charge: 2,
    draw: 1,
    upgrade: { charge: 3, draw: 1 },
    getDesc: (c) => `获得 +${c.charge} 过载充能，抽 ${c.draw} 张牌。`
  },

  // ===== 普通牌 (Common) =====
  rapid_burst: {
    id: 'rapid_burst',
    name: '连发弹幕',
    type: 'attack',
    rarity: 'common',
    archetype: 'offense',
    cost: 1,
    target: 'enemy',
    icon: 'burst',
    damage: 4,
    hits: 2,
    upgrade: { damage: 4, hits: 3 },
    getDesc: (c, preview) => `造成 ${preview.damage ?? c.damage} 点伤害 × ${c.hits} 次。`
  },
  emp_wave: {
    id: 'emp_wave',
    name: 'EMP 脉冲',
    type: 'attack',
    rarity: 'common',
    archetype: 'defense',
    cost: 1,
    target: 'all_enemies',
    icon: 'wave',
    damage: 6,
    weak: 1,
    upgrade: { damage: 8, weak: 2 },
    getDesc: (c, preview) => `对所有敌人造成 ${preview.damage ?? c.damage} 点伤害，施加 ${c.weak} 层【虚弱】。`
  },
  quick_patch: {
    id: 'quick_patch',
    name: '热修补丁',
    type: 'skill',
    rarity: 'common',
    archetype: 'defense',
    cost: 1,
    target: 'self',
    icon: 'patch',
    block: 6,
    draw: 1,
    upgrade: { block: 9, draw: 1 },
    getDesc: (c, preview) => `获得 ${preview.block ?? c.block} 点护盾，抽 ${c.draw} 张牌。`
  },
  static_field: {
    id: 'static_field',
    name: '静电立场',
    type: 'skill',
    rarity: 'common',
    archetype: 'overclock',
    cost: 1,
    target: 'self',
    icon: 'spark',
    block: 5,
    charge: 1,
    upgrade: { block: 8, charge: 2 },
    getDesc: (c, preview) => `获得 ${preview.block ?? c.block} 点护盾，获得 +${c.charge} 过载充能。`
  },
  arc_slash: {
    id: 'arc_slash',
    name: '电弧横扫',
    type: 'attack',
    rarity: 'common',
    archetype: 'offense',
    cost: 1,
    target: 'all_enemies',
    icon: 'slash',
    damage: 7,
    upgrade: { damage: 10 },
    getDesc: (c, preview) => `对所有敌人造成 ${preview.damage ?? c.damage} 点伤害。`
  },
  precision_hack: {
    id: 'precision_hack',
    name: '弱点渗透',
    type: 'attack',
    rarity: 'common',
    archetype: 'offense',
    cost: 1,
    target: 'enemy',
    icon: 'target',
    damage: 7,
    onVulnerableBonus: { draw: 1, energy: 1 },
    upgrade: { damage: 10 },
    getDesc: (c, preview) => `造成 ${preview.damage ?? c.damage} 点伤害；若目标【易伤】，+1 能量并抽 1 张牌。`
  },
  coolant_flush: {
    id: 'coolant_flush',
    name: '冷却排放',
    type: 'skill',
    rarity: 'common',
    archetype: 'overclock',
    cost: 0,
    target: 'self',
    icon: 'coolant',
    block: 4,
    clearOverheat: true,
    upgrade: { block: 7 },
    getDesc: (c, preview) => `获得 ${preview.block ?? c.block} 点护盾，消除本回合【过载】过热自伤。`
  },
  ram_bash: {
    id: 'ram_bash',
    name: '盾击冲撞',
    type: 'attack',
    rarity: 'common',
    archetype: 'defense',
    cost: 1,
    target: 'enemy',
    icon: 'ram',
    damageFromBlock: true,
    upgrade: { cost: 0 },
    getDesc: (c, preview) => `造成等同于你当前【护盾】的伤害${preview.damage != null ? `（当前 ${preview.damage}）` : ''}。`
  },
  data_salvage: {
    id: 'data_salvage',
    name: '数据回收',
    type: 'skill',
    rarity: 'common',
    archetype: 'overclock',
    cost: 1,
    target: 'self',
    icon: 'draw',
    draw: 2,
    charge: 1,
    upgrade: { draw: 3, charge: 1 },
    getDesc: (c) => `抽 ${c.draw} 张牌，获得 +${c.charge} 过载充能。`
  },
  spike_barrier: {
    id: 'spike_barrier',
    name: '反制护壁',
    type: 'skill',
    rarity: 'common',
    archetype: 'defense',
    cost: 1,
    target: 'self',
    icon: 'thorns',
    block: 6,
    thorns: 2,
    upgrade: { block: 8, thorns: 3 },
    getDesc: (c, preview) => `获得 ${preview.block ?? c.block} 点护盾，获得 ${c.thorns} 层【反制】。`
  },

  // ===== 稀有牌 (Uncommon) =====
  neural_amp: {
    id: 'neural_amp',
    name: '神经增幅',
    type: 'power',
    rarity: 'uncommon',
    archetype: 'offense',
    cost: 1,
    target: 'self',
    icon: 'power',
    strength: 2,
    upgrade: { strength: 3 },
    getDesc: (c) => `本场战斗永久获得 +${c.strength}【算力】（攻击伤害提升）。`
  },
  meltdown_strike: {
    id: 'meltdown_strike',
    name: '熔毁重击',
    type: 'attack',
    rarity: 'uncommon',
    archetype: 'overclock',
    cost: 2,
    target: 'enemy',
    icon: 'flame',
    damage: 14,
    overclockBonusDamage: 10,
    upgrade: { damage: 18, overclockBonusDamage: 14 },
    getDesc: (c, preview) => `造成 ${preview.damage ?? c.damage} 点伤害；若本回合已触发【过载】，额外 +${c.overclockBonusDamage} 伤害。`
  },
  thermal_siphon: {
    id: 'thermal_siphon',
    name: '热能虹吸',
    type: 'skill',
    rarity: 'uncommon',
    archetype: 'overclock',
    cost: 1,
    target: 'self',
    icon: 'siphon',
    selfDamage: 3,
    energy: 2,
    charge: 2,
    exhaust: true,
    upgrade: { cost: 0, selfDamage: 3, energy: 2, charge: 3 },
    getDesc: (c) => `失去 ${c.selfDamage} 生命，获得 +${c.energy} 能量与 +${c.charge} 充能。消耗。`
  },
  quantum_aegis: {
    id: 'quantum_aegis',
    name: '量子护盾',
    type: 'skill',
    rarity: 'uncommon',
    archetype: 'defense',
    cost: 2,
    target: 'self',
    icon: 'aegis',
    block: 14,
    weakAll: 1,
    upgrade: { block: 18, weakAll: 2 },
    getDesc: (c, preview) => `获得 ${preview.block ?? c.block} 点护盾，对所有敌人施加 ${c.weakAll} 层【虚弱】。`
  },
  execute_cmd: {
    id: 'execute_cmd',
    name: '处决指令',
    type: 'attack',
    rarity: 'uncommon',
    archetype: 'offense',
    cost: 2,
    target: 'enemy',
    icon: 'skull',
    damage: 12,
    executeThreshold: 0.5,
    upgrade: { damage: 16 },
    getDesc: (c, preview) => `造成 ${preview.damage ?? c.damage} 点伤害；若目标生命 ≤ 50%，伤害翻倍。`
  },
  aegis_protocol: {
    id: 'aegis_protocol',
    name: '铁壁协议',
    type: 'power',
    rarity: 'uncommon',
    archetype: 'defense',
    cost: 1,
    target: 'self',
    icon: 'fortress',
    turnBlock: 4,
    upgrade: { turnBlock: 6 },
    getDesc: (c) => `每回合开始自动获得 ${c.turnBlock} 点护盾。`
  },
  overheat_vent: {
    id: 'overheat_vent',
    name: '过热宣泄',
    type: 'attack',
    rarity: 'uncommon',
    archetype: 'overclock',
    cost: 1,
    target: 'all_enemies',
    icon: 'explosion',
    damagePerCharge: 5,
    upgrade: { damagePerCharge: 7 },
    getDesc: (c, preview) => `耗尽所有过载充能，每点充能对全体造成 ${c.damagePerCharge} 伤害${preview.damage != null ? `（当前 ${preview.damage}）` : ''}。`
  },

  // ===== 史诗牌 (Rare) =====
  orbital_cannon: {
    id: 'orbital_cannon',
    name: '轨道重炮',
    type: 'attack',
    rarity: 'rare',
    archetype: 'offense',
    cost: 3,
    target: 'enemy',
    icon: 'cannon',
    damage: 28,
    vulnerable: 2,
    weak: 2,
    upgrade: { damage: 36, vulnerable: 3, weak: 3 },
    getDesc: (c, preview) => `造成 ${preview.damage ?? c.damage} 点伤害，施加 ${c.vulnerable} 层【易伤】与 ${c.weak} 层【虚弱】。`
  },
  infinite_protocol: {
    id: 'infinite_protocol',
    name: '无限协议',
    type: 'power',
    rarity: 'rare',
    archetype: 'overclock',
    cost: 2,
    target: 'self',
    icon: 'infinity',
    overclockShield: 8,
    upgrade: { cost: 1, overclockShield: 10 },
    getDesc: (c) => `每次触发【过载】时，获得 ${c.overclockShield} 点护盾并免疫过热自伤。`
  },
  zero_day: {
    id: 'zero_day',
    name: '零日漏洞',
    type: 'skill',
    rarity: 'rare',
    archetype: 'overclock',
    cost: 1,
    target: 'self',
    icon: 'glitch',
    charge: 5,
    draw: 2,
    exhaust: true,
    upgrade: { cost: 0, charge: 5, draw: 2 },
    getDesc: (c) => `直接填满过载槽（+${c.charge} 充能），抽 ${c.draw} 张牌。消耗。`
  }
};

let uidCounter = 1;

export function createCardInstance(cardId, upgraded = false) {
  const def = CARD_DEFS[cardId];
  if (!def) throw new Error(`Unknown cardId: ${cardId}`);
  const inst = {
    uid: `card_${uidCounter++}_${Math.random().toString(36).slice(2, 6)}`,
    id: def.id,
    upgraded: Boolean(upgraded),
    tempDiscount: 0
  };
  return inst;
}

export function resolveCard(cardInst) {
  const def = CARD_DEFS[cardInst.id];
  if (!def) throw new Error(`Unknown cardId: ${cardInst.id}`);
  const merged = cardInst.upgraded && def.upgrade
    ? { ...def, ...def.upgrade }
    : { ...def };
  const effectiveCost = Math.max(0, merged.cost - (cardInst.tempDiscount || 0));
  return {
    ...merged,
    uid: cardInst.uid,
    upgraded: cardInst.upgraded,
    baseCost: merged.cost,
    effectiveCost,
    tempDiscount: cardInst.tempDiscount || 0,
    displayName: cardInst.upgraded ? `${merged.name}+` : merged.name
  };
}

export function createStarterDeck() {
  return [
    createCardInstance('pulse_strike'),
    createCardInstance('pulse_strike'),
    createCardInstance('pulse_strike'),
    createCardInstance('pulse_strike'),
    createCardInstance('firewall'),
    createCardInstance('firewall'),
    createCardInstance('firewall'),
    createCardInstance('firewall'),
    createCardInstance('armor_pierce'),
    createCardInstance('overclock_inject')
  ];
}

export function getRewardCardPool(rarity = null) {
  return Object.values(CARD_DEFS).filter((c) => {
    if (c.rarity === 'starter') return false;
    if (rarity && c.rarity !== rarity) return false;
    return true;
  });
}

export function rollRewardCards(count = 3, eliteBonus = false) {
  const chosen = [];
  const usedIds = new Set();
  const rareRate = eliteBonus ? 0.30 : 0.12;
  const uncommonRate = eliteBonus ? 0.50 : 0.36;

  for (let i = 0; i < count; i++) {
    const r = Math.random();
    let rarity = 'common';
    if (r < rareRate) rarity = 'rare';
    else if (r < rareRate + uncommonRate) rarity = 'uncommon';

    let pool = getRewardCardPool(rarity).filter((c) => !usedIds.has(c.id));
    if (pool.length === 0) {
      pool = getRewardCardPool().filter((c) => !usedIds.has(c.id));
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) {
      usedIds.add(pick.id);
      const upgraded = eliteBonus && Math.random() < 0.25;
      chosen.push(createCardInstance(pick.id, upgraded));
    }
  }
  return chosen;
}
