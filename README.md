# 霓虹尖塔：过载协议（NEON SPIRE // OVERCLOCK）

基于《杀戮尖塔（Slay the Spire）》核心骨架改造的暗黑赛博肉鸽卡牌构筑游戏（**v0.2 Blender 3D 美术升级版**）。

- **完整市场对标与系统设计文档**：见 [`docs/GDD.md`](./docs/GDD.md)
- **Blender 3D 资产管线**：[`blender/generate_assets.py`](./blender/generate_assets.py)（Blender 4.0 Cycles 无头程序化建模、AgX 色彩管理与三点赛博棚拍布光，含可编辑 Boss 工程 [`blender/neon_spire_boss.blend`](./blender/neon_spire_boss.blend)）
- **技术栈**：原生 HTML5 + CSS3 + ES Modules + Blender 3D 渲染资产 + Web Audio 赛博音效（零构建依赖，可直接静态部署到 Vercel）

## 核心机制与视觉特性
1. **过载协议（Overclock）**：出牌积累充能，满 5 点可主动触发（+2 能量、抽 2 张牌、本回合攻击伤害 +2，回合末承受 3 点穿甲过热伤害）。
2. **手牌缓存槽（Cache）**：每回合可将 1 张手牌存入缓存槽，下回合自动返还手牌且本次费用 -1。
3. **8 层快节奏分支地图 + 奖励重随**：含常规战、精英战、黑市商店、未知信号事件、维护节点与 Boss【核心主脑 ZERO】；战后三选一可付费刷新一次。
4. **Blender 3D 美术与交互**：全套 3D 渲染角色/6 类敌人/卡牌立体徽章/赛博竞技场全景背景，搭配全息底座浮动、3D 卡牌悬停透视倾斜、受击震动与赛博合成音效。

## 重新渲染 Blender 3D 资产
```bash
blender -b --python blender/generate_assets.py
# 仅重渲染指定资产：
blender -b --python blender/generate_assets.py -- --only hero_k09 enemy_boss
```

## 本地运行
```bash
python3 -m http.server 8080
# 浏览器打开 http://127.0.0.1:8080
```

## 部署到 Vercel
1. 推送本仓库到 GitHub；
2. 在 Vercel 导入仓库（Framework Preset 选 `Other`，Build / Output 均保持默认留空）；
3. 点击 Deploy 即可获得公开 HTTPS 链接，电脑和手机均可直接打开试玩。
