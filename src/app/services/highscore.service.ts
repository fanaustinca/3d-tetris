import { Injectable } from '@angular/core';
import {
  getFirestore, Firestore, doc, getDoc, setDoc,
  collection, query, orderBy, limit, getDocs
} from 'firebase/firestore';
import { AuthService } from './auth.service';

export interface HighScore {
  userId: string;
  displayName: string;
  photoURL: string;
  score: number;
  linesCleared: number;
  level: number;
  updatedAt: number; // epoch ms
}

@Injectable({ providedIn: 'root' })
export class HighScoreService {
  private db: Firestore;

  constructor(private auth: AuthService) {
    this.db = getFirestore(this.auth.getApp());
  }

  /** Save score only if it beats the user's current personal best. */
  async submitScore(score: number, linesCleared: number, level: number): Promise<boolean> {
    const user = this.auth.currentUser;
    if (!user) return false;

    const ref = doc(this.db, 'highscores', user.uid);
    const snap = await getDoc(ref);

    if (snap.exists() && (snap.data() as HighScore).score >= score) {
      return false; // not a personal best
    }

    const entry: HighScore = {
      userId: user.uid,
      displayName: user.displayName ?? 'Anonymous',
      photoURL: user.photoURL ?? '',
      score,
      linesCleared,
      level,
      updatedAt: Date.now()
    };
    await setDoc(ref, entry);
    return true; // new personal best saved
  }

  /** Fetch top-10 scores ordered by score descending. */
  async getLeaderboard(): Promise<HighScore[]> {
    const q = query(
      collection(this.db, 'highscores'),
      orderBy('score', 'desc'),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data() as HighScore);
  }
}
