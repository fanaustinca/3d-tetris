import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { io, Socket } from 'socket.io-client';
import { GameState, RoomInfo } from '../models/game.models';

@Injectable({ providedIn: 'root' })
export class MultiplayerService {
  private socket: Socket | null = null;

  myId$ = new BehaviorSubject<string>('');
  roomInfo$ = new BehaviorSubject<RoomInfo | null>(null);
  gameState$ = new BehaviorSubject<GameState | null>(null);
  myTurn$ = new BehaviorSubject<boolean>(false);
  gameOver$ = new BehaviorSubject<{ scores: Record<string, number> } | null>(null);

  connect(): void {
    if (this.socket?.connected) return;

    this.socket = io(window.location.origin, {
      transports: ['websocket', 'polling']
    });

    this.socket.on('connect', () => {
      this.myId$.next(this.socket!.id ?? '');
    });

    this.socket.on('room_joined', (data: { room: RoomInfo }) => {
      this.roomInfo$.next(data.room);
      this.myTurn$.next(data.room.currentTurn === this.socket?.id);
    });

    this.socket.on('player_joined', (data: { room: RoomInfo }) => {
      this.roomInfo$.next(data.room);
    });

    this.socket.on('game_start', (data: { gameState: GameState; currentTurn: string }) => {
      this.gameState$.next(data.gameState);
      this.myTurn$.next(data.currentTurn === this.socket?.id);
    });

    this.socket.on('game_update', (data: { gameState: GameState; currentTurn: string }) => {
      this.gameState$.next(data.gameState);
      this.myTurn$.next(data.currentTurn === this.socket?.id);
    });

    this.socket.on('your_turn', () => {
      this.myTurn$.next(true);
    });

    this.socket.on('game_over', (data: { scores: Record<string, number> }) => {
      this.gameOver$.next(data);
    });

    this.socket.on('player_left', () => {
      console.warn('Other player left the room');
    });

    this.socket.on('error', (data: { message: string }) => {
      console.error('Socket error:', data.message);
    });

    this.socket.on('disconnect', () => {
      this.myId$.next('');
    });
  }

  createRoom(playerName: string): void {
    if (!this.socket) {
      console.error('Socket not connected');
      return;
    }
    this.socket.emit('create_room', { playerName });
  }

  joinRoom(roomId: string, playerName: string): void {
    if (!this.socket) {
      console.error('Socket not connected');
      return;
    }
    this.socket.emit('join_room', { roomId, playerName });
  }

  setReady(): void {
    this.socket?.emit('ready');
  }

  sendMove(dx: number, dy: number): void {
    this.socket?.emit('move', { dx, dy });
  }

  sendRotate(axis: 'x' | 'y' | 'z', dir: 1 | -1): void {
    this.socket?.emit('rotate', { axis, dir });
  }

  sendDrop(): void {
    this.socket?.emit('drop');
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.roomInfo$.next(null);
    this.gameState$.next(null);
    this.myTurn$.next(false);
    this.gameOver$.next(null);
  }

  getMyId(): string {
    return this.socket?.id ?? '';
  }
}
