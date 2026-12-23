'use strict';

const CANVAS_WIDTH = 1280;
const CANVAS_HEIGHT = 720;

const GameState = Object.freeze({
  LOADING: 'loading',
  MENU: 'menu',
  PLAYING: 'playing',
  LEVEL_SELECT: 'level_select',
  HOW_TO_PLAY: 'how_to_play',
  SETTINGS: 'settings',
  PAUSED: 'paused'
});

class InputManager {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set();

    window.addEventListener('keydown', (event) => {
      if (!this.keys.has(event.code)) {
        this.pressed.add(event.code);
      }
      this.keys.add(event.code);

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
    });

    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.pressed.clear();
    });
  }

  isDown(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  endFrame() {
    this.pressed.clear();
  }
}

class CanvasDrawing {
  constructor(context) {
    this.ctx = context;
  }

  clear(color = '#09202b') {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }

  line(x1, y1, x2, y2, color = '#93aaa4', width = 1) {
    this.ctx.save();
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = width;
    this.ctx.beginPath();
    this.ctx.moveTo(x1, y1);
    this.ctx.lineTo(x2, y2);
    this.ctx.stroke();
    this.ctx.restore();
  }

  circle(x, y, radius, fill = null, stroke = null, width = 1) {
    this.ctx.save();
    this.ctx.beginPath();
    this.ctx.arc(x, y, radius, 0, Math.PI * 2);

    if (fill) {
      this.ctx.fillStyle = fill;
      this.ctx.fill();
    }

    if (stroke) {
      this.ctx.strokeStyle = stroke;
      this.ctx.lineWidth = width;
      this.ctx.stroke();
    }
    this.ctx.restore();
  }

  text(text, x, y, options = {}) {
    this.ctx.save();
    this.ctx.fillStyle = options.color || '#d8e8e6';
    this.ctx.font = options.font || '16px Georgia, serif';
    this.ctx.textAlign = options.align || 'left';
    this.ctx.textBaseline = options.baseline || 'alphabetic';
    this.ctx.fillText(text, x, y);
    this.ctx.restore();
  }

  drawGrid(spacing = 80) {
    this.ctx.save();
    this.ctx.strokeStyle = 'rgba(142, 180, 171, 0.08)';
    this.ctx.lineWidth = 1;

    for (let x = 0; x <= CANVAS_WIDTH; x += spacing) {
      this.line(x, 0, x, CANVAS_HEIGHT, 'rgba(142, 180, 171, 0.08)', 1);
    }

    for (let y = 0; y <= CANVAS_HEIGHT; y += spacing) {
      this.line(0, y, CANVAS_WIDTH, y, 'rgba(142, 180, 171, 0.08)', 1);
    }
    this.ctx.restore();
  }

  drawCompassRose(x, y, radius) {
    this.ctx.save();
    this.ctx.translate(x, y);
    this.circle(0, 0, radius, null, 'rgba(205, 219, 199, 0.22)', 2);
    this.circle(0, 0, radius * 0.72, null, 'rgba(205, 219, 199, 0.12)', 1);

    for (let i = 0; i < 8; i += 1) {
      const angle = (Math.PI * 2 * i) / 8;
      const inner = i % 2 === 0 ? radius * 0.18 : radius * 0.28;
      const outer = i % 2 === 0 ? radius : radius * 0.78;

      this.ctx.strokeStyle = i % 2 === 0
        ? 'rgba(218, 205, 147, 0.42)'
        : 'rgba(205, 219, 199, 0.24)';
      this.ctx.lineWidth = i % 2 === 0 ? 2 : 1;
      this.ctx.beginPath();
      this.ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      this.ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
      this.ctx.stroke();
    }

    this.ctx.restore();
  }
}

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    if (!this.ctx) {
      throw new Error('HTML5 Canvas 2D context is unavailable.');
    }

    this.canvas.width = CANVAS_WIDTH;
    this.canvas.height = CANVAS_HEIGHT;
    this.ctx.imageSmoothingEnabled = true;

    this.state = GameState.LOADING;
    this.input = new InputManager();
    this.drawer = new CanvasDrawing(this.ctx);
    this.lastTime = 0;
    this.elapsed = 0;
    this.selectedLevel = 1;

    this.loadingScreen = document.getElementById('loadingScreen');
    this.mainMenu = document.getElementById('mainMenu');
    this.menuPanel = document.getElementById('menuPanel');
    this.panelTitle = document.getElementById('panelTitle');
    this.panelContent = document.getElementById('panelContent');
  }

  init() {
    window.addEventListener('resize', () => this.resizeCanvasDisplay());
    this.resizeCanvasDisplay();
    this.bindMenuActions();

    this.state = GameState.LOADING;
    requestAnimationFrame((time) => this.loop(time));

    window.setTimeout(() => {
      this.state = GameState.MENU;
      this.loadingScreen?.classList.add('is-hidden');
      this.mainMenu?.classList.remove('is-hidden');
    }, 900);
  }

  bindMenuActions() {
    this.mainMenu?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action]');
      if (!button) return;

      switch (button.dataset.action) {
        case 'start':
          this.startGame();
          break;
        case 'levels':
          this.openPanel(GameState.LEVEL_SELECT, 'Level Select', this.getLevelContent());
          break;
        case 'help':
          this.openPanel(GameState.HOW_TO_PLAY, 'How to Play', this.getHelpContent());
          break;
        case 'settings':
          this.openPanel(GameState.SETTINGS, 'Settings', this.getSettingsContent());
          break;
      }
    });

    this.menuPanel?.addEventListener('click', (event) => {
      const action = event.target.closest('[data-action]')?.dataset.action;

      if (action === 'back') {
        this.closePanel();
      }

      const level = event.target.closest('[data-level]');
      if (level) {
        this.selectedLevel = Number(level.dataset.level);
        this.startGame();
      }
    });
  }

  getLevelContent() {
    return `
      <p>Choose a passage to begin your voyage.</p>
      <div class="level-grid">
        <button class="level-option" type="button" data-level="1"><strong>I</strong><br>Calm Sea</button>
        <button class="level-option" type="button" data-level="2"><strong>II</strong><br>Fog Bank</button>
        <button class="level-option" type="button" data-level="3"><strong>III</strong><br>Northern Reach</button>
      </div>`;
  }

  getHelpContent() {
    return `
      <p>Use the arrow keys or W, A, S, and D to navigate. Follow the compass, observe your charts, and reach each destination safely.</p>
      <p><strong>Esc</strong> pauses or closes an open menu.</p>`;
  }

  getSettingsContent() {
    return `
      <label class="setting-row">
        <span>Sound Effects</span>
        <input type="checkbox" checked aria-label="Sound effects">
      </label>
      <label class="setting-row">
        <span>Music</span>
        <input type="checkbox" checked aria-label="Music">
      </label>
      <label class="setting-row">
        <span>Reduced Motion</span>
        <input id="reducedMotionSetting" type="checkbox" aria-label="Reduced motion">
      </label>`;
  }

  openPanel(state, title, content) {
    this.state = state;
    if (this.panelTitle) this.panelTitle.textContent = title;
    if (this.panelContent) this.panelContent.innerHTML = content;
    this.menuPanel?.classList.remove('is-hidden');
    this.menuPanel?.querySelector('button')?.focus();

    const reducedMotionSetting = document.getElementById('reducedMotionSetting');
    reducedMotionSetting?.addEventListener('change', (event) => {
      document.documentElement.classList.toggle('reduce-motion', event.target.checked);
    });
  }

  closePanel() {
    this.menuPanel?.classList.add('is-hidden');
    this.state = GameState.MENU;
    this.mainMenu?.querySelector('[data-action="start"]')?.focus();
  }

  startGame() {
    this.menuPanel?.classList.add('is-hidden');
    this.mainMenu?.classList.add('is-hidden');
    this.state = GameState.PLAYING;
  }

  resizeCanvasDisplay() {
    // The intrinsic 1280x720 canvas resolution remains fixed; CSS controls display size.
    const frame = this.canvas.parentElement;
    if (!frame) return;

    const ratio = CANVAS_WIDTH / CANVAS_HEIGHT;
    const availableWidth = frame.clientWidth;
    const availableHeight = frame.clientHeight;

    if (availableWidth / availableHeight > ratio) {
      this.canvas.style.width = `${availableHeight * ratio}px`;
      this.canvas.style.height = `${availableHeight}px`;
    } else {
      this.canvas.style.width = `${availableWidth}px`;
      this.canvas.style.height = `${availableWidth / ratio}px`;
    }
  }

  loop(timestamp) {
    const deltaTime = this.lastTime ? (timestamp - this.lastTime) / 1000 : 0;
    this.lastTime = timestamp;
    this.elapsed += deltaTime;

    this.update(deltaTime);
    this.draw();
    this.input.endFrame();

    requestAnimationFrame((time) => this.loop(time));
  }

  update(deltaTime) {
    if (this.input.wasPressed('Escape')) {
      if ([GameState.LEVEL_SELECT, GameState.HOW_TO_PLAY, GameState.SETTINGS].includes(this.state)) {
        this.closePanel();
      } else if (this.state === GameState.PLAYING) {
        this.state = GameState.PAUSED;
      } else if (this.state === GameState.PAUSED) {
        this.state = GameState.PLAYING;
      } else if (this.state === GameState.MENU) {
        // The main menu is already the root screen.
      }
    }

    if (this.state === GameState.LOADING) return;

    // Foundation only: future gameplay systems will update here.
  }

  draw() {
    this.drawer.clear('#09202b');

    const gradient = this.ctx.createRadialGradient(640, 360, 30, 640, 360, 620);
    gradient.addColorStop(0, '#1a4550');
    gradient.addColorStop(0.65, '#0e303b');
    gradient.addColorStop(1, '#071a24');
    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    this.drawer.drawGrid(80);
    this.drawer.drawCompassRose(640, 360, 170);

    this.drawer.text('1202', 640, 338, {
      align: 'center',
      baseline: 'middle',
      font: '700 76px Georgia, serif',
      color: 'rgba(225, 232, 211, 0.82)'
    });
    this.drawer.text('COMPASS SEXTANT', 640, 395, {
      align: 'center',
      baseline: 'middle',
      font: '18px Georgia, serif',
      color: 'rgba(180, 200, 191, 0.72)'
    });

    if (this.state === GameState.PAUSED) {
      this.ctx.fillStyle = 'rgba(3, 11, 17, 0.72)';
      this.ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      this.drawer.text('PAUSED', 640, 360, {
        align: 'center',
        baseline: 'middle',
        font: '700 42px Georgia, serif',
        color: '#e2dfbe'
      });
    }
  }

  showMenu() {
    this.menuPanel?.classList.add('is-hidden');
    this.mainMenu?.classList.remove('is-hidden');
    this.state = GameState.MENU;
  }
}

function initializeGame() {
  const canvas = document.getElementById('gameCanvas');

  if (!canvas) {
    console.error('Game canvas was not found.');
    return;
  }

  try {
    const game = new Game(canvas);
    game.init();
  } catch (error) {
    console.error('Unable to initialize the game:', error);
  }
}

window.addEventListener('DOMContentLoaded', initializeGame);
