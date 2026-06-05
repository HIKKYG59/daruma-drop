(function () {
  'use strict';

  const WIDTH = 600;
  const HEIGHT = 430;
  const FLOOR_Y = 364;
  const STACK_X = 300;
  const BLOCK_W = 112;
  const BLOCK_H = 34;
  const PLAYER_Y = 330;
  const PLAYER_LEFT_X = 172;
  const PLAYER_RIGHT_X = 428;
  const STORAGE_KEY = 'daruma_drop_best';

  const COLORS = {
    bg: '#071019',
    grid: 'rgba(255,255,255,0.055)',
    block: '#f1f4f7',
    blockShade: '#c9d1dc',
    daruma: '#f24455',
    darumaDark: '#b91f31',
    seal: '#ff3f5f',
    gold: '#ffd166',
    player: '#41d9ff',
    playerDark: '#117797',
    text: '#ffffff',
  };

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const hintEl = document.getElementById('hint');
  const menu = document.getElementById('menu');
  const menuTitle = document.getElementById('menu-title');
  const menuCopy = document.getElementById('menu-copy');
  const startButton = document.getElementById('start-button');
  const timerBar = document.getElementById('timer-bar');
  const leftIndicator = document.getElementById('left-indicator');
  const rightIndicator = document.getElementById('right-indicator');

  let stack = [];
  let particles = [];
  let side = 'right';
  let score = 0;
  let best = Number(localStorage.getItem(STORAGE_KEY) || 0);
  let energy = 1;
  let running = false;
  let lastTime = 0;
  let shake = 0;
  let hitFlash = 0;
  let strikeAnim = 0;
  let strikeSide = side;

  function randomHazard(index) {
    if (index < 1) return 'none';
    const roll = Math.random();
    if (roll < 0.34) return 'left';
    if (roll < 0.68) return 'right';
    return 'none';
  }

  function makeBlock(index) {
    return {
      hazard: randomHazard(index),
      offset: 0,
      tone: index % 2,
    };
  }

  function buildStack() {
    stack = [];
    for (let i = 0; i < 12; i += 1) {
      stack.push(makeBlock(i));
    }
  }

  function reset() {
    buildStack();
    particles = [];
    side = 'right';
    score = 0;
    energy = 1;
    shake = 0;
    hitFlash = 0;
    strikeAnim = 0;
    strikeSide = side;
    running = true;
    lastTime = performance.now();
    scoreEl.textContent = '0';
    bestEl.textContent = String(best);
    hintEl.textContent = 'Swipe left or right';
    updateSideIndicators();
    menu.classList.add('hidden');
    requestAnimationFrame(loop);
  }

  function updateSideIndicators() {
    leftIndicator.classList.toggle('active', side === 'left');
    rightIndicator.classList.toggle('active', side === 'right');
  }

  function strike(nextSide) {
    if (!running) {
      reset();
      return;
    }

    side = nextSide;
    strikeSide = nextSide;
    strikeAnim = 0.16;
    updateSideIndicators();

    const direction = side === 'left' ? -1 : 1;
    spawnBurst(STACK_X, FLOOR_Y - BLOCK_H / 2, direction);
    stack.shift();

    const droppedBlock = stack[0];
    if (droppedBlock && droppedBlock.hazard === side) {
      score += 1;
      scoreEl.textContent = String(score);
      gameOver('Bad side');
      return;
    }

    stack.push(makeBlock(score + stack.length + 4));
    score += 1;
    energy = Math.min(1, energy + 0.13);
    shake = 0.12;
    hitFlash = 0.1;
    scoreEl.textContent = String(score);
  }

  function gameOver(reason) {
    running = false;
    if (score > best) {
      best = score;
      localStorage.setItem(STORAGE_KEY, String(best));
    }
    bestEl.textContent = String(best);
    menuTitle.textContent = score > 0 ? 'GAME OVER' : 'DARUMA DROP';
    menuCopy.textContent = reason === 'Time up'
      ? 'You ran out of rhythm. Keep striking to refill the bar.'
      : 'The red seal dropped onto your side. Move away before the next strike.';
    startButton.textContent = 'Play Again';
    menu.classList.remove('hidden');
    startButton.focus();
  }

  function spawnBurst(x, y, direction) {
    for (let i = 0; i < 18; i += 1) {
      particles.push({
        x,
        y,
        vx: direction * (140 + Math.random() * 230),
        vy: -120 + Math.random() * 170,
        life: 0.34 + Math.random() * 0.22,
        color: i % 3 === 0 ? COLORS.gold : COLORS.block,
      });
    }
  }

  function loop(time) {
    const dt = Math.min((time - lastTime) / 1000, 0.033);
    lastTime = time;
    if (running) update(dt);
    draw();
    if (running) requestAnimationFrame(loop);
  }

  function update(dt) {
    energy -= dt * (0.11 + score * 0.0024);
    if (energy <= 0) {
      energy = 0;
      timerBar.style.transform = 'scaleX(0)';
      gameOver('Time up');
      draw();
      return;
    }

    timerBar.style.transform = 'scaleX(' + energy.toFixed(3) + ')';
    shake = Math.max(0, shake - dt);
    hitFlash = Math.max(0, hitFlash - dt);
    strikeAnim = Math.max(0, strikeAnim - dt);

    for (const block of stack) {
      block.offset *= Math.pow(0.001, dt);
    }

    particles = particles
      .map(function (p) {
        return {
          x: p.x + p.vx * dt,
          y: p.y + p.vy * dt,
          vx: p.vx * Math.pow(0.04, dt),
          vy: p.vy + 420 * dt,
          life: p.life - dt,
          color: p.color,
        };
      })
      .filter(function (p) {
        return p.life > 0;
      });
  }

  function draw() {
    const jitterX = shake > 0 ? (Math.random() - 0.5) * 8 : 0;
    const jitterY = shake > 0 ? (Math.random() - 0.5) * 6 : 0;

    ctx.save();
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.translate(jitterX, jitterY);
    drawBackground();
    drawStack();
    drawHammer();
    drawParticles();
    if (hitFlash > 0) drawHitFlash();
    ctx.restore();
  }

  function drawBackground() {
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    for (let y = 42; y < HEIGHT; y += 42) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }

    ctx.fillStyle = '#0f1a29';
    ctx.fillRect(0, FLOOR_Y + 18, WIDTH, HEIGHT - FLOOR_Y);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(92, FLOOR_Y + 14, 416, 8);
  }

  function drawStack() {
    const visible = stack.slice(0, 10);
    for (let i = visible.length - 1; i >= 0; i -= 1) {
      const block = visible[i];
      const x = STACK_X - BLOCK_W / 2 + block.offset;
      const y = FLOOR_Y - BLOCK_H * (i + 1);
      if (i === visible.length - 1) drawDarumaHead(x, y - 54);
      drawBlock(x, y, block, i);
    }
  }

  function drawBlock(x, y, block, index) {
    ctx.fillStyle = block.tone ? '#eef2f6' : COLORS.block;
    roundRect(x, y, BLOCK_W, BLOCK_H, 8);
    ctx.fill();

    ctx.fillStyle = COLORS.blockShade;
    roundRect(x + 8, y + BLOCK_H - 7, BLOCK_W - 16, 4, 2);
    ctx.fill();

    if (block.hazard !== 'none') {
      const sealX = block.hazard === 'left' ? x - 30 : x + BLOCK_W + 30;
      drawSeal(sealX, y + BLOCK_H / 2);
    }
  }

  function drawSeal(x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = COLORS.seal;
    ctx.shadowColor = 'rgba(255,63,95,0.65)';
    ctx.shadowBlur = 14;
    roundRect(-18, -14, 36, 28, 6);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-8, -5);
    ctx.lineTo(8, 5);
    ctx.moveTo(8, -5);
    ctx.lineTo(-8, 5);
    ctx.stroke();
    ctx.restore();
  }

  function drawDarumaHead(x, y) {
    ctx.save();
    ctx.translate(x + BLOCK_W / 2, y + 38);
    ctx.fillStyle = COLORS.daruma;
    ctx.beginPath();
    ctx.ellipse(0, 0, 48, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f7f1df';
    ctx.beginPath();
    ctx.ellipse(0, 2, 31, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#10151f';
    ctx.beginPath();
    ctx.arc(-13, -4, 5, 0, Math.PI * 2);
    ctx.arc(13, -4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = COLORS.darumaDark;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 8, 14, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.restore();
  }

  function drawHammer() {
    const x = side === 'left' ? PLAYER_LEFT_X : PLAYER_RIGHT_X;
    const facing = side === 'left' ? 1 : -1;
    const progress = strikeSide === side ? strikeAnim / 0.16 : 0;
    const swing = Math.sin((1 - progress) * Math.PI);
    const restAngle = -0.32;
    const hitAngle = -0.06;
    const angle = restAngle + (hitAngle - restAngle) * swing;
    const reach = 22 * swing;

    ctx.save();
    ctx.translate(x, PLAYER_Y);
    ctx.scale(facing, 1);
    ctx.translate(reach, 0);
    ctx.rotate(angle);

    ctx.strokeStyle = '#8b5a2b';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, 18);
    ctx.lineTo(70, -3);
    ctx.stroke();

    ctx.fillStyle = '#c48946';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#5b371a';
    ctx.beginPath();
    ctx.moveTo(-10, 18);
    ctx.lineTo(70, -3);
    ctx.stroke();

    ctx.fillStyle = '#6c421f';
    roundRect(36, -1, 42, 12, 6);
    ctx.fill();

    ctx.save();
    ctx.translate(76, -4);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#dfe6ee';
    ctx.strokeStyle = '#8b99a8';
    ctx.lineWidth = 4;
    roundRect(-35, -21, 70, 42, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fbff';
    roundRect(-28, -15, 56, 10, 5);
    ctx.fill();

    ctx.fillStyle = '#aeb9c7';
    roundRect(-37, -11, 12, 22, 4);
    ctx.fill();
    roundRect(25, -11, 12, 22, 4);
    ctx.fill();
    ctx.restore();

    if (swing > 0.72) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(132, -32);
      ctx.lineTo(152, -50);
      ctx.moveTo(136, 15);
      ctx.lineTo(160, 28);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.55);
      ctx.fillStyle = p.color;
      roundRect(p.x - 4, p.y - 4, 8, 8, 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawHitFlash() {
    ctx.fillStyle = 'rgba(255, 209, 102, ' + (hitFlash * 2.8).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(STACK_X, FLOOR_Y - 18, 70, 0, Math.PI * 2);
    ctx.fill();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
  }

  document.addEventListener('keydown', function (event) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      strike('left');
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      strike('right');
    } else if (event.key === 'Enter' && !running) {
      event.preventDefault();
      reset();
    }
  });

  canvas.addEventListener('pointerdown', function (event) {
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    strike(x < rect.width / 2 ? 'left' : 'right');
  });

  startButton.addEventListener('click', reset);

  bestEl.textContent = String(best);
  buildStack();
  updateSideIndicators();
  timerBar.style.transform = 'scaleX(1)';
  draw();
  startButton.focus();
})();
