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

class NauticalChart {
  constructor(context) {
    this.ctx = context;
    this.width = CANVAS_WIDTH;
    this.height = CANVAS_HEIGHT;
    this.margin = { left: 82, right: 82, top: 58, bottom: 64 };

    this.layouts = {
      1: {
        name: 'CHART I · THE CALM SEA',
        coordinates: '64° 18′ N  /  018° 42′ W',
        ship: { lon: 18, lat: 72 },
        target: { lon: 82, lat: 24 },
        obstacles: [{ lon: 48, lat: 42, radius: 36 }, { lon: 67, lat: 58, radius: 26 }],
        islands: [
          [{ x: 12, y: 18 }, { x: 19, y: 12 }, { x: 29, y: 16 }, { x: 24, y: 27 }, { x: 15, y: 30 }],
          [{ x: 78, y: 68 }, { x: 86, y: 62 }, { x: 92, y: 69 }, { x: 89, y: 79 }, { x: 80, y: 80 }]
        ],
        path: [[18, 72], [31, 66], [43, 52], [58, 45], [67, 30], [82, 24]],
        lane: [[8, 82], [27, 74], [48, 55], [70, 34], [94, 16]],
        shoals: [{ x: 48, y: 42, rx: 55, ry: 28 }, { x: 67, y: 58, rx: 42, ry: 24 }]
      },
      2: {
        name: 'CHART II · THE NORTHERN REACH',
        coordinates: '66° 31′ N  /  020° 15′ W',
        ship: { lon: 14, lat: 62 },
        target: { lon: 88, lat: 18 },
        obstacles: [{ lon: 36, lat: 31, radius: 32 }, { lon: 56, lat: 67, radius: 38 }, { lon: 74, lat: 42, radius: 28 }],
        islands: [
          [{ x: 20, y: 17 }, { x: 29, y: 12 }, { x: 35, y: 20 }, { x: 31, y: 31 }, { x: 21, y: 27 }],
          [{ x: 84, y: 61 }, { x: 92, y: 58 }, { x: 96, y: 68 }, { x: 90, y: 75 }, { x: 82, y: 71 }],
          [{ x: 62, y: 82 }, { x: 69, y: 77 }, { x: 73, y: 84 }, { x: 68, y: 92 }]
        ],
        path: [[14, 62], [25, 52], [39, 57], [52, 43], [65, 48], [76, 31], [88, 18]],
        lane: [[7, 72], [21, 64], [36, 50], [55, 48], [69, 38], [93, 12]],
        shoals: [{ x: 36, y: 31, rx: 48, ry: 25 }, { x: 56, y: 67, rx: 58, ry: 31 }, { x: 74, y: 42, rx: 44, ry: 22 }]
      }
    };
  }

  getPoint(normalized) {
    const chartWidth = this.width - this.margin.left - this.margin.right;
    const chartHeight = this.height - this.margin.top - this.margin.bottom;
    return {
      x: this.margin.left + (normalized.lon ?? normalized.x) / 100 * chartWidth,
      y: this.margin.top + (normalized.lat ?? normalized.y) / 100 * chartHeight
    };
  }

  draw(level = 1) {
    const layout = this.layouts[level] || this.layouts[1];
    this.ctx.save();
    this.drawFrame(layout);
    this.drawGrid(layout);
    this.drawCardinalMarks();
    this.drawDepthMarkings();
    this.drawIslands(layout.islands);
    this.drawShoals(layout.shoals);
    this.drawSafeLane(layout.lane);
    this.drawNavigationPath(layout.path);
    this.drawEntities(layout);
    this.drawDecorativeSymbols(layout);
    this.ctx.restore();
  }

  drawFrame(layout) {
    const c = this.ctx;
    c.save();
    c.fillStyle = 'rgba(4, 27, 38, 0.42)';
    c.fillRect(0, 0, this.width, this.height);

    c.strokeStyle = 'rgba(216, 194, 132, 0.38)';
    c.lineWidth = 2;
    c.strokeRect(this.margin.left - 18, this.margin.top - 18, this.width - this.margin.left - this.margin.right + 36, this.height - this.margin.top - this.margin.bottom + 36);
    c.strokeStyle = 'rgba(216, 194, 132, 0.16)';
    c.lineWidth = 1;
    c.strokeRect(this.margin.left - 26, this.margin.top - 26, this.width - this.margin.left - this.margin.right + 52, this.height - this.margin.top - this.margin.bottom + 52);

    c.fillStyle = 'rgba(232, 211, 158, 0.78)';
    c.font = '700 10px Arial, sans-serif';
    c.textAlign = 'left';
    c.fillText(layout.name, this.margin.left, 34);
    c.textAlign = 'right';
    c.fillText(layout.coordinates, this.width - this.margin.right, 34);
    c.restore();
  }

  drawGrid(layout) {
    const c = this.ctx;
    c.save();
    c.strokeStyle = 'rgba(223, 205, 151, 0.20)';
    c.lineWidth = 1;

    for (let i = 0; i <= 10; i += 1) {
      const x = this.margin.left + i / 10 * (this.width - this.margin.left - this.margin.right);
      const y = this.margin.top + i / 10 * (this.height - this.margin.top - this.margin.bottom);
      c.beginPath(); c.moveTo(x, this.margin.top); c.lineTo(x, this.height - this.margin.bottom); c.stroke();
      c.beginPath(); c.moveTo(this.margin.left, y); c.lineTo(this.width - this.margin.right, y); c.stroke();

      c.fillStyle = 'rgba(232, 211, 158, 0.52)';
      c.font = '9px Arial, sans-serif';
      c.textAlign = 'center';
      c.fillText(`${String(i * 2).padStart(2, '0')}°`, x, this.margin.top - 7);
      c.save();
      c.translate(this.margin.left - 17, y);
      c.rotate(-Math.PI / 2);
      c.fillText(`${64 + i * 0.3}`.slice(0, 5) + '°', 0, 0);
      c.restore();
    }

    c.textAlign = 'left';
    c.font = 'italic 9px Georgia, serif';
    c.fillStyle = 'rgba(232, 211, 158, 0.44)';
    c.fillText(layout.coordinates, this.margin.left + 8, this.height - 22);
    c.restore();
  }

  drawCardinalMarks() {
    const c = this.ctx;
    c.save();
    c.fillStyle = 'rgba(232, 211, 158, 0.82)';
    c.font = '700 12px Georgia, serif';
    c.textAlign = 'center';
    c.fillText('N', this.width / 2, 20);
    c.fillText('S', this.width / 2, this.height - 12);
    c.fillText('W', 28, this.height / 2);
    c.fillText('E', this.width - 28, this.height / 2);

    c.translate(this.width / 2, 46);
    c.beginPath();
    c.moveTo(0, -20); c.lineTo(7, 8); c.lineTo(0, 3); c.lineTo(-7, 8); c.closePath();
    c.fillStyle = 'rgba(216, 194, 132, 0.58)'; c.fill();
    c.restore();
  }

  drawDepthMarkings() {
    const c = this.ctx;
    c.save();
    c.fillStyle = 'rgba(215, 204, 164, 0.42)';
    c.font = 'italic 10px Georgia, serif';
    c.textAlign = 'center';
    const labels = [[110, 180, '18'], [245, 320, '24'], [380, 560, '31'], [720, 180, '16'], [850, 520, '38'], [1060, 310, '29']];
    for (const [x, y, depth] of labels) {
      c.fillText(depth, x, y);
      c.fillText('·', x - 17, y);
      c.fillText('·', x + 17, y);
    }
    c.restore();
  }

  drawIslands(islands) {
    const c = this.ctx;
    c.save();
    for (const island of islands) {
      c.beginPath();
      island.forEach((point, index) => {
        const p = this.getPoint(point);
        if (index === 0) c.moveTo(p.x, p.y);
        else c.lineTo(p.x, p.y);
      });
      c.closePath();
      c.fillStyle = 'rgba(218, 198, 137, 0.62)';
      c.fill();
      c.strokeStyle = 'rgba(239, 218, 164, 0.82)';
      c.lineWidth = 2;
      c.stroke();

      c.beginPath();
      island.forEach((point, index) => {
        const p = this.getPoint({ x: point.x + 1.2, y: point.y + 1.2 });
        if (index === 0) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y);
      });
      c.closePath();
      c.strokeStyle = 'rgba(4, 27, 38, 0.30)';
      c.lineWidth = 1;
      c.stroke();
    }
    c.restore();
  }

  drawShoals(shoals) {
    const c = this.ctx;
    c.save();
    for (const shoal of shoals) {
      const p = this.getPoint({ x: shoal.x, y: shoal.y });
      c.beginPath();
      c.ellipse(p.x, p.y, shoal.rx, shoal.ry, -0.2, 0, Math.PI * 2);
      c.strokeStyle = 'rgba(220, 173, 92, 0.74)';
      c.fillStyle = 'rgba(196, 139, 68, 0.10)';
      c.setLineDash([7, 5]);
      c.fill(); c.stroke();
      c.setLineDash([]);

      c.fillStyle = 'rgba(235, 198, 115, 0.90)';
      c.font = '700 13px Arial, sans-serif';
      c.textAlign = 'center';
      c.fillText('⚠', p.x, p.y - shoal.ry - 8);
      c.font = '700 8px Arial, sans-serif';
      c.fillText('SHOAL', p.x, p.y - shoal.ry + 4);
    }
    c.restore();
  }

  drawSafeLane(lane) {
    const c = this.ctx;
    c.save();
    c.beginPath();
    lane.forEach((point, index) => {
      const p = this.getPoint({ lon: point[0], lat: point[1] });
      if (index === 0) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y);
    });
    c.strokeStyle = 'rgba(128, 191, 177, 0.34)';
    c.lineWidth = 18;
    c.lineCap = 'round';
    c.stroke();
    c.strokeStyle = 'rgba(220, 211, 166, 0.58)';
    c.lineWidth = 1;
    c.setLineDash([3, 8]);
    c.stroke();
    c.restore();
  }

  drawNavigationPath(path) {
    const c = this.ctx;
    c.save();
    c.beginPath();
    path.forEach((point, index) => {
      const p = this.getPoint({ lon: point[0], lat: point[1] });
      if (index === 0) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y);
    });
    c.strokeStyle = 'rgba(239, 221, 169, 0.82)';
    c.lineWidth = 1.5;
    c.setLineDash([5, 9]);
    c.stroke();
    c.restore();
  }

  drawEntities(layout) {
    const c = this.ctx;
    c.save();

    const target = this.getPoint({ lon: layout.target.lon, lat: layout.target.lat });
    c.beginPath(); c.arc(target.x, target.y, 18, 0, Math.PI * 2); c.strokeStyle = 'rgba(239, 220, 164, 0.86)'; c.lineWidth = 2; c.setLineDash([4, 4]); c.stroke(); c.setLineDash([]);
    c.beginPath(); c.moveTo(target.x - 22, target.y); c.lineTo(target.x + 22, target.y); c.moveTo(target.x, target.y - 22); c.lineTo(target.x, target.y + 22); c.stroke();
    c.fillStyle = 'rgba(239, 220, 164, 0.82)'; c.font = '700 8px Arial'; c.textAlign = 'center'; c.fillText('TARGET', target.x, target.y + 34);
    c.restore();
  }

  drawDecorativeSymbols(layout) {
    const c = this.ctx;
    c.save();
    c.strokeStyle = 'rgba(220, 201, 145, 0.42)';
    c.fillStyle = 'rgba(220, 201, 145, 0.30)';
    c.lineWidth = 1;

    const symbols = [[0.20, 0.64], [0.72, 0.18], [0.92, 0.46]];
    for (const [nx, ny] of symbols) {
      const x = this.margin.left + nx * (this.width - this.margin.left - this.margin.right);
      const y = this.margin.top + ny * (this.height - this.margin.top - this.margin.bottom);
      c.beginPath(); c.moveTo(x, y - 8); c.lineTo(x + 4, y); c.lineTo(x, y + 8); c.lineTo(x - 4, y); c.closePath(); c.fill(); c.stroke();
    }

    c.font = 'italic 11px Georgia, serif';
    c.fillStyle = 'rgba(220, 201, 145, 0.48)';
    c.textAlign = 'left';
    c.fillText(layout.name.includes('NORTHERN') ? 'Sailing Grounds of Ultima Thule' : 'The Western Passage', this.margin.left + 160, this.height - 48);
    c.restore();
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
    this.chart = new NauticalChart(this.ctx);
    this.ship = new NavigationShip(this.ctx, this.chart);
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
        <button class="level-option" type="button" data-level="2"><strong>II</strong><br>Northern Reach</button>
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
    this.ship.resetForLevel(this.selectedLevel);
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

    if (this.state === GameState.PLAYING) {
      this.ship.update(deltaTime, this.input);
    }

    // Foundation only: future gameplay systems will update here.
  }

  draw() {
    this.drawer.clear('#09202b');
    this.ocean.draw();
    this.chart.draw(this.selectedLevel);

    if (this.state === GameState.PLAYING || this.state === GameState.PAUSED) {
      this.ship.draw();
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

class NavigationShip {
  constructor(context, chart) {
    this.ctx = context;
    this.chart = chart;
    this.position = { x: 240, y: 520 };
    this.velocity = { x: 0, y: 0 };
    this.rotation = -0.65;
    this.targetRotation = this.rotation;
    this.speed = 0;
    this.acceleration = 165;
    this.deceleration = 110;
    this.maxSpeed = 210;
    this.turnSpeed = 2.8;
    this.health = 100;
    this.radius = 24;
    this.floatPhase = 0;
    this.trailParticles = [];
  }

  resetForLevel(level) {
    const layout = this.chart.layouts[level] || this.chart.layouts[1];
    const start = this.chart.getPoint({ lon: layout.ship.lon, lat: layout.ship.lat });
    this.position.x = start.x;
    this.position.y = start.y;
    this.velocity.x = 0;
    this.velocity.y = 0;
    this.speed = 0;
    this.rotation = -0.65;
    this.targetRotation = this.rotation;
    this.health = 100;
    this.trailParticles.length = 0;
  }

  update(deltaTime, input) {
    this.floatPhase += deltaTime * 2.2;

    const forward = input.isDown('ArrowUp') || input.isDown('KeyW');
    const backward = input.isDown('ArrowDown') || input.isDown('KeyS');
    const left = input.isDown('ArrowLeft') || input.isDown('KeyA');
    const right = input.isDown('ArrowRight') || input.isDown('KeyD');

    if (left) this.targetRotation -= this.turnSpeed * deltaTime * (0.35 + Math.min(this.speed / this.maxSpeed, 1));
    if (right) this.targetRotation += this.turnSpeed * deltaTime * (0.35 + Math.min(this.speed / this.maxSpeed, 1));

    const angleDifference = Math.atan2(Math.sin(this.targetRotation - this.rotation), Math.cos(this.targetRotation - this.rotation));
    this.rotation += angleDifference * Math.min(1, deltaTime * 8);

    if (forward) this.speed += this.acceleration * deltaTime;
    else if (backward) this.speed -= this.acceleration * 0.72 * deltaTime;
    else {
      if (this.speed > 0) this.speed = Math.max(0, this.speed - this.deceleration * deltaTime);
      if (this.speed < 0) this.speed = Math.min(0, this.speed + this.deceleration * 0.55 * deltaTime);
    }

    this.speed = Math.max(-this.maxSpeed * 0.35, Math.min(this.maxSpeed, this.speed));

    const desiredX = Math.cos(this.rotation) * this.speed;
    const desiredY = Math.sin(this.rotation) * this.speed;
    const response = 1 - Math.exp(-deltaTime * 5);
    this.velocity.x += (desiredX - this.velocity.x) * response;
    this.velocity.y += (desiredY - this.velocity.y) * response;

    this.position.x += this.velocity.x * deltaTime;
    this.position.y += this.velocity.y * deltaTime;
    this.keepInsideChart();
    this.updateTrail(deltaTime);
  }

  keepInsideChart() {
    const margin = this.chart.margin;
    const left = margin.left + this.radius;
    const right = this.chart.width - margin.right - this.radius;
    const top = margin.top + this.radius;
    const bottom = this.chart.height - margin.bottom - this.radius;

    if (this.position.x < left) { this.position.x = left; this.velocity.x *= -0.18; this.speed *= 0.6; }
    if (this.position.x > right) { this.position.x = right; this.velocity.x *= -0.18; this.speed *= 0.6; }
    if (this.position.y < top) { this.position.y = top; this.velocity.y *= -0.18; this.speed *= 0.6; }
    if (this.position.y > bottom) { this.position.y = bottom; this.velocity.y *= -0.18; this.speed *= 0.6; }
  }

  updateTrail(deltaTime) {
    if (Math.abs(this.speed) > 28) {
      const rearX = this.position.x - Math.cos(this.rotation) * 25;
      const rearY = this.position.y - Math.sin(this.rotation) * 25;
      this.trailParticles.push({
        x: rearX + (Math.random() - 0.5) * 8,
        y: rearY + (Math.random() - 0.5) * 8,
        vx: -Math.cos(this.rotation) * 18 + (Math.random() - 0.5) * 12,
        vy: -Math.sin(this.rotation) * 18 + (Math.random() - 0.5) * 12,
        radius: 2 + Math.random() * 3,
        life: 1,
        maxLife: 1
      });
    }

    for (const particle of this.trailParticles) {
      particle.x += particle.vx * deltaTime;
      particle.y += particle.vy * deltaTime;
      particle.radius += deltaTime * 4;
      particle.life -= deltaTime * 0.72;
    }
    this.trailParticles = this.trailParticles.filter((particle) => particle.life > 0);
    if (this.trailParticles.length > 90) this.trailParticles.splice(0, this.trailParticles.length - 90);
  }

  collidesWithCircle(entity) {
    const dx = this.position.x - entity.x;
    const dy = this.position.y - entity.y;
    const radius = entity.radius + this.radius;
    return dx * dx + dy * dy < radius * radius;
  }

  getBounds() {
    return {
      left: this.position.x - this.radius,
      right: this.position.x + this.radius,
      top: this.position.y - this.radius,
      bottom: this.position.y + this.radius
    };
  }

  applyDamage(amount) {
    this.health = Math.max(0, this.health - amount);
  }

  draw() {
    this.drawTrail();

    const bob = Math.sin(this.floatPhase) * 1.8;
    const c = this.ctx;
    c.save();
    c.translate(this.position.x, this.position.y + bob);
    c.rotate(this.rotation);

    c.save();
    c.scale(1, 0.42);
    c.beginPath(); c.ellipse(0, 32, 30, 16, 0, 0, Math.PI * 2);
    c.fillStyle = 'rgba(142, 210, 205, 0.16)'; c.fill();
    c.strokeStyle = 'rgba(192, 226, 211, 0.32)'; c.lineWidth = 1.5; c.stroke();
    c.restore();

    c.beginPath();
    c.moveTo(-28, -13); c.quadraticCurveTo(-35, 0, -28, 13);
    c.lineTo(18, 17); c.quadraticCurveTo(31, 10, 34, 0);
    c.quadraticCurveTo(31, -10, 18, -17); c.closePath();
    c.fillStyle = '#7a6041'; c.fill();
    c.strokeStyle = '#d8c18d'; c.lineWidth = 2; c.stroke();

    c.beginPath(); c.moveTo(-21, -11); c.quadraticCurveTo(-27, 0, -21, 11); c.lineTo(14, 13); c.quadraticCurveTo(23, 7, 27, 0); c.quadraticCurveTo(23, -7, 14, -13); c.closePath();
    c.fillStyle = '#b99b64'; c.fill();

    c.fillStyle = '#5e4b34'; c.fillRect(-10, -9, 23, 18);
    c.strokeStyle = '#d6bd7e'; c.lineWidth = 1; c.strokeRect(-10, -9, 23, 18);

    c.fillStyle = '#2a4d55'; c.fillRect(-5, -6, 13, 12);
    c.fillStyle = '#d9d2ad'; c.fillRect(-1, -4, 5, 8);

    c.beginPath(); c.moveTo(8, 0); c.quadraticCurveTo(13, -13, 8, -27); c.quadraticCurveTo(19, -21, 24, -8); c.quadraticCurveTo(18, 0, 8, 0); c.closePath();
    c.fillStyle = '#ede0ad'; c.fill();
    c.strokeStyle = '#8e8061'; c.lineWidth = 1.2; c.stroke();

    c.strokeStyle = '#d7c58e'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(7, 0); c.lineTo(7, -33); c.stroke();

    c.beginPath(); c.moveTo(-18, -10); c.lineTo(-28, 0); c.lineTo(-18, 10);
    c.fillStyle = '#4b3a2c'; c.fill();

    c.beginPath(); c.moveTo(27, 0); c.lineTo(38, -5); c.lineTo(38, 5); c.closePath();
    c.fillStyle = '#c64b3a'; c.fill();

    c.beginPath(); c.arc(29, -2, 2.8, 0, Math.PI * 2);
    c.fillStyle = '#d8e8c2'; c.shadowColor = '#d8f0b5'; c.shadowBlur = 8; c.fill(); c.shadowBlur = 0;

    c.beginPath(); c.moveTo(-29, 0); c.lineTo(-40, -6); c.lineTo(-40, 6); c.closePath();
    c.fillStyle = '#d1ad68'; c.fill();

    c.restore();
  }

  drawTrail() {
    const c = this.ctx;
    c.save();
    for (const particle of this.trailParticles) {
      c.beginPath();
      c.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      c.fillStyle = `rgba(173, 216, 207, ${Math.max(0, particle.life * 0.32)})`;
      c.fill();
      c.strokeStyle = `rgba(211, 231, 220, ${Math.max(0, particle.life * 0.18)})`;
      c.stroke();
    }
    c.restore();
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
