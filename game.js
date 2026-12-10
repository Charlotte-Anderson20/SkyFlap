
import { GAME_CONFIG } from "./game-config.js";

import {
  getGapSize,
  getGameSpeed,
  getSpawnInterval,
  getLevelLabel,
  checkPipeCollision,
  checkBoundaryCollision,
  shouldPassPipe,
  getNextBestScore,
} from "./game-logic.js";

(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const stage = document.getElementById("stageWrap");
  const $ = (id) => document.getElementById(id);

  const ui = {
    start: $("startOverlay"),
    pause: $("pauseOverlay"),
    over: $("gameOverOverlay"),
    hud: $("hud"),
    score: $("score"),
    best: $("bestTop"),
    finalScore: $("finalScore"),
    finalBest: $("finalBest"),
    status: $("statusLabel"),
    level: $("levelChip"),
    pauseBtn: $("pauseBtn"),
    soundBtn: $("soundBtn"),
  };

  let W = 0;
  let H = 0;
  let dpr = 1;

  let state = "ready";
  let last = 0;
  let raf = 0;

  let score = 0;
  let best = Number(
    localStorage.getItem(GAME_CONFIG.storage.bestScoreKey) || 0
  );

  let soundOn = true;
  let audioCtx = null;

  let bird;
  let pipes = [];
  let particles = [];

  let elapsed = 0;
  let spawnTimer = 0;
  let worldTime = 0;
  let shake = 0;

  const PIPE_W = GAME_CONFIG.obstacles.width;

  ui.best.textContent = best;

  // AUDIO

  async function resumeAudio() {
    if (!soundOn) return;

    try {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

      if (!AudioContextClass) return;

      audioCtx = audioCtx || new AudioContextClass();

      if (audioCtx.state === "suspended") {
        await audioCtx.resume();
      }
    } catch (error) {
      console.warn("Audio context could not start:", error);
    }
  }

  async function tone(freq, duration, type = "sine") {
    if (!soundOn) return;

    try {
      await resumeAudio();

      if (!audioCtx || audioCtx.state !== "running") return;

      const oscillator = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      const now = audioCtx.currentTime;

      oscillator.type = type;
      oscillator.frequency.value = freq;

      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        now + duration
      );

      oscillator.connect(gain);
      gain.connect(audioCtx.destination);

      oscillator.start(now);
      oscillator.stop(now + duration);
    } catch (error) {
      console.warn("Audio playback failed:", error);
    }
  }

  // CANVAS

  function resize() {
    const rect = stage.getBoundingClientRect();

    dpr = Math.min(window.devicePixelRatio || 1, 2);

    W = rect.width;
    H = rect.height;

    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (bird && (state === "ready" || state === "over")) {
      bird.x = W * GAME_CONFIG.player.startX;
      bird.y = H * GAME_CONFIG.player.startY;
    }

    if (state !== "playing") draw();
  }

  window.addEventListener("resize", resize);

  // GAME RESET

  function reset() {
    score = 0;
    elapsed = 0;
    spawnTimer = 0;
    worldTime = 0;
    shake = 0;

    pipes = [];
    particles = [];

    bird = {
      x: W * GAME_CONFIG.player.startX,
      y: H * GAME_CONFIG.player.startY,
      vy: 0,
      r: GAME_CONFIG.player.radius,
      rot: 0,
    };

    ui.score.textContent = "0";
    ui.hud.hidden = false;
    ui.level.textContent = "LEVEL 01";
    ui.best.textContent = best;
  }

  // GAME FLOW

  function start() {
    reset();

    state = "playing";

    ui.start.hidden = true;
    ui.pause.hidden = true;
    ui.over.hidden = true;

    ui.status.textContent = "IN FLIGHT";
    ui.pauseBtn.textContent = "Ⅱ";

    flap();

    last = performance.now();

    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function flap() {
    if (state !== "playing") return;

    bird.vy = GAME_CONFIG.physics.flapVelocity;

    emit(
      bird.x - 10,
      bird.y + 5,
      5,
      "#fff0c4"
    );

    tone(520, 0.045);
  }

  function pause() {
    if (state === "playing") {
      state = "paused";

      cancelAnimationFrame(raf);

      ui.pause.hidden = false;
      ui.status.textContent = "PAUSED";
      ui.pauseBtn.textContent = "▶";

      return;
    }

    if (state === "paused") {
      state = "playing";

      ui.pause.hidden = true;
      ui.status.textContent = "IN FLIGHT";
      ui.pauseBtn.textContent = "Ⅱ";

      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  }

  function gameOver() {
    if (state !== "playing") return;

    state = "over";

    cancelAnimationFrame(raf);

    shake = 9;

    ui.status.textContent = "FLIGHT COMPLETE";
    ui.hud.hidden = true;

    ui.finalScore.textContent = score;

    best = getNextBestScore(score, best);

    localStorage.setItem(
      GAME_CONFIG.storage.bestScoreKey,
      String(best)
    );

    ui.best.textContent = best;
    ui.finalBest.textContent = best;

    ui.over.hidden = false;

    tone(150, 0.18, "sawtooth");
  }

  // OBSTACLES

  function spawnPipe() {
    const gap = getGapSize(score);
    const margin = GAME_CONFIG.obstacles.spawnMargin;

    const min = margin + gap / 2;
    const max = H - margin - gap / 2;

    let center;

    if (max <= min) {
      center = H / 2;
    } else {
      center = min + Math.random() * (max - min);
    }

    if (pipes.length > 0 && max > min) {
      const previous = pipes[pipes.length - 1];

      const maxShift = Math.min(
        GAME_CONFIG.obstacles.maxGapShift,
        gap * 0.55
      );

      center = Math.max(
        previous.gapY - maxShift,
        Math.min(previous.gapY + maxShift, center)
      );

      center = Math.max(min, Math.min(max, center));
    }

    pipes.push({
      x: W + 24,
      gapY: center,
      gap,
      passed: false,
      seed: Math.random() * 10,
    });
  }

  // GAME LOOP

  function loop(now) {
    if (state !== "playing") return;

    const dt = Math.min(
      (now - last) / 1000,
      GAME_CONFIG.physics.maxDeltaTime
    );

    last = now;

    update(dt);
    draw();

    if (state === "playing") {
      raf = requestAnimationFrame(loop);
    }
  }

  function update(dt) {
    elapsed += dt;
    worldTime += dt;
    spawnTimer += dt;

    const interval = getSpawnInterval(score);

    if (spawnTimer >= interval) {
      spawnTimer -= interval;
      spawnPipe();
    }

    const speed = getGameSpeed(score);

    // Bird physics
    bird.vy += GAME_CONFIG.physics.gravity * dt;
    bird.y += bird.vy * dt;

    bird.rot = Math.max(
      -0.48,
      Math.min(
        1.15,
        bird.vy / GAME_CONFIG.physics.rotationDivisor
      )
    );

    // Pipe movement and scoring
    for (const pipe of pipes) {
      pipe.x -= speed * dt;

      if (shouldPassPipe(bird, pipe)) {
        pipe.passed = true;

        score++;

        ui.score.textContent = score;
        ui.level.textContent = getLevelLabel(score);

        tone(760, 0.055);

        emit(
          bird.x,
          bird.y,
          7,
          "#fff1bd"
        );
      }
    }

    pipes = pipes.filter(
      (pipe) => pipe.x > -PIPE_W - 10
    );

    // Particle movement
    particles.forEach((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;

      particle.vy += GAME_CONFIG.particles.gravity * dt;
      particle.life -= dt;
    });

    particles = particles.filter(
      (particle) => particle.life > 0
    );

    // Collision detection
    const hitBoundary = checkBoundaryCollision(bird, H);

    const hitPipe = pipes.some((pipe) =>
      checkPipeCollision(bird, pipe)
    );

    if (hitBoundary || hitPipe) {
      gameOver();
    }
  }

  // DRAWING HELPERS

  function roundedRect(x, y, width, height, radius) {
    if (width <= 0 || height <= 0) return;

    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  }

  function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);

    gradient.addColorStop(0, "#dceaff");
    gradient.addColorStop(0.62, "#eaf4ff");
    gradient.addColorStop(1, "#f5f8ff");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    // Soft sun
    const sun = ctx.createRadialGradient(
      W * 0.78,
      H * 0.18,
      4,
      W * 0.78,
      H * 0.18,
      100
    );

    sun.addColorStop(0, "rgba(255,255,255,.9)");
    sun.addColorStop(1, "rgba(255,255,255,0)");

    ctx.fillStyle = sun;

    ctx.fillRect(
      W * 0.78 - 100,
      H * 0.18 - 100,
      200,
      200
    );

    // Clouds
    for (let i = 0; i < 6; i++) {
      const x =
        (
          (
            (i * 177 - worldTime * 12) % (W + 160) +
            W + 160
          ) % (W + 160)
        ) - 80;

      const y = H * (0.15 + (i % 3) * 0.19);

      drawCloud(
        x,
        y,
        0.65 + (i % 2) * 0.25,
        0.24
      );
    }

    // Background hills
    ctx.fillStyle = "rgba(166,198,239,.23)";
    ctx.beginPath();

    ctx.moveTo(0, H * 0.82);

    for (let x = 0; x <= W; x += 35) {
      ctx.lineTo(
        x,
        H * 0.78 +
          Math.sin(x * 0.012 + worldTime * 0.25) * 12
      );
    }

    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.fill();
  }

  function drawCloud(x, y, scale, alpha) {
    ctx.save();

    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#fff";

    ctx.beginPath();

    ctx.arc(x, y, 18 * scale, 0, Math.PI * 2);
    ctx.arc(x + 20 * scale, y - 8 * scale, 23 * scale, 0, Math.PI * 2);
    ctx.arc(x + 43 * scale, y, 17 * scale, 0, Math.PI * 2);
    ctx.arc(x + 22 * scale, y + 6 * scale, 18 * scale, 0, Math.PI * 2);

    ctx.fill();
    ctx.restore();
  }

  function drawPipe(pipe) {
    const top = pipe.gapY - pipe.gap / 2;
    const bottom = pipe.gapY + pipe.gap / 2;

    const gradient = ctx.createLinearGradient(
      pipe.x,
      0,
      pipe.x + PIPE_W,
      0
    );

    gradient.addColorStop(0, "#65cdb3");
    gradient.addColorStop(0.45, "#8ce0c8");
    gradient.addColorStop(1, "#54b99f");

    ctx.fillStyle = gradient;

    roundedRect(pipe.x, -8, PIPE_W, top + 8, 12);
    roundedRect(pipe.x, bottom, PIPE_W, H - bottom + 8, 12);

    ctx.fillStyle = "rgba(255,255,255,.34)";

    roundedRect(
      pipe.x + 10,
      Math.max(0, top - 8),
      7,
      Math.max(0, top - 20),
      4
    );

    roundedRect(
      pipe.x + 10,
      bottom + 13,
      7,
      Math.max(0, H - bottom - 25),
      4
    );

    ctx.fillStyle = "#4eae98";

    roundedRect(
      pipe.x - 5,
      top - 15,
      PIPE_W + 10,
      17,
      7
    );

    roundedRect(
      pipe.x - 5,
      bottom - 2,
      PIPE_W + 10,
      17,
      7
    );

    ctx.fillStyle = "rgba(255,255,255,.35)";

    roundedRect(pipe.x + 4, top - 12, 8, 9, 4);
    roundedRect(pipe.x + 4, bottom + 1, 8, 9, 4);
  }

  function drawBird() {
    if (!bird) return;

    ctx.save();

    ctx.translate(bird.x, bird.y);
    ctx.rotate(bird.rot);

    ctx.shadowColor = "rgba(210,143,53,.28)";
    ctx.shadowBlur = 13;

    ctx.fillStyle = "#ffbf63";

    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;

    ctx.fillStyle = "#ffe19a";

    ctx.beginPath();
    ctx.ellipse(-4, 4, 8, 5, -0.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f29d4d";

    ctx.beginPath();
    ctx.moveTo(12, -1);
    ctx.lineTo(21, 2);
    ctx.lineTo(12, 5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#fff";

    ctx.beginPath();
    ctx.arc(6, -5, 4.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#35435c";

    ctx.beginPath();
    ctx.arc(7, -5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // PARTICLES

  function emit(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 100,
        vy: (Math.random() - 0.5) * 100,
        life: 0.35 + Math.random() * 0.2,
        size: 2 + Math.random() * 3,
        color,
      });
    }
  }

  // RENDER

  function draw() {
    if (!W || !H) return;

    ctx.save();

    if (shake > 0) {
      ctx.translate(
        (Math.random() - 0.5) * shake,
        (Math.random() - 0.5) * shake
      );

      shake *= 0.86;
    }

    drawBackground();

    pipes.forEach(drawPipe);

    particles.forEach((particle) => {
      ctx.globalAlpha = Math.max(
        0,
        particle.life / GAME_CONFIG.particles.lifetime
      );

      ctx.fillStyle = particle.color;

      ctx.beginPath();

      ctx.arc(
        particle.x,
        particle.y,
        particle.size *
          Math.max(
            0.2,
            particle.life / GAME_CONFIG.particles.lifetime
          ),
        0,
        Math.PI * 2
      );

      ctx.fill();
    });

    ctx.globalAlpha = 1;

    if (bird) drawBird();

    ctx.restore();
  }

  // INPUT

  function action() {
    if (state === "ready" || state === "over") {
      start();
      return;
    }

    if (state === "playing") {
      flap();
    }
  }

  $("startBtn").addEventListener("click", start);
  $("restartBtn").addEventListener("click", start);

  $("resumeBtn").addEventListener("click", pause);

  ui.pauseBtn.addEventListener("click", () => {
    if (state === "playing" || state === "paused") {
      pause();
    }
  });

  ui.soundBtn.addEventListener("click", () => {
    soundOn = !soundOn;

    ui.soundBtn.textContent = soundOn ? "♪" : "♫̸";

    ui.soundBtn.style.color = soundOn
      ? ""
      : "#c1a1a1";

    if (soundOn) resumeAudio();
  });

  canvas.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    action();
  });

  window.addEventListener("keydown", (event) => {
    if (event.code === "Space") {
      event.preventDefault();

      if (state === "paused") return;

      action();
    }

    if (
      event.code === "Escape" &&
      (state === "playing" || state === "paused")
    ) {
      pause();
    }
  });

  // INITIALIZE

  resize();
  reset();
  draw();
})();
