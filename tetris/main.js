const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const boardCanvas = document.getElementById("board");
const boardCtx = boardCanvas.getContext("2d");
const nextCanvas = document.getElementById("next");
const nextCtx = nextCanvas.getContext("2d");
const holdCanvas = document.getElementById("hold");
const holdCtx = holdCanvas.getContext("2d");
const overlay = document.getElementById("overlay");

const scoreEl = document.getElementById("score");
const levelEl = document.getElementById("level");
const linesEl = document.getElementById("lines");

const COLORS = {
  I: "#22d3ee",
  O: "#facc15",
  T: "#a78bfa",
  S: "#4ade80",
  Z: "#f87171",
  J: "#60a5fa",
  L: "#fb923c",
};

const SHAPES = {
  I: [[1, 1, 1, 1]],
  O: [
    [1, 1],
    [1, 1],
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
  ],
};

const SCORE_TABLE = {
  1: 100,
  2: 300,
  3: 500,
  4: 800,
};

let board = [];
let current = null;
let nextType = null;
let holdType = null;
let holdLocked = false;
let score = 0;
let lines = 0;
let level = 1;
let dropInterval = 1000;
let lastDrop = 0;
let paused = false;
let gameOver = false;

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
}

function randomType() {
  const keys = Object.keys(SHAPES);
  return keys[Math.floor(Math.random() * keys.length)];
}

function cloneMatrix(matrix) {
  return matrix.map((row) => [...row]);
}

function createPiece(type) {
  const matrix = cloneMatrix(SHAPES[type]);
  return {
    type,
    matrix,
    x: Math.floor((COLS - matrix[0].length) / 2),
    y: 0,
  };
}

// 충돌 체크: 벽/바닥/기존 블록과 겹치면 true
function isColliding(piece, dx = 0, dy = 0, matrix = piece.matrix) {
  for (let y = 0; y < matrix.length; y++) {
    for (let x = 0; x < matrix[y].length; x++) {
      if (!matrix[y][x]) continue;
      const nx = piece.x + x + dx;
      const ny = piece.y + y + dy;

      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function mergePiece(piece) {
  for (let y = 0; y < piece.matrix.length; y++) {
    for (let x = 0; x < piece.matrix[y].length; x++) {
      if (!piece.matrix[y][x]) continue;
      const by = piece.y + y;
      const bx = piece.x + x;
      if (by >= 0) board[by][bx] = piece.type;
    }
  }
}

// 라인 삭제: 꽉 찬 줄을 지우고 위 줄을 내린다.
function clearLines() {
  let cleared = 0;

  for (let y = ROWS - 1; y >= 0; y--) {
    if (board[y].every((cell) => cell !== 0)) {
      board.splice(y, 1);
      board.unshift(Array(COLS).fill(0));
      cleared++;
      y++; // 한 줄 당겨졌으므로 같은 인덱스를 다시 검사
    }
  }

  if (cleared > 0) {
    lines += cleared;
    // 스코어링: 라인 수(1~4)에 따라 점수 차등, 레벨 보정 적용
    score += (SCORE_TABLE[cleared] || 0) * level;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 80);
    updateHUD();
  }
}

function spawnNextPiece() {
  const type = nextType || randomType();
  nextType = randomType();
  current = createPiece(type);
  holdLocked = false;

  if (isColliding(current)) {
    gameOver = true;
    showOverlay("GAME OVER\nR: 재시작");
  }
}

// 회전: 전치+뒤집기로 90도 회전.
function rotateMatrix(matrix, clockwise = true) {
  const h = matrix.length;
  const w = matrix[0].length;
  const result = Array.from({ length: w }, () => Array(h).fill(0));

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (clockwise) result[x][h - 1 - y] = matrix[y][x];
      else result[w - 1 - x][y] = matrix[y][x];
    }
  }
  return result;
}

function tryRotate(clockwise) {
  const rotated = rotateMatrix(current.matrix, clockwise);
  // 간단한 wall kick: 제자리/좌/우로 한 칸 이동 가능 여부 검사
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!isColliding(current, kick, 0, rotated)) {
      current.matrix = rotated;
      current.x += kick;
      return;
    }
  }
}

function lockAndContinue() {
  mergePiece(current);
  clearLines();
  spawnNextPiece();
}

function hardDrop() {
  if (paused || gameOver) return;
  while (!isColliding(current, 0, 1)) {
    current.y++;
    score += 2;
  }
  updateHUD();
  lockAndContinue();
}

function hold() {
  if (paused || gameOver || holdLocked) return;
  holdLocked = true;

  if (!holdType) {
    holdType = current.type;
    spawnNextPiece();
  } else {
    const tmp = holdType;
    holdType = current.type;
    current = createPiece(tmp);
    if (isColliding(current)) {
      gameOver = true;
      showOverlay("GAME OVER\nR: 재시작");
    }
  }
}

function showOverlay(text) {
  overlay.textContent = text;
  overlay.classList.remove("hidden");
}

function hideOverlay() {
  overlay.classList.add("hidden");
}

function restart() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  dropInterval = 1000;
  holdType = null;
  nextType = randomType();
  paused = false;
  gameOver = false;
  hideOverlay();
  spawnNextPiece();
  updateHUD();
  lastDrop = performance.now();
}

function updateHUD() {
  scoreEl.textContent = score;
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function drawCell(ctx, x, y, color, size) {
  ctx.fillStyle = color;
  ctx.fillRect(x * size, y * size, size, size);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
  ctx.strokeRect(x * size, y * size, size, size);
}

function drawBoard() {
  boardCtx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const type = board[y][x];
      if (type) drawCell(boardCtx, x, y, COLORS[type], BLOCK);
    }
  }

  if (current) {
    for (let y = 0; y < current.matrix.length; y++) {
      for (let x = 0; x < current.matrix[y].length; x++) {
        if (!current.matrix[y][x]) continue;
        drawCell(boardCtx, current.x + x, current.y + y, COLORS[current.type], BLOCK);
      }
    }
  }

  boardCtx.strokeStyle = "rgba(255,255,255,0.08)";
  for (let x = 0; x <= COLS; x++) {
    boardCtx.beginPath();
    boardCtx.moveTo(x * BLOCK, 0);
    boardCtx.lineTo(x * BLOCK, ROWS * BLOCK);
    boardCtx.stroke();
  }
  for (let y = 0; y <= ROWS; y++) {
    boardCtx.beginPath();
    boardCtx.moveTo(0, y * BLOCK);
    boardCtx.lineTo(COLS * BLOCK, y * BLOCK);
    boardCtx.stroke();
  }
}

function drawMini(ctx, type) {
  ctx.clearRect(0, 0, 120, 120);
  if (!type) return;

  const matrix = SHAPES[type];
  const size = 24;
  const offsetX = Math.floor((120 - matrix[0].length * size) / 2 / size);
  const offsetY = Math.floor((120 - matrix.length * size) / 2 / size);

  for (let y = 0; y < matrix.length; y++) {
    for (let x = 0; x < matrix[y].length; x++) {
      if (!matrix[y][x]) continue;
      drawCell(ctx, x + offsetX, y + offsetY, COLORS[type], size);
    }
  }
}

function tick(now) {
  if (!paused && !gameOver && now - lastDrop >= dropInterval) {
    if (!isColliding(current, 0, 1)) {
      current.y++;
    } else {
      lockAndContinue();
    }
    lastDrop = now;
  }

  drawBoard();
  drawMini(nextCtx, nextType);
  drawMini(holdCtx, holdType);
  requestAnimationFrame(tick);
}

document.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();

  if (key === "r") {
    restart();
    return;
  }

  if (key === "p") {
    if (gameOver) return;
    paused = !paused;
    if (paused) showOverlay("PAUSED");
    else hideOverlay();
    return;
  }

  if (paused || gameOver) return;

  if (e.key === "ArrowLeft" && !isColliding(current, -1, 0)) {
    current.x--;
  } else if (e.key === "ArrowRight" && !isColliding(current, 1, 0)) {
    current.x++;
  } else if (e.key === "ArrowDown") {
    if (!isColliding(current, 0, 1)) {
      current.y++;
      score += 1;
      updateHUD();
    }
  } else if (e.code === "Space") {
    e.preventDefault();
    hardDrop();
  } else if (key === "x") {
    tryRotate(true);
  } else if (key === "z") {
    tryRotate(false);
  } else if (key === "c") {
    hold();
  }
});

restart();
requestAnimationFrame(tick);
