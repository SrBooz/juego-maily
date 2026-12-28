'use strict';

const SPECIAL = ['maily', 'yailenis'];
const WIN_MESSAGE = '¡Ganaste! Eres la mejor del mundo mundial';
const COLS = 15;
const START_MS = 180;
const MIN_MS = 70;
const SPEEDUP_MS = 4;
const ROCK_EVERY = 5;

const $ = (id) => document.getElementById(id);
const canvas = $('board');
const ctx = canvas.getContext('2d');

let rows = 20, cell = 20, offX = 0, offY = 0;
let player = '', special = false;
let state = 'menu';
let snake, tail, dir, turns, food, rocks, eaten, score;
let lastStep = 0, lastFrame = 0;
let mine = null;
let W = 0, H = 0;
let ripples = [];

const same = (a, b) => a.x === b.x && a.y === b.y;
const stepMs = () => Math.max(MIN_MS, START_MS - eaten * SPEEDUP_MS);

function resize() {
  const { width, height } = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = width;
  H = height;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (state === 'menu' || state === 'over' || state === 'ready') {
    rows = Math.max(12, Math.floor(height / (width / COLS)));
    if (state === 'ready') reset();
  }
  cell = Math.min(width / COLS, height / rows);
  offX = (width - cell * COLS) / 2;
  offY = (height - cell * rows) / 2;
}

function freeCell() {
  const free = [];
  const head = snake[0];
  for (let x = 0; x < COLS; x++) {
    for (let y = 0; y < rows; y++) {
      const p = { x, y };
      if (snake.some((s) => same(s, p)) || rocks.some((r) => same(r, p))) continue;
      if (food && same(food, p)) continue;
      free.push({ p, far: Math.abs(x - head.x) + Math.abs(y - head.y) > 4 });
    }
  }
  const pool = free.filter((f) => f.far);
  const list = pool.length ? pool : free;
  return list.length ? list[Math.floor(Math.random() * list.length)].p : null;
}

function reset() {
  const x = Math.floor(COLS / 2), y = Math.floor(rows / 2);
  snake = [{ x, y }, { x: x - 1, y }, { x: x - 2, y }];
  tail = snake[2];
  dir = { x: 1, y: 0 };
  turns = [];
  rocks = [];
  food = null;
  eaten = 0;
  score = 0;
  food = freeCell();
  $('score').textContent = score;
}

function ready() {
  state = 'ready';
  $('start').hidden = $('over').hidden = true;
  $('hud').hidden = $('hint').hidden = false;
  $('player').textContent = player;
  resize();
}

function steer(x, y) {
  if (state !== 'ready' && state !== 'playing') return;
  const last = turns[turns.length - 1] || dir;
  const turn = !(last.x === x || last.y === y);
  if (turn && turns.length < 2) {
    turns.push({ x, y });
    if (state === 'playing') Sound.turn();
  }
  if (state === 'ready' && (turn || (x === dir.x && y === dir.y))) {
    state = 'playing';
    $('hint').hidden = true;
    lastStep = performance.now() - stepMs();
    Sound.start();
  }
}

function step() {
  dir = turns.shift() || dir;
  const x = snake[0].x + dir.x, y = snake[0].y + dir.y;
  const head = { x: (x + COLS) % COLS, y: (y + rows) % rows };
  const crossed = head.x !== x || head.y !== y;
  const grows = food && same(head, food);
  const body = grows ? snake : snake.slice(0, -1);
  if (body.some((s) => same(s, head)) || rocks.some((r) => same(r, head))) {
    return end(false);
  }
  snake.unshift(head);
  if (crossed && special) {
    score += 40;
    $('score').textContent = score;
    ripple(offX + (head.x + .5) * cell, offY + (head.y + .5) * cell);
    Sound.eat(eaten + 1);
  }
  tail = snake[snake.length - 1];
  if (grows) {
    eaten++;
    score += special ? 40 : 10;
    $('score').textContent = score;
    ripple(offX + (head.x + .5) * cell, offY + (head.y + .5) * cell);
    food = null;
    food = freeCell();
    Sound.eat(eaten);
    if (!food) return end(true);
    if (eaten % ROCK_EVERY === 0) {
      const rock = freeCell();
      if (rock) rocks.push(rock);
      Sound.level();
    }
  } else {
    tail = snake.pop();
  }
  Sound.pulse();
}

function loadTop() {
  try {
    return JSON.parse(localStorage.getItem('top5')) || [];
  } catch {
    return [];
  }
}

function renderList(list, top, mine) {
  list.replaceChildren(...top.map((t) => {
    const li = document.createElement('li');
    const pts = document.createElement('span');
    pts.textContent = t.score;
    li.append(t.name, pts);
    if (t === mine) li.className = 'mine';
    return li;
  }));
}

function showScores() {
  const online = Online.ready;
  const top = online ? Online.top() : loadTop();
  const isMine = (t) => mine && (online ? t.id === mine.id : t.name === mine.name && t.score === mine.score);
  const marked = top.find(isMine);
  renderList($('top'), top.slice(0, 5), marked);
  renderList($('all'), top, marked);
  $('empty').hidden = top.length > 0;
}

function announce(record) {
  showScores();
  if (!record || record.id === mine?.id) return;
  $('toast').textContent = `🏆 Nuevo récord: ${record.name} con ${record.score}`;
  $('toast').hidden = false;
  clearTimeout(announce.timer);
  announce.timer = setTimeout(() => { $('toast').hidden = true; }, 3500);
}

function end(won) {
  state = 'over';
  const entry = { name: player, score };
  const top = loadTop();
  if (score > 0) top.push(entry);
  top.sort((a, b) => b.score - a.score);
  top.length = Math.min(top.length, 10);
  try {
    localStorage.setItem('top5', JSON.stringify(top));
  } catch {}

  $('message').textContent = special || won ? WIN_MESSAGE : '¡Perdiste!';
  $('final').textContent = score;
  mine = entry;
  showScores();
  if (score > 0) {
    Online.send(player, score).then((id) => {
      entry.id = id;
      showScores();
    });
  }
  if (special || won) Sound.win();
  else Sound.lose();
  $('hint').hidden = true;
  $('over').hidden = false;
}

function ripple(x, y) {
  ripples.push({ x, y, t: performance.now() });
  if (ripples.length > 6) ripples.shift();
}

function dot(x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawSnake(t, px, py) {
  const near = (p, ref) => ({
    x: p.x - COLS * Math.round((p.x - ref.x) / COLS),
    y: p.y - rows * Math.round((p.y - ref.y) / rows),
  });
  const slide = (from, to) => ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t });
  const path = [snake[1]];
  for (const s of snake.slice(2)) path.push(near(s, path[path.length - 1]));
  const first = near(snake[0], snake[1]);
  const last = path[path.length - 1];
  const front = slide(snake[1], first);
  const cells = [front, ...path, slide(near(tail, last), last)];
  const points = cells.map((c) => ({ x: px(c.x), y: py(c.y) }));
  const head = points[0];
  const look = turns[0] || { x: first.x - snake[1].x, y: first.y - snake[1].y };
  const fx = look.x, fy = look.y;
  const copies = (values, size) => {
    const from = -Math.floor((Math.max(...values) + 1) / size);
    const to = -Math.floor(Math.min(...values) / size);
    return Array.from({ length: to - from + 1 }, (_, i) => (from + i) * size * cell);
  };
  const toward = (p, q, d) => {
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    return len ? { x: p.x + (q.x - p.x) * d / len, y: p.y + (q.y - p.y) * d / len } : p;
  };

  const paint = () => {
    ctx.strokeStyle = '#f2f2f4';
    ctx.lineWidth = cell * .78;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(head.x, head.y);
    for (let i = 1; i < points.length - 1; i++) {
      const p = points[i], prev = points[i - 1], next = points[i + 1];
      const d = Math.min(cell * .5,
        Math.hypot(p.x - prev.x, p.y - prev.y), Math.hypot(p.x - next.x, p.y - next.y));
      const a = toward(p, prev, d), b = toward(p, next, d);
      ctx.lineTo(a.x, a.y);
      ctx.quadraticCurveTo(p.x, p.y, b.x, b.y);
    }
    const end = points[points.length - 1];
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    ctx.lineWidth = 1;

    dot(head.x, head.y, cell * .5, '#fff');
    const fx = snake[0].x - snake[1].x, fy = snake[0].y - snake[1].y;
    for (const side of [-1, 1]) {
      dot(head.x + (fx * .12 - fy * .2 * side) * cell, head.y + (fy * .12 + fx * .2 * side) * cell,
        cell * .09, '#0d0d0f');
    }
  };

  ctx.save();
  ctx.beginPath();
  ctx.rect(offX, offY, cell * COLS, cell * rows);
  ctx.clip();
  for (const dx of copies(cells.map((c) => c.x), COLS)) {
    for (const dy of copies(cells.map((c) => c.y), rows)) {
      ctx.save();
      ctx.translate(dx, dy);
      paint();
      ctx.restore();
    }
  }
  ctx.restore();
}

function wave(x, y, now) {
  let dx = 0, dy = 0, glow = 0;
  for (const w of ripples) {
    const age = (now - w.t) / 1000;
    const d = Math.hypot(x - w.x, y - w.y) || 1;
    const off = (d - age * 320) / 28;
    if (off > 2.5 || off < -2.5) continue;
    const front = Math.exp(-off * off) * Math.max(0, 1 - age);
    dx += ((x - w.x) / d) * front * 9;
    dy += ((y - w.y) / d) * front * 9;
    glow += front;
  }
  return { x: x + dx, y: y + dy, glow: Math.min(1, glow) };
}

function draw(now) {
  const elapsed = Math.min(50, now - lastFrame);
  lastFrame = now;
  if (state === 'playing') {
    if (turns.length) lastStep -= elapsed * 3;
    const ms = stepMs();
    if (now - lastStep >= ms) {
      lastStep = now - lastStep > ms * 2 ? now : lastStep + ms;
      step();
    }
  }
  const t = state === 'playing' ? Math.min(1, Math.max(0, (now - lastStep) / stepMs())) : 1;

  ctx.clearRect(0, 0, W, H);
  ripples = ripples.filter((w) => now - w.t < 1000);

  const lit = [];
  ctx.fillStyle = 'rgba(255,255,255,.17)';
  ctx.beginPath();
  for (let x = 0; x < COLS; x++) {
    for (let y = 0; y < rows; y++) {
      const w = wave(offX + (x + .5) * cell, offY + (y + .5) * cell, now);
      const r = cell * (.09 + Math.sin(now / 600 + x * .5 + y * .4) * .025);
      if (w.glow > .02) {
        lit.push({ ...w, r });
        continue;
      }
      ctx.moveTo(w.x + r, w.y);
      ctx.arc(w.x, w.y, r, 0, Math.PI * 2);
    }
  }
  ctx.fill();
  for (const w of lit) dot(w.x, w.y, w.r + cell * w.glow * .14, `rgba(255,255,255,${.17 + w.glow * .7})`);

  if (state === 'ready' || state === 'playing' || state === 'over') {
    const px = (x) => offX + (x + .5) * cell;
    const py = (y) => offY + (y + .5) * cell;
    ctx.strokeStyle = '#3a3a40';
    ctx.strokeRect(offX, offY, cell * COLS, cell * rows);
    for (const r of rocks) dot(px(r.x), py(r.y), cell * .42, '#6b6b73');
    if (food) dot(px(food.x), py(food.y), cell * (.36 + Math.sin(now / 150) * .06), '#ff5c8a');

    drawSnake(t, px, py);
  }
  requestAnimationFrame(draw);
}

let touch = null;

addEventListener('pointerdown', (e) => {
  touch = { x: e.clientX, y: e.clientY };
});

addEventListener('pointermove', (e) => {
  if (!touch) return;
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return;
  if (Math.abs(dx) > Math.abs(dy)) steer(Math.sign(dx), 0);
  else steer(0, Math.sign(dy));
  touch = { x: e.clientX, y: e.clientY };
});

addEventListener('pointerup', () => { touch = null; });
addEventListener('pointercancel', () => { touch = null; });

addEventListener('keydown', (e) => {
  const keys = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  if (keys[e.key]) steer(...keys[e.key]);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'playing') {
    state = 'ready';
    turns = [];
    $('hint').hidden = false;
  }
});

$('start').addEventListener('submit', (e) => {
  e.preventDefault();
  player = $('name').value.trim();
  if (!player) return;
  special = SPECIAL.includes(player.toLowerCase());
  $('name').blur();
  state = 'menu';
  ready();
  reset();
});

$('again').addEventListener('click', () => {
  state = 'menu';
  ready();
  reset();
});

$('change').addEventListener('click', () => {
  state = 'menu';
  $('over').hidden = $('hud').hidden = true;
  $('start').hidden = false;
});

let cameFrom = 'start';
for (const button of document.querySelectorAll('.show-scores')) {
  button.addEventListener('click', () => {
    cameFrom = button.closest('.panel').id;
    showScores();
    $(cameFrom).hidden = true;
    $('scores').hidden = false;
  });
}
$('back').addEventListener('click', () => {
  $('scores').hidden = true;
  $(cameFrom).hidden = false;
});

const showMute = () => { $('mute').textContent = Sound.muted ? '🔇' : '🔊'; };
$('mute').addEventListener('click', () => {
  Sound.toggle();
  showMute();
});
showMute();

addEventListener('touchend', Sound.unlock);
addEventListener('click', (e) => {
  Sound.unlock();
  if (e.target.closest('button')) Sound.click();
}, true);

addEventListener('resize', resize);

const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
$('install').hidden = installed || !/iPhone|iPad|iPod/.test(navigator.userAgent);

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

resize();
reset();
Online.listen(announce);
requestAnimationFrame(draw);
