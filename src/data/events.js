/**
 * 《霓虹尖塔：过载协议》未知信号（随机事件）配置表
 * 吸取《Dawncaster》长文本疲劳教训：每个事件控制在 2 句以内，风险/收益一目了然。
 */

import { createCardInstance } from './cards.js';
import { rollRelic } from './relics.js';

export const EVENT_DEFS = [
  {
    id: 'black_clinic',
    title: '地下义体诊所',
    subtitle: '信号来源：废弃医疗仓',
    desc: '一台布满灰尘的自动手术舱仍在待机。屏幕上闪烁着一行霓虹字：“高风险超频改造，或免费基础修复。”',
    choices: [
      {
        label: '植入非法算力模块',
        hint: '失去 10 生命，随机获得 1 个神经芯片',
        canChoose: (state) => state.player.hp > 10,
        apply: (state) => {
          state.player.hp = Math.max(1, state.player.hp - 10);
          const relic = rollRelic(state.relics);
          if (relic) {
            state.relics.push(relic.id);
            return `你承受了剧痛（-10 生命），成功植入神经芯片【${relic.name}】！`;
          }
          state.gold += 80;
          return '芯片槽已满，你顺走了医疗舱里的 80 信用点（-10 生命）。';
        }
      },
      {
        label: '执行基础纳米修复',
        hint: '恢复 18 点生命',
        canChoose: () => true,
        apply: (state) => {
          const before = state.player.hp;
          state.player.hp = Math.min(state.player.maxHp, state.player.hp + 18);
          return `纳米修复完成，恢复了 ${state.player.hp - before} 点生命。`;
        }
      }
    ]
  },
  {
    id: 'data_vault',
    title: '加密数据金库',
    subtitle: '信号来源：公司冷备服务器',
    desc: '你截获了一组未上锁的旧时代协议，但触发警报可能会遭到反入侵电击。',
    choices: [
      {
        label: '暴力破解核心区',
        hint: '获得 75 信用点，但受到 8 点电击伤害',
        canChoose: (state) => state.player.hp > 8,
        apply: (state) => {
          state.player.hp = Math.max(1, state.player.hp - 8);
          state.gold += 75;
          return '警报响起前你卷走了 75 信用点，代价是 -8 点生命。';
        }
      },
      {
        label: '提取稀有协议卡',
        hint: '获得 1 张【零日漏洞】（史诗），并升级随机 1 张牌',
        canChoose: () => true,
        apply: (state) => {
          state.deck.push(createCardInstance('zero_day', false));
          const upgradable = state.deck.filter((c) => !c.upgraded);
          let extra = '';
          if (upgradable.length > 0) {
            const pick = upgradable[Math.floor(Math.random() * upgradable.length)];
            pick.upgraded = true;
            extra = '，并顺手升级了 1 张卡牌';
          }
          return `你成功下载了史诗卡牌【零日漏洞】${extra}。`;
        }
      },
      {
        label: '静默撤离',
        hint: '安全离开，获得 +5 最大生命',
        canChoose: () => true,
        apply: (state) => {
          state.player.maxHp += 5;
          state.player.hp += 5;
          return '你稳妥地避开了陷阱，调整了护甲回路（最大生命 +5）。';
        }
      }
    ]
  },
  {
    id: 'rogue_compiler',
    title: '流浪编译器',
    subtitle: '信号来源：暗网终端 #404',
    desc: '一个自称“精简主义者”的 AI 愿意帮你重写卡组代码。',
    choices: [
      {
        label: '清理冗余基础代码',
        hint: '移除 1 张基础【脉冲打击】或【防火墙】',
        canChoose: (state) => state.deck.some((c) => c.id === 'pulse_strike' || c.id === 'firewall'),
        apply: (state) => {
          const idx = state.deck.findIndex((c) => c.id === 'pulse_strike' || c.id === 'firewall');
          if (idx >= 0) {
            const removed = state.deck.splice(idx, 1)[0];
            return `已从牌组中永久删除 1 张【${removed.id === 'pulse_strike' ? '脉冲打击' : '防火墙'}】，卡组更精炼了！`;
          }
          return '未找到冗余基础卡。';
        }
      },
      {
        label: '免费超频编译',
        hint: '随机升级牌组中 2 张未升级的卡牌',
        canChoose: (state) => state.deck.some((c) => !c.upgraded),
        apply: (state) => {
          const pool = state.deck.filter((c) => !c.upgraded);
          let count = 0;
          for (let i = 0; i < 2 && pool.length > 0; i++) {
            const idx = Math.floor(Math.random() * pool.length);
            pool[idx].upgraded = true;
            pool.splice(idx, 1);
            count++;
          }
          return `编译完成！随机升级了 ${count} 张卡牌。`;
        }
      }
    ]
  },
  {
    id: 'neon_shrine',
    title: '霓虹祭坛',
    subtitle: '信号来源：高塔能源节点',
    desc: '一道纯净的蓝紫光束从塔顶垂落，可以注入你的战斗核心。',
    choices: [
      {
        label: '吸收全部能量',
        hint: '恢复至满血，但花费 45 信用点',
        canChoose: (state) => state.gold >= 45,
        apply: (state) => {
          state.gold -= 45;
          state.player.hp = state.player.maxHp;
          return '支付 45 信用点启动能源舱，你的生命已恢复至 100%！';
        }
      },
      {
        label: '兑换高能协议',
        hint: '获得 1 张【无限协议】或【轨道重炮】',
        canChoose: () => true,
        apply: (state) => {
          const id = Math.random() < 0.5 ? 'infinite_protocol' : 'orbital_cannon';
          state.deck.push(createCardInstance(id, false));
          return `你从祭坛中提取了史诗卡牌【${id === 'infinite_protocol' ? '无限协议' : '轨道重炮'}】！`;
        }
      }
    ]
  },
  {
    id: 'smuggler_cache',
    title: '走私犯暗箱',
    subtitle: '信号来源：通风管道夹层',
    desc: '你在通风口发现了一个贴着危险标签的黑市补给箱。',
    choices: [
      {
        label: '撬开暗箱',
        hint: '获得 55 信用点',
        canChoose: () => true,
        apply: (state) => {
          state.gold += 55;
          return '里面装满了未标记的加密币，获得 55 信用点！';
        }
      },
      {
        label: '拆解核心电池',
        hint: '最大生命 +8，并恢复 8 点生命',
        canChoose: () => true,
        apply: (state) => {
          state.player.maxHp += 8;
          state.player.hp = Math.min(state.player.maxHp, state.player.hp + 8);
          return '电池成功并入你的维生系统，最大生命 +8！';
        }
      }
    ]
  }
];

export function rollEvent(seenEventIds = []) {
  const unseen = EVENT_DEFS.filter((e) => !seenEventIds.includes(e.id));
  const pool = unseen.length > 0 ? unseen : EVENT_DEFS;
  return pool[Math.floor(Math.random() * pool.length)];
}
