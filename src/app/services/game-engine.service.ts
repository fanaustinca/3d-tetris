import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import {
  ActivePiece, GameMode, GameState, Grid, GRID_D, GRID_H, GRID_W,
  PieceDef, PIECES, Vec3
} from '../models/game.models';

function cloneGrid(grid: Grid): Grid {
  return grid.map(layer => layer.map(row => [...row]));
}

function rotateVec(v: Vec3, axis: 'x' | 'y' | 'z', dir: 1 | -1): Vec3 {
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

function addVec(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function createEmptyGrid(): Grid {
  return Array.from({ length: GRID_H }, () =>
    Array.from({ length: GRID_D }, () => new Array(GRID_W).fill(null))
  );
}

function createInitialState(): GameState {
  return {
    grid: createEmptyGrid(),
    activePiece: null,
    ghostBlocks: [],
    score: 0,
    level: 1,
    linesCleared: 0,
    nextPieceDef: null,
    gameOver: false
  };
}

@Injectable({ providedIn: 'root' })
export class GameEngineService {
  private subject = new BehaviorSubject<GameState>(createInitialState());
  private tickInterval: ReturnType<typeof setInterval> | null = null;

  getState$(): Observable<GameState> {
    return this.subject.asObservable();
  }

  getState(): GameState {
    return this.subject.getValue();
  }

  initGame(_mode: GameMode): void {
    const state = createInitialState();
    state.nextPieceDef = this.randomPiece();
    this.subject.next(state);
    this.spawnPiece();
  }

  resetGame(): void {
    this.stopAutoTick();
    const state = createInitialState();
    this.subject.next(state);
  }

  startAutoTick(): void {
    this.stopAutoTick();
    const level = this.getState().level;
    const interval = Math.max(200, 1000 - (level - 1) * 100);
    this.tickInterval = setInterval(() => {
      this.tick();
    }, interval);
  }

  stopAutoTick(): void {
    if (this.tickInterval !== null) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
  }

  tick(): void {
    const state = this.getState();
    if (state.gameOver || !state.activePiece) return;

    const moved = this.tryMovePiece(state, 0, 0, -1);
    if (!moved) {
      this.lockPiece();
    }
  }

  movePiece(dx: number, dy: number): boolean {
    const state = this.getState();
    if (state.gameOver || !state.activePiece) return false;
    return this.tryMovePiece(state, dx, dy, 0);
  }

  rotatePiece(axis: 'x' | 'y' | 'z', dir: 1 | -1): boolean {
    const state = this.getState();
    if (state.gameOver || !state.activePiece) return false;

    const piece = state.activePiece;
    const newLocalBlocks = piece.localBlocks.map(b => rotateVec(b, axis, dir));

    // Wall kick offsets to try
    const kicks: Vec3[] = [
      { x: 0, y: 0, z: 0 },
      { x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 },
      { x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 },
      { x: 2, y: 0, z: 0 }, { x: -2, y: 0, z: 0 },
      { x: 0, y: 2, z: 0 }, { x: 0, y: -2, z: 0 },
    ];

    for (const kick of kicks) {
      const newPos = addVec(piece.pos, kick);
      const newBlocks = newLocalBlocks.map(b => addVec(b, newPos));
      if (!this.checkCollision(state.grid, newBlocks)) {
        const newPiece: ActivePiece = {
          ...piece,
          pos: newPos,
          localBlocks: newLocalBlocks,
          blocks: newBlocks
        };
        const ghost = this.computeGhost(state.grid, newPiece);
        const newState: GameState = {
          ...state,
          activePiece: newPiece,
          ghostBlocks: ghost
        };
        this.subject.next(newState);
        return true;
      }
    }
    return false;
  }

  hardDrop(): void {
    const state = this.getState();
    if (state.gameOver || !state.activePiece) return;

    const piece = state.activePiece;
    const ghost = this.computeGhost(state.grid, piece);
    if (ghost.length === 0) return;

    // Move piece to ghost position
    const dz = ghost[0].z - piece.blocks[0].z;
    const newPos: Vec3 = { x: piece.pos.x, y: piece.pos.y, z: piece.pos.z + dz };
    const newBlocks = piece.localBlocks.map(b => addVec(b, newPos));

    const newPiece: ActivePiece = {
      ...piece,
      pos: newPos,
      blocks: newBlocks
    };

    const newState: GameState = {
      ...state,
      activePiece: newPiece,
      ghostBlocks: []
    };
    this.subject.next(newState);
    this.lockPiece();
  }

  // ---- Private helpers ----

  private randomPiece(): PieceDef {
    return PIECES[Math.floor(Math.random() * PIECES.length)];
  }

  private spawnPiece(): void {
    const state = this.getState();
    const def = state.nextPieceDef ?? this.randomPiece();
    const nextDef = this.randomPiece();

    const spawnPos: Vec3 = {
      x: Math.floor((GRID_W - 3) / 2),
      y: Math.floor((GRID_D - 3) / 2),
      z: GRID_H - 1
    };

    const localBlocks: Vec3[] = def.blocks.map(b => ({ ...b }));
    const blocks = localBlocks.map(b => addVec(b, spawnPos));

    if (this.checkCollision(state.grid, blocks)) {
      // Game over
      this.subject.next({ ...state, gameOver: true, activePiece: null });
      this.stopAutoTick();
      return;
    }

    const piece: ActivePiece = { def, pos: spawnPos, localBlocks, blocks };
    const ghost = this.computeGhost(state.grid, piece);

    this.subject.next({
      ...state,
      activePiece: piece,
      ghostBlocks: ghost,
      nextPieceDef: nextDef
    });
  }

  private tryMovePiece(state: GameState, dx: number, dy: number, dz: number): boolean {
    if (!state.activePiece) return false;
    const piece = state.activePiece;
    const newPos: Vec3 = { x: piece.pos.x + dx, y: piece.pos.y + dy, z: piece.pos.z + dz };
    const newBlocks = piece.localBlocks.map(b => addVec(b, newPos));

    if (this.checkCollision(state.grid, newBlocks)) return false;

    const newPiece: ActivePiece = { ...piece, pos: newPos, blocks: newBlocks };
    const ghost = this.computeGhost(state.grid, newPiece);
    this.subject.next({ ...state, activePiece: newPiece, ghostBlocks: ghost });
    return true;
  }

  private lockPiece(): void {
    const state = this.getState();
    if (!state.activePiece) return;

    const grid = cloneGrid(state.grid);
    for (const b of state.activePiece.blocks) {
      if (b.z >= 0 && b.z < GRID_H && b.y >= 0 && b.y < GRID_D && b.x >= 0 && b.x < GRID_W) {
        grid[b.z][b.y][b.x] = state.activePiece.def.color;
      }
    }

    const { clearedGrid, cleared } = this.clearLayers(grid);

    const newLinesCleared = state.linesCleared + cleared;
    const newLevel = Math.floor(newLinesCleared / 5) + 1;
    const newScore = state.score + cleared * newLevel * 100;

    const newState: GameState = {
      ...state,
      grid: clearedGrid,
      activePiece: null,
      ghostBlocks: [],
      score: newScore,
      level: newLevel,
      linesCleared: newLinesCleared
    };
    this.subject.next(newState);

    // Restart autotick if level changed
    if (this.tickInterval !== null && newLevel !== state.level) {
      this.startAutoTick();
    }

    this.spawnPiece();
  }

  private clearLayers(grid: Grid): { clearedGrid: Grid; cleared: number } {
    let cleared = 0;
    const clearedGrid: Grid = [];

    for (let z = 0; z < GRID_H; z++) {
      const layer = grid[z];
      const full = layer.every(row => row.every(cell => cell !== null));
      if (full) {
        cleared++;
      } else {
        clearedGrid.push(layer);
      }
    }

    // Add empty layers at top
    while (clearedGrid.length < GRID_H) {
      clearedGrid.push(
        Array.from({ length: GRID_D }, () => new Array(GRID_W).fill(null))
      );
    }

    return { clearedGrid, cleared };
  }

  private checkCollision(grid: Grid, blocks: Vec3[]): boolean {
    for (const b of blocks) {
      if (b.x < 0 || b.x >= GRID_W) return true;
      if (b.y < 0 || b.y >= GRID_D) return true;
      if (b.z < 0) return true;
      if (b.z < GRID_H && grid[b.z][b.y][b.x] !== null) return true;
    }
    return false;
  }

  private computeGhost(grid: Grid, piece: ActivePiece): Vec3[] {
    let dz = 0;
    while (true) {
      const testBlocks = piece.localBlocks.map(b =>
        addVec(b, { x: piece.pos.x, y: piece.pos.y, z: piece.pos.z + dz - 1 })
      );
      if (this.checkCollision(grid, testBlocks)) break;
      dz--;
    }
    if (dz === 0) return [];
    return piece.localBlocks.map(b =>
      addVec(b, { x: piece.pos.x, y: piece.pos.y, z: piece.pos.z + dz })
    );
  }
}
