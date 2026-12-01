/**
 * 《霓虹尖塔：过载协议》核心战斗逻辑引擎（纯逻辑层，与 DOM 解耦）
 */

import { resolveCard } from '../data/cards.js';
import { createEncounter } from '../data/enemies.js';

export const MAX_OVERCLOCK_CHARGE = 5;
export const OVERCLOCK_OVERHEAT_DAMAGE = 3;
export const MAX_HAND_SIZE = 10;

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function hasRelic(combat, relicId) {
  return combat.relics.includes(relicId);
}

export function createCombatState(gameState, nodeType, layer) {
  const deckCopy = gameState.deck.map((c) => ({
    uid: c.uid,
    id: c.id,
    upgraded: c.upgraded,
    tempDiscount: 0,
    fromCache: false
  }));

  const combat = {
    nodeType,
    layer,
    turn: 0,
    status: 'ongoing', // 'ongoing' | 'victory' | 'defeat'
    relics: [...gameState.relics],
    player: {
      hp: gameState.player.hp,
      maxHp: gameState.player.maxHp,
      block: 0,
      energy: 3,
      maxEnergy: 3,
      strength: 0,
      vulnerable: 0,
      weak: 0,
      thorns: 0,
      turnBlock: 0,
      overclockShield: 0,
      charge: 0,
      overclockedThisTurn: false,
      overheatPending: 0
    },
    enemies: createEncounter(nodeType, layer),
    drawPile: shuffle(deckCopy),
    hand: [],
    discardPile: [],
    exhaustPile: [],
    cachedCard: null,
    selectedCardUid: null,
    log: [],
    fxQueue: []
  };

  // 战斗开始遗物钩子
  if (hasRelic(combat, 'capacitor_mk2')) {
    combat.player.charge = Math.min(MAX_OVERCLOCK_CHARGE, combat.player.charge + 2);
    pushLog(combat, '芯片【电容扩展】启动：初始 +2 过载充能。');
  }
  if (hasRelic(combat, 'tungsten_edge')) {
    combat.player.strength += 1;
    pushLog(combat, '芯片【钨钢算法】启动：获得 +1 算力。');
  }
  if (hasRelic(combat, 'thorns_matrix')) {
    combat.player.thorns += 3;
    pushLog(combat, '芯片【刺棘矩阵】启动：获得 3 层反制。');
  }

  startPlayerTurn(combat);
  return combat;
}

function pushLog(combat, text) {
  combat.log.unshift({ id: Date.now() + Math.random(), text });
  if (combat.log.length > 30) combat.log.length = 30;
}

function pushFx(combat, fx) {
  combat.fxQueue.push({ id: `${Date.now()}_${Math.random()}`, ...fx });
}

export function consumeFxQueue(combat) {
  const items = [...combat.fxQueue];
  combat.fxQueue.length = 0;
  return items;
}

export function drawCards(combat, count) {
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    if (combat.hand.length >= MAX_HAND_SIZE) break;
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) break;
      combat.drawPile = shuffle(combat.discardPile);
      combat.discardPile = [];
      pushLog(combat, '弃牌堆已洗入抽牌堆。');
    }
    const next = combat.drawPile.pop();
    if (next) {
      next.tempDiscount = 0;
      next.fromCache = false;
      combat.hand.push(next);
      drawn++;
    }
  }
  return drawn;
}

export function startPlayerTurn(combat) {
  combat.turn += 1;
  combat.player.block = 0;
  combat.player.energy = combat.player.maxEnergy;
  combat.player.overclockedThisTurn = false;
  combat.player.overheatPending = 0;
  combat.selectedCardUid = null;

  // 每回合护盾能力
  if (combat.player.turnBlock > 0) {
    combat.player.block += combat.player.turnBlock;
    pushFx(combat, { target: 'player', type: 'block', value: combat.player.turnBlock });
  }

  // 第一回合芯片效果
  let extraDraw = 0;
  if (combat.turn === 1) {
    if (hasRelic(combat, 'titanium_frame')) {
      combat.player.block += 10;
      pushLog(combat, '芯片【钛合金骨架】提供 10 点护盾。');
      pushFx(combat, { target: 'player', type: 'block', value: 10 });
    }
    if (hasRelic(combat, 'neural_overclock')) {
      combat.player.energy += 1;
      extraDraw += 1;
      pushLog(combat, '芯片【神经加速】生效：本回合 +1 能量、多抽 1 张牌。');
    }
  }

  // 取回缓存槽卡牌（享受本次费用 -1）
  if (combat.cachedCard) {
    const restored = combat.cachedCard;
    combat.cachedCard = null;
    restored.tempDiscount = 1;
    restored.fromCache = true;
    combat.hand.push(restored);
    pushLog(combat, `从缓存槽取回【${resolveCard(restored).displayName}】（本回合费用 -1）。`);
  }

  drawCards(combat, 5 + extraDraw);
}

/**
 * 精确伤害与护盾实时预览（供卡面显示与实际结算共用，保证所见即所得）
 */
export function calculateAttackDamage(combat, rawDamage, targetEnemy = null) {
  let dmg = rawDamage + combat.player.strength + (combat.player.overclockedThisTurn ? 2 : 0);
  if (combat.player.weak > 0) {
    dmg = Math.floor(dmg * 0.75);
  }
  if (targetEnemy && targetEnemy.vulnerable > 0) {
    dmg = Math.floor(dmg * 1.5);
  }
  return Math.max(0, dmg);
}

export function getCardPreview(combat, cardInst, targetEnemy = null) {
  const c = resolveCard(cardInst);
  const preview = {};

  if (c.damageFromBlock) {
    preview.damage = calculateAttackDamage(combat, combat.player.block, targetEnemy);
  } else if (c.damagePerCharge) {
    const base = combat.player.charge * c.damagePerCharge;
    preview.damage = calculateAttackDamage(combat, base, targetEnemy);
  } else if (c.damage != null) {
    let base = c.damage;
    if (c.overclockBonusDamage && combat.player.overclockedThisTurn) {
      base += c.overclockBonusDamage;
    }
    let finalDmg = calculateAttackDamage(combat, base, targetEnemy);
    if (
      c.executeThreshold &&
      targetEnemy &&
      targetEnemy.hp <= targetEnemy.maxHp * c.executeThreshold
    ) {
      finalDmg *= 2;
    }
    preview.damage = finalDmg;
    preview.buffed = finalDmg > c.damage;
    preview.nerfed = finalDmg < c.damage;
  }

  if (c.block != null) {
    preview.block = c.block;
  }

  return preview;
}

export function getEnemyIntentDamage(combat, enemy, baseDamage) {
  let dmg = baseDamage + enemy.strength;
  if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (combat.player.vulnerable > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

export function canTriggerOverclock(combat) {
  return combat.status === 'ongoing' && combat.player.charge >= MAX_OVERCLOCK_CHARGE;
}

export function triggerOverclock(combat) {
  if (!canTriggerOverclock(combat)) return false;
  combat.player.charge = 0;
  combat.player.energy += 2;
  combat.player.overclockedThisTurn = true;

  if (combat.player.overclockShield > 0) {
    combat.player.block += combat.player.overclockShield;
    pushFx(combat, { target: 'player', type: 'block', value: combat.player.overclockShield });
    pushLog(combat, `【无限协议】生效：触发过载获得 ${combat.player.overclockShield} 护盾并免疫过热！`);
  } else {
    combat.player.overheatPending += OVERCLOCK_OVERHEAT_DAMAGE;
  }

  drawCards(combat, 2);
  pushFx(combat, { target: 'screen', type: 'overclock', text: 'OVERCLOCK!' });
  pushLog(combat, '触发【过载协议】：+2 能量，抽 2 张牌，本回合攻击伤害 +2！');

  if (hasRelic(combat, 'surge_coil')) {
    pushLog(combat, '芯片【浪涌线圈】放电：对全体敌人造成 6 点穿透伤害！');
    for (const enemy of [...combat.enemies]) {
      dealDirectHpDamageToEnemy(combat, enemy, 6);
    }
    checkVictory(combat);
  }
  return true;
}

export function cacheCardFromHand(combat, cardUid) {
  if (combat.status !== 'ongoing') return false;
  if (combat.cachedCard) return false;
  const idx = combat.hand.findIndex((c) => c.uid === cardUid);
  if (idx < 0) return false;

  const [card] = combat.hand.splice(idx, 1);
  card.tempDiscount = 0;
  card.fromCache = false;
  combat.cachedCard = card;
  if (combat.selectedCardUid === cardUid) combat.selectedCardUid = null;
  pushLog(combat, `已将【${resolveCard(card).displayName}】存入缓存槽，下回合返回且费用 -1。`);
  return true;
}

export function canPlayCard(combat, cardInst) {
  if (combat.status !== 'ongoing') return false;
  const c = resolveCard(cardInst);
  return combat.player.energy >= c.effectiveCost;
}

function dealDamageToEnemy(combat, enemy, amount) {
  if (enemy.hp <= 0) return;
  let remaining = amount;
  if (enemy.block > 0) {
    const absorbed = Math.min(enemy.block, remaining);
    enemy.block -= absorbed;
    remaining -= absorbed;
  }
  if (remaining > 0) {
    enemy.hp = Math.max(0, enemy.hp - remaining);
  }
  pushFx(combat, { target: enemy.uid, type: 'damage', value: amount });

  // 敌人反制（Thorns）反伤
  if (enemy.thorns > 0 && amount > 0) {
    applyDamageToPlayer(combat, enemy.thorns, false);
    pushLog(combat, `${enemy.name} 的【反制】反弹了 ${enemy.thorns} 点伤害。`);
  }

  if (enemy.hp === 0) {
    handleEnemyDefeated(combat, enemy);
  }
}

function dealDirectHpDamageToEnemy(combat, enemy, amount) {
  if (enemy.hp <= 0) return;
  enemy.hp = Math.max(0, enemy.hp - amount);
  pushFx(combat, { target: enemy.uid, type: 'damage', value: amount });
  if (enemy.hp === 0) {
    handleEnemyDefeated(combat, enemy);
  }
}

function handleEnemyDefeated(combat, enemy) {
  pushLog(combat, `已击毁【${enemy.name}】！`);
  if (hasRelic(combat, 'vampire_script')) {
    const before = combat.player.hp;
    combat.player.hp = Math.min(combat.player.maxHp, combat.player.hp + 4);
    const healed = combat.player.hp - before;
    if (healed > 0) {
      pushFx(combat, { target: 'player', type: 'heal', value: healed });
      pushLog(combat, `芯片【吸血脚本】恢复 ${healed} 点生命。`);
    }
  }
}

function applyDamageToPlayer(combat, amount, ignoreBlock = false) {
  let remaining = amount;
  if (!ignoreBlock && combat.player.block > 0) {
    const absorbed = Math.min(combat.player.block, remaining);
    combat.player.block -= absorbed;
    remaining -= absorbed;
  }
  if (remaining > 0) {
    combat.player.hp = Math.max(0, combat.player.hp - remaining);
    pushFx(combat, { target: 'player', type: 'damage', value: remaining });
  } else if (amount > 0) {
    pushFx(combat, { target: 'player', type: 'blocked', text: '格挡' });
  }
  if (combat.player.hp <= 0) {
    combat.status = 'defeat';
    pushLog(combat, '生命体征归零，连接中断...');
  }
}

function checkVictory(combat) {
  combat.enemies = combat.enemies.filter((e) => e.hp > 0);
  if (combat.enemies.length === 0 && combat.status === 'ongoing') {
    combat.status = 'victory';
    pushLog(combat, '所有敌方单位已清除，战斗胜利！');
  }
}

export function playCard(combat, cardUid, targetEnemyUid = null) {
  if (combat.status !== 'ongoing') return false;
  const idx = combat.hand.findIndex((c) => c.uid === cardUid);
  if (idx < 0) return false;

  const cardInst = combat.hand[idx];
  const card = resolveCard(cardInst);
  if (combat.player.energy < card.effectiveCost) return false;

  let targetEnemy = null;
  if (card.target === 'enemy') {
    if (targetEnemyUid) {
      targetEnemy = combat.enemies.find((e) => e.uid === targetEnemyUid && e.hp > 0);
    } else if (combat.enemies.length === 1) {
      targetEnemy = combat.enemies[0];
    }
    if (!targetEnemy) return false;
  }

  // 扣费并移出手牌
  combat.player.energy -= card.effectiveCost;
  combat.hand.splice(idx, 1);
  combat.selectedCardUid = null;

  const playedFromCache = Boolean(cardInst.fromCache);
  cardInst.tempDiscount = 0;
  cardInst.fromCache = false;

  // 缓存芯片奖励
  if (playedFromCache && hasRelic(combat, 'cache_booster')) {
    combat.player.block += 5;
    pushFx(combat, { target: 'player', type: 'block', value: 5 });
    pushLog(combat, '芯片【缓存扩容模块】触发：获得 5 点护盾。');
  }

  // 每出 1 张牌默认 +1 过载充能（过热宣泄消耗充能前不自增，避免困惑）
  let gainCharge = card.damagePerCharge ? 0 : 1 + (card.charge || 0);

  // 扣自伤（如热能虹吸）
  if (card.selfDamage) {
    applyDamageToPlayer(combat, card.selfDamage, true);
  }

  // 护盾
  if (card.block) {
    combat.player.block += card.block;
    pushFx(combat, { target: 'player', type: 'block', value: card.block });
  }

  // 能力 / 自身状态
  if (card.strength) {
    combat.player.strength += card.strength;
    pushLog(combat, `获得 +${card.strength}【算力】。`);
  }
  if (card.thorns) {
    combat.player.thorns += card.thorns;
    pushLog(combat, `获得 ${card.thorns} 层【反制】。`);
  }
  if (card.turnBlock) {
    combat.player.turnBlock += card.turnBlock;
    pushLog(combat, `【铁壁协议】激活：每回合自动 +${card.turnBlock} 护盾。`);
  }
  if (card.overclockShield) {
    combat.player.overclockShield += card.overclockShield;
    pushLog(combat, `【无限协议】激活：过载时获得 ${card.overclockShield} 护盾并免疫过热。`);
  }
  if (card.clearOverheat && combat.player.overheatPending > 0) {
    combat.player.overheatPending = 0;
    pushLog(combat, '【冷却排放】生效：已清除本回合过热自伤！');
  }
  if (card.energy) {
    combat.player.energy += card.energy;
  }

  // 伤害结算
  if (card.damageFromBlock && targetEnemy) {
    const dmg = calculateAttackDamage(combat, combat.player.block, targetEnemy);
    dealDamageToEnemy(combat, targetEnemy, dmg);
  } else if (card.damagePerCharge) {
    const spent = combat.player.charge;
    combat.player.charge = 0;
    const base = spent * card.damagePerCharge;
    for (const enemy of [...combat.enemies]) {
      const dmg = calculateAttackDamage(combat, base, enemy);
      dealDamageToEnemy(combat, enemy, dmg);
    }
    pushLog(combat, `消耗 ${spent} 点充能发动【过热宣泄】！`);
  } else if (card.damage != null) {
    const hits = card.hits || 1;
    let base = card.damage;
    if (card.overclockBonusDamage && combat.player.overclockedThisTurn) {
      base += card.overclockBonusDamage;
    }

    if (card.target === 'all_enemies') {
      for (const enemy of [...combat.enemies]) {
        for (let h = 0; h < hits; h++) {
          if (enemy.hp <= 0) break;
          const dmg = calculateAttackDamage(combat, base, enemy);
          dealDamageToEnemy(combat, enemy, dmg);
        }
      }
    } else if (targetEnemy) {
      const isVulnerableBefore = targetEnemy.vulnerable > 0;
      const isExecute =
        card.executeThreshold && targetEnemy.hp <= targetEnemy.maxHp * card.executeThreshold;

      for (let h = 0; h < hits; h++) {
        if (targetEnemy.hp <= 0) break;
        let dmg = calculateAttackDamage(combat, base, targetEnemy);
        if (isExecute) dmg *= 2;
        dealDamageToEnemy(combat, targetEnemy, dmg);
      }

      if (card.onVulnerableBonus && isVulnerableBefore) {
        if (card.onVulnerableBonus.energy) combat.player.energy += card.onVulnerableBonus.energy;
        if (card.onVulnerableBonus.draw) drawCards(combat, card.onVulnerableBonus.draw);
        pushLog(combat, '【弱点渗透】命中易伤目标：+1 能量并抽 1 张牌！');
      }
    }
  }

  // 对敌方施加 Debuff
  if (card.vulnerable) {
    const targets = card.target === 'all_enemies' ? combat.enemies : targetEnemy ? [targetEnemy] : [];
    for (const e of targets) {
      if (e.hp > 0) e.vulnerable += card.vulnerable;
    }
  }
  if (card.weak) {
    const targets = card.target === 'all_enemies' ? combat.enemies : targetEnemy ? [targetEnemy] : [];
    for (const e of targets) {
      if (e.hp > 0) e.weak += card.weak;
    }
  }
  if (card.weakAll) {
    for (const e of combat.enemies) {
      if (e.hp > 0) e.weak += card.weakAll;
    }
  }

  // 充能与抽牌
  if (gainCharge > 0) {
    combat.player.charge = Math.min(MAX_OVERCLOCK_CHARGE, combat.player.charge + gainCharge);
  }
  if (card.draw) {
    drawCards(combat, card.draw);
  }

  // 去向：能力牌与消耗牌进消耗堆，其余进弃牌堆
  if (card.type === 'power' || card.exhaust) {
    combat.exhaustPile.push(cardInst);
  } else {
    combat.discardPile.push(cardInst);
  }

  pushLog(combat, `打出【${card.displayName}】。`);
  checkVictory(combat);
  return true;
}

export function endPlayerTurn(combat) {
  if (combat.status !== 'ongoing') return;

  // 过载过热自伤（穿甲）
  if (combat.player.overheatPending > 0) {
    const dmg = combat.player.overheatPending;
    combat.player.overheatPending = 0;
    pushLog(combat, `过载核心过热！承受 ${dmg} 点穿透伤害。`);
    applyDamageToPlayer(combat, dmg, true);
    if (combat.status === 'defeat') return;
  }

  // 弃置剩余手牌
  while (combat.hand.length > 0) {
    const c = combat.hand.pop();
    c.tempDiscount = 0;
    c.fromCache = false;
    combat.discardPile.push(c);
  }
  combat.selectedCardUid = null;

  // 玩家状态回合末衰减
  if (combat.player.vulnerable > 0) combat.player.vulnerable -= 1;
  if (combat.player.weak > 0) combat.player.weak -= 1;

  // 敌方回合
  for (const enemy of [...combat.enemies]) {
    if (enemy.hp <= 0 || combat.status !== 'ongoing') continue;
    enemy.block = 0;
    const intent = enemy.currentIntent;

    if (intent.block) {
      enemy.block += intent.block;
      pushFx(combat, { target: enemy.uid, type: 'block', value: intent.block });
    }
    if (intent.blockAll) {
      for (const ally of combat.enemies) {
        if (ally.hp > 0) {
          ally.block += intent.blockAll;
          pushFx(combat, { target: ally.uid, type: 'block', value: intent.blockAll });
        }
      }
    }
    if (intent.strength) {
      enemy.strength += intent.strength;
    }
    if (intent.strengthAll) {
      for (const ally of combat.enemies) {
        if (ally.hp > 0) ally.strength += intent.strengthAll;
      }
    }
    if (intent.thorns) {
      enemy.thorns += intent.thorns;
    }
    if (intent.damage) {
      const hits = intent.hits || 1;
      for (let h = 0; h < hits; h++) {
        if (combat.status !== 'ongoing') break;
        const dmg = getEnemyIntentDamage(combat, enemy, intent.damage);
        applyDamageToPlayer(combat, dmg, false);
        if (combat.player.thorns > 0 && enemy.hp > 0) {
          dealDamageToEnemy(combat, enemy, combat.player.thorns);
          pushLog(combat, `你的【反制】对 ${enemy.name} 造成了 ${combat.player.thorns} 点反伤。`);
        }
      }
    }
    if (intent.weak && combat.status === 'ongoing') {
      combat.player.weak += intent.weak;
    }
    if (intent.vulnerable && combat.status === 'ongoing') {
      combat.player.vulnerable += intent.vulnerable;
    }

    pushLog(combat, `${enemy.name} 执行了【${intent.label}】。`);

    // 敌方状态衰减并推进意图循环
    if (enemy.vulnerable > 0) enemy.vulnerable -= 1;
    if (enemy.weak > 0) enemy.weak -= 1;
    enemy.intentIndex = (enemy.intentIndex + 1) % enemy.pattern.length;
    enemy.currentIntent = enemy.pattern[enemy.intentIndex];
  }

  checkVictory(combat);
  if (combat.status === 'ongoing') {
    startPlayerTurn(combat);
  }
}
