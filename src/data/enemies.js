/**
 * 《霓虹尖塔：过载协议》敌人配置与明牌意图 AI
 */

export const ENEMY_DEFS = {
  sentry_drone: {
    id: 'sentry_drone',
    name: '哨兵无人机',
    role: 'normal',
    silhouette: 'drone',
    hpRange: [28, 33],
    pattern: [
      { type: 'attack', damage: 7, label: '激光点射' },
      { type: 'attack_defend', damage: 5, block: 6, label: '巡航掩护' },
      { type: 'attack', damage: 10, label: '高能扫射' }
    ]
  },
  emp_stalker: {
    id: 'emp_stalker',
    name: 'EMP 干扰者',
    role: 'normal',
    silhouette: 'stalker',
    hpRange: [32, 37],
    pattern: [
      { type: 'attack_debuff', damage: 6, weak: 1, label: '信号干扰' },
      { type: 'attack', damage: 10, label: '电磁突刺' },
      { type: 'buff_defend', block: 8, strength: 2, label: '频率校准' }
    ]
  },
  cyber_bruiser: {
    id: 'cyber_bruiser',
    name: '义体狂徒',
    role: 'normal',
    silhouette: 'bruiser',
    hpRange: [44, 49],
    pattern: [
      { type: 'buff_defend', block: 6, strength: 2, label: '肾上腺超频' },
      { type: 'attack', damage: 12, label: '液压重拳' },
      { type: 'attack', damage: 8, label: '连环撞击' }
    ]
  },
  black_ice: {
    id: 'black_ice',
    name: '黑冰防火墙',
    role: 'normal',
    silhouette: 'ice',
    hpRange: [38, 43],
    pattern: [
      { type: 'buff_defend', block: 10, thorns: 2, label: '反制阵列' },
      { type: 'attack_debuff', damage: 7, vulnerable: 2, label: '追踪反击' },
      { type: 'attack', damage: 11, label: '神经灼烧' }
    ]
  },
  inquisitor_mech: {
    id: 'inquisitor_mech',
    name: '审判官机甲',
    role: 'elite',
    silhouette: 'mech',
    hpRange: [66, 72],
    pattern: [
      { type: 'attack_defend', damage: 8, block: 12, label: '镇压护盾' },
      { type: 'multi_attack', damage: 5, hits: 3, label: '三联机炮' },
      { type: 'debuff_buff', vulnerable: 2, strength: 2, label: '锁定处刑' },
      { type: 'attack', damage: 17, label: '审判重炮' }
    ]
  },
  twin_alpha: {
    id: 'twin_alpha',
    name: '双子协议 · 矛',
    role: 'elite',
    silhouette: 'drone',
    hpRange: [42, 46],
    pattern: [
      { type: 'attack', damage: 9, label: '光刃斩击' },
      { type: 'multi_attack', damage: 6, hits: 2, label: '双连突袭' },
      { type: 'attack', damage: 13, label: '过载穿刺' }
    ]
  },
  twin_beta: {
    id: 'twin_beta',
    name: '双子协议 · 盾',
    role: 'elite',
    silhouette: 'ice',
    hpRange: [38, 42],
    pattern: [
      { type: 'ally_buff', blockAll: 8, strengthAll: 1, label: '协同护盾' },
      { type: 'attack_debuff', damage: 6, weak: 2, label: '干扰力场' },
      { type: 'ally_buff', blockAll: 10, strengthAll: 2, label: '同步增幅' }
    ]
  },
  core_zero: {
    id: 'core_zero',
    name: '核心主脑 ZERO',
    role: 'boss',
    silhouette: 'boss',
    hpRange: [118, 118],
    pattern: [
      { type: 'defend_debuff', block: 14, weak: 2, label: '全域扫描' },
      { type: 'multi_attack', damage: 6, hits: 3, label: '激光矩阵' },
      { type: 'buff_defend', block: 10, strength: 3, label: '协议进化' },
      { type: 'attack_debuff', damage: 20, vulnerable: 2, label: '终焉清除' }
    ]
  }
};

let enemyUid = 1;

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export function spawnEnemy(enemyId, hpScale = 1) {
  const def = ENEMY_DEFS[enemyId];
  if (!def) throw new Error(`Unknown enemyId: ${enemyId}`);
  const maxHp = Math.round(randInt(def.hpRange[0], def.hpRange[1]) * hpScale);
  return {
    uid: `enemy_${enemyUid++}`,
    id: def.id,
    name: def.name,
    role: def.role,
    silhouette: def.silhouette,
    hp: maxHp,
    maxHp,
    block: 0,
    strength: 0,
    vulnerable: 0,
    weak: 0,
    thorns: 0,
    intentIndex: 0,
    pattern: def.pattern,
    currentIntent: def.pattern[0]
  };
}

export function createEncounter(nodeType, layer) {
  // 随层数微幅成长，保持前紧后爽的平滑曲线
  const hpScale = 1 + Math.max(0, layer - 1) * 0.04;

  if (nodeType === 'boss') {
    return [spawnEnemy('core_zero', 1)];
  }
  if (nodeType === 'elite') {
    if (Math.random() < 0.5) {
      return [spawnEnemy('inquisitor_mech', hpScale)];
    }
    return [spawnEnemy('twin_alpha', hpScale), spawnEnemy('twin_beta', hpScale)];
  }

  // 普通战按层数区分早期/中后期组合
  if (layer <= 2) {
    const earlyPools = [
      ['sentry_drone'],
      ['emp_stalker'],
      ['sentry_drone', 'sentry_drone']
    ];
    const pick = earlyPools[Math.floor(Math.random() * earlyPools.length)];
    // Layer 1 保证单怪或轻度双怪，降低首战挫败感
    if (layer === 1) {
      return [spawnEnemy(Math.random() < 0.5 ? 'sentry_drone' : 'emp_stalker', 0.92)];
    }
    return pick.map((id) => spawnEnemy(id, pick.length > 1 ? 0.78 : hpScale));
  }

  const midPools = [
    ['cyber_bruiser'],
    ['black_ice'],
    ['sentry_drone', 'emp_stalker'],
    ['black_ice', 'sentry_drone']
  ];
  const pick = midPools[Math.floor(Math.random() * midPools.length)];
  return pick.map((id) => spawnEnemy(id, pick.length > 1 ? 0.76 * hpScale : hpScale));
}
