import type { Client, Message, MessageReaction, PartialMessageReaction, VoiceState } from 'discord.js';
import { statsQueries } from './statsQueries.js';
import { statsStorage, dayKey } from '../storage/statsStorage.js';
import { logger } from '../../../utils/logger.js';

const STREAK_STEPS = new Set([3, 7, 14, 30, 50, 100, 200, 365]);
const RATIO = /\bratio\b/i;
const MAX_DUO_ROOM = 25;

interface VoiceSession {
  channelId: string;
  lastCreditAt: number;
}

/**
 * Collecte des statistiques : messages, temps vocal (tous les salons vocaux, pas seulement les salons temporaires),
 * arrivées / départs et nombre de membres. Rien n'est compté tant que le module est désactivé sur le serveur.
 */
class StatsCollector {
  private sessions = new Map<string, VoiceSession>(); // `${guildId}:${userId}`
  private client: Client | null = null;
  private ticker: NodeJS.Timeout | null = null;
  private lastDay = dayKey();

  /** Reprend les sessions vocales déjà en cours au démarrage du bot, puis lance le crédit périodique (chaque minute). */
  public init(client: Client): void {
    this.client = client;
    const now = Date.now();
    for (const guild of client.guilds.cache.values()) {
      for (const state of guild.voiceStates.cache.values()) {
        if (state.channelId && state.member && !state.member.user.bot && state.channelId !== guild.afkChannelId) {
          this.sessions.set(`${guild.id}:${state.id}`, { channelId: state.channelId, lastCreditAt: now });
        }
      }
    }
    if (this.ticker) clearInterval(this.ticker);
    this.ticker = setInterval(() => this.tick(), 60_000);
    this.ticker.unref?.();
    logger.info(`[Stats] Collecte initialisée (${this.sessions.size} session(s) vocale(s) en cours).`);
  }

  public recordMessage(message: Message): void {
    if (!message.guild || message.author.bot) return;
    const guildId = message.guild.id;
    if (!statsStorage.isEnabled(guildId)) return;
    const d = statsStorage.day(guildId);
    const user = message.author.id;
    const channel = message.channelId;
    d.messages += 1;
    d.byHour[new Date().getUTCHours()] += 1;
    d.byChannel[channel] = (d.byChannel[channel] ?? 0) + 1;
    if (statsStorage.isPrivate(user)) return;
    d.byUser[user] = (d.byUser[user] ?? 0) + 1;
    statsStorage.bumpPair(d.byUserChannel, `${user}|${channel}`, 1);
    const streak = Math.max(0, ...[...(message.mentions?.users.values() ?? [])].slice(0, 5).map((u) => (u.bot ? 0 : this.recordTalk(guildId, user, u.id))));
    if (STREAK_STEPS.has(streak) && statsStorage.getConfig(guildId).streakReactions) void message.react('🔥').catch(() => null);
  }

  public recordTalk(guildId: string, from: string, to: string): number {
    if (from === to || statsStorage.isPrivate(from) || statsStorage.isPrivate(to)) return 0;
    const { talks } = statsStorage.day(guildId);
    const key = `${from}|${to}`;
    const first = !(key in talks);
    statsStorage.bumpPair(talks, key, 1);
    return first && `${to}|${from}` in talks ? statsQueries.streakOf(guildId, from, to) : 0;
  }

  public async onReaction(reaction: MessageReaction | PartialMessageReaction): Promise<void> {
    const { guildId } = reaction.message;
    if (!guildId || !statsStorage.isEnabled(guildId)) return;
    const message = reaction.message.partial ? await reaction.message.fetch().catch(() => null) : reaction.message;
    if (!message?.reference?.messageId || message.author.bot || !RATIO.test(message.content)) return;
    if (Date.now() - message.createdTimestamp > 86_400_000 || statsStorage.isPrivate(message.author.id)) return;
    const days = [dayKey(message.createdAt), dayKey()];
    if (days.some((day) => message.id in (statsStorage.peekDay(guildId, day)?.ratios ?? {}))) return;
    const target = await message.fetchReference().catch(() => null);
    if (!target || target.author.id === message.author.id) return;
    const best = (m: Message) => Math.max(0, ...m.reactions.cache.map((r) => r.count ?? 0));
    if (best(message) < 2 || best(message) <= best(target)) return;
    statsStorage.day(guildId).ratios[message.id] = message.author.id;
    const { ratioCallout } = statsStorage.getConfig(guildId);
    if (!ratioCallout) return;
    const content = ratioCallout.replaceAll('{membre}', () => `<@${message.author.id}>`).replaceAll('{cible}', () => `<@${target.author.id}>`);
    await message.reply({ content: content.slice(0, 2000), allowedMentions: { parse: [], repliedUser: false } }).catch(() => null);
  }

  public recordDuos(guildId: string, userIds: string[], seconds: number): void {
    const ids = userIds.filter((id) => !statsStorage.isPrivate(id)).sort();
    if (ids.length < 2 || ids.length > MAX_DUO_ROOM || !statsStorage.isEnabled(guildId)) return;
    const { duos } = statsStorage.day(guildId);
    ids.forEach((a, n) => ids.slice(n + 1).forEach((b) => statsStorage.bumpPair(duos, `${a}|${b}`, seconds)));
  }

  public recordJoin(guildId: string, memberCount?: number): void {
    if (!statsStorage.isEnabled(guildId)) return;
    const d = statsStorage.day(guildId);
    d.joins += 1;
    if (memberCount !== undefined) d.members = memberCount;
  }

  public recordLeave(guildId: string, memberCount?: number): void {
    if (!statsStorage.isEnabled(guildId)) return;
    const d = statsStorage.day(guildId);
    d.leaves += 1;
    if (memberCount !== undefined) d.members = memberCount;
  }

  /** Crédite `seconds` de vocal à un membre dans un salon (jour courant). */
  public recordVoiceSeconds(guildId: string, channelId: string, userId: string, seconds: number, at = new Date()): void {
    if (seconds <= 0 || !statsStorage.isEnabled(guildId)) return;
    const d = statsStorage.day(guildId, dayKey(at));
    d.voiceSec += seconds;
    d.voiceByHour[at.getUTCHours()] += seconds;
    d.voiceByChannel[channelId] = (d.voiceByChannel[channelId] ?? 0) + seconds;
    if (statsStorage.isPrivate(userId)) return;
    d.voiceByUser[userId] = (d.voiceByUser[userId] ?? 0) + seconds;
    statsStorage.bumpPair(d.voiceByUserChannel, `${userId}|${channelId}`, seconds);
  }

  /** À brancher sur VoiceStateUpdate : ouvre, ferme ou déplace la session vocale du membre. */
  public onVoiceStateUpdate(oldState: VoiceState, newState: VoiceState): void {
    const member = newState.member ?? oldState.member;
    if (!member || member.user.bot) return;
    const guild = newState.guild;
    const key = `${guild.id}:${member.id}`;
    const now = Date.now();
    const session = this.sessions.get(key);
    const nextChannel = newState.channelId && newState.channelId !== guild.afkChannelId ? newState.channelId : null;

    if (session && session.channelId === nextChannel) return; // mute / deaf / caméra : le salon ne change pas

    if (session) {
      this.recordVoiceSeconds(guild.id, session.channelId, member.id, Math.round((now - session.lastCreditAt) / 1000));
      this.sessions.delete(key);
    }
    if (nextChannel) this.sessions.set(key, { channelId: nextChannel, lastCreditAt: now });
  }

  /** Crédit périodique des sessions en cours (une longue session apparaît au fil de l'eau) + nombre de membres du jour. */
  private tick(): void {
    const now = Date.now();
    const rooms = new Map<string, string[]>();
    for (const [key, session] of this.sessions) {
      const [guildId, userId] = key.split(':');
      const room = `${guildId}:${session.channelId}`;
      rooms.set(room, [...(rooms.get(room) ?? []), userId]);
      this.recordVoiceSeconds(guildId, session.channelId, userId, Math.round((now - session.lastCreditAt) / 1000));
      session.lastCreditAt = now;
    }
    for (const [room, ids] of rooms) this.recordDuos(room.split(':')[0], ids, 60);
    if (this.client) {
      for (const guild of this.client.guilds.cache.values()) {
        if (statsStorage.isEnabled(guild.id)) statsStorage.day(guild.id).members = guild.memberCount;
      }
    }
    const today = dayKey();
    if (today !== this.lastDay) {
      this.lastDay = today;
      statsStorage.prune();
    }
  }

  public activeVoiceSessions(): number {
    return this.sessions.size;
  }
}

export const statsCollector = new StatsCollector();
