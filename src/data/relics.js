/**
 * 《霓虹尖塔：过载协议》神经芯片（遗物系统）配置表
 */

export const RELIC_DEFS = {
  thermal_core: {
    id: 'thermal_core',
    name: '散热核心',
    rarity: 'starter',
    icon: 'heart',
    desc: '每场战斗胜利后，恢复 6 点生命。'
  },
  capacitor_mk2: {
    id: 'capacitor_mk2',
    name: '电容扩展 Mk.II',
    rarity: 'common',
    icon: 'overclock',
    desc: '每场战斗开始时，获得 +2 过载充能。'
  },
  titanium_frame: {
    id: 'titanium_frame',
    name: '钛合金骨架',
    rarity: 'common',
    icon: 'shield',
    desc: '每场战斗第 1 回合开始时，获得 10 点护盾。'
  },
  neural_overclock: {
    id: 'neural_overclock',
    name: '神经加速芯片',
    rarity: 'rare',
    icon: 'bolt',
    desc: '每场战斗第 1 回合，额外 +1 能量并多抽 1 张牌。'
  },
  vampire_script: {
    id: 'vampire_script',
    name: '吸血脚本',
    rarity: 'uncommon',
    icon: 'siphon',
    desc: '每击败 1 名敌人，立即恢复 4 点生命。'
  },
  tungsten_edge: {
    id: 'tungsten_edge',
    name: '钨钢算法',
    rarity: 'uncommon',
    icon: 'power',
    desc: '每场战斗开始时，永久获得 +1【算力】。'
  },
  cache_booster: {
    id: 'cache_booster',
    name: '缓存扩容模块',
    rarity: 'common',
    icon: 'patch',
    desc: '从「缓存槽」打出减费卡牌时，额外获得 5 点护盾。'
  },
  surge_coil: {
    id: 'surge_coil',
    name: '浪涌线圈',
    rarity: 'rare',
    icon: 'explosion',
    desc: '每次触发【过载】时，对所有敌人造成 6 点穿透伤害。'
  },
  black_market_vip: {
    id: 'black_market_vip',
    name: '黑市密钥',
    rarity: 'uncommon',
    icon: 'credit',
    desc: '黑市商店所有商品与删牌服务价格降低 25%。'
  },
  thorns_matrix: {
    id: 'thorns_matrix',
    name: '刺棘矩阵',
    rarity: 'common',
    icon: 'thorns',
    desc: '每场战斗开始时，获得 3 层【反制】。'
  }
};

export function rollRelic(ownedRelicIds = []) {
  const owned = new Set(ownedRelicIds);
  const pool = Object.values(RELIC_DEFS).filter(
    (r) => r.rarity !== 'starter' && !owned.has(r.id)
  );
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}
