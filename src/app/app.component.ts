import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GamePhase, GameMode } from './models/game.models';
import { MenuComponent } from './components/menu/menu.component';
import { LobbyComponent } from './components/lobby/lobby.component';
import { GameComponent } from './components/game/game.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, MenuComponent, LobbyComponent, GameComponent],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent {
  phase: GamePhase = 'menu';
  mode: GameMode = 'single';
  roomId = '';
  playerName = '';

  onPlaySingle(): void {
    this.mode = 'single';
    this.phase = 'game';
  }

  onPlayMulti(): void {
    this.mode = 'multi';
    this.phase = 'lobby';
  }

  onRoomReady(roomId: string): void {
    this.roomId = roomId;
    this.phase = 'game';
  }

  onGameOver(): void {
    this.phase = 'gameover';
    setTimeout(() => {
      this.phase = 'menu';
    }, 3000);
  }

  onBackToMenu(): void {
    this.phase = 'menu';
  }
}
