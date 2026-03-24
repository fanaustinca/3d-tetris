import {
  AfterViewInit, Component, ElementRef, EventEmitter,
  HostListener, Input, OnDestroy, OnInit, Output, ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { GameMode, GameState } from '../../models/game.models';
import { GameEngineService } from '../../services/game-engine.service';
import { RendererService } from '../../services/renderer.service';
import { MultiplayerService } from '../../services/multiplayer.service';
import { AuthService } from '../../services/auth.service';
import { HighScoreService } from '../../services/highscore.service';

@Component({
  selector: 'app-game',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './game.component.html',
  styleUrls: ['./game.component.scss']
})
export class GameComponent implements OnInit, AfterViewInit, OnDestroy {
  @Input() mode: GameMode = 'single';
  @Input() roomId = '';
  @Output() gameOver = new EventEmitter<void>();
  @Output() back = new EventEmitter<void>();

  @ViewChild('canvasContainer') canvasContainer!: ElementRef<HTMLDivElement>;

  state: GameState | null = null;
  myTurn = true;
  showControls = true;

  /** Score submission feedback */
  scoreSaved = false;
  scoreNewBest = false;
  loggedIn = false;

  private subs: Subscription[] = [];
  private gameOverEmitted = false;

  constructor(
    private gameEngine: GameEngineService,
    private renderer: RendererService,
    public multiplayer: MultiplayerService,
    private auth: AuthService,
    private highScore: HighScoreService
  ) {}

  ngOnInit(): void {
    this.loggedIn = !!this.auth.currentUser;

    if (this.mode === 'single') {
      this.gameEngine.initGame('single');
      this.myTurn = true;

      this.subs.push(
        this.gameEngine.getState$().subscribe(state => {
          this.state = state;
          this.renderer.updateState(state);
          if (state.gameOver && !this.gameOverEmitted) {
            this.gameOverEmitted = true;
            this.submitScore(state);
            this.gameOver.emit();
          }
        })
      );

      this.gameEngine.startAutoTick();
    } else {
      this.multiplayer.connect();

      this.subs.push(
        this.multiplayer.gameState$.subscribe(state => {
          if (state) {
            this.state = state;
            this.renderer.updateState(state);
            if (state.gameOver && !this.gameOverEmitted) {
              this.gameOverEmitted = true;
              this.submitScore(state);
              this.gameOver.emit();
            }
          }
        })
      );

      this.subs.push(
        this.multiplayer.myTurn$.subscribe(turn => {
          this.myTurn = turn;
        })
      );

      this.subs.push(
        this.multiplayer.gameOver$.subscribe(result => {
          if (result && !this.gameOverEmitted) {
            this.gameOverEmitted = true;
            this.gameOver.emit();
          }
        })
      );
    }
  }

  private submitScore(state: GameState): void {
    if (!this.auth.currentUser) return;
    this.highScore.submitScore(state.score, state.linesCleared, state.level)
      .then(isNewBest => {
        this.scoreSaved = true;
        this.scoreNewBest = isNewBest;
      })
      .catch(() => { /* silently ignore network errors */ });
  }

  ngAfterViewInit(): void {
    if (this.canvasContainer?.nativeElement) {
      this.renderer.init(this.canvasContainer.nativeElement);
      if (this.state) {
        this.renderer.updateState(this.state);
      }
    }
  }

  ngOnDestroy(): void {
    this.gameEngine.stopAutoTick();
    this.renderer.dispose();
    if (this.mode === 'multi') {
      this.multiplayer.disconnect();
    }
    this.subs.forEach(s => s.unsubscribe());
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
      event.preventDefault();
    }

    if (!this.myTurn) return;
    if (this.state?.gameOver) return;

    switch (event.code) {
      case 'ArrowLeft':  this.moveLeft(); break;
      case 'ArrowRight': this.moveRight(); break;
      case 'ArrowUp':    this.moveBack(); break;
      case 'ArrowDown':  this.moveForward(); break;
      case 'Space':      this.drop(); break;
      case 'KeyQ':       this.rotateZL(); break;
      case 'KeyE':       this.rotateZR(); break;
      case 'KeyW':       this.rotateXU(); break;
      case 'KeyS':       this.rotateXD(); break;
      case 'KeyA':       this.rotateYL(); break;
      case 'KeyD':       this.rotateYR(); break;
    }
  }

  @HostListener('window:resize')
  onResize(): void {
    this.renderer.resize();
  }

  moveLeft(): void {
    if (this.mode === 'single') this.gameEngine.movePiece(-1, 0);
    else if (this.myTurn) this.multiplayer.sendMove(-1, 0);
  }

  moveRight(): void {
    if (this.mode === 'single') this.gameEngine.movePiece(1, 0);
    else if (this.myTurn) this.multiplayer.sendMove(1, 0);
  }

  moveForward(): void {
    if (this.mode === 'single') this.gameEngine.movePiece(0, 1);
    else if (this.myTurn) this.multiplayer.sendMove(0, 1);
  }

  moveBack(): void {
    if (this.mode === 'single') this.gameEngine.movePiece(0, -1);
    else if (this.myTurn) this.multiplayer.sendMove(0, -1);
  }

  rotateZL(): void {
    if (this.mode === 'single') this.gameEngine.rotatePiece('z', 1);
    else if (this.myTurn) this.multiplayer.sendRotate('z', 1);
  }

  rotateZR(): void {
    if (this.mode === 'single') this.gameEngine.rotatePiece('z', -1);
    else if (this.myTurn) this.multiplayer.sendRotate('z', -1);
  }

  rotateXU(): void {
    if (this.mode === 'single') this.gameEngine.rotatePiece('x', 1);
    else if (this.myTurn) this.multiplayer.sendRotate('x', 1);
  }

  rotateXD(): void {
    if (this.mode === 'single') this.gameEngine.rotatePiece('x', -1);
    else if (this.myTurn) this.multiplayer.sendRotate('x', -1);
  }

  rotateYL(): void {
    if (this.mode === 'single') this.gameEngine.rotatePiece('y', 1);
    else if (this.myTurn) this.multiplayer.sendRotate('y', 1);
  }

  rotateYR(): void {
    if (this.mode === 'single') this.gameEngine.rotatePiece('y', -1);
    else if (this.myTurn) this.multiplayer.sendRotate('y', -1);
  }

  drop(): void {
    if (this.mode === 'single') this.gameEngine.hardDrop();
    else if (this.myTurn) this.multiplayer.sendDrop();
  }

  restartGame(): void {
    if (this.mode === 'single') {
      this.gameOverEmitted = false;
      this.scoreSaved = false;
      this.scoreNewBest = false;
      this.gameEngine.initGame('single');
      this.gameEngine.startAutoTick();
    }
  }

  onBack(): void {
    this.back.emit();
  }
}
