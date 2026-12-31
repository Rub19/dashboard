import type { Guild, GuildMember } from 'discord.js';
import { lastFmService } from '../../lastfm/services/lastfmService.js';
import { lastFmStorage } from '../../lastfm/storage/lastfmStorage.js';
import { trg } from '../../../utils/tr.js';
import { musicProviderManager } from '../providers/musicProvider.js';
import type { Track } from '../types/music.js';
import { musicService } from './musicService.js';

const SIZE = 20;

export function pickJam<T extends { artist: string }>(list: T[], title: (t: T) => string, random: () => number = Math.random): T[] {
  const seen = new Set<string>();
  const unique = list.filter((t) => {
    const key = `${t.artist} ${title(t)}`.trim().toLowerCase();
    if (!title(t) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return unique
    .map((t) => ({ t, r: random() }))
    .sort((a, b) => a.r - b.r)
    .slice(0, SIZE)
    .map(({ t }) => t);
}

async function fromLastFm(member: GuildMember): Promise<Track[]> {
  const username = lastFmStorage.getUsername(member.id);
  if (!username) return [];
  const [recent, top] = await Promise.all([lastFmService.getRecentTracks(username, 30), lastFmService.getTopTracks(username, '1month', 30)]);
  const picks = pickJam([...recent, ...top], (t) => t.name);
  const by = { id: member.id, tag: member.user.tag, avatar: member.user.displayAvatarURL() };
  const tracks: Track[] = [];
  for (let i = 0; i < picks.length; i += 5) {
    const found = await Promise.all(picks.slice(i, i + 5).map((t) => musicProviderManager.search(`${t.artist} ${t.name}`, by, 1).catch(() => [])));
    tracks.push(...found.flatMap((r) => r.slice(0, 1)));
  }
  return tracks;
}

export async function startJam(guild: Guild, member: GuildMember, textChannelId: string | null): Promise<{ ok: true; first: Track; count: number; lastfm: boolean } | { ok: false; error: string }> {
  const listened = await fromLastFm(member);
  const tracks = listened.length ? listened : pickJam([...musicService.getFavorites(guild.id, member.id), ...musicService.getHistory(guild.id)], (t) => t.title);
  if (!tracks.length) return { ok: false, error: trg(guild, 'Aucun titre pour lancer la soirée : ajoute des favoris ou relie ton compte avec `/lastfm login`.') };
  const res = await musicService.play(guild, member, '', { tracks, textChannelId });
  if (!res.success || !res.track) return { ok: false, error: res.error ?? trg(guild, 'Échec du lancement audio.') };
  return { ok: true, first: res.track, count: res.playlistCount ?? 1, lastfm: listened.length > 0 };
}
