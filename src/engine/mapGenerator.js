/**
 * 8 层分支爬塔网络生成器（对标《杀戮尖塔》单向多分支图，压缩至快节奏 8 层）
 */

export const NODE_META = {
  combat: { label: '常规战斗', short: '战斗', color: '#ff4d6d', icon: 'combat' },
  elite: { label: '精英拦截', short: '精英', color: '#ffb800', icon: 'elite' },
  event: { label: '未知信号', short: '信号', color: '#a855f7', icon: 'event' },
  shop: { label: '黑市终端', short: '黑市', color: '#00f0ff', icon: 'shop' },
  rest: { label: '维护节点', short: '维护', color: '#22c55e', icon: 'rest' },
  boss: { label: '核心主脑', short: 'BOSS', color: '#ff2a85', icon: 'boss' }
};

function pickWeightedType(layer) {
  const weights =
    layer === 2
      ? [
          ['combat', 45],
          ['event', 35],
          ['shop', 20]
        ]
      : layer === 3
      ? [
          ['combat', 35],
          ['elite', 30],
          ['event', 20],
          ['shop', 15]
        ]
      : layer === 4
      ? [
          ['combat', 30],
          ['elite', 25],
          ['rest', 20],
          ['shop', 15],
          ['event', 10]
        ]
      : layer === 5
      ? [
          ['combat', 30],
          ['elite', 30],
          ['event', 20],
          ['shop', 20]
        ]
      : [
          ['combat', 35],
          ['elite', 30],
          ['shop', 20],
          ['event', 15]
        ];

  const total = weights.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [type, w] of weights) {
    r -= w;
    if (r <= 0) return type;
  }
  return 'combat';
}

export function generateMap() {
  // 8 层：Layer 1 (2 节点) -> Layer 2..6 (3 节点) -> Layer 7 (2 维护节点) -> Layer 8 (1 Boss)
  const layerSizes = [2, 3, 3, 3, 3, 3, 2, 1];
  const layers = [];

  for (let i = 0; i < layerSizes.length; i++) {
    const layerNum = i + 1;
    const count = layerSizes[i];
    const nodes = [];

    for (let col = 0; col < count; col++) {
      let type = 'combat';
      if (layerNum === 1) type = 'combat';
      else if (layerNum === 7) type = 'rest';
      else if (layerNum === 8) type = 'boss';
      else type = pickWeightedType(layerNum);

      nodes.push({
        id: `L${layerNum}_${col}`,
        layer: layerNum,
        col,
        type,
        next: [],
        visited: false
      });
    }

    // 保证中间层节点多样性，避免整排全是同一种非战斗节点
    if (layerNum >= 2 && layerNum <= 6) {
      const hasCombat = nodes.some((n) => n.type === 'combat' || n.type === 'elite');
      if (!hasCombat) nodes[0].type = 'combat';
      if (layerNum === 4 && !nodes.some((n) => n.type === 'shop')) {
        nodes[nodes.length - 1].type = 'shop';
      }
      if (layerNum === 5 && !nodes.some((n) => n.type === 'elite')) {
        nodes[1].type = 'elite';
      }
    }

    layers.push(nodes);
  }

  // 构建相邻层的有向连线，确保不交叉且所有节点可达、无死胡同
  for (let i = 0; i < layers.length - 1; i++) {
    const cur = layers[i];
    const nxt = layers[i + 1];

    if (cur.length === 2 && nxt.length === 3) {
      cur[0].next.push(nxt[0].id, nxt[1].id);
      cur[1].next.push(nxt[1].id, nxt[2].id);
    } else if (cur.length === 3 && nxt.length === 3) {
      // 每个节点至少连正前方，并按概率斜向连接相邻列
      for (let c = 0; c < 3; c++) {
        cur[c].next.push(nxt[c].id);
      }
      if (Math.random() < 0.7) cur[0].next.push(nxt[1].id);
      if (Math.random() < 0.65) cur[1].next.push(nxt[0].id);
      if (Math.random() < 0.65) cur[1].next.push(nxt[2].id);
      if (Math.random() < 0.7) cur[2].next.push(nxt[1].id);
    } else if (cur.length === 3 && nxt.length === 2) {
      cur[0].next.push(nxt[0].id);
      cur[1].next.push(nxt[0].id, nxt[1].id);
      cur[2].next.push(nxt[1].id);
    } else if (cur.length === 2 && nxt.length === 1) {
      cur[0].next.push(nxt[0].id);
      cur[1].next.push(nxt[0].id);
    }

    // 去重
    for (const node of cur) {
      node.next = [...new Set(node.next)];
    }
  }

  return {
    layers,
    currentNodeId: null
  };
}

export function findNode(map, nodeId) {
  for (const layer of map.layers) {
    for (const node of layer) {
      if (node.id === nodeId) return node;
    }
  }
  return null;
}

export function getAvailableNodeIds(map) {
  if (!map.currentNodeId) {
    return map.layers[0].map((n) => n.id);
  }
  const current = findNode(map, map.currentNodeId);
  return current ? [...current.next] : [];
}
