import { Component, EventEmitter, OnDestroy, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { User } from 'firebase/auth';
import { AuthService } from '../../services/auth.service';
import { LeaderboardComponent } from '../leaderboard/leaderboard.component';

@Component({
  selector: 'app-menu',
  standalone: true,
  imports: [CommonModule, LeaderboardComponent],
  templateUrl: './menu.component.html',
  styleUrls: ['./menu.component.scss']
})
export class MenuComponent implements OnInit, OnDestroy {
  @Output() playSingle = new EventEmitter<void>();
  @Output() playMulti = new EventEmitter<void>();

  user: User | null = null;
  showLeaderboard = false;
  signingIn = false;
  authError = '';

  private sub!: Subscription;

  constructor(public auth: AuthService) {}

  ngOnInit(): void {
    this.sub = this.auth.user$.subscribe(u => {
      this.user = u;
      this.signingIn = false;
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  async signIn(): Promise<void> {
    this.signingIn = true;
    this.authError = '';
    try {
      await this.auth.signInWithGoogle();
    } catch (e: any) {
      this.authError = e?.message ?? 'Sign-in failed';
      this.signingIn = false;
    }
  }

  async signOut(): Promise<void> {
    await this.auth.signOut();
  }

  toggleLeaderboard(): void {
    this.showLeaderboard = !this.showLeaderboard;
  }
}
