/**
 * 赛博暗黑风格内联 SVG 图标与敌人剪影（零外部图片依赖）
 */

const ICON_PATHS = {
  bolt: '<path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z"/>',
  shield: '<path d="M12 2l8 4v6c0 5.2-3.4 9.7-8 11-4.6-1.3-8-5.8-8-11V6l8-4z"/>',
  spear: '<path d="M4 20l9-9m0 0l-3-3 10-4-4 10-3-3z"/>',
  overclock: '<path d="M12 3a9 9 0 1 0 9 9h-2a7 7 0 1 1-7-7V3zm1 4v5l4 2"/>',
  burst: '<path d="M4 7h10l-3-3m9 8H10l3-3M4 17h12l-3 3"/>',
  wave: '<path d="M2 12c2-4 4-4 6 0s4 4 6 0 4-4 6 0M5 6c2-2 4-2 6 0m2 12c2 2 4 2 6 0"/>',
  patch: '<path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7V3z"/>',
  spark: '<path d="M12 2l2.5 6.5L21 11l-6.5 2.5L12 20l-2.5-6.5L3 11l6.5-2.5L12 2z"/>',
  slash: '<path d="M3 19C8 14 14 8 21 5c-4 6-9 11-15 16l-3-2z"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  coolant: '<path d="M12 2v20M4.9 6.5l14.2 11M19.1 6.5L4.9 17.5"/>',
  ram: '<path d="M4 12h12l-4-5m4 5l-4 5M19 6v12"/>',
  draw: '<rect x="5" y="4" width="11" height="15" rx="2"/><path d="M9 2h10a2 2 0 0 1 2 2v13"/>',
  thorns: '<path d="M12 3l3 6 6 3-6 3-3 6-3-6-6-3 6-3 3-6z"/>',
  power: '<path d="M12 2v8m4.9-5.1a8 8 0 1 1-9.8 0"/>',
  flame: '<path d="M12 2c3 4 6 7 6 11a6 6 0 1 1-12 0c0-2.5 1.3-4.6 3-6.5-.2 2.2 1 3.5 2 3.5 0-3 1-5.5 1-8z"/>',
  siphon: '<path d="M12 3c-4 5-6 8-6 11a6 6 0 0 0 12 0c0-3-2-6-6-11z"/>',
  aegis: '<path d="M12 2l9 4v6c0 5.5-3.8 10.2-9 11.5C6.8 22.2 3 17.5 3 12V6l9-4zm0 4v12"/>',
  skull: '<circle cx="12" cy="10" r="6"/><path d="M9 16v4h6v-4M9.5 10h.01M14.5 10h.01"/>',
  fortress: '<path d="M4 20V8h3V5h3v3h4V5h3v3h3v12H4zm6 0v-5h4v5"/>',
  explosion: '<path d="M12 2l2 5 5-2-2 5 5 2-5 2 2 5-5-2-2 5-2-5-5 2 2-5-5-2 5-2-2-5 5 2 2-5z"/>',
  cannon: '<path d="M3 16l10-10 5 5-10 10H3v-5zm13-9l4-4"/>',
  infinity: '<path d="M18 8c-2.5 0-4.5 4-6 4s-3.5-4-6-4a4 4 0 1 0 0 8c2.5 0 4.5-4 6-4s3.5 4 6 4a4 4 0 1 0 0-8z"/>',
  glitch: '<path d="M4 6h16M4 12h10m4 0h2M4 18h6m4 0h6M8 4v16"/>',
  heart: '<path d="M12 21s-7.5-4.7-9.5-9.2C1 8.4 3.2 5 6.8 5c2.1 0 3.8 1.2 5.2 2.9C13.4 6.2 15.1 5 17.2 5 20.8 5 23 8.4 21.5 11.8 19.5 16.3 12 21 12 21z"/>',
  credit: '<circle cx="12" cy="12" r="9"/><path d="M12 6v12M9 9.5c0-1.1 1.3-2 3-2s3 .9 3 2-1.3 2-3 2-3 .9-3 2 1.3 2 3 2 3-.9 3-2"/>',
  combat: '<path d="M5 19l6-6m2-2l6-6m-6 6L6 4m12 15l-5-5"/>',
  elite: '<path d="M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6z"/>',
  event: '<path d="M9.5 9a2.5 2.5 0 1 1 3.8 2.1c-.9.6-1.3 1.1-1.3 2.4m0 3.5h.01"/><circle cx="12" cy="12" r="9"/>',
  shop: '<path d="M4 9l2-5h12l2 5M5 9h14v10H5V9zm4 4h6"/>',
  rest: '<path d="M12 3a7 7 0 0 0 0 14c2.8 0 5-1.5 6-4-3 1-6-1-6-4s1.5-5 0-6zM5 20h14"/>',
  boss: '<path d="M4 17l2-11 6 5 6-5 2 11H4zm5-3h.01M15 14h.01"/>'
};

export function svgIcon(name, size = 20, className = '') {
  const path = ICON_PATHS[name] || ICON_PATHS.spark;
  return `<svg class="svg-icon ${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
}

export function enemyAvatarSvg(silhouette) {
  switch (silhouette) {
    case 'drone':
      return `<svg viewBox="0 0 120 120" class="enemy-svg">
        <defs><radialGradient id="gDrone" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#00f0ff"/><stop offset="100%" stop-color="#0a1628"/></radialGradient></defs>
        <polygon points="60,14 96,46 84,92 36,92 24,46" fill="#131c31" stroke="#00f0ff" stroke-width="2.5"/>
        <circle cx="60" cy="54" r="18" fill="url(#gDrone)" stroke="#ff2a85" stroke-width="2.5"/>
        <circle cx="60" cy="54" r="6" fill="#ff2a85"/>
        <path d="M14 48h16M90 48h16M42 94l-6 14M78 94l6 14" stroke="#00f0ff" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
    case 'stalker':
      return `<svg viewBox="0 0 120 120" class="enemy-svg">
        <polygon points="60,10 92,38 102,88 60,108 18,88 28,38" fill="#18122b" stroke="#a855f7" stroke-width="2.5"/>
        <path d="M36 52l16 8-16 8zM84 52l-16 8 16 8z" fill="#00f0ff"/>
        <path d="M40 82h40M50 32h20" stroke="#ff2a85" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
    case 'bruiser':
      return `<svg viewBox="0 0 120 120" class="enemy-svg">
        <rect x="26" y="20" width="68" height="76" rx="14" fill="#23131c" stroke="#ff4d6d" stroke-width="3"/>
        <rect x="38" y="38" width="44" height="14" rx="4" fill="#ff2a85"/>
        <path d="M16 44h10v34H16zM94 44h10v34H94z" fill="#ff4d6d"/>
        <path d="M42 74h36M42 84h36" stroke="#ffb800" stroke-width="3"/>
      </svg>`;
    case 'ice':
      return `<svg viewBox="0 0 120 120" class="enemy-svg">
        <polygon points="60,8 104,34 104,86 60,112 16,86 16,34" fill="#0e1e36" stroke="#3b82f6" stroke-width="3"/>
        <polygon points="60,26 86,42 86,78 60,94 34,78 34,42" fill="none" stroke="#00f0ff" stroke-width="2"/>
        <circle cx="60" cy="60" r="10" fill="#00f0ff"/>
      </svg>`;
    case 'mech':
      return `<svg viewBox="0 0 120 120" class="enemy-svg">
        <path d="M22 30L60 10l38 20v54l-38 24-38-24V30z" fill="#241a10" stroke="#ffb800" stroke-width="3"/>
        <path d="M36 46h48v16H36z" fill="#ff2a85"/>
        <circle cx="48" cy="54" r="4" fill="#fff"/>
        <circle cx="72" cy="54" r="4" fill="#fff"/>
        <path d="M12 40l10-6v46l-10-6zM108 40l-10-6v46l10-6z" fill="#ffb800"/>
      </svg>`;
    case 'boss':
      return `<svg viewBox="0 0 140 140" class="enemy-svg boss-svg">
        <polygon points="70,6 122,34 130,92 70,132 10,92 18,34" fill="#1b0d24" stroke="#ff2a85" stroke-width="3.5"/>
        <polygon points="70,22 108,44 108,90 70,114 32,90 32,44" fill="#101828" stroke="#00f0ff" stroke-width="2"/>
        <circle cx="70" cy="66" r="22" fill="#ff2a85" opacity="0.25"/>
        <circle cx="70" cy="66" r="13" fill="#ff2a85" stroke="#fff" stroke-width="2"/>
        <path d="M70 16v18M70 98v22M20 66h20M100 66h20" stroke="#00f0ff" stroke-width="2.5"/>
      </svg>`;
    default:
      return `<svg viewBox="0 0 120 120" class="enemy-svg"><circle cx="60" cy="60" r="40" fill="#1e293b" stroke="#00f0ff" stroke-width="3"/></svg>`;
  }
}

export function playerAvatarSvg() {
  return `<svg viewBox="0 0 120 120" class="player-svg">
    <polygon points="60,12 96,36 92,94 60,110 28,94 24,36" fill="#0d1b2a" stroke="#00f0ff" stroke-width="2.8"/>
    <path d="M36 46h48l-6 14H42z" fill="#00f0ff"/>
    <path d="M44 52h12M64 52h12" stroke="#090c14" stroke-width="3" stroke-linecap="round"/>
    <path d="M38 82h44l-8 14H46z" fill="#1e293b" stroke="#ff2a85" stroke-width="2"/>
  </svg>`;
}

const VALID_SILHOUETTES = new Set(['drone', 'stalker', 'bruiser', 'ice', 'mech', 'boss']);

export function playerRenderHtml() {
  return `
    <div class="unit-stage player-stage">
      <div class="holo-pedestal cyan"></div>
      <img class="render-3d player-render" src="./assets/3d/hero_k09.png" alt="K-09 幽灵骇客" draggable="false" />
    </div>
  `;
}

export function enemyRenderHtml(silhouette, name = 'Enemy') {
  if (!VALID_SILHOUETTES.has(silhouette)) {
    return enemyAvatarSvg(silhouette);
  }
  const isBoss = silhouette === 'boss';
  return `
    <div class="unit-stage ${isBoss ? 'boss-stage' : 'enemy-stage'}">
      <div class="holo-pedestal ${isBoss ? 'magenta' : 'red'}"></div>
      <img class="render-3d ${isBoss ? 'boss-render' : 'enemy-render'}" src="./assets/3d/enemy_${silhouette}.png" alt="${name}" draggable="false" />
    </div>
  `;
}

export function cardArt3dHtml(card) {
  const emblem = card.archetype === 'overclock' ? 'overclock' : card.type;
  return `
    <div class="card-art card-art-3d">
      <img class="card-emblem-3d" src="./assets/3d/emblem_${emblem}.png" alt="${card.displayName}" draggable="false" />
      <span class="card-mini-glyph">${svgIcon(card.icon, 16)}</span>
    </div>
  `;
}
