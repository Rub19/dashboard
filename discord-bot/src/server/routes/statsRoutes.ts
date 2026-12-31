import express, { Request, Response } from 'express';
import { Client, Guild } from 'discord.js';
import { z } from 'zod';
import { statsStorage } from '../../modules/stats/storage/statsStorage.js';
import { statsQueries } from '../../modules/stats/services/statsQueries.js';
import { statsCollector } from '../../modules/stats/services/statsCollector.js';
import { emitConfigUpdated } from '../../services/syncConfigEmitter.js';
import type { RankedEntry } from '../../modules/stats/types/stats.js';
import { trq } from '../../utils/tr.js';
import { channelName } from '../../utils/hiddenChannels.js';

const ALLOWED_DAYS = [7, 30, 60, 90, 180, 365];

function parseDays(raw: unknown): number {
  const n = Number(raw);
  return ALLOWED_DAYS.includes(n) ? n : 30;
}

/** Ajoute nom et avatar aux membres classés (ids inconnus : « Ancien membre »), et le nom aux salons. */
async function withMembers(guild: Guild | undefined, entries: RankedEntry[]) {
  return Promise.all(
    entries.map(async (e) => {
      const member = guild ? await guild.members.fetch(e.id).catch(() => null) : null;
      return { id: e.id, value: e.value, name: member?.displayName ?? 'Ancien membre', avatarUrl: member?.user.displayAvatarURL({ extension: 'png', size: 64 }) ?? null };
    })
  );
}

/** Noms et avatars de membres : d'abord le cache, puis une requête groupée (100 par 100) pour les absents. */
async function resolveMembers(guild: Guild | undefined, ids: string[]): Promise<Map<string, { name: string; avatarUrl: string | null }>> {
  const out = new Map<string, { name: string; avatarUrl: string | null }>();
  if (!guild) return out;
  const missing: string[] = [];
  for (const id of ids) {
    const m = guild.members.cache.get(id);
    if (m) out.set(id, { name: m.displayName, avatarUrl: m.user.displayAvatarURL({ extension: 'png', size: 64 }) });
    else missing.push(id);
  }
  for (let i = 0; i < missing.length; i += 100) {
    const fetched = await guild.members.fetch({ user: missing.slice(i, i + 100) }).catch(() => null);
    for (const m of fetched?.values() ?? []) out.set(m.id, { name: m.displayName, avatarUrl: m.user.displayAvatarURL({ extension: 'png', size: 64 }) });
  }
  return out;
}

async function withPairs(guild: Guild | undefined, entries: RankedEntry[]) {
  const names = await resolveMembers(guild, [...new Set(entries.flatMap((e) => e.id.split('|')))]);
  return entries.map((e) => ({ ...e, name: e.id.split('|').map((id) => names.get(id)?.name ?? 'Ancien membre').join(' & ') }));
}

function withChannels(guild: Guild | undefined, entries: RankedEntry[]) {
  return entries.map((e) => ({ id: e.id, value: e.value, name: channelName(guild?.channels.cache.get(e.id), 'salon supprimé', 'salon masqué') }));
}

/** API Dashboard du module Statistiques (derrière authMiddleware + createGuildAuthMiddleware, cf. server/index.ts). */
export function createStatsRouter(client: Client) {
  const router = express.Router({ mergeParams: true });

  router.get('/config', (req: Request, res: Response): void => {
    res.json({ config: statsStorage.getConfig(String(req.params.guildId)) });
  });

  router.put('/config', (req: Request, res: Response): void => {
    const guildId = String(req.params.guildId);
    const parsed = z.object({ enabled: z.boolean(), streakReactions: z.boolean(), ratioCallout: z.string().trim().max(300) }).partial().strict().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: trq('Configuration invalide'), details: parsed.error.flatten() });
      return;
    }
    const updated = statsStorage.updateConfig(guildId, parsed.data);
    emitConfigUpdated('stats', guildId, updated, 'DASHBOARD', req.user?.id);
    res.json({ success: true, config: updated });
  });

  router.get('/overview', async (req: Request, res: Response): Promise<void> => {
    const guildId = String(req.params.guildId);
    const guild = client.guilds.cache.get(guildId);
    const days = parseDays(req.query.days);
    const summary = statsQueries.summary(guildId, days, 10);
    res.json({
      config: statsStorage.getConfig(guildId),
      days,
      totals: summary.totals,
      series: summary.series,
      voiceSessionsNow: statsCollector.activeVoiceSessions(),
      memberCount: guild?.memberCount ?? null,
      growth: guild ? statsQueries.growth(guildId, days, guild.memberCount, guild.premiumSubscriptionCount ?? 0) : null,
      duos: await withPairs(guild, statsQueries.duos(guildId, days, 5)),
      streaks: await withPairs(guild, statsQueries.streaks(guildId, 5)),
      ratios: await withPairs(guild, statsQueries.ratios(guildId, days, 5)),
      topMembersMessages: await withMembers(guild, summary.topMembersMessages),
      topMembersVoice: await withMembers(guild, summary.topMembersVoice),
      topChannelsMessages: withChannels(guild, summary.topChannelsMessages),
      topChannelsVoice: withChannels(guild, summary.topChannelsVoice),
    });
  });

  /** Comparaison avec la période précédente, records, rythme de la semaine et carte de chaleur. */
  router.get('/insights', (req: Request, res: Response): void => {
    res.json(statsQueries.insights(String(req.params.guildId), parseDays(req.query.days)));
  });

  /** Podiums par catégorie (bavard, vocal, score, régularité, progression) avec pseudos et avatars. */
  router.get('/champions', async (req: Request, res: Response): Promise<void> => {
    const guildId = String(req.params.guildId);
    const guild = client.guilds.cache.get(guildId);
    const data = statsQueries.champions(guildId, parseDays(req.query.days));
    const ids = [...new Set(Object.values(data.categories).flatMap((list) => list.map((e) => e.id)))];
    const names = await resolveMembers(guild, ids);
    const decorate = (list: Array<{ id: string; value: number }>) => list.map((e) => ({ ...e, name: names.get(e.id)?.name ?? 'Ancien membre', avatarUrl: names.get(e.id)?.avatarUrl ?? null }));
    res.json({
      days: data.days,
      categories: Object.fromEntries(Object.entries(data.categories).map(([k, list]) => [k, decorate(list)])),
    });
  });

  /** Classement complet des membres (tri, recherche par nom, pagination). */
  router.get('/leaderboard', async (req: Request, res: Response): Promise<void> => {
    const guildId = String(req.params.guildId);
    const guild = client.guilds.cache.get(guildId);
    const sort = ['messages', 'voice', 'active', 'score'].includes(String(req.query.sort)) ? (String(req.query.sort) as 'messages' | 'voice' | 'active' | 'score') : 'messages';
    const q = String(req.query.q ?? '').trim().toLowerCase().slice(0, 40);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const board = statsQueries.leaderboard(guildId, parseDays(req.query.days), sort);

    // Sans recherche : on ne résout que la page demandée. Avec recherche : on résout les 500 premiers pour filtrer par nom.
    const pool = q ? board.rows.slice(0, 500) : board.rows.slice(offset, offset + limit);
    const names = await resolveMembers(guild, pool.map((r) => r.id));
    const decorated = pool.map((r, i) => ({ ...r, rank: (q ? board.rows.indexOf(r) : offset + i) + 1, name: names.get(r.id)?.name ?? 'Ancien membre', avatarUrl: names.get(r.id)?.avatarUrl ?? null }));
    const filtered = q ? decorated.filter((r) => r.name.toLowerCase().includes(q)) : decorated;
    res.json({
      sort,
      total: q ? filtered.length : board.rows.length,
      totals: { messages: board.totalMessages, voiceHours: board.totalVoiceHours, members: board.members },
      rows: q ? filtered.slice(offset, offset + limit) : filtered,
    });
  });

  router.get('/member/:userId', async (req: Request, res: Response): Promise<void> => {
    const guildId = String(req.params.guildId);
    const userId = String(req.params.userId);
    if (!/^\d{5,25}$/.test(userId)) {
      res.status(400).json({ error: trq('Identifiant de membre invalide') });
      return;
    }
    const guild = client.guilds.cache.get(guildId);
    const member = guild ? await guild.members.fetch(userId).catch(() => null) : null;
    const stats = statsQueries.member(guildId, userId);
    res.json({
      member: member ? { id: userId, name: member.displayName, avatarUrl: member.user.displayAvatarURL({ extension: 'png', size: 128 }), joinedAt: member.joinedAt?.toISOString() ?? null, createdAt: member.user.createdAt.toISOString() } : { id: userId, name: 'Ancien membre', avatarUrl: null, joinedAt: null, createdAt: null },
      windows: stats.windows,
      rank: stats.rank,
      topChannels: withChannels(guild, stats.topChannels),
      topVoiceChannels: withChannels(guild, stats.topVoiceChannels),
      series: stats.series,
    });
  });

  router.get('/channel/:channelId', async (req: Request, res: Response): Promise<void> => {
    const guildId = String(req.params.guildId);
    const guild = client.guilds.cache.get(guildId);
    const channelId = String(req.params.channelId);
    const stats = statsQueries.channel(guildId, channelId, parseDays(req.query.days));
    res.json({
      channel: { id: channelId, name: channelName(guild?.channels.cache.get(channelId), 'salon supprimé', 'salon masqué') },
      days: stats.days,
      totals: stats.totals,
      series: stats.series,
      topMembersMessages: await withMembers(guild, stats.topMembersMessages),
      topMembersVoice: await withMembers(guild, stats.topMembersVoice),
    });
  });

  router.delete('/data', (req: Request, res: Response): void => {
    const guildId = String(req.params.guildId);
    statsStorage.clearGuild(guildId);
    emitConfigUpdated('stats', guildId, statsStorage.getConfig(guildId), 'DASHBOARD', req.user?.id);
    res.json({ success: true });
  });

  return router;
}
