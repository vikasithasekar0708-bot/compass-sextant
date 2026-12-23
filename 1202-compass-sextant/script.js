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

class OceanEnvironment {
  constructor(context) {
    this.ctx = context;
    this.width = CANVAS_WIDTH;
    this.height = CANVAS_HEIGHT;
    this.time = 0;
    this.particles = this.createParticles(46);
    this.bubbles = this.createBubbles(18);
    this.ripples = this.createRipples(8);
  }

  createParticles(count) {
    return Array.from({ length: count }, (_, index) => ({
      x: (index * 83.7 + 29) % this.width,
      y: (index * 47.3 + 61) % this.height,
      radius: 0.6 + (index % 4) * 0.38,
      speedX: 2.5 + (index % 5) * 0.55,
      speedY: -1.2 - (index % 3) * 0.28,
      alpha: 0.12 + (index % 6) * 0.035
    }));
  }

  createBubbles(count) {
    return Array.from({ length: count }, (_, index) => ({
      x: (index * 173.1 + 71) % this.width,
      y: this.height - ((index * 96.7 + 40) % (this.height - 40)),
      radius: 2 + (index % 5) * 1.25,
      speed: 6 + (index % 4) * 3,
      sway: 8 + (index % 6) * 4,
      phase: index * 0.83
    }));
  }

  createRipples(count) {
    return Array.from({ length: count }, (_, index) => ({
      x: (index * 247.3 + 93) % this.width,
      y: (index * 153.7 + 110) % this.height,
      radius: 8 + (index % 4) * 9,
      speed: 4 + (index % 3) * 2,
      phase: index * 1.37,
      alpha: 0.08 + (index % 3) * 0.025
    }));
  }

  update(deltaTime) {
    this.time += deltaTime;

    for (const particle of this.particles) {
      particle.x += particle.speedX * deltaTime;
      particle.y += particle.speedY * deltaTime;
      if (particle.x > this.width + 5) particle.x = -5;
      if (particle.y < -5) particle.y = this.height + 5;
    }

    for (const bubble of this.bubbles) {
      bubble.y -= bubble.speed * deltaTime;
      if (bubble.y < -bubble.radius * 2) {
        bubble.y = this.height + bubble.radius;
        bubble.x = (bubble.x + 137.2) % this.width;
      }
    }

    for (const ripple of this.ripples) {
      ripple.radius += ripple.speed * deltaTime;
      if (ripple.radius > 46) ripple.radius = 8;
    }
  }

  draw() {
    this.drawDeepWater();
    this.drawCaustics();
    this.drawWaveLayers();
    this.drawLightReflections();
    this.drawRipples();
    this.drawParticles();
    this.drawBubbles();
    this.drawAtmosphere();
  }

  drawDeepWater() {
    const gradient = this.ctx.createLinearGradient(0, 0, 0, this.height);
    gradient.addColorStop(0, '#1a6676');
    gradient.addColorStop(0.16, '#145466');
    gradient.addColorStop(0.48, '#0b3e54');
    gradient.addColorStop(0.78, '#082f43');
    gradient.addColorStop(1, '#061f30');
    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, this.width, this.height);

    const glow = this.ctx.createRadialGradient(540, 155, 20, 540, 155, 520);
    glow.addColorStop(0, 'rgba(119, 190, 190, 0.28)');
    glow.addColorStop(0.45, 'rgba(68, 145, 155, 0.10)');
    glow.addColorStop(1, 'rgba(6, 31, 48, 0)');
    this.ctx.fillStyle = glow;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  drawCaustics() {
    this.ctx.save();
    this.ctx.globalCompositeOperation = 'screen';
    this.ctx.lineWidth = 1.2;

    for (let row = 0; row < 12; row += 1) {
      const y = 95 + row * 52;
      this.ctx.beginPath();
      for (let x = -20; x <= this.width + 20; x += 16) {
        const wave = Math.sin(x * 0.018 + this.time * 0.55 + row * 0.72) * (7 + row * 0.18);
        const fineWave = Math.sin(x * 0.045 - this.time * 0.32 + row) * 2.5;
        if (x === -20) this.ctx.moveTo(x, y + wave + fineWave);
        else this.ctx.lineTo(x, y + wave + fineWave);
      }
      this.ctx.strokeStyle = `rgba(137, 205, 197, ${0.035 + (row % 3) * 0.018})`;
      this.ctx.stroke();
    }
    this.ctx.restore();
  }

  drawWavePath(baseY, amplitude, wavelength, speed, phase, color) {
    this.ctx.beginPath();
    this.ctx.moveTo(0, this.height);
    this.ctx.lineTo(0, baseY);

    for (let x = 0; x <= this.width + 20; x += 20) {
      const y = baseY
        + Math.sin(x / wavelength + this.time * speed + phase) * amplitude
        + Math.sin(x / (wavelength * 0.48) - this.time * speed * 0.62) * amplitude * 0.24;
      this.ctx.lineTo(x, y);
    }

    this.ctx.lineTo(this.width, this.height);
    this.ctx.closePath();
    this.ctx.fillStyle = color;
    this.ctx.fill();
  }

  drawWaveLayers() {
    this.drawWavePath(620, 11, 115, 0.55, 0.2, 'rgba(5, 35, 48, 0.35)');
    this.drawWavePath(535, 18, 145, 0.42, 1.4, 'rgba(13, 73, 86, 0.28)');
    this.drawWavePath(430, 13, 92, 0.68, 2.7, 'rgba(25, 103, 112, 0.15)');

    this.ctx.save();
    this.ctx.globalAlpha = 0.22;
    for (let band = 0; band < 5; band += 1) {
      this.ctx.beginPath();
      const y = 260 + band * 92;
      for (let x = 0; x <= this.width; x += 12) {
        const rippleY = y + Math.sin(x * 0.012 - this.time * (0.42 + band * 0.05) + band) * (9 + band);
        if (x === 0) this.ctx.moveTo(x, rippleY);
        else this.ctx.lineTo(x, rippleY);
      }
      this.ctx.strokeStyle = band % 2 === 0 ? '#77aca8' : '#2d7d88';
      this.ctx.lineWidth = 1;
      this.ctx.stroke();
    }
    this.ctx.restore();
  }

  drawLightReflections() {
    this.ctx.save();
    this.ctx.globalCompositeOperation = 'screen';

    for (let i = 0; i < 7; i += 1) {
      const x = 120 + i * 175 + Math.sin(this.time * 0.18 + i) * 18;
      const width = 36 + (i % 3) * 18;
      const gradient = this.ctx.createLinearGradient(x - width, 0, x + width, 0);
      gradient.addColorStop(0, 'rgba(190, 224, 207, 0)');
      gradient.addColorStop(0.5, `rgba(190, 224, 207, ${0.06 - i * 0.004})`);
      gradient.addColorStop(1, 'rgba(190, 224, 207, 0)');

      this.ctx.fillStyle = gradient;
      this.ctx.beginPath();
      this.ctx.moveTo(x - width, 0);
      this.ctx.lineTo(x + width, 0);
      this.ctx.lineTo(x + width * 0.28, this.height * 0.78);
      this.ctx.lineTo(x - width * 0.28, this.height * 0.78);
      this.ctx.closePath();
      this.ctx.fill();
    }
    this.ctx.restore();
  }

  drawRipples() {
    this.ctx.save();
    for (const ripple of this.ripples) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 1.2 + ripple.phase);
      this.ctx.beginPath();
      this.ctx.ellipse(
        ripple.x,
        ripple.y,
        ripple.radius,
        ripple.radius * 0.28,
        0,
        0,
        Math.PI * 2
      );
      this.ctx.strokeStyle = `rgba(155, 205, 196, ${ripple.alpha * (0.55 + pulse * 0.45)})`;
      this.ctx.lineWidth = 1;
      this.ctx.stroke();
    }
    this.ctx.restore();
  }

  drawParticles() {
    this.ctx.save();
    for (const particle of this.particles) {
      this.ctx.beginPath();
      this.ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      this.ctx.fillStyle = `rgba(196, 225, 215, ${particle.alpha})`;
      this.ctx.fill();
    }
    this.ctx.restore();
  }

  drawBubbles() {
    this.ctx.save();
    for (const bubble of this.bubbles) {
      const x = bubble.x + Math.sin(this.time * 0.8 + bubble.phase) * bubble.sway;
      this.ctx.beginPath();
      this.ctx.arc(x, bubble.y, bubble.radius, 0, Math.PI * 2);
      this.ctx.strokeStyle = 'rgba(177, 218, 210, 0.19)';
      this.ctx.lineWidth = 1;
      this.ctx.stroke();

      this.ctx.beginPath();
      this.ctx.arc(x - bubble.radius * 0.28, bubble.y - bubble.radius * 0.28, bubble.radius * 0.16, 0, Math.PI * 2);
      this.ctx.fillStyle = 'rgba(220, 236, 227, 0.24)';
      this.ctx.fill();
    }
    this.ctx.restore();
  }

  drawAtmosphere() {
    const vignette = this.ctx.createRadialGradient(640, 350, 180, 640, 350, 720);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(0.72, 'rgba(1, 18, 28, 0.06)');
    vignette.addColorStop(1, 'rgba(1, 11, 18, 0.58)');
    this.ctx.fillStyle = vignette;
    this.ctx.fillRect(0, 0, this.width, this.height);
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
    this.ocean = new OceanEnvironment(this.ctx);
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

    if (this.state === GameState.LOADING) {
      this.ocean.update(deltaTime);
      return;
    }

    this.ocean.update(deltaTime);

    // Foundation only: future gameplay systems will update here.
  }

  draw() {
    this.drawer.clear('#09202b');
    this.ocean.draw();

    if (this.state === GameState.PLAYING || this.state === GameState.PAUSED) {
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
    }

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
