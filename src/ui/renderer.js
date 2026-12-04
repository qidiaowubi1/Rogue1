/**
 * 《霓虹尖塔：过载协议》UI 渲染与交互控制器
 */

import { resolveCard } from '../data/cards.js';
import { RELIC_DEFS } from '../data/relics.js';
import { EVENT_DEFS } from '../data/events.js';
import { NODE_META, getAvailableNodeIds, findNode } from '../engine/mapGenerator.js';
import {
  MAX_OVERCLOCK_CHARGE,
  canPlayCard,
  canTriggerOverclock,
  cacheCardFromHand,
  consumeFxQueue,
  endPlayerTurn,
  getCardPreview,
  getEnemyIntentDamage,
  playCard,
  triggerOverclock
} from '../engine/combatEngine.js';
import {
  buyShopCard,
  buyShopRelic,
  createNewRun,
  enterMapNode,
  finalizeCombatDefeat,
  finalizeCombatVictory,
  getRemoveCardPrice,
  loadSavedRun,
  pickRewardCard,
  removeCardInShop,
  rerollRewardCards,
  restHeal,
  restUpgradeCard,
  saveRun,
  skipReward
} from '../engine/gameState.js';
import { cardArt3dHtml, enemyRenderHtml, playerRenderHtml, svgIcon } from './icons.js';
import { sfx } from './sfx.js';

const TYPE_LABEL = { attack: '攻击', skill: '技能', power: '能力' };
const RARITY_LABEL = { starter: '基础', common: '普通', uncommon: '稀有', rare: '史诗' };

export class GameApp {
  constructor(rootEl, modalRoot, toastRoot) {
    this.root = rootEl;
    this.modalRoot = modalRoot;
    this.toastRoot = toastRoot;
    this.state = { screen: 'title' };
    this.modal = null; // { type: 'deck' | 'pile' | 'upgrade' | 'remove' | 'help', title, cards }
    this.pendingFx = [];
    this.hoveredEnemyUid = null;
    this.toastTimer = null;

    this.bindGlobalKeys();
    this.render();
  }

  showToast(message) {
    this.toastRoot.innerHTML = `<div class="toast">${message}</div>`;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastRoot.innerHTML = '';
    }, 2400);
  }

  bindGlobalKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (this.modal) {
          this.modal = null;
          this.renderModal();
        } else if (this.state.screen === 'combat' && this.state.combat?.selectedCardUid) {
          this.state.combat.selectedCardUid = null;
          this.render();
        }
        return;
      }

      if (this.modal || this.state.screen !== 'combat') return;
      const combat = this.state.combat;
      if (!combat || combat.status !== 'ongoing') return;

      if (e.key === 'e' || e.key === 'E') {
        this.handleEndTurn();
      } else if (e.key === 'o' || e.key === 'O') {
        this.handleOverclock();
      } else if (/^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        const cardInst = combat.hand[idx];
        if (cardInst) this.handleCardClick(cardInst.uid);
      }
    });
  }

  syncCombatFx() {
    if (!this.state.combat) return;
    this.pendingFx = consumeFxQueue(this.state.combat);
  }

  flushFloatingFx() {
    if (!this.pendingFx || this.pendingFx.length === 0) return;
    const queue = this.pendingFx;
    this.pendingFx = [];

    for (const fx of queue) {
      if (fx.target === 'screen' && fx.type === 'overclock') {
        this.showToast('⚡ 过载协议已启动：+2 能量，抽 2 张牌，攻击伤害 +2！');
        continue;
      }
      const selector =
        fx.target === 'player'
          ? '[data-unit="player"]'
          : `[data-unit="${fx.target}"]`;
      const host = this.root.querySelector(selector);
      if (!host) continue;

      const el = document.createElement('div');
      el.className = `fx-float ${fx.type}`;
      if (fx.type === 'damage') {
        el.textContent = `-${fx.value}`;
        const img = host.querySelector('.render-3d');
        if (img) {
          img.classList.remove('unit-hit');
          void img.offsetWidth;
          img.classList.add('unit-hit');
          setTimeout(() => img.classList.remove('unit-hit'), 340);
        }
      }
      else if (fx.type === 'block') el.textContent = `+${fx.value} 盾`;
      else if (fx.type === 'heal') el.textContent = `+${fx.value} HP`;
      else el.textContent = fx.text || '';
      host.appendChild(el);
      setTimeout(() => el.remove(), 920);
    }
  }

  // ===== 主渲染分发 =====
  render() {
    if (this.state.screen === 'title') {
      this.root.innerHTML = this.renderTitleScreen();
    } else {
      let body = '';
      switch (this.state.screen) {
        case 'map':
          body = this.renderMapScreen();
          break;
        case 'combat':
          body = this.renderCombatScreen();
          break;
        case 'reward':
          body = this.renderRewardScreen();
          break;
        case 'shop':
          body = this.renderShopScreen();
          break;
        case 'rest':
          body = this.renderRestScreen();
          break;
        case 'event':
          body = this.renderEventScreen();
          break;
        case 'victory':
        case 'defeat':
          body = this.renderEndScreen();
          break;
        default:
          body = this.renderMapScreen();
      }
      this.root.innerHTML = `${this.renderTopbar()}${body}`;
    }

    this.bindScreenEvents();
    this.renderModal();
    this.flushFloatingFx();
  }

  renderTopbar() {
    const s = this.state;
    const hp = s.screen === 'combat' && s.combat ? s.combat.player.hp : s.player.hp;
    const maxHp = s.screen === 'combat' && s.combat ? s.combat.player.maxHp : s.player.maxHp;

    const relicHtml = s.relics
      .map((id) => {
        const r = RELIC_DEFS[id];
        if (!r) return '';
        return `<span class="relic-chip" title="${r.name}：${r.desc}">${svgIcon(r.icon, 14)} ${r.name}</span>`;
      })
      .join('');

    return `
      <header class="topbar">
        <div class="topbar-left">
          <div class="brand-mini">${svgIcon('overclock', 18)} NEON SPIRE</div>
          <span class="stat-pill hp">${svgIcon('heart', 14)} ${hp} / ${maxHp}</span>
          <span class="stat-pill gold">${svgIcon('credit', 14)} ${s.gold} 信用点</span>
          <span class="stat-pill floor">层级 ${s.floor} / 8</span>
          <div class="relic-strip">${relicHtml}</div>
        </div>
        <div class="topbar-right">
          <button class="btn btn-ghost" data-action="toggle-mute">${sfx.muted ? '🔇 静音' : '🔊 音效'}</button>
          <button class="btn btn-ghost" data-action="open-deck">牌组 (${s.deck.length})</button>
          <button class="btn btn-ghost" data-action="open-help">规则说明</button>
          <button class="btn btn-ghost" data-action="restart-run">重开</button>
        </div>
      </header>
    `;
  }

  renderTitleScreen() {
    const saved = loadSavedRun();
    return `
      <main class="title-screen">
        <section class="title-card">
          <div class="title-hero-grid">
            <div>
              <span class="title-badge">v0.2 // BLENDER 3D EDITION</span>
              <h1 class="title-h1">霓虹尖塔：过载协议</h1>
              <p class="title-sub" style="margin-bottom:0;">
                以《杀戮尖塔》经典肉鸽构筑骨架为基底，升级 Blender Cycles 3D 硬表面角色/敌人/霓虹舞台资产与全息立体卡面，打造高爽感暗黑赛博卡牌构筑体验。
              </p>
            </div>
            <div class="title-showcase">
              <img src="./assets/3d/hero_k09.png" alt="K-09 幽灵骇客" draggable="false" />
              <img class="boss-preview" src="./assets/3d/enemy_boss.png" alt="核心主脑 ZERO" draggable="false" />
              <span class="title-vs-badge">BLENDER 4.0 CYCLES 3D ASSETS</span>
            </div>
          </div>
          <div class="feature-grid">
            <div class="feature-box">
              <h4>① 过载协议 (Overclock)</h4>
              <p>每出牌积累充能，满 5 点可主动触发：立即 +2 能量、抽 2 牌、攻击 +2，但回合末承受 3 点穿甲过热自伤。</p>
            </div>
            <div class="feature-box">
              <h4>② 手牌缓存槽 (Cache)</h4>
              <p>每回合可将 1 张未打出的手牌存入缓存槽，下回合自动返还且本次费用 -1，大幅减少鬼抽错位。</p>
            </div>
            <div class="feature-box">
              <h4>③ 8 层快节奏 + 重随</h4>
              <p>高密度分支网络 8 层直面核心主脑 ZERO；战后三选一支持花费 20 信用点刷新，构筑更顺滑。</p>
            </div>
          </div>
          <div class="title-actions">
            <button class="btn btn-cyan" data-action="start-new" style="padding:12px 24px;font-size:15px;">
              ${svgIcon('overclock', 18)} 开始新潜入
            </button>
            ${
              saved
                ? `<button class="btn btn-magenta" data-action="resume-save" style="padding:12px 22px;font-size:15px;">
                    继续上次进度（第 ${saved.floor} 层 · HP ${saved.player.hp}/${saved.player.maxHp}）
                  </button>`
                : ''
            }
          </div>
        </section>
      </main>
    `;
  }

  // ===== 地图界面 =====
  renderMapScreen() {
    const map = this.state.map;
    const availableIds = new Set(getAvailableNodeIds(map));
    const width = 900;
    const height = 350;
    const padX = 62;
    const stepX = (width - padX * 2) / (map.layers.length - 1);

    const posOf = (node) => {
      const layerSize = map.layers[node.layer - 1].length;
      const x = padX + (node.layer - 1) * stepX;
      const y =
        layerSize === 1
          ? height * 0.48
          : layerSize === 2
          ? node.col === 0
            ? height * 0.28
            : height * 0.68
          : [height * 0.2, height * 0.48, height * 0.76][node.col];
      return { x, y };
    };

    const lines = [];
    for (const layer of map.layers) {
      for (const node of layer) {
        const p1 = posOf(node);
        for (const nextId of node.next) {
          const target = findNode(map, nextId);
          if (!target) continue;
          const p2 = posOf(target);
          const isHot =
            (map.currentNodeId === node.id && availableIds.has(nextId)) ||
            (node.visited && target.visited);
          const stroke =
            map.currentNodeId === node.id && availableIds.has(nextId)
              ? '#00f0ff'
              : node.visited && target.visited
              ? 'rgba(0, 240, 255, 0.45)'
              : 'rgba(148, 163, 184, 0.22)';
          lines.push(
            `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${stroke}" stroke-width="${isHot ? 3 : 2}" stroke-dasharray="${isHot ? '' : '5 5'}" />`
          );
        }
      }
    }

    const nodeButtons = [];
    const layerTags = [];
    for (let i = 0; i < map.layers.length; i++) {
      const lx = padX + i * stepX;
      layerTags.push(`<span class="map-layer-tag" style="left:${lx}px;">L${i + 1}</span>`);
      for (const node of map.layers[i]) {
        const { x, y } = posOf(node);
        const meta = NODE_META[node.type];
        const isCurrent = map.currentNodeId === node.id;
        const isAvail = availableIds.has(node.id);
        const cls = [
          'map-node',
          node.visited ? 'visited' : '',
          isCurrent ? 'current' : '',
          isAvail ? 'available' : 'locked'
        ]
          .filter(Boolean)
          .join(' ');

        nodeButtons.push(`
          <button class="${cls}"
            style="left:${x}px;top:${y}px;--node-color:${meta.color};color:${meta.color};"
            data-action="enter-node"
            data-node-id="${node.id}"
            ${isAvail ? '' : 'disabled'}
            title="${meta.label}（第 ${node.layer} 层）">
            ${svgIcon(meta.icon, 22)}
            <span>${meta.short}</span>
          </button>
        `);
      }
    }

    const legend = Object.values(NODE_META)
      .map((m) => `<span class="legend-item" style="color:${m.color};">${svgIcon(m.icon, 14)} ${m.label}</span>`)
      .join('');

    return `
      <main class="screen-wrap">
        <div class="section-header">
          <div>
            <h2 class="section-title">潜入路线图 · 尖塔第一区</h2>
            <p class="section-desc">选择高亮节点推进。精英战必定掉落神经芯片，第 7 层为固定维护节点，第 8 层迎战核心主脑 ZERO。</p>
          </div>
        </div>
        <div class="map-board">
          <div class="map-svg-wrap" style="width:${width}px;">
            <svg class="map-lines" viewBox="0 0 ${width} ${height}">${lines.join('')}</svg>
            ${nodeButtons.join('')}
            ${layerTags.join('')}
          </div>
          <div class="map-legend">${legend}</div>
        </div>
      </main>
    `;
  }

  // ===== 战斗界面 =====
  renderCombatScreen() {
    const c = this.state.combat;
    const p = c.player;
    const selectedInst = c.hand.find((h) => h.uid === c.selectedCardUid);
    const selectedResolved = selectedInst ? resolveCard(selectedInst) : null;
    const needEnemyTarget = selectedResolved && selectedResolved.target === 'enemy';

    const previewTarget =
      c.enemies.find((e) => e.uid === this.hoveredEnemyUid) ||
      (c.enemies.length === 1 ? c.enemies[0] : null);

    const playerStatuses = [
      p.block > 0 ? `<span class="status-tag block">护盾 ${p.block}</span>` : '',
      p.strength > 0 ? `<span class="status-tag str">算力 +${p.strength}</span>` : '',
      p.thorns > 0 ? `<span class="status-tag thorns">反制 ${p.thorns}</span>` : '',
      p.turnBlock > 0 ? `<span class="status-tag block">每回合盾 +${p.turnBlock}</span>` : '',
      p.overclockShield > 0 ? `<span class="status-tag block">过载护盾 ${p.overclockShield}</span>` : '',
      p.vulnerable > 0 ? `<span class="status-tag vuln">易伤 ${p.vulnerable}</span>` : '',
      p.weak > 0 ? `<span class="status-tag weak">虚弱 ${p.weak}</span>` : '',
      p.overheatPending > 0
        ? `<span class="status-tag overheat">回合末过热 -${p.overheatPending}</span>`
        : ''
    ]
      .filter(Boolean)
      .join('');

    const enemiesHtml = c.enemies
      .map((e) => {
        const intent = e.currentIntent;
        let intentText = intent.label;
        let intentClass = '';
        if (intent.damage) {
          const dmg = getEnemyIntentDamage(c, e, intent.damage);
          const dmgStr = intent.hits ? `${dmg}×${intent.hits}` : `${dmg}`;
          intentText = `⚔ ${dmgStr}`;
          if (intent.block) intentText += ` · 🛡${intent.block}`;
          if (intent.weak) intentText += ` · 虚弱${intent.weak}`;
          if (intent.vulnerable) intentText += ` · 易伤${intent.vulnerable}`;
        } else if (intent.block || intent.blockAll) {
          intentClass = 'defend';
          intentText = `🛡 +${intent.block || intent.blockAll}`;
          if (intent.strength || intent.strengthAll)
            intentText += ` · 算力+${intent.strength || intent.strengthAll}`;
          if (intent.thorns) intentText += ` · 反制+${intent.thorns}`;
          if (intent.weak) intentText += ` · 虚弱${intent.weak}`;
        } else {
          intentClass = 'buff';
          intentText = `⚡ ${intent.label}`;
        }

        const statuses = [
          e.block > 0 ? `<span class="status-tag block">护盾 ${e.block}</span>` : '',
          e.strength > 0 ? `<span class="status-tag str">算力 +${e.strength}</span>` : '',
          e.vulnerable > 0 ? `<span class="status-tag vuln">易伤 ${e.vulnerable}</span>` : '',
          e.weak > 0 ? `<span class="status-tag weak">虚弱 ${e.weak}</span>` : '',
          e.thorns > 0 ? `<span class="status-tag thorns">反制 ${e.thorns}</span>` : ''
        ]
          .filter(Boolean)
          .join('');

        const hpPct = Math.round((e.hp / e.maxHp) * 100);
        return `
          <div class="combatant-card enemy-card ${needEnemyTarget ? 'targetable' : ''}"
            data-unit="${e.uid}"
            data-action="target-enemy"
            data-enemy-uid="${e.uid}">
            <div class="intent-badge ${intentClass}" title="${intent.label}">${intentText}</div>
            ${enemyRenderHtml(e.silhouette, e.name)}
            <div class="unit-name">${e.name}</div>
            <div class="hp-bar-wrap">
              <div class="hp-bar-fill" style="width:${hpPct}%;"></div>
              <div class="hp-bar-text">${e.hp} / ${e.maxHp}</div>
            </div>
            <div class="status-row">${statuses}</div>
          </div>
        `;
      })
      .join('');

    const chargeCells = Array.from({ length: MAX_OVERCLOCK_CHARGE }, (_, idx) => {
      return `<span class="charge-cell ${idx < p.charge ? 'filled' : ''}"></span>`;
    }).join('');

    const canOC = canTriggerOverclock(c);
    const cacheHtml = c.cachedCard
      ? (() => {
          const rc = resolveCard(c.cachedCard);
          return `
            <div class="cache-title">缓存槽（下回合费用 -1）</div>
            <div style="font-weight:800;color:#fff;">${rc.displayName} <span style="color:var(--green);">(${Math.max(0, rc.baseCost - 1)}费)</span></div>
            <div style="font-size:11px;color:var(--text-dim);">已锁定，下回合自动回手</div>
          `;
        })()
      : `
          <div class="cache-title">手牌缓存槽（空）</div>
          <div style="font-size:11px;color:var(--text-dim);">点手牌下方「存缓存」留到下回合且费用 -1</div>
        `;

    const handHtml = c.hand
      .map((cardInst, idx) => {
        const playable = canPlayCard(c, cardInst);
        const selected = c.selectedCardUid === cardInst.uid;
        return this.renderCardHtml(cardInst, {
          combat: c,
          previewTarget,
          playable,
          selected,
          hotkey: idx < 9 ? idx + 1 : null,
          showCacheBtn: c.status === 'ongoing' && !c.cachedCard
        });
      })
      .join('');

    const bannerHtml =
      c.status === 'victory'
        ? `<div class="panel-box" style="flex-direction:row;align-items:center;justify-content:space-between;border-color:var(--green);">
            <div><strong style="color:var(--green);font-size:16px;">战斗胜利！</strong> 所有威胁已清除。</div>
            <button class="btn btn-cyan" data-action="combat-victory">领取战利品 →</button>
          </div>`
        : c.status === 'defeat'
        ? `<div class="panel-box" style="flex-direction:row;align-items:center;justify-content:space-between;border-color:var(--red);">
            <div><strong style="color:var(--red);font-size:16px;">潜入失败</strong> 你的生命体征已归零。</div>
            <button class="btn btn-magenta" data-action="combat-defeat">查看战绩结算</button>
          </div>`
        : '';

    const playerHpPct = Math.round((p.hp / p.maxHp) * 100);
    const logsHtml = c.log
      .slice(0, 5)
      .map((item) => `<div>› ${item.text}</div>`)
      .join('');

    return `
      <main class="combat-shell ${p.overclockedThisTurn ? 'overclock-active' : ''}">
        ${bannerHtml}
        <section class="arena">
          <div class="combatant-card player-panel" data-unit="player">
            <div class="intent-badge defend" style="background:rgba(0,240,255,0.12);border-color:rgba(0,240,255,0.4);color:var(--cyan);">
              第 ${c.turn} 回合 ${p.overclockedThisTurn ? '· ⚡过载中' : ''}
            </div>
            ${playerRenderHtml()}
            <div class="unit-name">${this.state.player.name}</div>
            <div class="hp-bar-wrap">
              <div class="hp-bar-fill player-fill" style="width:${playerHpPct}%;"></div>
              <div class="hp-bar-text">${p.hp} / ${p.maxHp}</div>
            </div>
            <div class="status-row">${playerStatuses}</div>
          </div>

          <div class="enemies-zone">${enemiesHtml}</div>
        </section>

        <section class="tactical-bar">
          <div class="energy-orb">
            <span class="val">${p.energy}/${p.maxEnergy}</span>
            <span class="lbl">能量</span>
          </div>

          <div class="overclock-box">
            <div class="overclock-head">
              <span style="color:var(--magenta);">${svgIcon('overclock', 14)} 过载槽 (${p.charge} / ${MAX_OVERCLOCK_CHARGE})</span>
              <span style="color:var(--text-dim);font-weight:500;">满 5 触发：+2能量 · 抽2牌 · 伤害+2（回合末 -3 血）</span>
            </div>
            <div class="charge-cells">${chargeCells}</div>
          </div>

          <div class="cache-slot">${cacheHtml}</div>

          <div class="turn-controls">
            <button class="btn btn-magenta" data-action="trigger-overclock" ${canOC ? '' : 'disabled'}>
              ⚡ 启动过载 [O]
            </button>
            <button class="btn btn-amber" data-action="end-turn" ${c.status === 'ongoing' ? '' : 'disabled'}>
              结束回合 [E]
            </button>
          </div>
        </section>

        <section class="hand-zone">
          <div class="hand-meta">
            <div>
              ${
                needEnemyTarget
                  ? `<strong style="color:var(--magenta);">请点击上方一名敌人释放【${selectedResolved.displayName}】（按 Esc 取消）</strong>`
                  : '点击卡牌出牌（单目标在仅剩 1 名敌人时直接释放；快捷键 1-9 出牌，E 结束回合，O 过载）'
              }
            </div>
            <div class="pile-buttons">
              <button class="btn btn-ghost" data-action="view-pile" data-pile="draw">抽牌堆 (${c.drawPile.length})</button>
              <button class="btn btn-ghost" data-action="view-pile" data-pile="discard">弃牌堆 (${c.discardPile.length})</button>
              <button class="btn btn-ghost" data-action="view-pile" data-pile="exhaust">消耗堆 (${c.exhaustPile.length})</button>
            </div>
          </div>

          <div class="hand-cards">${handHtml}</div>
          <div class="combat-log">${logsHtml}</div>
        </section>
      </main>
    `;
  }

  renderCardHtml(cardInst, opts = {}) {
    const c = resolveCard(cardInst);
    const preview = opts.combat
      ? getCardPreview(opts.combat, cardInst, opts.previewTarget)
      : {};
    const desc = c.getDesc(c, preview);
    const discounted = cardInst.tempDiscount > 0;
    const classes = [
      'game-card',
      `type-${c.type}`,
      `rarity-${c.rarity}`,
      opts.playable === false ? 'unplayable' : 'playable',
      opts.selected ? 'selected' : ''
    ]
      .filter(Boolean)
      .join(' ');

    return `
      <div class="${classes}"
        data-action="${opts.cardAction || 'play-card'}"
        data-card-uid="${cardInst.uid}">
        <div class="card-cost ${discounted ? 'discounted' : ''}">${c.effectiveCost}</div>
        ${opts.hotkey ? `<span class="card-hotkey">[${opts.hotkey}]</span>` : ''}
        <div class="card-header">
          <div class="card-name ${c.upgraded ? 'upgraded' : ''}">${c.displayName}</div>
        </div>
        ${cardArt3dHtml(c)}
        <div class="card-type-pill">
          <span>${TYPE_LABEL[c.type]}</span>
          <span>${RARITY_LABEL[c.rarity]}</span>
        </div>
        <div class="card-desc">${desc}</div>
        ${
          opts.showCacheBtn
            ? `<button class="card-cache-btn" data-action="cache-card" data-card-uid="${cardInst.uid}">存入缓存（下回合-1费）</button>`
            : ''
        }
      </div>
    `;
  }

  // ===== 奖励界面 =====
  renderRewardScreen() {
    const rw = this.state.reward;
    const relicObj = rw.relicDrop ? RELIC_DEFS[rw.relicDrop] : null;
    const canReroll = !rw.rerolled && this.state.gold >= rw.rerollCost;

    return `
      <main class="screen-wrap">
        <section class="panel-box">
          <div class="section-header" style="margin-bottom:0;">
            <div>
              <h2 class="section-title">战利品解码完成</h2>
              <p class="section-desc">
                获得 <strong style="color:var(--amber);">+${rw.goldGain} 信用点</strong>
                ${rw.healed > 0 ? ` · 散热核心恢复 <strong style="color:var(--green);">+${rw.healed} 生命</strong>` : ''}
                ${relicObj ? ` · 精英掉落神经芯片 <strong style="color:var(--cyan);">【${relicObj.name}】</strong>（${relicObj.desc}）` : ''}
              </p>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              <button class="btn btn-amber" data-action="reroll-reward" ${canReroll ? '' : 'disabled'}>
                ${rw.rerolled ? '本场已刷新' : `刷新信号 (${rw.rerollCost} 信用点)`}
              </button>
              <button class="btn btn-ghost" data-action="skip-reward">跳过选牌，返回地图</button>
            </div>
          </div>

          <div style="font-size:13px;color:var(--text-dim);">从以下 3 张协议卡牌中选择 1 张加入你的卡组：</div>
          <div class="card-grid">
            ${rw.cards
              .map((cardInst) =>
                this.renderCardHtml(cardInst, {
                  cardAction: 'pick-reward-card',
                  playable: true
                })
              )
              .join('')}
          </div>
        </section>
      </main>
    `;
  }

  // ===== 商店界面 =====
  renderShopScreen() {
    const shop = this.state.shop;
    const removePrice = getRemoveCardPrice(this.state);
    const canRemove =
      !shop.removedThisShop && this.state.gold >= removePrice && this.state.deck.length > 5;

    return `
      <main class="screen-wrap">
        <section class="panel-box">
          <div class="section-header" style="margin-bottom:0;">
            <div>
              <h2 class="section-title">黑市数据终端</h2>
              <p class="section-desc">购买强力协议或神经芯片，也可以付费精简卡组（剔除冗余基础牌）。</p>
            </div>
            <button class="btn btn-cyan" data-action="leave-shop">离开黑市 →</button>
          </div>

          <h3 style="font-size:15px;color:var(--cyan);">协议卡牌</h3>
          <div class="card-grid">
            ${shop.cards
              .map((item) => {
                const affordable = !item.sold && this.state.gold >= item.price;
                return `
                  <div class="shop-item">
                    ${this.renderCardHtml(item.card, {
                      cardAction: 'noop',
                      playable: !item.sold
                    })}
                    <button class="btn ${affordable ? 'btn-amber' : 'btn-ghost'}"
                      data-action="buy-card"
                      data-card-uid="${item.card.uid}"
                      ${affordable ? '' : 'disabled'}>
                      ${item.sold ? '已售出' : `${item.price} 信用点`}
                    </button>
                  </div>
                `;
              })
              .join('')}
          </div>

          <h3 style="font-size:15px;color:var(--cyan);margin-top:6px;">神经芯片 & 牌组精简</h3>
          <div class="card-grid" style="justify-content:flex-start;">
            ${shop.relics
              .map((item) => {
                const r = RELIC_DEFS[item.relicId];
                const affordable = !item.sold && this.state.gold >= item.price;
                return `
                  <div class="shop-relic-card">
                    <div style="font-weight:800;color:var(--cyan);display:flex;align-items:center;gap:6px;">
                      ${svgIcon(r.icon, 18)} ${r.name}
                    </div>
                    <div style="font-size:12px;color:var(--text-dim);flex:1;">${r.desc}</div>
                    <button class="btn ${affordable ? 'btn-amber' : 'btn-ghost'}"
                      data-action="buy-relic"
                      data-relic-id="${r.id}"
                      ${affordable ? '' : 'disabled'}>
                      ${item.sold ? '已安装' : `${item.price} 信用点`}
                    </button>
                  </div>
                `;
              })
              .join('')}

            <div class="shop-relic-card" style="border-color:rgba(255,42,133,0.4);">
              <div style="font-weight:800;color:var(--magenta);">代码擦除服务（删牌）</div>
              <div style="font-size:12px;color:var(--text-dim);flex:1;">
                永久从牌组中删除 1 张卡牌，提高核心流派抽牌稳定性（每次商店限 1 次）。
              </div>
              <button class="btn btn-magenta" data-action="open-remove-modal" ${canRemove ? '' : 'disabled'}>
                ${shop.removedThisShop ? '本次已使用' : `删除卡牌 (${removePrice} 信用点)`}
              </button>
            </div>
          </div>
        </section>
      </main>
    `;
  }

  // ===== 维护营地界面 =====
  renderRestScreen() {
    const healAmt = Math.round(this.state.player.maxHp * 0.32);
    const hasUpgradable = this.state.deck.some((c) => !c.upgraded);

    return `
      <main class="screen-wrap">
        <section class="panel-box" style="max-width:740px;margin:0 auto;">
          <div>
            <h2 class="section-title">维护节点 · 安全屋</h2>
            <p class="section-desc">接入隐蔽散热站，选择一项整备操作后继续深入尖塔：</p>
          </div>
          <div class="choice-list">
            <button class="choice-btn" data-action="rest-heal">
              <div>
                <div style="font-weight:800;font-size:15px;color:var(--green);">纳米修复</div>
                <div style="font-size:12px;color:var(--text-dim);">立即恢复 32% 最大生命（+${healAmt} HP）</div>
              </div>
              <span class="choice-hint">当前 HP：${this.state.player.hp}/${this.state.player.maxHp}</span>
            </button>

            <button class="choice-btn" data-action="open-upgrade-modal" ${hasUpgradable ? '' : 'disabled'}>
              <div>
                <div style="font-weight:800;font-size:15px;color:var(--cyan);">超频编译（升级卡牌）</div>
                <div style="font-size:12px;color:var(--text-dim);">从牌组中选择 1 张未升级的卡牌，永久强化为 + 版本</div>
              </div>
              <span class="choice-hint">${hasUpgradable ? '强烈推荐' : '无可升级卡牌'}</span>
            </button>
          </div>
        </section>
      </main>
    `;
  }

  // ===== 随机事件界面 =====
  renderEventScreen() {
    const ev = EVENT_DEFS.find((e) => e.id === this.state.activeEvent) || EVENT_DEFS[0];
    const done = Boolean(this.state.eventResult);

    return `
      <main class="screen-wrap">
        <section class="panel-box" style="max-width:740px;margin:0 auto;">
          <div>
            <div style="font-size:12px;color:var(--purple);font-family:var(--font-mono);">${ev.subtitle}</div>
            <h2 class="section-title" style="margin-top:4px;">${ev.title}</h2>
            <p class="section-desc" style="font-size:14px;color:var(--text-main);margin-top:10px;line-height:1.65;">${ev.desc}</p>
          </div>

          ${
            done
              ? `
                <div style="padding:16px;border-radius:12px;background:rgba(0,240,255,0.08);border:1px solid rgba(0,240,255,0.35);font-size:14px;line-height:1.6;">
                  ${this.state.eventResult}
                </div>
                <div>
                  <button class="btn btn-cyan" data-action="leave-event">继续潜入 →</button>
                </div>
              `
              : `
                <div class="choice-list">
                  ${ev.choices
                    .map((ch, idx) => {
                      const ok = ch.canChoose(this.state);
                      return `
                        <button class="choice-btn" data-action="event-choice" data-choice-idx="${idx}" ${ok ? '' : 'disabled'}>
                          <div style="font-weight:800;font-size:14px;">${ch.label}</div>
                          <span class="choice-hint">${ch.hint}</span>
                        </button>
                      `;
                    })
                    .join('')}
                </div>
              `
          }
        </section>
      </main>
    `;
  }

  // ===== 结算界面 =====
  renderEndScreen() {
    const won = this.state.screen === 'victory';
    return `
      <main class="screen-wrap">
        <section class="panel-box" style="max-width:680px;margin:28px auto;text-align:center;align-items:center;">
          <span class="title-badge">${won ? 'MISSION ACCOMPLISHED' : 'SIGNAL LOST'}</span>
          <h2 class="section-title" style="font-size:30px;color:${won ? 'var(--cyan)' : 'var(--red)'};">
            ${won ? '核心主脑 ZERO 已被摧毁！' : '潜入行动中止'}
          </h2>
          <p class="section-desc" style="font-size:14px;max-width:480px;">
            ${
              won
                ? '你成功击穿霓虹尖塔防线！可以基于当前基础版继续调整卡牌数值、增加新职业或扩展更多关卡。'
                : `你在第 ${this.state.floor} 层被拦截。尝试利用「过载协议」打爆发，或把关键高费卡存入「缓存槽」减费！`
            }
          </p>
          <div class="feature-grid" style="width:100%;">
            <div class="feature-box"><h4>到达层级</h4><p style="font-size:20px;color:#fff;font-weight:800;">${this.state.floor} / 8</p></div>
            <div class="feature-box"><h4>胜利场次</h4><p style="font-size:20px;color:#fff;font-weight:800;">${this.state.stats.combatsWon}（精英 ${this.state.stats.elitesWon}）</p></div>
            <div class="feature-box"><h4>牌组 / 芯片</h4><p style="font-size:20px;color:#fff;font-weight:800;">${this.state.deck.length} 牌 · ${this.state.relics.length} 芯片</p></div>
          </div>
          <div style="display:flex;gap:12px;">
            <button class="btn btn-cyan" data-action="start-new" style="padding:11px 24px;">再来一局</button>
            <button class="btn btn-ghost" data-action="open-deck">回顾最终牌组</button>
          </div>
        </section>
      </main>
    `;
  }

  // ===== 弹窗渲染（牌组 / 抽弃牌堆 / 升级 / 删牌 / 规则） =====
  renderModal() {
    if (!this.modal) {
      this.modalRoot.innerHTML = '';
      return;
    }

    let inner = '';
    if (this.modal.type === 'help') {
      inner = `
        <div class="modal-header">
          <h3>游戏规则与差异化机制速查</h3>
          <button class="btn btn-ghost" data-modal-close>关闭</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;font-size:13px;line-height:1.65;color:#cbd5e1;">
          <p><strong style="color:var(--cyan);">1. 基础战斗（对标《杀戮尖塔》）</strong>：每回合恢复 3 能量、抽 5 张牌。敌人头顶显示下回合确切意图。护盾在己方下回合开始清零。</p>
          <p><strong style="color:var(--magenta);">2. 过载协议 (Overclock)</strong>：每出 1 张牌积累 +1 充能（满 5 点可按 <code>O</code> 或点按钮启动）。立即 +2 能量、抽 2 牌、本回合攻击伤害 +2；代价是回合末受到 3 点穿甲过热伤害（可用【冷却排放】或【无限协议】抵消）。</p>
          <p><strong style="color:var(--green);">3. 手牌缓存槽 (Cache)</strong>：每回合可将 1 张未打出的手牌点「存入缓存」，下回合自动返还手牌且本次费用 -1（最低 0 费）。</p>
          <p><strong style="color:var(--amber);">4. 关键词</strong>：【易伤】受到攻击伤害 +50%；【虚弱】造成攻击伤害 -25%；【算力】攻击伤害固定 +N；【反制】被敌人攻击时反弹 N 点伤害；【消耗】打出后本场战斗移出牌组。</p>
        </div>
      `;
    } else {
      const actionMap = {
        deck: 'noop',
        pile: 'noop',
        upgrade: 'confirm-upgrade',
        remove: 'confirm-remove'
      };
      const cardsHtml =
        this.modal.cards.length > 0
          ? this.modal.cards
              .map((c) =>
                this.renderCardHtml(c, {
                  cardAction: actionMap[this.modal.type] || 'noop',
                  playable: true
                })
              )
              .join('')
          : '<div style="color:var(--text-dim);padding:20px;">空</div>';

      inner = `
        <div class="modal-header">
          <h3>${this.modal.title}</h3>
          <button class="btn btn-ghost" data-modal-close>关闭</button>
        </div>
        <div class="card-grid">${cardsHtml}</div>
      `;
    }

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-modal-backdrop>
        <div class="modal-window">${inner}</div>
      </div>
    `;

    this.modalRoot.querySelector('[data-modal-close]')?.addEventListener('click', () => {
      this.modal = null;
      this.renderModal();
    });
    this.modalRoot.querySelector('[data-modal-backdrop]')?.addEventListener('click', (e) => {
      if (e.target.hasAttribute('data-modal-backdrop')) {
        this.modal = null;
        this.renderModal();
      }
    });

    this.modalRoot.querySelectorAll('[data-action="confirm-upgrade"]').forEach((el) => {
      el.addEventListener('click', () => {
        const uid = el.getAttribute('data-card-uid');
        if (restUpgradeCard(this.state, uid)) {
          this.modal = null;
          this.showToast('卡牌超频升级成功！');
          this.render();
        }
      });
    });

    this.modalRoot.querySelectorAll('[data-action="confirm-remove"]').forEach((el) => {
      el.addEventListener('click', () => {
        const uid = el.getAttribute('data-card-uid');
        if (removeCardInShop(this.state, uid)) {
          this.modal = null;
          this.showToast('已永久删除该卡牌！');
          this.render();
        }
      });
    });
  }

  // ===== 交互处理 =====
  handleCardClick(cardUid) {
    const combat = this.state.combat;
    if (!combat || combat.status !== 'ongoing') return;
    const cardInst = combat.hand.find((c) => c.uid === cardUid);
    if (!cardInst) return;

    if (!canPlayCard(combat, cardInst)) {
      this.showToast('能量不足！可尝试触发【过载】或存入【缓存槽】。');
      return;
    }

    const card = resolveCard(cardInst);
    if (card.target === 'enemy' && combat.enemies.length > 1) {
      combat.selectedCardUid = combat.selectedCardUid === cardUid ? null : cardUid;
      this.render();
      return;
    }

    const targetUid = card.target === 'enemy' ? combat.enemies[0]?.uid : null;
    if (playCard(combat, cardUid, targetUid)) {
      if (card.type === 'attack') sfx.attack();
      else if (card.type === 'power') sfx.power();
      else sfx.shield();
      if (combat.status === 'victory') sfx.victory();
      this.syncCombatFx();
      saveRun(this.state);
      this.render();
    }
  }

  handleOverclock() {
    const combat = this.state.combat;
    if (!combat) return;
    if (triggerOverclock(combat)) {
      sfx.overclock();
      this.state.stats.overclocksUsed += 1;
      this.syncCombatFx();
      saveRun(this.state);
      this.render();
    }
  }

  handleEndTurn() {
    const combat = this.state.combat;
    if (!combat || combat.status !== 'ongoing') return;
    sfx.click();
    endPlayerTurn(combat);
    this.syncCombatFx();
    saveRun(this.state);
    this.render();
  }

  bindScreenEvents() {
    const bind = (selector, fn) => {
      this.root.querySelectorAll(selector).forEach((el) => {
        el.addEventListener('click', (e) => fn(el, e));
      });
    };

    bind('[data-action="start-new"]', () => {
      this.state = createNewRun();
      this.modal = null;
      this.render();
    });

    bind('[data-action="resume-save"]', () => {
      const saved = loadSavedRun();
      if (saved) {
        this.state = saved;
        this.render();
      }
    });

    bind('[data-action="restart-run"]', () => {
      this.state = createNewRun();
      this.modal = null;
      this.showToast('已重新生成 8 层尖塔地图');
      this.render();
    });

    bind('[data-action="toggle-mute"]', () => {
      const muted = sfx.toggleMute();
      this.showToast(muted ? '已静音' : '已开启赛博音效');
      this.render();
    });

    bind('[data-action="open-deck"]', () => {
      this.modal = {
        type: 'deck',
        title: `当前牌组（共 ${this.state.deck.length} 张）`,
        cards: this.state.deck
      };
      this.renderModal();
    });

    bind('[data-action="open-help"]', () => {
      this.modal = { type: 'help' };
      this.renderModal();
    });

    bind('[data-action="enter-node"]', (el) => {
      const id = el.getAttribute('data-node-id');
      if (enterMapNode(this.state, id)) {
        this.syncCombatFx();
        this.render();
      }
    });

    bind('[data-action="cache-card"]', (el, e) => {
      e.stopPropagation();
      const uid = el.getAttribute('data-card-uid');
      if (cacheCardFromHand(this.state.combat, uid)) {
        sfx.cache();
        saveRun(this.state);
        this.showToast('已存入缓存槽：下回合返还手牌且费用 -1');
        this.render();
      }
    });

    bind('[data-action="play-card"]', (el) => {
      this.handleCardClick(el.getAttribute('data-card-uid'));
    });

    // 3D 卡牌悬停微倾斜透视效果
    this.root.querySelectorAll('.game-card.playable').forEach((cardEl) => {
      cardEl.addEventListener('pointermove', (e) => {
        const rect = cardEl.getBoundingClientRect();
        const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -14;
        const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 14;
        cardEl.style.transform = `perspective(650px) rotateX(${rx.toFixed(1)}deg) rotateY(${ry.toFixed(1)}deg) translateY(-10px) scale(1.03)`;
      });
      cardEl.addEventListener('pointerleave', () => {
        cardEl.style.transform = '';
      });
    });

    bind('[data-action="target-enemy"]', (el) => {
      const combat = this.state.combat;
      if (!combat || !combat.selectedCardUid) return;
      const cardInst = combat.hand.find((h) => h.uid === combat.selectedCardUid);
      const card = cardInst ? resolveCard(cardInst) : null;
      const enemyUid = el.getAttribute('data-enemy-uid');
      if (playCard(combat, combat.selectedCardUid, enemyUid)) {
        if (card?.type === 'attack') sfx.attack();
        else sfx.shield();
        if (combat.status === 'victory') sfx.victory();
        this.syncCombatFx();
        saveRun(this.state);
        this.render();
      }
    });

    bind('[data-action="trigger-overclock"]', () => this.handleOverclock());
    bind('[data-action="end-turn"]', () => this.handleEndTurn());

    bind('[data-action="view-pile"]', (el) => {
      const pile = el.getAttribute('data-pile');
      const c = this.state.combat;
      if (!c) return;
      const mapPile = {
        draw: { title: `抽牌堆（${c.drawPile.length} 张，按牌库展示）`, cards: c.drawPile },
        discard: { title: `弃牌堆（${c.discardPile.length} 张）`, cards: c.discardPile },
        exhaust: { title: `消耗堆（${c.exhaustPile.length} 张）`, cards: c.exhaustPile }
      };
      this.modal = { type: 'pile', ...mapPile[pile] };
      this.renderModal();
    });

    bind('[data-action="combat-victory"]', () => {
      finalizeCombatVictory(this.state);
      this.render();
    });

    bind('[data-action="combat-defeat"]', () => {
      finalizeCombatDefeat(this.state);
      this.render();
    });

    bind('[data-action="pick-reward-card"]', (el) => {
      if (pickRewardCard(this.state, el.getAttribute('data-card-uid'))) {
        this.showToast('新卡牌已写入牌组！');
        this.render();
      }
    });

    bind('[data-action="reroll-reward"]', () => {
      if (rerollRewardCards(this.state)) {
        this.showToast('已刷新三选一奖励信号！');
        this.render();
      }
    });

    bind('[data-action="skip-reward"]', () => {
      skipReward(this.state);
      this.render();
    });

    bind('[data-action="buy-card"]', (el) => {
      if (buyShopCard(this.state, el.getAttribute('data-card-uid'))) {
        this.showToast('已购入新协议卡牌！');
        this.render();
      }
    });

    bind('[data-action="buy-relic"]', (el) => {
      if (buyShopRelic(this.state, el.getAttribute('data-relic-id'))) {
        this.showToast('神经芯片已安装生效！');
        this.render();
      }
    });

    bind('[data-action="open-remove-modal"]', () => {
      this.modal = {
        type: 'remove',
        title: `选择 1 张卡牌永久删除（${getRemoveCardPrice(this.state)} 信用点）`,
        cards: this.state.deck
      };
      this.renderModal();
    });

    bind('[data-action="leave-shop"]', () => {
      this.state.shop = null;
      this.state.screen = 'map';
      saveRun(this.state);
      this.render();
    });

    bind('[data-action="rest-heal"]', () => {
      const amt = restHeal(this.state);
      this.showToast(`纳米修复完成，恢复 ${amt} 点生命！`);
      this.render();
    });

    bind('[data-action="open-upgrade-modal"]', () => {
      this.modal = {
        type: 'upgrade',
        title: '选择 1 张卡牌进行超频升级（+）',
        cards: this.state.deck.filter((c) => !c.upgraded)
      };
      this.renderModal();
    });

    bind('[data-action="event-choice"]', (el) => {
      const idx = Number(el.getAttribute('data-choice-idx'));
      const ev = EVENT_DEFS.find((e) => e.id === this.state.activeEvent);
      const choice = ev?.choices[idx];
      if (choice && choice.canChoose(this.state)) {
        this.state.eventResult = choice.apply(this.state);
        saveRun(this.state);
        this.render();
      }
    });

    bind('[data-action="leave-event"]', () => {
      this.state.activeEvent = null;
      this.state.eventResult = null;
      this.state.screen = 'map';
      saveRun(this.state);
      this.render();
    });
  }
}
