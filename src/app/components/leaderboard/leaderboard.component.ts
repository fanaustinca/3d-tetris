import { Component, OnInit, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HighScore, HighScoreService } from '../../services/highscore.service';

@Component({
  selector: 'app-leaderboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './leaderboard.component.html',
  styleUrls: ['./leaderboard.component.scss']
})
export class LeaderboardComponent implements OnInit {
  /** Highlight this userId's row */
  @Input() currentUserId: string | null = null;

  scores: HighScore[] = [];
  loading = true;

  constructor(private highScoreService: HighScoreService) {}

  ngOnInit(): void {
    this.highScoreService.getLeaderboard().then(scores => {
      this.scores = scores;
      this.loading = false;
    });
  }

  formatDate(epoch: number): string {
    return new Date(epoch).toLocaleDateString();
  }
}
