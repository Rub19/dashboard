import type { Track } from '../music/types/music.js';

export type BattlePhase = 'lobby' | 'pick' | 'duel' | 'verdict' | 'results' | 'closed';
export type DuelStage = 'holder' | 'challenger' | 'vote';
export type DuelSide = 'holder' | 'challenger';

export interface Seat {
  id: string;
  name: string;
  avatar: string | null;
}

export interface Pick {
  userId: string;
  track: Track;
  start: number;
}

interface Duel {
  holder: Pick;
  challenger: Pick;
  stage: DuelStage;
  streak: number;
  votes: Map<string, DuelSide>;
  winner: DuelSide | null;
}

export interface BattleAudio {
  play(track: Track, start: number): Promise<boolean>;
  end(): Promise<void>;
  alive(): boolean;
}

export const TIMING = { pick: 75_000, clip: 20_000, reminder: 8_000, vote: 12_000, verdict: 5_000 };
export const MAX_SEATS = 8;
export const ROUNDS = 3;

export const THEMES = [
  'Une balade de nuit',
  'Le titre qui réveille tout le monde',
  'Un classique que personne ne passe',
  'La bande-son d’un film',
  'Le morceau honteux que tu adores',
  'Un titre pour l’été',
  'La chanson qui rend nostalgique',
  'Le meilleur refrain',
  'Un titre d’avant 2010',
  'La découverte du moment',
  'Le son d’avant-match',
  'Un duo inoubliable',
];

export class AuxBattle {
  public phase: BattlePhase = 'lobby';
  public seats: Seat[] = [];
  public round = 0;
  public theme = '';
  public deadline = 0;
  public duel: Duel | null = null;
  public readonly crowns = new Map<string, number>();
  public readonly setlist: Pick[] = [];
  public longestHold: { userId: string; count: number } | null = null;
  public closest: { winnerId: string; loserId: string; votes: [number, number] } | null = null;
  public upset: { userId: string; count: number } | null = null;
  public roundWinner: string | null = null;
  private picks = new Map<string, Pick>();
  private line: Pick[] = [];
  private themes: string[];
  private busy = false;

  constructor(
    public readonly hostId: string,
    private readonly audio: BattleAudio,
    private readonly random: () => number = Math.random
  ) {
    this.themes = [...THEMES];
    this.mix(this.themes);
  }

  private mix<T>(list: T[]): void {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
  }

  public sit(seat: Seat): boolean {
    if (this.phase !== 'lobby' || this.seats.length >= MAX_SEATS || this.seats.some((s) => s.id === seat.id)) return false;
    this.seats.push(seat);
    return true;
  }

  public leave(userId: string): boolean {
    const before = this.seats.length;
    this.seats = this.seats.filter((s) => s.id !== userId);
    this.picks.delete(userId);
    this.line = this.line.filter((p) => p.userId !== userId);
    return this.seats.length < before;
  }

  public start(now: number): boolean {
    if (this.phase !== 'lobby' || this.seats.length < 2) return false;
    this.nextRound(now);
    return true;
  }

  private nextRound(now: number): void {
    this.round += 1;
    this.theme = this.themes[(this.round - 1) % this.themes.length];
    this.picks.clear();
    this.duel = null;
    this.roundWinner = null;
    this.phase = 'pick';
    this.deadline = now + TIMING.pick;
  }

  public pick(userId: string, track: Track, start: number): boolean {
    if (this.phase !== 'pick' || !this.seats.some((s) => s.id === userId)) return false;
    const latest = Math.max(0, (track.duration || 0) - TIMING.clip / 1000);
    this.picks.set(userId, { userId, track, start: Math.max(0, Math.min(latest, Math.floor(start) || 0)) });
    return true;
  }

  public pickOf(userId: string): Pick | null {
    return this.picks.get(userId) ?? null;
  }

  public lockedIds(): string[] {
    return [...this.picks.keys()];
  }

  public vote(userId: string, side: DuelSide): boolean {
    if (this.phase !== 'duel' || !this.duel || this.duel.stage === 'holder') return false;
    if (userId === this.duel.holder.userId || userId === this.duel.challenger.userId) return false;
    this.duel.votes.set(userId, side);
    return true;
  }

  public tally(): Record<DuelSide, string[]> {
    const out: Record<DuelSide, string[]> = { holder: [], challenger: [] };
    for (const [id, side] of this.duel?.votes ?? []) out[side].push(id);
    return out;
  }

  public async tick(now: number): Promise<boolean> {
    if (this.busy || this.phase === 'lobby' || this.phase === 'results' || this.phase === 'closed') return false;
    if (this.phase === 'duel' && !this.audio.alive()) {
      await this.finish();
      return true;
    }
    const everyoneIn = this.phase === 'pick' && this.seats.length > 0 && this.seats.every((s) => this.picks.has(s.id));
    if (now < this.deadline && !everyoneIn) return false;
    this.busy = true;
    try {
      if (this.phase === 'pick') await this.openRound(now);
      else if (this.phase === 'duel') await this.advanceDuel(now);
      else await this.afterVerdict(now);
    } finally {
      this.busy = false;
    }
    return true;
  }

  private async openRound(now: number): Promise<void> {
    this.line = [...this.picks.values()];
    this.mix(this.line);
    if (this.line.length === 0) {
      await this.finish();
      return;
    }
    if (this.line.length === 1) {
      this.setlist.push(this.line[0]);
      await this.crown(this.line[0].userId, now);
      return;
    }
    const holder = this.line.shift()!;
    this.setlist.push(holder);
    await this.openDuel(holder, 0, now);
  }

  private async openDuel(holder: Pick, streak: number, now: number): Promise<void> {
    const challenger = this.line.shift()!;
    this.setlist.push(challenger);
    this.duel = { holder, challenger, stage: 'holder', streak, votes: new Map(), winner: null };
    this.phase = 'duel';
    this.deadline = now + (streak > 0 ? TIMING.reminder : TIMING.clip);
    if (!(await this.audio.play(holder.track, holder.start))) this.deadline = now;
  }

  private async advanceDuel(now: number): Promise<void> {
    const duel = this.duel!;
    if (duel.stage === 'holder') {
      duel.stage = 'challenger';
      this.deadline = now + TIMING.clip;
      if (!(await this.audio.play(duel.challenger.track, duel.challenger.start))) this.deadline = now;
      return;
    }
    if (duel.stage === 'challenger') {
      duel.stage = 'vote';
      this.deadline = now + TIMING.vote;
      return;
    }
    const { holder, challenger } = this.tally();
    duel.winner = challenger.length > holder.length ? 'challenger' : 'holder';
    const votes: [number, number] = [Math.max(holder.length, challenger.length), Math.min(holder.length, challenger.length)];
    if (votes[0] && (!this.closest || votes[0] - votes[1] < this.closest.votes[0] - this.closest.votes[1])) {
      const ids = [duel.holder.userId, duel.challenger.userId];
      if (duel.winner === 'challenger') ids.reverse();
      this.closest = { winnerId: ids[0], loserId: ids[1], votes };
    }
    if (duel.winner === 'challenger' && duel.streak > (this.upset?.count ?? 1)) this.upset = { userId: duel.challenger.userId, count: duel.streak };
    this.phase = 'verdict';
    this.deadline = now + TIMING.verdict;
  }

  private async afterVerdict(now: number): Promise<void> {
    const duel = this.duel;
    if (!duel || this.roundWinner) {
      if (this.round >= ROUNDS || this.seats.length < 2) await this.finish();
      else this.nextRound(now);
      return;
    }
    const kept = duel.winner === 'holder';
    const winner = kept ? duel.holder : duel.challenger;
    const streak = kept ? duel.streak + 1 : 1;
    if (!this.longestHold || streak > this.longestHold.count) this.longestHold = { userId: winner.userId, count: streak };
    if (this.line.length > 0) await this.openDuel(winner, streak, now);
    else await this.crown(winner.userId, now);
  }

  private async crown(userId: string, now: number): Promise<void> {
    this.crowns.set(userId, (this.crowns.get(userId) ?? 0) + 1);
    this.roundWinner = userId;
    this.phase = 'verdict';
    this.deadline = now + TIMING.verdict;
  }

  private async finish(): Promise<void> {
    this.phase = 'results';
    this.deadline = 0;
    await this.audio.end();
  }

  public async close(): Promise<void> {
    this.phase = 'closed';
    await this.audio.end();
  }

  public standings(): Array<{ seat: Seat; crowns: number }> {
    return this.seats.map((seat) => ({ seat, crowns: this.crowns.get(seat.id) ?? 0 })).sort((a, b) => b.crowns - a.crowns);
  }
}
