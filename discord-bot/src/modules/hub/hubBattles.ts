import type { Guild, GuildMember } from 'discord.js';
import { logger } from '../../utils/logger.js';
import { musicService } from '../music/services/musicService.js';
import { AuxBattle, type Pick } from './auxBattle.js';
import { imageRef, toCard } from './trackRegistry.js';

const IDLE = 30 * 60_000;

interface Room {
  battle: AuxBattle;
  touched: number;
}

const rooms = new Map<string, Room>();
let timer: NodeJS.Timeout | null = null;

function beat(): void {
  const now = Date.now();
  for (const [guildId, room] of rooms) {
    if (room.battle.phase === 'closed' || now - room.touched > IDLE) {
      if (room.battle.phase !== 'closed') void room.battle.close();
      rooms.delete(guildId);
      continue;
    }
    room.battle
      .tick(now)
      .then((moved) => {
        if (moved) room.touched = Date.now();
      })
      .catch((err) => logger.error('[Hub] Duel interrompu :', err));
  }
  if (!rooms.size && timer) {
    clearInterval(timer);
    timer = null;
  }
}

export function getBattle(guildId: string): AuxBattle | null {
  const room = rooms.get(guildId);
  if (!room || room.battle.phase === 'closed') return null;
  return room.battle;
}

export const touchBattle = (guildId: string): void => {
  const room = rooms.get(guildId);
  if (room) room.touched = Date.now();
};

export const isBattlePlaying = (guildId: string): boolean => {
  const b = getBattle(guildId);
  return Boolean(b && (b.phase === 'duel' || b.phase === 'verdict'));
};

export async function openBattle(guild: Guild, member: GuildMember): Promise<AuxBattle | null> {
  if (getBattle(guild.id)) return null;
  const player = musicService.getPlayer(guild.id, true)!;
  const voice = member.voice.channel;
  if (!player.playClip || !voice) return null;
  if (!player.getState().voiceChannel && !(await player.connect(voice))) return null;
  const battle = new AuxBattle(member.id, {
    play: async (track, start) => (await player.playClip?.(track, start)) ?? false,
    end: async () => {
      await player.endClips?.();
    },
    alive: () => Boolean(player.getState().voiceChannel),
  });
  rooms.set(guild.id, { battle, touched: Date.now() });
  timer ??= setInterval(beat, 500);
  return battle;
}

export const seatOf = (m: GuildMember) => ({ id: m.id, name: m.displayName, avatar: m.displayAvatarURL({ size: 128, extension: 'png' }) });

export function battleView(battle: AuxBattle, userId: string) {
  const card = (p: Pick) => ({ userId: p.userId, start: p.start, track: toCard(p.track) });
  const d = battle.duel;
  const own = battle.pickOf(userId);
  const done = battle.phase === 'results';
  return {
    phase: battle.phase,
    hostId: battle.hostId,
    round: battle.round,
    theme: battle.theme,
    deadline: battle.deadline,
    now: Date.now(),
    seats: battle.seats.map((s) => ({ ...s, avatar: imageRef(s.avatar), crowns: battle.crowns.get(s.id) ?? 0 })),
    locked: battle.lockedIds(),
    mine: own ? card(own) : null,
    duel: d && (battle.phase === 'duel' || battle.phase === 'verdict')
      ? {
          stage: d.stage,
          streak: d.streak,
          holder: card(d.holder),
          challenger: d.stage === 'holder' && battle.phase === 'duel' ? null : card(d.challenger),
          challengerId: d.challenger.userId,
          votes: battle.tally(),
          winner: d.winner,
        }
      : null,
    roundWinner: battle.roundWinner,
    standings: done ? battle.standings().map((s) => ({ id: s.seat.id, crowns: s.crowns })) : [],
    longestHold: done ? battle.longestHold : null,
    closest: done ? battle.closest : null,
    upset: done ? battle.upset : null,
    setlist: done ? battle.setlist.map(card) : [],
  };
}
