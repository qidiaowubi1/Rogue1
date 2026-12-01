import { GameApp } from './ui/renderer.js';

const appRoot = document.getElementById('app');
const modalRoot = document.getElementById('modal-root');
const toastRoot = document.getElementById('toast-root');

const app = new GameApp(appRoot, modalRoot, toastRoot);

// 暴露到 window 方便开发者后续调数值、测试流派或扩展调试面板
window.__NEON_SPIRE__ = app;
