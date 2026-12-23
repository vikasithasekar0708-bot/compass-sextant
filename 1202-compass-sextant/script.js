'use strict';

const CANVAS_WIDTH = 1280;
const CANVAS_HEIGHT = 720;

const GameState = Object.freeze({
  LOADING: 'loading',
  READY: 'ready',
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

    this.loadingScreen = document.getElementById('loadingScreen');
  }

  init() {
    window.addEventListener('resize', () => this.resizeCanvasDisplay());
    this.resizeCanvasDisplay();

    this.state = GameState.LOADING;
    requestAnimationFrame((time) => this.loop(time));

    window.setTimeout(() => {
      this.state = GameState.READY;
      this.loadingScreen?.classList.add('is-hidden');
    }, 900);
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
      if (this.state === GameState.READY) {
        this.state = GameState.PAUSED;
      } else if (this.state === GameState.PAUSED) {
        this.state = GameState.READY;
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
