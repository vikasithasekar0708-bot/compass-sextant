(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;

  const ui = {
    level: document.getElementById("levelDisplay"),
    score: document.getElementById("scoreDisplay"),
    high: document.getElementById("highDisplay"),
    time: document.getElementById("timeDisplay"),
    pause: document.getElementById("pauseBtn"),
    restart: document.getElementById("restartBtn"),
    sound: document.getElementById("soundBtn"),
    overlay: document.getElementById("overlay"),
    overlayEyebrow: document.getElementById("overlayEyebrow"),
    overlayTitle: document.getElementById("overlayTitle"),
    overlayText: document.getElementById("overlayText"),
    overlayStats: document.getElementById("overlayStats"),
    action: document.getElementById("actionBtn"),
    left: document.getElementById("leftBtn"),
    right: document.getElementById("rightBtn")
  };

  const levels = {
    1: { duration: 35, speed: 2.2, spawn: 950, label: "Training Mode", blockerChance: 0 },
    2: { duration: 45, speed: 3.8, spawn: 560, label: "Hard Mode", blockerChance: 0.32 }
  };

  let level = 1;
  let score = 0;
  let highScore = Number(localStorage.getItem("rocketDodgerHighScore") || 0);
  let state = "menu";
  let paused = false;
  let soundEnabled = true;
  let remaining = levels[level].duration;
  let elapsed = 0;
  let lastTime = 0;
  let spawnTimer = 0;
  let obstacles = [];
  let particles = [];
  let keys = { left: false, right: false };
  let audioCtx = null;

  const rocket = { x: W / 2, y: H - 86, width: 55, height: 82, speed: 430, tilt: 0 };
  const stars = Array.from({ length: 150 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: Math.random() * 1.8 + .25,
    speed: Math.random() * 20 + 8,
    alpha: Math.random() * .7 + .3
  }));

  ui.high.textContent = formatScore(highScore);

  function formatScore(value) {
    return String(value).padStart(3, "0");
  }

  function initAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
  }

  function tone(frequency, duration, type = "sine", volume = .08) {
    if (!soundEnabled) return;
    initAudio();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, audioCtx.currentTime);
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audioCtx.currentTime + duration);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  }

  let musicTimer = null;
  function startMusic() {
    stopMusic();
    if (!soundEnabled) return;
    let note = 0;
    const notes = [110, 138.59, 164.81, 146.83, 110, 196, 164.81, 138.59];
    musicTimer = setInterval(() => {
      if (state === "playing" && !paused) tone(notes[note++ % notes.length], .32, "triangle", .018);
    }, 430);
  }

  function stopMusic() {
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = null;
  }

  function resetLevel(nextLevel) {
    level = nextLevel;
    score = 0;
    elapsed = 0;
    remaining = levels[level].duration;
    spawnTimer = 500;
    obstacles = [];
    particles = [];
    rocket.x = W / 2;
    rocket.tilt = 0;
    paused = false;
    ui.pause.textContent = "Ⅱ Pause";
    ui.level.textContent = level;
    ui.score.textContent = "000";
    ui.time.textContent = remaining;
  }

  function beginGame(nextLevel = level) {
    initAudio();
    resetLevel(nextLevel);
    state = "playing";
    ui.overlay.classList.remove("visible");
    startMusic();
    lastTime = performance.now();
  }

  function showOverlay(eyebrow, title, text, buttonText, stats = "") {
    ui.overlayEyebrow.textContent = eyebrow;
    ui.overlayTitle.textContent = title;
    ui.overlayText.textContent = text;
    ui.overlayStats.textContent = stats;
    ui.action.textContent = buttonText;
    ui.overlay.classList.add("visible");
  }

  function completeLevel() {
    state = "complete";
    stopMusic();
    tone(523.25, .18, "triangle", .12);
    setTimeout(() => tone(659.25, .18, "triangle", .12), 180);
    setTimeout(() => tone(783.99, .35, "sine", .12), 360);

    if (level === 1) {
      showOverlay("LEVEL 1 COMPLETE", "TRAINING CLEARED", "Excellent flight! Moving blockers now enter the asteroid field.", "START LEVEL 2", `Score: ${formatScore(score)}  •  High Score: ${formatScore(highScore)}`);
      ui.action.onclick = () => beginGame(2);
    } else {
      showOverlay("MISSION COMPLETE", "SPACE HERO!", "You cleared both levels and survived the cosmic gauntlet.", "PLAY AGAIN", `Final Score: ${formatScore(score)}  •  High Score: ${formatScore(highScore)}`);
      ui.action.onclick = () => beginGame(1);
    }
  }

  function gameOver() {
    state = "gameover";
    stopMusic();
    tone(180, .5, "sawtooth", .13);
    if (score > highScore) {
      highScore = score;
      localStorage.setItem("rocketDodgerHighScore", String(highScore));
      ui.high.textContent = formatScore(highScore);
    }
    showOverlay(`LEVEL ${level} • GAME OVER`, "MISSION FAILED", "Your rocket was caught in the obstacle field. Try a sharper flight path!", "RESTART", `Score: ${formatScore(score)}  •  High Score: ${formatScore(highScore)}`);
    ui.action.onclick = () => beginGame(level);
  }

  function togglePause() {
    if (state !== "playing") return;
    paused = !paused;
    ui.pause.textContent = paused ? "▶ Resume" : "Ⅱ Pause";
    if (paused) {
      showOverlay("GAME PAUSED", "HOLDING POSITION", "Take a breath, commander. Resume when ready.", "RESUME");
      ui.action.onclick = togglePause;
    } else {
      ui.overlay.classList.remove("visible");
      lastTime = performance.now();
    }
  }

  function spawnObstacle() {
    const cfg = levels[level];
    const roll = Math.random();
    let type = roll < .58 ? "asteroid" : roll < .86 ? "meteor" : "blocker";
    if (level === 1 && roll > .58) type = roll < .8 ? "asteroid" : "meteor";

    let radius = type === "meteor" ? 24 + Math.random() * 14 : 30 + Math.random() * 24;
    let width = type === "blocker" ? 92 + Math.random() * 65 : radius * 2;
    let x;

    if (type === "blocker") {
      x = 30 + Math.random() * (W - width - 60);
      radius = 0;
    } else {
      x = radius + 12 + Math.random() * (W - radius * 2 - 24);
    }

    obstacles.push({
      type,
      x,
      y: -90,
      width,
      radius,
      height: type === "blocker" ? 18 : radius * 2,
      speed: cfg.speed * (1 + Math.random() * .42) * (level === 2 ? 1.08 : 1),
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - .5) * 2.2,
      vx: type === "blocker" || (level === 2 && Math.random() < cfg.blockerChance) ? (Math.random() - .5) * 120 : 0,
      craters: Array.from({ length: 5 }, () => ({
        x: (Math.random() - .5) * .7,
        y: (Math.random() - .5) * .7,
        r: Math.random() * .14 + .05
      })),
      counted: false
    });
  }

  function update(dt) {
    if (state !== "playing" || paused) return;

    elapsed += dt;
    remaining = Math.max(0, Math.ceil(levels[level].duration - elapsed));
    ui.time.textContent = remaining;

    const move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    rocket.x += move * rocket.speed * dt;
    rocket.x = Math.max(38, Math.min(W - 38, rocket.x));
    rocket.tilt += ((move * .18) - rocket.tilt) * Math.min(1, dt * 8);

    stars.forEach(star => {
      star.y += star.speed * dt * (1 + level * .12);
      if (star.y > H) { star.y = -5; star.x = Math.random() * W; }
    });

    spawnTimer -= dt * 1000;
    if (spawnTimer <= 0) {
      spawnObstacle();
      const difficulty = level === 1 ? .32 : .5;
      spawnTimer = levels[level].spawn * (1 - difficulty * elapsed / levels[level].duration) * (.72 + Math.random() * .55);
    }

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.y += o.speed * 60 * dt;
      o.angle += o.spin * dt;
      o.x += o.vx * dt;

      if (o.type === "blocker") {
        if (o.x < 8 || o.x + o.width > W - 8) o.vx *= -1;
      }

      if (!o.counted && o.y - (o.radius || o.height) > H) {
        o.counted = true;
        score++;
        ui.score.textContent = formatScore(score);
        tone(680, .07, "sine", .035);
        obstacles.splice(i, 1);
        continue;
      }

      if (collidesRocket(o)) {
        explodeRocket();
        gameOver();
        return;
      }
    }

    particles.forEach(p => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 180 * dt;
      p.life -= dt;
    });
    particles = particles.filter(p => p.life > 0);

    if (remaining <= 0) completeLevel();
  }

  function collidesRocket(o) {
    const rx = rocket.x - 20;
    const ry = rocket.y - 34;
    const rw = 40;
    const rh = 68;

    if (o.type === "blocker") {
      return rx < o.x + o.width && rx + rw > o.x && ry < o.y + o.height && ry + rh > o.y;
    }

    const cx = o.x;
    const cy = o.y;
    const nearestX = Math.max(rx, Math.min(cx, rx + rw));
    const nearestY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - nearestX;
    const dy = cy - nearestY;
    return dx * dx + dy * dy < (o.radius * .82) * (o.radius * .82);
  }

  function explodeRocket() {
    for (let i = 0; i < 46; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 230;
      particles.push({
        x: rocket.x,
        y: rocket.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: .5 + Math.random() * .8,
        size: 2 + Math.random() * 5,
        color: Math.random() < .5 ? "#66eaff" : "#ff9d55"
      });
    }
  }

  function draw() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, "#07122f");
    gradient.addColorStop(.55, "#10183e");
    gradient.addColorStop(1, "#090d27");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    drawNebula();
    drawStars();
    drawPlanet();

    obstacles.forEach(drawObstacle);
    drawRocket();
    drawParticles();

    if (state === "playing" && !paused) drawTimerArc();
  }

  function drawNebula() {
    ctx.save();
    ctx.globalAlpha = .14;
    const g1 = ctx.createRadialGradient(170, 230, 10, 170, 230, 270);
    g1.addColorStop(0, "#7148d8"); g1.addColorStop(1, "transparent");
    ctx.fillStyle = g1; ctx.fillRect(0, 0, 500, 500);
    const g2 = ctx.createRadialGradient(820, 480, 10, 820, 480, 220);
    g2.addColorStop(0, "#168eb2"); g2.addColorStop(1, "transparent");
    ctx.fillStyle = g2; ctx.fillRect(600, 260, 360, 340);
    ctx.restore();
  }

  function drawStars() {
    ctx.save();
    stars.forEach(s => {
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = s.r > 1.5 ? "#bcecff" : "#fff";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }

  function drawPlanet() {
    ctx.save();
    ctx.globalAlpha = .26;
    const g = ctx.createRadialGradient(820, 80, 10, 820, 80, 82);
    g.addColorStop(0, "#83d6ff"); g.addColorStop(.72, "#40579a"); g.addColorStop(1, "transparent");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(820, 80, 82, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#9d92d4"; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.ellipse(820, 80, 115, 32, -.25, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  function drawRocket() {
    ctx.save();
    ctx.translate(rocket.x, rocket.y);
    ctx.rotate(rocket.tilt);

    ctx.shadowBlur = 20;
    ctx.shadowColor = "#55ccff";
    ctx.fillStyle = "#eff8ff";
    ctx.beginPath();
    ctx.moveTo(0, -43);
    ctx.bezierCurveTo(25, -27, 27, 20, 17, 34);
    ctx.lineTo(-17, 34);
    ctx.bezierCurveTo(-27, 20, -25, -27, 0, -43);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ec4e82";
    ctx.beginPath(); ctx.moveTo(-17, 18); ctx.lineTo(-29, 39); ctx.lineTo(-13, 33); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(17, 18); ctx.lineTo(29, 39); ctx.lineTo(13, 33); ctx.closePath(); ctx.fill();

    ctx.fillStyle = "#5bd7ff";
    ctx.beginPath(); ctx.arc(0, -10, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1b75a6";
    ctx.beginPath(); ctx.arc(-3, -13, 5, 0, Math.PI * 2); ctx.fill();

    const flame = 22 + Math.sin(performance.now() / 50) * 7;
    const flameGradient = ctx.createLinearGradient(0, 30, 0, 30 + flame);
    flameGradient.addColorStop(0, "#fff");
    flameGradient.addColorStop(.25, "#65efff");
    flameGradient.addColorStop(.7, "#8a66ff");
    flameGradient.addColorStop(1, "transparent");
    ctx.fillStyle = flameGradient;
    ctx.beginPath(); ctx.moveTo(-12, 31); ctx.quadraticCurveTo(0, 34 + flame, 12, 31); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawObstacle(o) {
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(o.angle);

    if (o.type === "blocker") {
      ctx.shadowBlur = 18; ctx.shadowColor = "#ff5fa3";
      const g = ctx.createLinearGradient(-o.width / 2, 0, o.width / 2, 0);
      g.addColorStop(0, "#b32a70"); g.addColorStop(.5, "#ff75ba"); g.addColorStop(1, "#7927a3");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.roundRect(-o.width / 2, -o.height / 2, o.width, o.height, 9); ctx.fill();
      ctx.strokeStyle = "#ffc1df"; ctx.lineWidth = 2;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#fff";
      for (let x = -o.width / 2 + 12; x < o.width / 2; x += 24) ctx.fillRect(x, -2, 8, 4);
      ctx.restore();
      return;
    }

    ctx.shadowBlur = 14;
    ctx.shadowColor = o.type === "meteor" ? "#ff9b43" : "#7e91b8";
    const points = 10;
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = i * Math.PI / points;
      const rr = o.radius * (i % 2 ? .82 : 1);
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();

    const g = ctx.createRadialGradient(-o.radius * .35, -o.radius * .35, 2, 0, 0, o.radius);
    if (o.type === "meteor") {
      g.addColorStop(0, "#ffe3a1"); g.addColorStop(.35, "#d66a38"); g.addColorStop(1, "#5a2631");
    } else {
      g.addColorStop(0, "#aeb5c8"); g.addColorStop(.55, "#69778e"); g.addColorStop(1, "#30384d");
    }
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = o.type === "meteor" ? "#ffb363" : "#8f9ab0"; ctx.lineWidth = 2; ctx.stroke();

    ctx.shadowBlur = 0;
    o.craters.forEach(c => {
      ctx.fillStyle = o.type === "meteor" ? "rgba(106,44,43,.7)" : "rgba(45,55,72,.72)";
      ctx.beginPath(); ctx.arc(c.x * o.radius, c.y * o.radius, c.r * o.radius, 0, Math.PI * 2); ctx.fill();
    });

    if (o.type === "meteor") {
      ctx.globalAlpha = .24;
      ctx.fillStyle = "#ff9b43";
      ctx.beginPath(); ctx.moveTo(-12, o.radius * .7); ctx.lineTo(-28, o.radius + 48); ctx.lineTo(22, o.radius * .7); ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles() {
    ctx.save();
    particles.forEach(p => {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }

  function drawTimerArc() {
    const ratio = remaining / levels[level].duration;
    ctx.save();
    ctx.strokeStyle = "rgba(102,234,255,.25)";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(W - 42, 42, 24, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = ratio > .25 ? "#66eaff" : "#ff6e92";
    ctx.beginPath(); ctx.arc(W - 42, 42, 24, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  function loop(timestamp) {
    const dt = Math.min(.033, (timestamp - lastTime) / 1000 || 0);
    lastTime = timestamp;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  window.addEventListener("keydown", e => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) e.preventDefault();
    if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") keys.left = true;
    if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") keys.right = true;
    if (e.key.toLowerCase() === "p" || e.key === "Escape") togglePause();
  });
  window.addEventListener("keyup", e => {
    if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") keys.left = false;
    if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") keys.right = false;
  });

  function bindHold(button, direction) {
    const on = e => { e.prevent.preventDefault(); keys[direction] = true; };
    const off = e => { e.prevent?.(); keys[direction] = false; };
    button.addEventListener("pointerdown", e => { e.preventDefault(); button.setPointerCapture(e.pointerId); keys[direction] = true; });
    button.addEventListener("pointerup", () => { keys[direction] = false; });
    button.addEventListener("pointercancel", () => { keys[direction] = false; });
  }
  bindHold(ui.left, "left");
  bindHold(ui.right, "right");

  let dragX = null;
  canvas.addEventListener("pointerdown", e => { dragX = e.clientX; });
  canvas.addEventListener("pointermove", e => {
    if (dragX === null) return;
    const rect = canvas.getBoundingCanvasRect;
  });
  canvas.addEventListener("pointerup", () => { dragX = null; });
  canvas.addEventListener("touchmove", e => {
    if (state !== "playing" || paused) return;
    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    rocket.x = (touch.clientX - rect.left) / rect.width * W;
  }, { passive: true });

  ui.pause.addEventListener("click", togglePause);
  ui.restart.addEventListener("click", () => beginGame(level));
  ui.sound.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    ui.sound.textContent = soundEnabled ? "🔊" : "🔇";
    if (soundEnabled) startMusic(); else stopMusic();
  });
  ui.action.onclick = () => beginGame(1);

  showOverlay("LEVEL 1", "ROCKET DODGER", "Survive the asteroid field and complete your training run.", "START TRAINING");
  draw();
  requestAnimationFrame(loop);
})();
