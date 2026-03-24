import { Component, EventEmitter, OnDestroy, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { RoomInfo } from '../../models/game.models';
import { MultiplayerService } from '../../services/multiplayer.service';

type LobbyTab = 'create' | 'join';

@Component({
  selector: 'app-lobby',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './lobby.component.html',
  styleUrls: ['./lobby.component.scss']
})
export class LobbyComponent implements OnInit, OnDestroy {
  @Output() roomReady = new EventEmitter<string>();
  @Output() back = new EventEmitter<void>();

  playerName = '';
  roomIdInput = '';
  activeTab: LobbyTab = 'create';
  creating = false;
  joining = false;
  copied = false;
  room: RoomInfo | null = null;
  error = '';

  private subs: Subscription[] = [];

  constructor(public multiplayer: MultiplayerService) {}

  ngOnInit(): void {
    this.subs.push(
      this.multiplayer.roomInfo$.subscribe(room => {
        this.room = room;
        this.creating = false;
        this.joining = false;

        if (room && room.players.length === 2) {
          this.roomReady.emit(room.id);
        }
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.forEach(s => s.unsubscribe());
  }

  setTab(tab: LobbyTab): void {
    this.activeTab = tab;
    this.error = '';
  }

  createRoom(): void {
    if (!this.playerName.trim()) {
      this.error = 'Please enter your name';
      return;
    }
    this.error = '';
    this.creating = true;
    this.multiplayer.connect();
    this.multiplayer.createRoom(this.playerName.trim());
  }

  joinRoom(): void {
    if (!this.playerName.trim()) {
      this.error = 'Please enter your name';
      return;
    }
    if (!this.roomIdInput.trim()) {
      this.error = 'Please enter a room ID';
      return;
    }
    this.error = '';
    this.joining = true;
    this.multiplayer.connect();
    this.multiplayer.joinRoom(this.roomIdInput.trim().toUpperCase(), this.playerName.trim());
  }

  copyRoomId(): void {
    if (!this.room) return;
    navigator.clipboard.writeText(this.room.id).then(() => {
      this.copied = true;
      setTimeout(() => { this.copied = false; }, 2000);
    }).catch(() => {
      // Fallback for older browsers
      const el = document.createElement('textarea');
      el.value = this.room!.id;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      this.copied = true;
      setTimeout(() => { this.copied = false; }, 2000);
    });
  }

  onBack(): void {
    this.multiplayer.disconnect();
    this.back.emit();
  }
}
