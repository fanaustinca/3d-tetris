const { GRID_W, GRID_D, GRID_H, PIECES } = require('./game-constants');

function cloneGrid(grid) {
  return grid.map(layer => layer.map(row => [...row]));
}

function addVec(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function rotateVec(v, axis, dir) {
  if (axis === 'z') {
    return dir === 1
      ? { x: -v.y, y: v.x, z: v.z }
      : { x: v.y, y: -v.x, z: v.z };
  } else if (axis === 'x') {
    return dir === 1
      ? { x: v.x, y: -v.z, z: v.y }
      : { x: v.x, y: v.z, z: -v.y };
  } else {
    // y
    return dir === 1
      ? { x: v.z, y: v.y, z: -v.x }
      : { x: -v.z, y: v.y, z: v.x };
  }
}

class GameRoom {
  constructor(id) {
    this.id = id;
    this.players = [];
    this.currentTurnIdx = 0;
    this.gameState = null;
  }

  get currentTurn() {
    return this.players[this.currentTurnIdx]?.id;
  }

  addPlayer(player) {
    this.players.push(player);
  }

  removePlayer(id) {
    this.players = this.players.filter(p => p.id !== id);
  }

  initGame() {
    this.gameState = {
      grid: Array.from({ length: GRID_H }, () =>
        Array.from({ length: GRID_D }, () => new Array(GRID_W).fill(null))
      ),
      activePiece: null,
      ghostBlocks: [],
      score: 0,
      level: 1,
      linesCleared: 0,
      nextPieceDef: this._randomPiece(),
      gameOver: false
    };
    this.spawnPiece();
  }

  spawnPiece() {
    const gs = this.gameState;
    const def = gs.nextPieceDef || this._randomPiece();
    const nextDef = this._randomPiece();

    const spawnPos = {
      x: Math.floor((GRID_W - 3) / 2),
      y: Math.floor((GRID_D - 3) / 2),
      z: GRID_H - 1
    };

    const localBlocks = def.blocks.map(b => ({ ...b }));
    const blocks = localBlocks.map(b => addVec(b, spawnPos));

    if (this._checkCollision(gs.grid, blocks)) {
      gs.gameOver = true;
      gs.activePiece = null;
      return;
    }

    gs.activePiece = { def, pos: spawnPos, localBlocks, blocks };
    gs.ghostBlocks = this._computeGhost(gs.grid, gs.activePiece);
    gs.nextPieceDef = nextDef;
  }

  applyMove(dx, dy) {
    const gs = this.gameState;
    if (!gs || !gs.activePiece || gs.gameOver) return false;

    const piece = gs.activePiece;
    const newPos = { x: piece.pos.x + dx, y: piece.pos.y + dy, z: piece.pos.z };
    const newBlocks = piece.localBlocks.map(b => addVec(b, newPos));

    if (this._checkCollision(gs.grid, newBlocks)) return false;

    piece.pos = newPos;
    piece.blocks = newBlocks;
    gs.ghostBlocks = this._computeGhost(gs.grid, piece);
    return true;
  }

  applyRotate(axis, dir) {
    const gs = this.gameState;
    if (!gs || !gs.activePiece || gs.gameOver) return false;

    const piece = gs.activePiece;
    const newLocalBlocks = piece.localBlocks.map(b => rotateVec(b, axis, dir));

    const kicks = [
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 },
      { x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 },
      { x: 2, y: 0, z: 0 }, { x: -2, y: 0, z: 0 },
      { x: 0, y: 2, z: 0 }, { x: 0, y: -2, z: 0 },
    ];

    for (const kick of kicks) {
      const newPos = addVec(piece.pos, kick);
      const newBlocks = newLocalBlocks.map(b => addVec(b, newPos));
      if (!this._checkCollision(gs.grid, newBlocks)) {
        piece.pos = newPos;
        piece.localBlocks = newLocalBlocks;
        piece.blocks = newBlocks;
        gs.ghostBlocks = this._computeGhost(gs.grid, piece);
        return true;
      }
    }
    return false;
  }

  applyDrop() {
    const gs = this.gameState;
    if (!gs || !gs.activePiece || gs.gameOver) return { cleared: 0, gameOver: false };

    const piece = gs.activePiece;
    const ghost = this._computeGhost(gs.grid, piece);

    if (ghost.length > 0) {
      const dz = ghost[0].z - piece.blocks[0].z;
      const newPos = { x: piece.pos.x, y: piece.pos.y, z: piece.pos.z + dz };
      piece.pos = newPos;
      piece.blocks = piece.localBlocks.map(b => addVec(b, newPos));
    }

    // Lock piece into grid
    const grid = cloneGrid(gs.grid);
    for (const b of piece.blocks) {
      if (b.z >= 0 && b.z < GRID_H && b.y >= 0 && b.y < GRID_D && b.x >= 0 && b.x < GRID_W) {
        grid[b.z][b.y][b.x] = piece.def.color;
      }
    }

    const { clearedGrid, cleared } = this._clearLayers(grid);
    const newLinesCleared = gs.linesCleared + cleared;
    const newLevel = Math.floor(newLinesCleared / 5) + 1;
    const newScore = gs.score + cleared * newLevel * 100;

    gs.grid = clearedGrid;
    gs.linesCleared = newLinesCleared;
    gs.level = newLevel;
    gs.score = newScore;
    gs.activePiece = null;
    gs.ghostBlocks = [];

    // Advance turn
    if (this.players.length > 1) {
      this.currentTurnIdx = (this.currentTurnIdx + 1) % this.players.length;
    }

    // Spawn next piece
    this.spawnPiece();

    return { cleared, gameOver: gs.gameOver };
  }

  _randomPiece() {
    return PIECES[Math.floor(Math.random() * PIECES.length)];
  }

  _checkCollision(grid, blocks) {
    for (const b of blocks) {
      if (b.x < 0 || b.x >= GRID_W) return true;
      if (b.y < 0 || b.y >= GRID_D) return true;
      if (b.z < 0) return true;
      if (b.z < GRID_H && grid[b.z][b.y][b.x] !== null) return true;
    }
    return false;
  }

  _computeGhost(grid, piece) {
    let dz = 0;
    while (true) {
      const testBlocks = piece.localBlocks.map(b =>
        addVec(b, { x: piece.pos.x, y: piece.pos.y, z: piece.pos.z + dz - 1 })
      );
      if (this._checkCollision(grid, testBlocks)) break;
      dz--;
    }
    if (dz === 0) return [];
    return piece.localBlocks.map(b =>
      addVec(b, { x: piece.pos.x, y: piece.pos.y, z: piece.pos.z + dz })
    );
  }

  _clearLayers(grid) {
    let cleared = 0;
    const clearedGrid = [];

    for (let z = 0; z < GRID_H; z++) {
      const layer = grid[z];
      const full = layer.every(row => row.every(cell => cell !== null));
      if (full) {
        cleared++;
      } else {
        clearedGrid.push(layer);
      }
    }

    while (clearedGrid.length < GRID_H) {
      clearedGrid.push(
        Array.from({ length: GRID_D }, () => new Array(GRID_W).fill(null))
      );
    }

    return { clearedGrid, cleared };
  }
}

module.exports = GameRoom;
