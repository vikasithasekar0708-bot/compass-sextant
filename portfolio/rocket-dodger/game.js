(() => {
  'use strict';

  const HIGH_SCORE_KEY = 'rocket_dodger_high_score_v1';
  const LEVEL_1_GOAL = 15;
  const LEVEL_2_DURATION = 45; // seconds

  // DOM Elements
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const canvasFrame = document.getElementById('canvasFrame');

  const hudLevel = document.getElementById('hudLevel');
  const hudScore = document.getElementById('hudScore');
  const hudHighScore = document.getElementById('hudHighScore');
  const hudTime = document.getElementById('hudTime');

  const progressBanner = document.getElementById('progressBanner');
  const progressText = document.getElementById('progressText');
  const progressFill = document.getElementById('progressFill');

  const btnMute = document.getElementById('btnMute');
  const muteIcon = document.getElementById('muteIcon');
  const btnPause = document.getElementById('btnPause');
  const pauseLabel = document.getElementById('pauseLabel');
  const btnRestart = document.getElementById('btnRestart');

  const startOverlay = document.getElementById('startOverlay');
  const pauseOverlay = document.getElementById('pauseOverlay');
  const levelCompleteOverlay = document.getElementById('levelCompleteOverlay');
  const gameOverOverlay = document.getElementById('gameOverOverlay');

  const selectLvl1 = document.getElementById('selectLvl1');
  const selectLvl2 = document.getElementById('selectLvl2');
  const btnStartGame = document.getElementById('btnStartGame');
  const btnResumeGame = document.getElementById('btnResumeGame');
  const btnPauseRestart = document.getElementById('btnPauseRestart');

  const completeBadge = document.getElementById('completeBadge');
  const completeHeading = document.getElementById('completeHeading');
  const completeDesc = document.getElementById('completeDesc');
  const completeScore = document.getElementById('completeScore');
  const completeDodged = document.getElementById('completeDodged');
  const completeHighScore = document.getElementById('completeHighScore');
  const btnNextLevel = document.getElementById('btnNextLevel');
  const btnReplayFromComplete = document.getElementById('btnReplayFromComplete');

  const gameOverReason = document.getElementById('gameOverReason');
  const newRecordBanner = document.getElementById('newRecordBanner');
  const finalScore = document.getElementById('finalScore');
  const finalLevel = document.getElementById('finalLevel');
  const finalHighScore = document.getElementById('finalHighScore');
  const btnPlayAgain = document.getElementById('btnPlayAgain');
  const btnBackMenu = document.getElementById('btnBackMenu');

  const touchLeft = document.getElementById('touchLeft');
  const touchRight = document.getElementById('touchRight');

  const audio = new window.SpaceAudio();

  // Game State
  const state = {
    mode: 'menu', // 'menu' | 'playing' | 'paused' | 'levelComplete' | 'gameover'
    selectedStartLevel: 1,
    level: 1,
    endless: false,
    score: 0,
    highScore: loadHighScore(),
    dodgedTotal: 0,
    dodgedInLevel: 0,
    elapsed: 0,
    timeRemaining: LEVEL_2_DURATION,
    lastTickSecond: -1,
    spawnTimer: 0,
    shakeTime: 0,
    shakeIntensity: 0,
    newRecord: false,
    width: 800,
    height: 540,
  };

  // Input State
  const input = {
    left: false,
    right: false,
    pointerActive: false,
    pointerTargetX: null,
  };

  // Entities
  const rocket = {
    x: 400,
    y: 460,
    vx: 0,
    width: 38,
    height: 54,
    tilt: 0,
    maxSpeed: 430,
    accel: 2600,
    friction: 11,
  };

  let obstacles = [];
  let particles = [];
  let floatingTexts = [];
  let stars = [];
  let nebulae = [];
  let planet = null;

  let lastFrameTime = performance.now();

  function loadHighScore() {
    try {
      const saved = parseInt(localStorage.getItem(HIGH_SCORE_KEY) || '0', 10);
      return Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch {
      return 0;
    }
  }

  function saveHighScore(val) {
    try {
      localStorage.setItem(HIGH_SCORE_KEY, String(val));
    } catch {
      // Ignore storage restrictions
    }
  }

  // Canvas & Background Setup
  function resizeCanvas() {
    const rect = canvasFrame.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const prevWidth = state.width || rect.width;

    state.width = rect.width;
    state.height = rect.height;

    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Keep rocket proportionally positioned after resize
    const ratioX = rocket.x / prevWidth;
    rocket.x = clamp(ratioX * state.width, 28, state.width - 28);
    rocket.y = Math.max(120, state.height - 62);

    if (stars.length === 0) {
      initSpaceBackdrop();
    }
  }

  function initSpaceBackdrop() {
    stars = [];
    const starCount = 115;
    for (let i = 0; i < starCount; i++) {
      const layer = i % 3; // 0: far, 1: mid, 2: near
      stars.push({
        x: Math.random() * state.width,
        y: Math.random() * state.height,
        size: layer === 0 ? 1 : layer === 1 ? 1.7 : 2.4,
        speed: layer === 0 ? 22 : layer === 1 ? 52 : 95,
        alpha: 0.35 + Math.random() * 0.65,
        twinkleOffset: Math.random() * Math.PI * 2,
        tint: i % 7 === 0 ? '#67e8f9' : i % 11 === 0 ? '#c4b5fd' : '#f8fafc',
      });
    }

    nebulae = [
      { x: state.width * 0.22, y: state.height * 0.3, r: 190, color: 'rgba(56, 189, 248, 0.08)' },
      { x: state.width * 0.78, y: state.height * 0.65, r: 220, color: 'rgba(167, 139, 250, 0.09)' },
      { x: state.width * 0.5, y: state.height * 0.15, r: 160, color: 'rgba(244, 114, 182, 0.06)' },
    ];

    planet = {
      x: state.width * 0.82,
      y: state.height * 0.22,
      r: 34,
      speed: 8,
    };
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  // Overlay Helpers
  function hideAllOverlays() {
    startOverlay.classList.remove('active');
    pauseOverlay.classList.remove('active');
    levelCompleteOverlay.classList.remove('active');
    gameOverOverlay.classList.remove('active');
  }

  function updateHUD() {
    if (state.endless) {
      hudLevel.textContent = '2 · ENDLESS';
    } else {
      hudLevel.textContent = state.level === 1 ? '1 · TRAIN' : '2 · HARD';
    }

    hudScore.textContent = String(state.score);
    hudHighScore.textContent = String(state.highScore);

    if (state.level === 1) {
      hudTime.textContent = '∞';
      hudTime.classList.remove('accent-danger');
    } else if (state.endless) {
      hudTime.textContent = `${Math.floor(state.elapsed)}s`;
      hudTime.classList.remove('accent-danger');
    } else {
      const secs = Math.max(0, Math.ceil(state.timeRemaining));
      hudTime.textContent = `${secs}s`;
      if (secs <= 5 && state.mode === 'playing') {
        hudTime.classList.add('accent-danger');
      } else {
        hudTime.classList.remove('accent-danger');
      }
    }

    // Progress Banner inside stage
    if (state.mode === 'playing' || state.mode === 'paused') {
      progressBanner.classList.add('visible');
      if (state.level === 1) {
        const pct = Math.min(100, (state.dodgedInLevel / LEVEL_1_GOAL) * 100);
        progressText.textContent = `Training: Dodge ${state.dodgedInLevel} / ${LEVEL_1_GOAL} obstacles`;
        progressFill.style.width = `${pct}%`;
      } else if (!state.endless) {
        const pct = Math.min(100, ((LEVEL_2_DURATION - state.timeRemaining) / LEVEL_2_DURATION) * 100);
        progressText.textContent = `Survive Hard Sector: ${Math.max(0, Math.ceil(state.timeRemaining))}s left`;
        progressFill.style.width = `${pct}%`;
      } else {
        progressText.textContent = `Endless Overdrive · Dodged: ${state.dodgedTotal}`;
        progressFill.style.width = '100%';
      }
    } else {
      progressBanner.classList.remove('visible');
    }

    const activePlay = state.mode === 'playing' || state.mode === 'paused';
    btnPause.disabled = !activePlay;
    btnRestart.disabled = state.mode === 'menu';
    pauseLabel.textContent = state.mode === 'paused' ? 'Resume' : 'Pause';
  }

  // Start / Reset Flows
  function startMission(level, { keepScore = false, endless = false } = {}) {
    audio.init();
    state.level = level;
    state.endless = endless;
    state.mode = 'playing';
    if (!keepScore) {
      state.score = 0;
      state.dodgedTotal = 0;
      state.newRecord = false;
    }
    state.dodgedInLevel = 0;
    state.elapsed = 0;
    state.timeRemaining = LEVEL_2_DURATION;
    state.lastTickSecond = -1;
    state.spawnTimer = 0.45;
    state.shakeTime = 0;
    state.shakeIntensity = 0;

    obstacles = [];
    particles = [];
    floatingTexts = [];

    rocket.x = state.width / 2;
    rocket.y = Math.max(120, state.height - 62);
    rocket.vx = 0;
    rocket.tilt = 0;
    rocket.maxSpeed = level === 1 ? 410 : 490;

    input.left = false;
    input.right = false;
    input.pointerActive = false;
    input.pointerTargetX = null;

    hideAllOverlays();
    updateHUD();
    audio.startMusic(level);
  }

  function pauseGame() {
    if (state.mode !== 'playing') return;
    state.mode = 'paused';
    audio.pauseMusic();
    pauseOverlay.classList.add('active');
    updateHUD();
  }

  function resumeGame() {
    if (state.mode !== 'paused') return;
    state.mode = 'playing';
    hideAllOverlays();
    audio.resumeMusic();
    lastFrameTime = performance.now();
    updateHUD();
  }

  function triggerLevelComplete() {
    state.mode = 'levelComplete';
    audio.stopMusic();
    audio.playLevelComplete();

    if (state.score > state.highScore) {
      state.highScore = state.score;
      state.newRecord = true;
      saveHighScore(state.highScore);
    }

    if (state.level === 1) {
      completeBadge.textContent = 'TRAINING COMPLETE';
      completeHeading.textContent = 'LEVEL 1 CLEARED!';
      completeDesc.textContent =
        'Great flying! Next up is Level 2: faster asteroids, dense obstacle fields, moving plasma blockers, and a 45-second countdown.';
      btnNextLevel.textContent = 'ENTER LEVEL 2';
      btnNextLevel.dataset.action = 'next-level';
    } else {
      completeBadge.textContent = 'SECTOR CONQUERED';
      completeHeading.textContent = 'MISSION COMPLETE!';
      completeDesc.textContent =
        'You survived the Level 2 asteroid storm and outmaneuvered every plasma blocker. Ready for Endless Overdrive?';
      btnNextLevel.textContent = 'ENDLESS MODE';
      btnNextLevel.dataset.action = 'endless';
    }

    completeScore.textContent = String(state.score);
    completeDodged.textContent = String(state.dodgedTotal);
    completeHighScore.textContent = String(state.highScore);

    levelCompleteOverlay.classList.add('active');
    updateHUD();
  }

  function triggerGameOver(obstacleType) {
    state.mode = 'gameover';
    audio.stopMusic();
    audio.playExplosion();

    state.shakeTime = 0.45;
    state.shakeIntensity = 12;
    spawnExplosion(rocket.x, rocket.y);

    if (state.score > state.highScore) {
      state.highScore = state.score;
      state.newRecord = true;
      saveHighScore(state.highScore);
    }

    const hazardLabels = {
      asteroid: 'Your rocket struck a rogue asteroid.',
      meteor: 'Your hull was scorched by a blazing meteor.',
      crystal: 'You collided with a high-energy space mine.',
      blocker: 'Your rocket clipped a moving plasma blocker.',
    };

    gameOverReason.textContent = hazardLabels[obstacleType] || 'Your rocket collided with a space obstacle.';
    finalScore.textContent = String(state.score);
    finalLevel.textContent = state.endless ? '2 (Endless)' : String(state.level);
    finalHighScore.textContent = String(state.highScore);
    newRecordBanner.classList.toggle('visible', state.newRecord);

    // Slight delay so player sees explosion before overlay fades in
    setTimeout(() => {
      if (state.mode === 'gameover') {
        gameOverOverlay.classList.add('active');
      }
    }, 360);

    updateHUD();
  }

  function showMainMenu() {
    state.mode = 'menu';
    audio.stopMusic();
    obstacles = [];
    particles = [];
    floatingTexts = [];
    hideAllOverlays();
    startOverlay.classList.add('active');
    updateHUD();
  }

  // Obstacle Spawning
  function createAsteroidShape(radius) {
    const points = [];
    const vertices = 8 + Math.floor(Math.random() * 4);
    for (let i = 0; i < vertices; i++) {
      const angle = (i / vertices) * Math.PI * 2;
      const dist = radius * randRange(0.74, 1.12);
      points.push({ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist });
    }
    const craters = [];
    const craterCount = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < craterCount; i++) {
      craters.push({
        x: randRange(-radius * 0.35, radius * 0.35),
        y: randRange(-radius * 0.35, radius * 0.35),
        r: randRange(radius * 0.14, radius * 0.26),
      });
    }
    return { points, craters };
  }

  function spawnObstacle() {
    const w = state.width;
    const isLevel1 = state.level === 1;

    // Gradual speed & difficulty scaling
    const level1Ramp = Math.min(1, state.dodgedInLevel / LEVEL_1_GOAL);
    const level2Ramp = state.endless
      ? 1 + Math.min(0.85, state.elapsed / 55)
      : Math.min(1, (LEVEL_2_DURATION - state.timeRemaining) / LEVEL_2_DURATION);

    const roll = Math.random();
    let type = 'asteroid';

    if (isLevel1) {
      type = roll < 0.78 ? 'asteroid' : 'meteor';
    } else {
      // Level 2 introduces moving blockers and space mines alongside fast asteroids & meteors
      if (roll < 0.25) {
        type = 'blocker';
      } else if (roll < 0.56) {
        type = 'asteroid';
      } else if (roll < 0.82) {
        type = 'meteor';
      } else {
        type = 'crystal';
      }
    }

    if (type === 'blocker') {
      const barWidth = clamp(w * randRange(0.22, 0.3), 105, 195);
      const barHeight = 20;
      const margin = barWidth / 2 + 24;
      const centerX = randRange(margin, Math.max(margin + 10, w - margin));
      const maxAmp = Math.min(115, Math.max(35, (w - barWidth) * 0.35));
      obstacles.push({
        type: 'blocker',
        baseX: centerX,
        x: centerX,
        y: -30,
        width: barWidth,
        height: barHeight,
        vy: randRange(155, 215) * (1 + level2Ramp * 0.32),
        amp: maxAmp,
        freq: randRange(1.8, 2.8),
        phase: Math.random() * Math.PI * 2,
        age: 0,
        pointsValue: 25,
      });
      return;
    }

    if (type === 'meteor') {
      const r = isLevel1 ? randRange(13, 18) : randRange(14, 21);
      const x = randRange(r + 24, w - r - 24);
      const baseVy = isLevel1 ? randRange(145, 195) + level1Ramp * 45 : randRange(275, 365) + level2Ramp * 95;
      const vx = isLevel1 ? randRange(-35, 35) : randRange(-95, 95);
      obstacles.push({
        type: 'meteor',
        x,
        y: -r - 20,
        r,
        vx,
        vy: baseVy,
        pointsValue: isLevel1 ? 15 : 20,
      });
      return;
    }

    if (type === 'crystal') {
      const r = randRange(18, 25);
      const x = randRange(r + 20, w - r - 20);
      obstacles.push({
        type: 'crystal',
        x,
        y: -r - 20,
        r,
        vx: randRange(-40, 40),
        vy: randRange(205, 275) + level2Ramp * 75,
        angle: Math.random() * Math.PI * 2,
        spin: randRange(-3.2, 3.2),
        pointsValue: 20,
      });
      return;
    }

    // Default: Asteroid
    const r = isLevel1 ? randRange(20, 32) : randRange(20, 36);
    const x = randRange(r + 16, w - r - 16);
    const baseVy = isLevel1
      ? randRange(105, 145) + level1Ramp * 40
      : randRange(195, 275) + level2Ramp * 85;
    const shape = createAsteroidShape(r);

    obstacles.push({
      type: 'asteroid',
      x,
      y: -r - 24,
      r,
      vx: isLevel1 ? randRange(-14, 14) : randRange(-42, 42),
      vy: baseVy,
      angle: Math.random() * Math.PI * 2,
      spin: randRange(-1.8, 1.8),
      shape,
      pointsValue: 10,
    });
  }

  function getSpawnInterval() {
    if (state.level === 1) {
      const progress = Math.min(1, state.dodgedInLevel / LEVEL_1_GOAL);
      return 1.05 - progress * 0.28; // 1.05s down to 0.77s (gentle)
    }
    const ramp = state.endless
      ? Math.min(1, state.elapsed / 60)
      : Math.min(1, (LEVEL_2_DURATION - state.timeRemaining) / LEVEL_2_DURATION);
    // Level 2: dense obstacle fields!
    return 0.52 - ramp * 0.22; // 0.52s down to 0.30s
  }

  // Particle Effects
  function spawnThrusterParticle() {
    if (Math.random() > 0.75) return;
    particles.push({
      x: rocket.x + randRange(-5, 5),
      y: rocket.y + 26,
      vx: randRange(-24, 24) - rocket.vx * 0.08,
      vy: randRange(95, 175),
      life: 0.28 + Math.random() * 0.14,
      maxLife: 0.42,
      size: randRange(2.2, 4.5),
      color: Math.random() < 0.55 ? '#38bdf8' : '#fbbf24',
    });
  }

  function spawnMeteorSpark(m) {
    if (Math.random() > 0.65) return;
    particles.push({
      x: m.x + randRange(-m.r * 0.5, m.r * 0.5),
      y: m.y - m.r * 0.5,
      vx: -m.vx * 0.25 + randRange(-25, 25),
      vy: -m.vy * 0.22 + randRange(-20, 10),
      life: 0.25,
      maxLife: 0.25,
      size: randRange(1.8, 3.6),
      color: Math.random() < 0.5 ? '#fb923c' : '#fde047',
    });
  }

  function spawnExplosion(x, y) {
    for (let i = 0; i < 48; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = randRange(50, 320);
      const colors = ['#fb7185', '#fbbf24', '#38bdf8', '#f97316', '#ffffff'];
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: randRange(0.4, 0.9),
        maxLife: 0.9,
        size: randRange(2.5, 6.5),
        color: colors[i % colors.length],
      });
    }
  }

  function addFloatingText(x, y, text, color = '#67e8f9') {
    floatingTexts.push({
      x: clamp(x, 30, state.width - 30),
      y,
      text,
      color,
      life: 0.75,
      maxLife: 0.75,
    });
  }

  // Collision Detection
  function circleIntersectsRect(cx, cy, cr, rx, ry, rw, rh) {
    const closestX = clamp(cx, rx, rx + rw);
    const closestY = clamp(cy, ry, ry + rh);
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < cr * cr;
  }

  function checkRocketCollision(obs) {
    // Two tight hit circles representing rocket nose/cockpit and lower fuselage/wings
    const hitCircles = [
      { x: rocket.x, y: rocket.y - 11, r: 9.5 },
      { x: rocket.x, y: rocket.y + 9, r: 15 },
    ];

    if (obs.type === 'blocker') {
      const rx = obs.x - obs.width / 2;
      const ry = obs.y - obs.height / 2 + 3;
      const rw = obs.width;
      const rh = obs.height - 6;
      return hitCircles.some((c) => circleIntersectsRect(c.x, c.y, c.r, rx, ry, rw, rh));
    }

    const obsRadius = obs.r * 0.84;
    return hitCircles.some((c) => {
      const dx = c.x - obs.x;
      const dy = c.y - obs.y;
      const minDist = c.r + obsRadius;
      return dx * dx + dy * dy < minDist * minDist;
    });
  }

  // Update Loop
  function update(dt) {
    // Always animate background stars & particles smoothly
    const starSpeedMult = state.level === 2 ? 1.55 : 1;
    for (const s of stars) {
      s.y += s.speed * starSpeedMult * dt;
      if (s.y > state.height + 4) {
        s.y = -4;
        s.x = Math.random() * state.width;
      }
    }

    if (planet) {
      planet.y += planet.speed * dt;
      if (planet.y - planet.r > state.height + 40) {
        planet.y = -planet.r - 40;
        planet.x = randRange(50, state.width - 50);
      }
    }

    // Update particles even on gameover for explosion effect
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
      }
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 36 * dt;
      ft.life -= dt;
      if (ft.life <= 0) {
        floatingTexts.splice(i, 1);
      }
    }

    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
    }

    if (state.mode !== 'playing') return;

    state.elapsed += dt;

    // Rocket movement
    let moveDir = 0;
    if (input.left) moveDir -= 1;
    if (input.right) moveDir += 1;

    if (moveDir !== 0) {
      rocket.vx += moveDir * rocket.accel * dt;
    } else if (input.pointerActive && input.pointerTargetX !== null) {
      const diff = input.pointerTargetX - rocket.x;
      if (Math.abs(diff) > 6) {
        const desired = clamp(diff * 8, -rocket.maxSpeed, rocket.maxSpeed);
        rocket.vx += (desired - rocket.vx) * Math.min(1, dt * 16);
      } else {
        rocket.vx *= Math.max(0, 1 - rocket.friction * dt);
      }
    } else {
      rocket.vx *= Math.max(0, 1 - rocket.friction * dt);
    }

    rocket.vx = clamp(rocket.vx, -rocket.maxSpeed, rocket.maxSpeed);
    rocket.x += rocket.vx * dt;

    const minX = 26;
    const maxX = state.width - 26;
    if (rocket.x < minX) {
      rocket.x = minX;
      rocket.vx = 0;
    } else if (rocket.x > maxX) {
      rocket.x = maxX;
      rocket.vx = 0;
    }

    const targetTilt = (rocket.vx / rocket.maxSpeed) * 0.28;
    rocket.tilt += (targetTilt - rocket.tilt) * Math.min(1, dt * 14);

    spawnThrusterParticle();

    // Level 2 Countdown Timer
    if (state.level === 2 && !state.endless) {
      state.timeRemaining -= dt;
      const ceilSec = Math.ceil(state.timeRemaining);
      if (ceilSec <= 5 && ceilSec >= 1 && ceilSec !== state.lastTickSecond) {
        state.lastTickSecond = ceilSec;
        audio.playTick();
      }
      if (state.timeRemaining <= 0) {
        state.timeRemaining = 0;
        triggerLevelComplete();
        return;
      }
    }

    // Spawn Obstacles
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnObstacle();
      // In Level 2, occasionally spawn a twin obstacle in dense waves
      if (state.level === 2 && Math.random() < 0.28 && obstacles.length < 18) {
        spawnObstacle();
      }
      state.spawnTimer = getSpawnInterval();
    }

    // Update Obstacles & Check Collisions
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const obs = obstacles[i];
      obs.y += obs.vy * dt;

      if (obs.type === 'blocker') {
        obs.age += dt;
        const rawX = obs.baseX + Math.sin(obs.age * obs.freq + obs.phase) * obs.amp;
        const pad = obs.width / 2 + 12;
        obs.x = clamp(rawX, pad, Math.max(pad, state.width - pad));
      } else {
        obs.x += (obs.vx || 0) * dt;
        if (obs.x - obs.r < 6 || obs.x + obs.r > state.width - 6) {
          obs.vx = -(obs.vx || 0);
          obs.x = clamp(obs.x, obs.r + 6, state.width - obs.r - 6);
        }
        if (obs.spin) {
          obs.angle += obs.spin * dt;
        }
        if (obs.type === 'meteor') {
          spawnMeteorSpark(obs);
        }
      }

      if (checkRocketCollision(obs)) {
        triggerGameOver(obs.type);
        return;
      }

      // Check if obstacle safely passed bottom of screen
      const bottomEdge = obs.type === 'blocker' ? obs.y - obs.height / 2 : obs.y - obs.r;
      if (bottomEdge > state.height + 12) {
        obstacles.splice(i, 1);
        state.score += obs.pointsValue;
        state.dodgedTotal += 1;
        state.dodgedInLevel += 1;
        audio.playDodge();

        if (state.score > state.highScore) {
          state.highScore = state.score;
          state.newRecord = true;
          saveHighScore(state.highScore);
        }

        addFloatingText(obs.x, state.height - 28, `+${obs.pointsValue}`, '#34d399');

        if (state.level === 1 && state.dodgedInLevel >= LEVEL_1_GOAL) {
          triggerLevelComplete();
          return;
        }
      }
    }

    updateHUD();
  }

  // Rendering
  function drawBackground(nowSec) {
    // Deep cosmic gradient
    const grad = ctx.createLinearGradient(0, 0, 0, state.height);
    if (state.level === 2) {
      grad.addColorStop(0, '#09061a');
      grad.addColorStop(0.55, '#110a29');
      grad.addColorStop(1, '#040614');
    } else {
      grad.addColorStop(0, '#04081a');
      grad.addColorStop(0.55, '#08122d');
      grad.addColorStop(1, '#030612');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, state.width, state.height);

    // Nebula glows
    for (const neb of nebulae) {
      const rg = ctx.createRadialGradient(neb.x, neb.y, 10, neb.x, neb.y, neb.r);
      rg.addColorStop(0, neb.color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(neb.x, neb.y, neb.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant Ringed Planet
    if (planet) {
      ctx.save();
      ctx.translate(planet.x, planet.y);
      ctx.globalAlpha = 0.4;
      const pg = ctx.createRadialGradient(-10, -10, 4, 0, 0, planet.r);
      pg.addColorStop(0, '#a78bfa');
      pg.addColorStop(0.6, '#4338ca');
      pg.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(0, 0, planet.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(103, 232, 249, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, planet.r * 1.65, planet.r * 0.42, -0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Twinkling Parallax Stars
    for (const s of stars) {
      const twinkle = 0.65 + 0.35 * Math.sin(nowSec * 3 + s.twinkleOffset);
      ctx.globalAlpha = s.alpha * twinkle;
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawRocket(nowSec) {
    if (state.mode === 'gameover') return;

    ctx.save();
    ctx.translate(rocket.x, rocket.y);
    ctx.rotate(rocket.tilt);

    // Subtle energy aura
    const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, 44);
    aura.addColorStop(0, 'rgba(56, 189, 248, 0.2)');
    aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();

    // Animated Thruster Flame
    const flicker = 0.85 + Math.sin(nowSec * 42) * 0.18 + Math.random() * 0.12;
    const flameLen = 22 * flicker;

    ctx.beginPath();
    ctx.moveTo(-7, 20);
    ctx.quadraticCurveTo(0, 20 + flameLen * 1.25, 7, 20);
    ctx.closePath();
    ctx.fillStyle = '#f97316';
    ctx.shadowColor = '#fb923c';
    ctx.shadowBlur = 14;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-4.5, 20);
    ctx.quadraticCurveTo(0, 20 + flameLen * 0.85, 4.5, 20);
    ctx.closePath();
    ctx.fillStyle = '#fde047';
    ctx.fill();

    ctx.shadowBlur = 0;

    // Left & Right Swept Wings
    ctx.fillStyle = '#0284c7';
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 1.4;

    ctx.beginPath();
    ctx.moveTo(-10, 4);
    ctx.lineTo(-22, 20);
    ctx.lineTo(-10, 17);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(10, 4);
    ctx.lineTo(22, 20);
    ctx.lineTo(10, 17);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Thruster Nozzle
    ctx.fillStyle = '#334155';
    ctx.fillRect(-7, 17, 14, 5);

    // Main Rocket Hull
    const hullGrad = ctx.createLinearGradient(-12, -26, 12, 18);
    hullGrad.addColorStop(0, '#f8fafc');
    hullGrad.addColorStop(0.55, '#cbd5e1');
    hullGrad.addColorStop(1, '#64748b');

    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.quadraticCurveTo(13, -10, 11, 17);
    ctx.lineTo(-11, 17);
    ctx.quadraticCurveTo(-13, -10, 0, -28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Nose Cone Accent
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.quadraticCurveTo(5.5, -18, 6.5, -13);
    ctx.lineTo(-6.5, -13);
    ctx.quadraticCurveTo(-5.5, -18, 0, -28);
    ctx.closePath();
    ctx.fill();

    // Cockpit Window
    const canopyGrad = ctx.createRadialGradient(-2, -4, 1, 0, -2, 8);
    canopyGrad.addColorStop(0, '#e0f2fe');
    canopyGrad.addColorStop(0.6, '#38bdf8');
    canopyGrad.addColorStop(1, '#0369a1');
    ctx.fillStyle = canopyGrad;
    ctx.beginPath();
    ctx.ellipse(0, -2, 5.2, 7.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawAsteroid(obs) {
    ctx.save();
    ctx.translate(obs.x, obs.y);
    ctx.rotate(obs.angle);

    const grad = ctx.createRadialGradient(-obs.r * 0.3, -obs.r * 0.3, obs.r * 0.15, 0, 0, obs.r * 1.1);
    grad.addColorStop(0, '#94a3b8');
    grad.addColorStop(0.55, '#475569');
    grad.addColorStop(1, '#1e293b');

    ctx.fillStyle = grad;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.6)';
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    obs.shape.points.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Surface Craters
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    for (const c of obs.shape.craters) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawMeteor(obs) {
    ctx.save();
    ctx.translate(obs.x, obs.y);
    const angle = Math.atan2(obs.vy, obs.vx) - Math.PI / 2;
    ctx.rotate(angle);

    // Fiery Tail
    const tailGrad = ctx.createLinearGradient(0, 0, 0, -obs.r * 3.2);
    tailGrad.addColorStop(0, 'rgba(251, 146, 60, 0.9)');
    tailGrad.addColorStop(0.5, 'rgba(251, 191, 36, 0.45)');
    tailGrad.addColorStop(1, 'rgba(251, 113, 133, 0)');
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(-obs.r * 0.9, 0);
    ctx.lineTo(0, -obs.r * 3.3);
    ctx.lineTo(obs.r * 0.9, 0);
    ctx.closePath();
    ctx.fill();

    // Glowing Core
    ctx.shadowColor = '#fb923c';
    ctx.shadowBlur = 16;
    const coreGrad = ctx.createRadialGradient(-2, 2, 2, 0, 0, obs.r);
    coreGrad.addColorStop(0, '#fef08a');
    coreGrad.addColorStop(0.55, '#f97316');
    coreGrad.addColorStop(1, '#9a3412');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, obs.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawCrystal(obs, nowSec) {
    ctx.save();
    ctx.translate(obs.x, obs.y);
    ctx.rotate(obs.angle);

    const pulse = 1 + Math.sin(nowSec * 8) * 0.08;
    ctx.scale(pulse, pulse);

    ctx.shadowColor = '#c084fc';
    ctx.shadowBlur = 16;

    const grad = ctx.createLinearGradient(-obs.r, -obs.r, obs.r, obs.r);
    grad.addColorStop(0, '#f472b6');
    grad.addColorStop(0.5, '#a855f7');
    grad.addColorStop(1, '#4c1d95');

    ctx.fillStyle = grad;
    ctx.strokeStyle = '#f5d0fe';
    ctx.lineWidth = 1.6;

    ctx.beginPath();
    const spikes = 6;
    for (let i = 0; i < spikes * 2; i++) {
      const rad = i % 2 === 0 ? obs.r : obs.r * 0.52;
      const a = (i / (spikes * 2)) * Math.PI * 2;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function drawBlocker(obs, nowSec) {
    ctx.save();
    ctx.translate(obs.x, obs.y);
    const halfW = obs.width / 2;
    const halfH = obs.height / 2;
    const pulse = 0.78 + 0.22 * Math.sin(nowSec * 16);

    // Plasma Beam
    ctx.shadowColor = '#fb7185';
    ctx.shadowBlur = 18;
    const beamGrad = ctx.createLinearGradient(0, -halfH, 0, halfH);
    beamGrad.addColorStop(0, 'rgba(251, 113, 133, 0.25)');
    beamGrad.addColorStop(0.5, `rgba(251, 113, 133, ${pulse})`);
    beamGrad.addColorStop(1, 'rgba(251, 113, 133, 0.25)');

    ctx.fillStyle = beamGrad;
    ctx.fillRect(-halfW + 10, -halfH + 4, obs.width - 20, obs.height - 8);

    // Bright Inner Laser Core
    ctx.fillStyle = '#ffe4e6';
    ctx.fillRect(-halfW + 12, -2, obs.width - 24, 4);

    // Left & Right Emitter Pods
    ctx.shadowBlur = 10;
    for (const side of [-1, 1]) {
      const ex = side * (halfW - 9);
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.arc(ex, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawTrainingHint() {
    if (state.mode !== 'playing' || state.level !== 1 || state.elapsed > 5.5) return;
    const alpha = state.elapsed < 4 ? 0.9 : Math.max(0, 1 - (state.elapsed - 4) / 1.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '600 13px "Orbitron", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#67e8f9';
    ctx.fillText('STEER WITH  ← →  /  A D  OR TOUCH BUTTONS', state.width / 2, state.height - 115);
    ctx.restore();
  }

  function render(nowMs) {
    const nowSec = nowMs * 0.001;
    ctx.save();

    if (state.shakeTime > 0) {
      const mag = state.shakeIntensity * (state.shakeTime / 0.45);
      ctx.translate(randRange(-mag, mag), randRange(-mag, mag));
    }

    drawBackground(nowSec);

    // Obstacles
    for (const obs of obstacles) {
      if (obs.type === 'asteroid') drawAsteroid(obs);
      else if (obs.type === 'meteor') drawMeteor(obs);
      else if (obs.type === 'crystal') drawCrystal(obs, nowSec);
      else if (obs.type === 'blocker') drawBlocker(obs, nowSec);
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Rocket
    drawRocket(nowSec);

    // Floating Score Popups
    for (const ft of floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = '700 13px "Orbitron", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    drawTrainingHint();
    ctx.restore();
  }

  function gameLoop(nowMs) {
    const dt = Math.min(0.05, Math.max(0, (nowMs - lastFrameTime) / 1000));
    lastFrameTime = nowMs;

    update(dt);
    render(nowMs);
    requestAnimationFrame(gameLoop);
  }

  // Event Wiring
  function selectStartLevel(lvl) {
    audio.playButton();
    state.selectedStartLevel = lvl;
    selectLvl1.classList.toggle('selected', lvl === 1);
    selectLvl2.classList.toggle('selected', lvl === 2);
  }

  selectLvl1.addEventListener('click', () => selectStartLevel(1));
  selectLvl2.addEventListener('click', () => selectStartLevel(2));

  btnStartGame.addEventListener('click', () => {
    audio.playButton();
    startMission(state.selectedStartLevel);
  });

  btnPause.addEventListener('click', () => {
    audio.playButton();
    if (state.mode === 'playing') pauseGame();
    else if (state.mode === 'paused') resumeGame();
  });

  btnResumeGame.addEventListener('click', () => {
    audio.playButton();
    resumeGame();
  });

  function restartCurrentLevel() {
    audio.playButton();
    startMission(state.level, { keepScore: false, endless: state.endless });
  }

  btnRestart.addEventListener('click', restartCurrentLevel);
  btnPauseRestart.addEventListener('click', restartCurrentLevel);

  btnNextLevel.addEventListener('click', () => {
    audio.playButton();
    if (btnNextLevel.dataset.action === 'endless') {
      startMission(2, { keepScore: true, endless: true });
    } else {
      startMission(2, { keepScore: true, endless: false });
    }
  });

  btnReplayFromComplete.addEventListener('click', () => {
    audio.playButton();
    startMission(1, { keepScore: false, endless: false });
  });

  btnPlayAgain.addEventListener('click', () => {
    audio.playButton();
    startMission(state.level, { keepScore: false, endless: state.endless });
  });

  btnBackMenu.addEventListener('click', () => {
    audio.playButton();
    showMainMenu();
  });

  btnMute.addEventListener('click', () => {
    const isMuted = audio.toggleMute();
    muteIcon.textContent = isMuted ? '🔇' : '🔊';
  });

  // Keyboard Controls
  window.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      input.left = true;
      input.pointerActive = false;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      input.right = true;
      input.pointerActive = false;
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (state.mode === 'playing') pauseGame();
      else if (state.mode === 'paused') resumeGame();
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      input.left = false;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      input.right = false;
    }
  });

  // Touch / Pointer Button Controls
  function bindHoldButton(el, dirKey) {
    const activate = (e) => {
      e.preventDefault();
      audio.init();
      input[dirKey] = true;
      input.pointerActive = false;
      el.classList.add('pressed');
    };
    const deactivate = (e) => {
      if (e) e.preventDefault();
      input[dirKey] = false;
      el.classList.remove('pressed');
    };

    el.addEventListener('pointerdown', activate);
    el.addEventListener('pointerup', deactivate);
    el.addEventListener('pointercancel', deactivate);
    el.addEventListener('pointerleave', deactivate);
  }

  bindHoldButton(touchLeft, 'left');
  bindHoldButton(touchRight, 'right');

  // Direct Canvas Touch / Drag Steering
  function updateCanvasPointer(e) {
    const rect = canvas.getBoundingClientRect();
    input.pointerTargetX = e.clientX - rect.left;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (state.mode !== 'playing') return;
    audio.init();
    input.pointerActive = true;
    updateCanvasPointer(e);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!input.pointerActive || state.mode !== 'playing') return;
    updateCanvasPointer(e);
  });

  const endCanvasPointer = () => {
    input.pointerActive = false;
    input.pointerTargetX = null;
  };
  canvas.addEventListener('pointerup', endCanvasPointer);
  canvas.addEventListener('pointercancel', endCanvasPointer);

  // Initialize
  window.addEventListener('resize', resizeCanvas);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resizeCanvas).observe(canvasFrame);
  }

  resizeCanvas();
  updateHUD();
  requestAnimationFrame((ts) => {
    lastFrameTime = ts;
    requestAnimationFrame(gameLoop);
  });
})();
