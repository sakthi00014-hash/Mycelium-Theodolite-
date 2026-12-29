(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // HUD elements
  const scoreEl = document.getElementById("score-value");
  const linksEl = document.getElementById("links-value");
  const sectorEl = document.getElementById("sector-value");
  const targetStatusEl = document.getElementById("target-status-value");
  const timerEl = document.getElementById("timer-value");
  const instructionEl = document.getElementById("hud-instruction");
  const angleEl = document.getElementById("angle-value");
  const rangeEl = document.getElementById("range-value");
  const integrityFill = document.getElementById("integrity-fill");

  // Overlays & buttons
  const startScreen = document.getElementById("start-screen");
  const pauseScreen = document.getElementById("pause-screen");
  const levelCompleteScreen = document.getElementById("level-complete-screen");
  const gameoverScreen = document.getElementById("gameover-screen");
  const lcTitleEl = document.getElementById("lc-title");
  const lcScoreEl = document.getElementById("lc-score");
  const lcLinksEl = document.getElementById("lc-links");
  const lcTimeEl = document.getElementById("lc-time");
  const finalScoreEl = document.getElementById("final-score");
  const finalLinksEl = document.getElementById("final-links");
  const finalSectorEl = document.getElementById("final-sector");

  const startBtn = document.getElementById("start-btn");
  const pauseBtn = document.getElementById("pause-btn");
  const resumeBtn = document.getElementById("resume-btn");
  const nextLevelBtn = document.getElementById("next-level-btn");
  const restartPauseBtn = document.getElementById("restart-pause-btn");
  const menuPauseBtn = document.getElementById("menu-pause-btn");
  const restartBtn = document.getElementById("restart-btn");
  const menuGameoverBtn = document.getElementById("menu-gameover-btn");

  const GAME_STATE = {
    MENU: "MENU",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    LEVEL_COMPLETE: "LEVEL_COMPLETE",
    GAME_OVER: "GAME_OVER",
  };

  class MyceliumTheodoliteGame {
    constructor() {
      this.state = GAME_STATE.MENU;
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.lastTime = 0;

      // Theodolite station
      this.station = {
        x: this.width / 2,
        y: this.height - 76,
        angle: -Math.PI / 2,
        radius: 24,
        cooldown: 0,
        cooldownMax: 0.22,
      };

      // Pointer & keyboard state
      this.pointer = { x: this.width / 2, y: this.height / 2 };
      this.keys = { left: false, right: false };

      // Game metrics
      this.score = 0;
      this.links = 0;
      this.sector = 1;
      this.integrity = 100;
      this.deadZoneHits = 0;
      this.elapsedTime = 0;
      this.feedbackText = "";
      this.feedbackColor = "#ff4d6d";
      this.feedbackTimer = 0;
      this.shakeTime = 0;
      this.audioCtx = null;
      for (const z of this.deadZones || []) {
        z.triggered = false;
      }
      this.deadZoneHits = 0;
      this.elapsedTime = 0;
      this.feedbackText = "";
      this.feedbackColor = "#ff4d6d";
      this.feedbackTimer = 0;
      this.shakeTime = 0;
      this.audioCtx = null;

      // Entities
      this.pulses = [];
      this.nodes = [];
      this.blights = [];
      this.hyphae = [];
      this.linkedAnchors = [];
      this.particles = [];

      // Environment props
      this.envRoots = [];
      this.envMushrooms = [];
      this.envChasms = [];
      this.bumpers = [];
      this.deadZones = [];

      // Spawners
      this.nodeTimer = 0;
      this.blightTimer = 0;

      this.resize();
      this.bindEvents();
      this.updateHUD();
      requestAnimationFrame((t) => this.loop(t));
    }

    resize() {
      const dpr = window.devicePixelRatio || 1;
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      canvas.width = Math.floor(this.width * dpr);
      canvas.height = Math.floor(this.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      this.station.x = this.width / 2;
      this.station.y = this.height - 76;
      this.initEnvironment();
    }

    initEnvironment() {
      // Generate hanging roots along the top
      this.envRoots = [];
      const rootCount = Math.max(6, Math.floor(this.width / 160));
      for (let i = 0; i < rootCount; i++) {
        const x = (i + 0.5) * (this.width / rootCount) + (Math.random() - 0.5) * 60;
        const len = 55 + Math.random() * 90;
        this.envRoots.push({
          x,
          len,
          curve: (Math.random() - 0.5) * 40,
          width: 2 + Math.random() * 3,
        });
      }

      // Generate dark chasms (1 chasm in Level 1 tutorial, 3 split chasms in Level 2+)
      if (this.sector === 1) {
        this.envChasms = [
          { x: this.width * 0.36, w: this.width * 0.28, depth: 95 },
        ];
      } else {
        this.envChasms = [
          { x: 0, w: this.width * 0.22, depth: 105 },
          { x: this.width * 0.38, w: this.width * 0.24, depth: 115 },
          { x: this.width * 0.78, w: this.width * 0.22, depth: 105 },
        ];
      }

      // Generate ambient glowing mushrooms along ledges
      this.envMushrooms = [];
      const mushCount = Math.max(8, Math.floor(this.width / 140));
      for (let i = 0; i < mushCount; i++) {
        const x = 30 + Math.random() * (this.width - 60);
        const y = this.height - (18 + Math.random() * 52);
        this.envMushrooms.push({
          x,
          y,
          scale: 0.7 + Math.random() * 0.8,
          hue: Math.random() < 0.5 ? "#00f5d4" : "#38ef7d",
        });
      }

      // Generate angled bumper walls for laser reflection
      const w = this.width;
      const h = this.height;
      if (this.sector === 1) {
        this.bumpers = [
          { x1: w * 0.14, y1: h * 0.42, x2: w * 0.28, y2: h * 0.28 },
          { x1: w * 0.72, y1: h * 0.28, x2: w * 0.86, y2: h * 0.42 },
          { x1: w * 0.38, y1: h * 0.2, x2: w * 0.62, y2: h * 0.2 },
        ];
      } else {
        this.bumpers = [
          { x1: w * 0.1, y1: h * 0.46, x2: w * 0.24, y2: h * 0.3 },
          { x1: w * 0.76, y1: h * 0.3, x2: w * 0.9, y2: h * 0.46 },
          { x1: w * 0.32, y1: h * 0.22, x2: w * 0.48, y2: h * 0.16 },
          { x1: w * 0.52, y1: h * 0.16, x2: w * 0.68, y2: h * 0.22 },
          { x1: w * 0.42, y1: h * 0.44, x2: w * 0.58, y2: h * 0.44 },
        ];
      }

      // Generate dormant spore dead-end zones (gentle in Level 1-2)
      if (this.sector <= 2) {
        this.deadZones = [
          { x: w * 0.5, y: h * 0.34, radius: 20, triggered: false },
        ];
      } else {
        this.deadZones = [
          { x: w * 0.22, y: h * 0.56, radius: 22, triggered: false },
          { x: w * 0.5, y: h * 0.34, radius: 24, triggered: false },
          { x: w * 0.78, y: h * 0.56, radius: 22, triggered: false },
        ];
      }
    }

    bindEvents() {
      window.addEventListener("resize", () => this.resize());

      canvas.addEventListener("mousemove", (e) => {
        const rect = canvas.getBoundingClientRect();
        this.pointer.x = e.clientX - rect.left;
        this.pointer.y = e.clientY - rect.top;
        if (this.state === GAME_STATE.PLAYING) {
          this.aimAtPointer();
        }
      });

      canvas.addEventListener("mousedown", (e) => {
        if (e.button === 0 && this.state === GAME_STATE.PLAYING) {
          this.aimAtPointer();
          this.firePulse();
        }
      });

      window.addEventListener("keydown", (e) => {
        if (e.code === "KeyA" || e.code === "ArrowLeft") this.keys.left = true;
        if (e.code === "KeyD" || e.code === "ArrowRight") this.keys.right = true;

        if (e.code === "Space" && this.state === GAME_STATE.PLAYING) {
          e.preventDefault();
          this.firePulse();
        }

        if (e.code === "KeyP" || e.code === "Escape") {
          if (this.state === GAME_STATE.PLAYING) this.pause();
          else if (this.state === GAME_STATE.PAUSED) this.resume();
        }

        if (e.code === "KeyR" && (this.state === GAME_STATE.PLAYING || this.state === GAME_STATE.PAUSED || this.state === GAME_STATE.GAME_OVER)) {
          this.start();
        }
      });

      window.addEventListener("keyup", (e) => {
        if (e.code === "KeyA" || e.code === "ArrowLeft") this.keys.left = false;
        if (e.code === "KeyD" || e.code === "ArrowRight") this.keys.right = false;
      });

      startBtn.addEventListener("click", () => this.start());
      pauseBtn.addEventListener("click", () => {
        if (this.state === GAME_STATE.PLAYING) this.pause();
        else if (this.state === GAME_STATE.PAUSED) this.resume();
      });
      resumeBtn.addEventListener("click", () => this.resume());
      nextLevelBtn.addEventListener("click", () => this.startLevel2());
      restartPauseBtn.addEventListener("click", () => this.start());
      menuPauseBtn.addEventListener("click", () => this.returnToMenu());
      restartBtn.addEventListener("click", () => this.start());
      menuGameoverBtn.addEventListener("click", () => this.returnToMenu());
    }

    playSound(type) {
      try {
        if (!this.audioCtx) {
          this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.audioCtx.state === "suspended") {
          this.audioCtx.resume();
        }
        const now = this.audioCtx.currentTime;
        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.connect(gain);
        gain.connect(this.audioCtx.destination);

        if (type === "pulse") {
          osc.type = "sine";
          osc.frequency.setValueAtTime(520, now);
          osc.frequency.exponentialRampToValueAtTime(240, now + 0.12);
          gain.gain.setValueAtTime(0.08, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
          osc.start(now);
          osc.stop(now + 0.12);
        } else if (type === "link") {
          osc.type = "triangle";
          osc.frequency.setValueAtTime(440, now);
          osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);
          gain.gain.setValueAtTime(0.12, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
          osc.start(now);
          osc.stop(now + 0.2);
        } else if (type === "hazard") {
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(160, now);
          osc.frequency.exponentialRampToValueAtTime(75, now + 0.22);
          gain.gain.setValueAtTime(0.12, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
          osc.start(now);
          osc.stop(now + 0.22);
        } else if (type === "levelComplete") {
          osc.type = "triangle";
          osc.frequency.setValueAtTime(523.25, now);
          osc.frequency.setValueAtTime(659.25, now + 0.1);
          osc.frequency.setValueAtTime(783.99, now + 0.2);
          gain.gain.setValueAtTime(0.14, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
          osc.start(now);
          osc.stop(now + 0.38);
        }
      } catch (_) {
        // Ignore audio errors if blocked by browser policy
      }
    }

    returnToMenu() {
      this.state = GAME_STATE.MENU;
      pauseScreen.classList.remove("active");
      levelCompleteScreen.classList.remove("active");
      gameoverScreen.classList.remove("active");
      startScreen.classList.add("active");
    }

    start() {
      this.score = 0;
      this.links = 0;
      this.sector = 1;
      this.integrity = 100;
      this.deadZoneHits = 0;
      this.elapsedTime = 0;
      this.feedbackText = "";
      this.feedbackColor = "#ff4d6d";
      this.feedbackTimer = 0;
      this.shakeTime = 0;
      this.audioCtx = null;
      for (const z of this.deadZones || []) {
        z.triggered = false;
      }
      this.pulses = [];
      this.nodes = [];
      this.blights = [];
      this.hyphae = [];
      this.linkedAnchors = [];
      this.particles = [];
      this.nodeTimer = 0.4;
      this.blightTimer = 2.0;
      this.station.angle = -Math.PI / 2;

      // Level 1 Tutorial: 1 chasm, 1 target, and angled bumper walls
      this.initEnvironment();
      this.nodes.push({
        x: this.width * 0.75,
        y: this.height * 0.34,
        radius: 20,
        isGolden: false,
        isReceiver: true,
        linked: false,
        pulsePhase: 0,
        life: 999,
      });

      this.state = GAME_STATE.PLAYING;
      startScreen.classList.remove("active");
      pauseScreen.classList.remove("active");
      levelCompleteScreen.classList.remove("active");
      gameoverScreen.classList.remove("active");
      this.updateHUD();
    }

    showLevelComplete() {
      this.state = GAME_STATE.LEVEL_COMPLETE;
      this.playSound("levelComplete");
      lcTitleEl.textContent = `Level ${this.sector} Complete!`;
      lcScoreEl.textContent = this.score;
      lcLinksEl.textContent = this.links;
      lcTimeEl.textContent = timerEl.textContent;
      levelCompleteScreen.classList.add("active");
    }

    startLevel2() {
      this.sector = 2;
      this.nodes = [];
      this.pulses = [];
      this.blights = [];
      this.deadZoneHits = 0;
      for (const z of this.deadZones || []) {
        z.triggered = false;
      }
      this.initEnvironment();
      this.nodes.push(
        {
          x: this.width * 0.2,
          y: this.height * 0.3,
          radius: 20,
          isGolden: false,
          isReceiver: true,
          linked: false,
          pulsePhase: 0,
          life: 999,
        },
        {
          x: this.width * 0.8,
          y: this.height * 0.3,
          radius: 20,
          isGolden: false,
          isReceiver: true,
          linked: false,
          pulsePhase: Math.PI,
          life: 999,
        }
      );
      levelCompleteScreen.classList.remove("active");
      this.state = GAME_STATE.PLAYING;
      this.lastTime = performance.now();
      this.updateHUD();
    }

    pause() {
      this.state = GAME_STATE.PAUSED;
      pauseScreen.classList.add("active");
    }

    resume() {
      this.state = GAME_STATE.PLAYING;
      pauseScreen.classList.remove("active");
      this.lastTime = performance.now();
    }

    gameOver() {
      this.state = GAME_STATE.GAME_OVER;
      finalScoreEl.textContent = this.score;
      finalLinksEl.textContent = this.links;
      finalSectorEl.textContent = this.sector;
      gameoverScreen.classList.add("active");
    }

    aimAtPointer() {
      const dx = this.pointer.x - this.station.x;
      const dy = this.pointer.y - this.station.y;
      let angle = Math.atan2(dy, dx);
      // Clamp to upper hemisphere (-170 deg to -10 deg)
      const minAngle = -Math.PI + 0.15;
      const maxAngle = -0.15;
      if (angle > 0) {
        angle = dx < 0 ? minAngle : maxAngle;
      } else {
        angle = Math.max(minAngle, Math.min(maxAngle, angle));
      }
      this.station.angle = angle;
    }

    firePulse() {
      if (this.station.cooldown > 0) return;
      this.station.cooldown = this.station.cooldownMax;

      const speed = 640;
      const muzzleDist = this.station.radius + 10;
      const x = this.station.x + Math.cos(this.station.angle) * muzzleDist;
      const y = this.station.y + Math.sin(this.station.angle) * muzzleDist;

      this.pulses.push({
        x,
        y,
        vx: Math.cos(this.station.angle) * speed,
        vy: Math.sin(this.station.angle) * speed,
        radius: 5,
        life: 2.2,
      });

      this.spawnParticles(x, y, "#00f5d4", 6, 90);
      this.playSound("pulse");
    }

    addHyphaeConnection(x, y, isGolden) {
      const color = isGolden ? "#ffb703" : "#38ef7d";

      // Connect from station to the newly linked fungal structure
      this.hyphae.push({
        x1: this.station.x,
        y1: this.station.y,
        x2: x,
        y2: y,
        alpha: 0.9,
        color,
      });

      // Also connect to the nearest previously linked fungal structure
      if (this.linkedAnchors.length > 0) {
        let nearest = this.linkedAnchors[0];
        let minDist = Math.hypot(x - nearest.x, y - nearest.y);
        for (let i = 1; i < this.linkedAnchors.length; i++) {
          const a = this.linkedAnchors[i];
          const d = Math.hypot(x - a.x, y - a.y);
          if (d < minDist) {
            minDist = d;
            nearest = a;
          }
        }
        this.hyphae.push({
          x1: nearest.x,
          y1: nearest.y,
          x2: x,
          y2: y,
          alpha: 0.85,
          color: "#00f5d4",
        });
      }

      this.linkedAnchors.push({ x, y });
      if (this.linkedAnchors.length > 24) {
        this.linkedAnchors.shift();
      }
    }

    spawnNode() {
      const margin = 70;
      const x = margin + Math.random() * Math.max(100, this.width - margin * 2);
      const y = 90 + Math.random() * Math.max(120, this.height - 260);
      const roll = Math.random();
      const isReceiver = roll < 0.35;
      const isGolden = !isReceiver && roll < 0.52;

      this.nodes.push({
        x,
        y,
        radius: isReceiver ? 20 : isGolden ? 15 : 18,
        isGolden,
        isReceiver,
        linked: false,
        pulsePhase: Math.random() * Math.PI * 2,
        life: isReceiver ? 20 : isGolden ? 9 : 16,
      });
    }

    spawnBlight() {
      const margin = 40;
      const x = margin + Math.random() * Math.max(100, this.width - margin * 2);
      const y = -20;
      const targetX = this.station.x + (Math.random() - 0.5) * 120;
      const targetY = this.station.y;
      const dx = targetX - x;
      const dy = targetY - y;
      const len = Math.hypot(dx, dy) || 1;
      const speed = 35 + this.sector * 6 + Math.random() * 15;

      this.blights.push({
        x,
        y,
        vx: (dx / len) * speed,
        vy: (dy / len) * speed,
        radius: 13,
        wobble: Math.random() * Math.PI * 2,
      });
    }

    spawnParticles(x, y, color, count, maxSpeed) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 20 + Math.random() * maxSpeed;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 1.5 + Math.random() * 2.5,
          color,
          alpha: 1,
          decay: 1.4 + Math.random() * 1.2,
        });
      }
    }

    update(dt) {
      this.elapsedTime += dt;

      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
      }

      // Fine-tune azimuth with keyboard
      const turnSpeed = 1.9;
      if (this.keys.left) this.station.angle -= turnSpeed * dt;
      if (this.keys.right) this.station.angle += turnSpeed * dt;
      this.station.angle = Math.max(-Math.PI + 0.15, Math.min(-0.15, this.station.angle));

      if (this.station.cooldown > 0) {
        this.station.cooldown = Math.max(0, this.station.cooldown - dt);
      }

      // Spawn timers (active after Level 1 tutorial target is linked)
      if (this.links >= 1) {
        this.nodeTimer -= dt;
        if (this.nodeTimer <= 0 && this.nodes.length < 7 + this.sector) {
          this.spawnNode();
          this.nodeTimer = Math.max(1.1, 2.6 - this.sector * 0.15);
        }

        if (this.sector >= 3) {
          this.blightTimer -= dt;
          if (this.blightTimer <= 0) {
            this.spawnBlight();
            this.blightTimer = Math.max(1.8, 3.6 - this.sector * 0.2);
          }
        }
      }

      // Update pulses
      for (let i = this.pulses.length - 1; i >= 0; i--) {
        const p = this.pulses[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;

        if (p.life <= 0 || p.x < -20 || p.x > this.width + 20 || p.y < -20) {
          this.pulses.splice(i, 1);
          continue;
        }

        // Check collision with fungal nodes
        let hit = false;
        for (let j = this.nodes.length - 1; j >= 0; j--) {
          const n = this.nodes[j];
          if (Math.hypot(p.x - n.x, p.y - n.y) <= p.radius + n.radius) {
            this.links += 1;
            this.score += n.isGolden ? 50 : 20;
            this.sector = 1 + Math.floor(this.links / 8);

            this.addHyphaeConnection(n.x, n.y, n.isGolden);
            this.spawnParticles(n.x, n.y, n.isGolden ? "#ffb703" : "#38ef7d", 16, 150);
            this.nodes.splice(j, 1);
            this.pulses.splice(i, 1);
            hit = true;
            break;
          }
        }
        if (hit) continue;

        // Check collision with blight spores
        for (let k = this.blights.length - 1; k >= 0; k--) {
          const b = this.blights[k];
          if (Math.hypot(p.x - b.x, p.y - b.y) <= p.radius + b.radius) {
            this.score += 15;
            this.spawnParticles(b.x, b.y, "#ff4d6d", 14, 140);
            this.blights.splice(k, 1);
            this.pulses.splice(i, 1);
            break;
          }
        }
      }

      // Update nodes & laser-target alignment
      const laserSegments = this.getLaserSegments();
      for (let i = this.nodes.length - 1; i >= 0; i--) {
        const n = this.nodes[i];
        n.pulsePhase += dt * 3;
        n.life -= dt;

        // Check if any direct or reflected laser segment aligns with this node
        let aligned = false;
        for (let s = 0; s < laserSegments.length; s++) {
          const seg = laserSegments[s];
          // Target receivers require at least one bumper reflection (s >= 1)
          if (n.isReceiver && s === 0) continue;
          if (this.pointToSegmentDistance(n.x, n.y, seg.x1, seg.y1, seg.x2, seg.y2) <= n.radius + 4) {
            aligned = true;
            break;
          }
        }

        n.aligned = aligned;
        if (aligned) {
          n.lockProgress = (n.lockProgress || 0) + dt * 3.0;
          if (n.lockProgress >= 1) {
            const prevSector = this.sector;
            this.links += 1;
            this.score += n.isReceiver ? 75 : n.isGolden ? 50 : 20;
            this.sector = 1 + Math.floor(this.links / 8);
            if (this.sector > prevSector) {
              this.initEnvironment();
              // Spawn dual receiver targets for Level 2+
              this.nodes.push(
                {
                  x: this.width * 0.2,
                  y: this.height * 0.3,
                  radius: 20,
                  isGolden: false,
                  isReceiver: true,
                  linked: false,
                  pulsePhase: 0,
                  life: 999,
                },
                {
                  x: this.width * 0.8,
                  y: this.height * 0.3,
                  radius: 20,
                  isGolden: false,
                  isReceiver: true,
                  linked: false,
                  pulsePhase: Math.PI,
                  life: 999,
                }
              );
            }
            if (this.links === 1 && prevSector === 1) {
              this.addHyphaeConnection(n.x, n.y, n.isGolden || n.isReceiver);
              this.spawnParticles(n.x, n.y, "#38ef7d", 20, 160);
              this.nodes.splice(i, 1);
              this.updateHUD();
              this.showLevelComplete();
              return;
            }
            this.addHyphaeConnection(n.x, n.y, n.isGolden || n.isReceiver);
            this.spawnParticles(n.x, n.y, n.isReceiver ? "#a855f7" : n.isGolden ? "#ffb703" : "#38ef7d", 16, 150);
            this.nodes.splice(i, 1);
            continue;
          }
        } else {
          n.lockProgress = Math.max(0, (n.lockProgress || 0) - dt * 1.5);
        }

        if (n.life <= 0) {
          this.nodes.splice(i, 1);
        }
      }

      // Check laser contact with dormant spore dead-end zones (cycling in Level 2+)
      if (this.feedbackTimer > 0) {
        this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
      }
      const cycleActive = this.sector === 1 || (this.elapsedTime % 4.0) < 1.4;
      for (const z of this.deadZones) {
        z.active = cycleActive;
        if (z.triggered || !z.active) continue;
        for (const seg of laserSegments) {
          if (this.pointToSegmentDistance(z.x, z.y, seg.x1, seg.y1, seg.x2, seg.y2) <= z.radius) {
            z.triggered = true;
            this.deadZoneHits += 1;
            this.shakeTime = 0.25;
            this.playSound("hazard");
            this.spawnParticles(z.x, z.y, "#ff4d6d", 18, 160);
            this.feedbackText = `DORMANT SPORE TRIGGERED (${this.deadZoneHits}/3)`;
            this.feedbackColor = "#ff4d6d";
            this.feedbackTimer = 2.0;

            if (this.deadZoneHits >= 3) {
              this.feedbackText = "DEAD-END OVERLOAD — ATTEMPT FAILED";
              this.updateHUD();
              this.gameOver();
              return;
            }
            break;
          }
        }
      }

      // Update blights
      for (let i = this.blights.length - 1; i >= 0; i--) {
        const b = this.blights[i];
        b.wobble += dt * 4;
        b.x += (b.vx + Math.sin(b.wobble) * 18) * dt;
        b.y += b.vy * dt;

        if (Math.hypot(b.x - this.station.x, b.y - this.station.y) <= b.radius + this.station.radius) {
          this.integrity = Math.max(0, this.integrity - 20);
          this.spawnParticles(this.station.x, this.station.y, "#ff4d6d", 20, 170);
          this.blights.splice(i, 1);
          if (this.integrity <= 0) {
            this.updateHUD();
            this.gameOver();
            return;
          }
        } else if (b.y > this.height + 30) {
          this.blights.splice(i, 1);
        }
      }

      // Gently settle hyphae to a persistent ambient glow
      for (let i = this.hyphae.length - 1; i >= 0; i--) {
        if (this.hyphae[i].alpha > 0.45) {
          this.hyphae[i].alpha = Math.max(0.45, this.hyphae[i].alpha - dt * 0.12);
        }
      }
      if (this.hyphae.length > 48) {
        this.hyphae.splice(0, this.hyphae.length - 48);
      }

      // Update particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.alpha -= pt.decay * dt;
        if (pt.alpha <= 0) {
          this.particles.splice(i, 1);
        }
      }

      this.updateHUD();
    }

    updateHUD() {
      scoreEl.textContent = this.score;
      linksEl.textContent = this.links;
      sectorEl.textContent = this.sector;

      const receiverCount = this.nodes.filter((n) => n.isReceiver).length;
      targetStatusEl.textContent = `${this.nodes.length} (${receiverCount} Refl)`;

      const mins = String(Math.floor(this.elapsedTime / 60)).padStart(2, "0");
      const secs = String(Math.floor(this.elapsedTime % 60)).padStart(2, "0");
      timerEl.textContent = `${mins}:${secs}`;

      if (this.sector === 1 && this.links === 0) {
        instructionEl.innerHTML =
          "<strong>TUTORIAL:</strong> Aim at an angled bumper wall so the <strong>reflected laser</strong> locks onto the <strong>Violet Receiver</strong>!";
      } else if (this.sector >= 2 && receiverCount >= 2) {
        instructionEl.innerHTML = `<strong>LEVEL ${this.sector}:</strong> Connect <strong>both Violet Receivers</strong> using laser rebounds! • Avoid <strong>✕ Dead Zones</strong> (${this.deadZoneHits}/3)`;
      } else {
        instructionEl.innerHTML = `Aim with <strong>Mouse</strong> or <strong>A / D</strong> • Bounce laser off bumpers to lock <strong>Violet Receivers</strong> • Avoid <strong>✕ Dead Zones</strong> (${this.deadZoneHits}/3)`;
      }

      // Convert angle to survey azimuth (0° straight up, -90° left, +90° right)
      const deg = ((this.station.angle + Math.PI / 2) * 180) / Math.PI;
      angleEl.textContent = `${deg >= 0 ? "+" : ""}${deg.toFixed(1)}°`;

      const rangeMeters = Math.round(
        Math.hypot(this.pointer.x - this.station.x, this.pointer.y - this.station.y) * 0.25
      );
      rangeEl.textContent = `${rangeMeters}m`;

      integrityFill.style.width = `${this.integrity}%`;
      if (this.integrity <= 35) {
        integrityFill.style.background = "linear-gradient(90deg, #ff4d6d, #ff758f)";
      } else {
        integrityFill.style.background = "linear-gradient(90deg, #38ef7d, #00f5d4)";
      }
    }

    drawEnvironment() {
      // Deep subterranean cavern background
      const bgGrad = ctx.createLinearGradient(0, 0, 0, this.height);
      bgGrad.addColorStop(0, "#04080b");
      bgGrad.addColorStop(0.65, "#071116");
      bgGrad.addColorStop(1, "#030709");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, this.width, this.height);

      // Hanging roots
      ctx.save();
      ctx.strokeStyle = "rgba(26, 48, 44, 0.75)";
      ctx.lineCap = "round";
      for (const r of this.envRoots) {
        ctx.lineWidth = r.width;
        ctx.beginPath();
        ctx.moveTo(r.x, 0);
        ctx.quadraticCurveTo(r.x + r.curve, r.len * 0.55, r.x + r.curve * 0.4, r.len);
        ctx.stroke();
      }
      ctx.restore();

      // Dark chasms
      for (const c of this.envChasms) {
        ctx.save();
        ctx.fillStyle = "#020405";
        ctx.beginPath();
        ctx.moveTo(c.x, this.height);
        ctx.lineTo(c.x, this.height - c.depth * 0.45);
        ctx.lineTo(c.x + c.w * 0.35, this.height - c.depth);
        ctx.lineTo(c.x + c.w * 0.7, this.height - c.depth * 0.6);
        ctx.lineTo(c.x + c.w, this.height - c.depth * 0.2);
        ctx.lineTo(c.x + c.w, this.height);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(0, 245, 212, 0.08)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }

      // Ambient glowing mushrooms
      for (const m of this.envMushrooms) {
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.scale(m.scale, m.scale);

        // Soft glow
        const glow = ctx.createRadialGradient(0, -10, 2, 0, -10, 26);
        glow.addColorStop(0, m.hue === "#00f5d4" ? "rgba(0, 245, 212, 0.24)" : "rgba(56, 239, 125, 0.24)");
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -10, 26, 0, Math.PI * 2);
        ctx.fill();

        // Stem
        ctx.fillStyle = "#162926";
        ctx.fillRect(-2, -10, 4, 12);

        // Cap
        ctx.fillStyle = m.hue;
        ctx.beginPath();
        ctx.arc(0, -10, 9, Math.PI, 0);
        ctx.fill();
        ctx.restore();
      }
    }

    pointToSegmentDistance(px, py, x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq === 0) return Math.hypot(px - x1, py - y1);
      const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
      return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    }

    getLaserSegments() {
      const segments = [];
      const beamLen = Math.max(this.width, this.height) * 1.4;
      let ox = this.station.x + Math.cos(this.station.angle) * (this.station.radius + 6);
      let oy = this.station.y + Math.sin(this.station.angle) * (this.station.radius + 6);
      let dx = Math.cos(this.station.angle);
      let dy = Math.sin(this.station.angle);

      for (let bounce = 0; bounce < 4; bounce++) {
        const { hitPoint, hitNormal } = this.castRayToBumpers(ox, oy, dx, dy, beamLen);
        const endX = hitPoint ? hitPoint.x : ox + dx * beamLen;
        const endY = hitPoint ? hitPoint.y : oy + dy * beamLen;
        segments.push({ x1: ox, y1: oy, x2: endX, y2: endY, hitPoint });
        if (!hitPoint) break;

        const dot = dx * hitNormal.x + dy * hitNormal.y;
        dx = dx - 2 * dot * hitNormal.x;
        dy = dy - 2 * dot * hitNormal.y;
        ox = hitPoint.x;
        oy = hitPoint.y;
      }
      return segments;
    }

    castRayToBumpers(ox, oy, dx, dy, maxDist) {
      let closestT = maxDist;
      let hitPoint = null;
      let hitNormal = null;

      for (const b of this.bumpers) {
        const sx = b.x2 - b.x1;
        const sy = b.y2 - b.y1;
        const denom = dx * sy - dy * sx;
        if (Math.abs(denom) < 1e-6) continue;

        const qpx = b.x1 - ox;
        const qpy = b.y1 - oy;
        const t = (qpx * sy - qpy * sx) / denom;
        const u = (qpx * dy - qpy * dx) / denom;

        if (t > 0.5 && t < closestT && u >= 0 && u <= 1) {
          closestT = t;
          hitPoint = { x: ox + dx * t, y: oy + dy * t };
          const len = Math.hypot(sx, sy) || 1;
          let nx = -sy / len;
          let ny = sx / len;
          if (dx * nx + dy * ny > 0) {
            nx = -nx;
            ny = -ny;
          }
          hitNormal = { x: nx, y: ny };
        }
      }

      return { hitPoint, hitNormal };
    }

    draw() {
      ctx.save();
      if (this.shakeTime > 0) {
        const mag = 6 * (this.shakeTime / 0.25);
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }
      ctx.clearRect(0, 0, this.width, this.height);
      this.drawEnvironment();

      // Subtle survey grid
      ctx.strokeStyle = "rgba(56, 239, 125, 0.05)";
      ctx.lineWidth = 1;
      const gridSize = 48;
      for (let x = 0; x < this.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, this.height);
        ctx.stroke();
      }
      for (let y = 0; y < this.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(this.width, y);
        ctx.stroke();
      }

      // Glowing hyphae network paths
      for (const h of this.hyphae) {
        ctx.save();
        ctx.globalAlpha = h.alpha;
        const midX = (h.x1 + h.x2) / 2 + Math.sin(h.y2) * 18;
        const midY = (h.y1 + h.y2) / 2;

        // Outer bioluminescent glow
        ctx.strokeStyle = h.color;
        ctx.lineWidth = 4.5;
        ctx.shadowColor = h.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(h.x1, h.y1);
        ctx.quadraticCurveTo(midX, midY, h.x2, h.y2);
        ctx.stroke();

        // Bright inner filament
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#d8fff6";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(h.x1, h.y1);
        ctx.quadraticCurveTo(midX, midY, h.x2, h.y2);
        ctx.stroke();
        ctx.restore();
      }

      // Dormant spore dead-end zones (cycling hazard in Level 2+)
      for (const z of this.deadZones) {
        const isActive = z.active !== false;
        ctx.save();
        ctx.globalAlpha = isActive ? 1 : 0.32;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius + 5, 0, Math.PI * 2);
        ctx.fillStyle = z.triggered ? "rgba(255, 77, 109, 0.35)" : "rgba(255, 107, 53, 0.16)";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(z.x, z.y, z.radius, 0, Math.PI * 2);
        ctx.fillStyle = z.triggered ? "#4a121e" : "#221318";
        ctx.strokeStyle = z.triggered ? "#ff4d6d" : "#ff6b35";
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = z.triggered ? "#ff4d6d" : "#ff9f68";
        ctx.font = "bold 11px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("✕", z.x, z.y);
        ctx.restore();
      }

      // Angled bumper walls
      for (const b of this.bumpers) {
        ctx.save();
        ctx.strokeStyle = "rgba(0, 245, 212, 0.35)";
        ctx.lineWidth = 8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        ctx.strokeStyle = "#80ffea";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
        ctx.restore();
      }

      // Glowing theodolite laser beam with bumper reflections
      if (this.state === GAME_STATE.PLAYING) {
        const beamLen = Math.max(this.width, this.height) * 1.4;
        let ox = this.station.x + Math.cos(this.station.angle) * (this.station.radius + 6);
        let oy = this.station.y + Math.sin(this.station.angle) * (this.station.radius + 6);
        let dx = Math.cos(this.station.angle);
        let dy = Math.sin(this.station.angle);

        ctx.save();
        for (let bounce = 0; bounce < 4; bounce++) {
          const { hitPoint, hitNormal } = this.castRayToBumpers(ox, oy, dx, dy, beamLen);
          const endX = hitPoint ? hitPoint.x : ox + dx * beamLen;
          const endY = hitPoint ? hitPoint.y : oy + dy * beamLen;

          // Outer laser glow
          ctx.strokeStyle = "rgba(0, 245, 212, 0.25)";
          ctx.lineWidth = 6;
          ctx.shadowColor = "#00f5d4";
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(endX, endY);
          ctx.stroke();

          // Crisp inner core
          ctx.shadowBlur = 6;
          ctx.strokeStyle = "rgba(180, 255, 245, 0.85)";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(endX, endY);
          ctx.stroke();

          if (!hitPoint) break;

          // Reflection spark
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(hitPoint.x, hitPoint.y, 4, 0, Math.PI * 2);
          ctx.fill();

          // Reflect direction: r = d - 2(d·n)n
          const dot = dx * hitNormal.x + dy * hitNormal.y;
          dx = dx - 2 * dot * hitNormal.x;
          dy = dy - 2 * dot * hitNormal.y;
          ox = hitPoint.x;
          oy = hitPoint.y;
        }
        ctx.restore();
      }

      // Fungal nodes & glowing target receivers
      for (const n of this.nodes) {
        const glow = 0.6 + Math.sin(n.pulsePhase) * 0.25;
        const color = n.isReceiver ? "#a855f7" : n.isGolden ? "#ffb703" : "#38ef7d";

        ctx.save();
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius + 6, 0, Math.PI * 2);
        ctx.fillStyle = n.isReceiver
          ? `rgba(168, 85, 247, ${0.22 * glow})`
          : n.isGolden
            ? `rgba(255, 183, 3, ${0.15 * glow})`
            : `rgba(56, 239, 125, ${0.15 * glow})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();

        if (n.isReceiver) {
          // Diamond receiver core
          ctx.fillStyle = "#f3e8ff";
          ctx.beginPath();
          ctx.moveTo(n.x, n.y - 8);
          ctx.lineTo(n.x + 8, n.y);
          ctx.lineTo(n.x, n.y + 8);
          ctx.lineTo(n.x - 8, n.y);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.radius * 0.45, 0, Math.PI * 2);
          ctx.fillStyle = "#071210";
          ctx.fill();
        }

        // Target-lock ring when aligned with direct or reflected laser
        if (n.lockProgress > 0) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * n.lockProgress);
          ctx.strokeStyle = "#00f5d4";
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
        ctx.restore();
      }

      // Blight spores
      for (const b of this.blights) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius + 4, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 77, 109, 0.2)";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fillStyle = "#ff4d6d";
        ctx.fill();
        ctx.restore();
      }

      // Spore pulses
      for (const p of this.pulses) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = "#00f5d4";
        ctx.shadowColor = "#00f5d4";
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.restore();
      }

      // Particles
      for (const pt of this.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.alpha);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Theodolite station
      ctx.save();
      ctx.translate(this.station.x, this.station.y);

      // Base ring
      ctx.beginPath();
      ctx.arc(0, 0, this.station.radius + 8, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(0, 245, 212, 0.25)";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Rotating optical scope
      ctx.rotate(this.station.angle);
      ctx.fillStyle = "#162930";
      ctx.strokeStyle = "#00f5d4";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-10, -8, 38, 16, 5);
      ctx.fill();
      ctx.stroke();

      // Core lens
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fillStyle = "#38ef7d";
      ctx.fill();
      ctx.restore();

      // Feedback banner for dead-end zone hits
      if (this.feedbackTimer > 0 && this.feedbackText) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, this.feedbackTimer);
        ctx.font = "bold 15px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillStyle = this.feedbackColor || "#ff4d6d";
        ctx.shadowColor = this.feedbackColor || "rgba(255, 77, 109, 0.6)";
        ctx.shadowBlur = 10;
        ctx.fillText(this.feedbackText, this.width / 2, 92);
        ctx.restore();
      }
      ctx.restore();
    }

    loop(timestamp) {
      const dt = Math.min(0.05, (timestamp - this.lastTime) / 1000 || 0);
      this.lastTime = timestamp;

      if (this.state === GAME_STATE.PLAYING) {
        this.update(dt);
      }
      this.draw();
      requestAnimationFrame((t) => this.loop(t));
    }
  }

  new MyceliumTheodoliteGame();
})();
