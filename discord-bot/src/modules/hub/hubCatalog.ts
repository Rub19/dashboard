import { createHash } from 'node:crypto';
import { logger } from '../../utils/logger.js';
import type { Track, TrackRequester } from '../music/types/music.js';
import { musicService } from '../music/services/musicService.js';
import { spotifyService } from '../spotify/services/spotifyService.js';
import { uniqueTracks } from './trackRegistry.js';

const HOUR = 3600_000;
const cache = new Map<string, { at: number; data: unknown }>();

async function deezer<T>(path: string): Promise<T | null> {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < HOUR) return hit.data as T;
  try {
    const res = await fetch(`https://api.deezer.com/${path}`, { signal: AbortSignal.timeout(6000) });
    const data = (await res.json()) as T & { error?: unknown };
    if (!res.ok || data.error) return null;
    if (cache.size > 400) cache.clear();
    cache.set(path, { at: Date.now(), data });
    return data;
  } catch (err) {
    logger.warn('[Hub] Catalogue Deezer injoignable :', (err as Error)?.message ?? err);
    return null;
  }
}

interface DeezerTrack {
  id: number;
  title: string;
  duration: number;
  artist: { id: number; name: string };
  album?: { title: string; cover_medium: string };
}

interface DeezerAlbum {
  id: number;
  title: string;
  cover_medium: string;
  artist: { name: string };
}

const fromDeezer = (t: DeezerTrack, by: TrackRequester, cover?: string): Track => ({
  id: `dz-${t.id}`,
  title: t.title,
  artist: t.artist.name,
  album: t.album?.title ?? null,
  duration: t.duration,
  thumbnail: t.album?.cover_medium ?? cover ?? '',
  url: `https://www.deezer.com/track/${t.id}`,
  source: 'CUSTOM',
  requestedBy: by,
  addedAt: new Date().toISOString(),
});

export interface Mix {
  id: string;
  kind: 'favorites' | 'late' | 'similar' | 'charts' | 'release' | 'playlist';
  title: string;
  sub: string;
  cover: string | null;
}

export interface Home {
  mine: Track[];
  last: Track[];
  everyone: Track[];
  mixes: Mix[];
  releases: Mix[];
}

const isNight = (iso: string): boolean => {
  const h = new Date(iso).getHours();
  return h >= 22 || h < 5;
};

const nightTracks = (guildId: string, userId: string): Track[] =>
  uniqueTracks(musicService.getHistory(guildId).filter((t) => t.requestedBy?.id === userId && isNight(t.addedAt)));

export async function buildHome(guildId: string, by: TrackRequester): Promise<Home> {
  const history = uniqueTracks(musicService.getHistory(guildId));
  const favorites = musicService.getFavorites(guildId, by.id);
  const mine = history.filter((t) => t.requestedBy?.id === by.id);
  const everyone = musicService
    .getStats(guildId)
    .topTracks.slice(0, 12)
    .map((s): Track => {
      const known = history.find((t) => t.title === s.title && t.artist === s.artist);
      return known ?? { id: `top-${createHash('sha1').update(`${s.title}|${s.artist}`).digest('hex').slice(0, 12)}`, title: s.title, artist: s.artist, duration: 0, thumbnail: s.thumbnail ?? '', url: '', source: 'CUSTOM', requestedBy: by, addedAt: new Date().toISOString() };
    });

  const count = new Map<string, number>();
  for (const t of [...favorites, ...mine]) {
    const name = t.artist.split(',')[0].trim();
    if (name) count.set(name, (count.get(name) ?? 0) + 1);
  }
  const artists = [...count].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name);
  const [charts, releases, lists, ...similar] = await Promise.all([
    deezer<{ data: DeezerTrack[] }>('chart/0/tracks?limit=40'),
    deezer<{ data: DeezerAlbum[] }>('editorial/0/selection'),
    deezer<{ data: Array<{ id: number; title: string; nb_tracks: number; picture_medium: string }> }>('chart/0/playlists?limit=6'),
    ...artists.map((name) => deezer<{ data: Array<{ id: number; name: string; picture_medium: string }> }>(`search/artist?limit=1&q=${encodeURIComponent(name)}`)),
  ]);

  const mixes: Mix[] = [];
  if (favorites.length) mixes.push({ id: 'favorites', kind: 'favorites', title: '', sub: String(favorites.length), cover: favorites[0].thumbnail });
  for (const s of similar) {
    const a = s?.data[0];
    if (a) mixes.push({ id: `similar-${a.id}`, kind: 'similar', title: a.name, sub: '', cover: a.picture_medium });
  }
  const night = nightTracks(guildId, by.id);
  if (night.length >= 3) mixes.push({ id: 'late', kind: 'late', title: '', sub: String(night.length), cover: night[0].thumbnail });
  if (charts?.data.length) mixes.push({ id: 'charts', kind: 'charts', title: '', sub: charts.data[0].artist.name, cover: charts.data[0].album?.cover_medium ?? null });
  for (const p of (lists?.data ?? []).slice(0, Math.max(0, 6 - mixes.length))) mixes.push({ id: `playlist-${p.id}`, kind: 'playlist', title: p.title, sub: String(p.nb_tracks), cover: p.picture_medium });
  return {
    mine: mine.slice(0, 8),
    last: history.slice(0, 25),
    everyone,
    mixes,
    releases: (releases?.data ?? []).slice(0, 12).map((a) => ({ id: `release-${a.id}`, kind: 'release', title: a.title, sub: a.artist.name, cover: a.cover_medium })),
  };
}

export async function mixTracks(id: string, guildId: string, by: TrackRequester): Promise<Track[]> {
  if (id === 'favorites') return musicService.getFavorites(guildId, by.id);
  if (id === 'late') return nightTracks(guildId, by.id);
  if (id === 'charts') return ((await deezer<{ data: DeezerTrack[] }>('chart/0/tracks?limit=40'))?.data ?? []).map((t) => fromDeezer(t, by));
  const m = id.match(/^(similar|release|playlist)-(\d{1,15})$/);
  if (!m) return [];
  if (m[1] === 'similar') return ((await deezer<{ data: DeezerTrack[] }>(`artist/${m[2]}/radio?limit=40`))?.data ?? []).map((t) => fromDeezer(t, by));
  if (m[1] === 'playlist') return ((await deezer<{ data: DeezerTrack[] }>(`playlist/${m[2]}/tracks?limit=100`))?.data ?? []).map((t) => fromDeezer(t, by));
  const album = await deezer<{ cover_medium: string; tracks: { data: DeezerTrack[] } }>(`album/${m[2]}`);
  return (album?.tracks.data ?? []).map((t) => fromDeezer(t, by, album?.cover_medium));
}

interface SpotifyItem {
  id: string;
  name: string;
  duration_ms: number;
  is_local?: boolean;
  artists: Array<{ name: string }>;
  album?: { name: string; images: Array<{ url: string }> };
}

async function spotify<T>(userId: string, path: string): Promise<T | null> {
  const token = await spotifyService.getValidAccessToken(userId);
  if (!token) return null;
  const res = await fetch(`https://api.spotify.com/v1/${path}`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) }).catch(() => null);
  return res?.ok ? ((await res.json()) as T) : null;
}

const fromSpotify = (t: SpotifyItem, by: TrackRequester): Track => ({
  id: `sp-${t.id}`,
  title: t.name,
  artist: t.artists.map((a) => a.name).join(', '),
  album: t.album?.name ?? null,
  duration: Math.round(t.duration_ms / 1000),
  thumbnail: t.album?.images[0]?.url ?? '',
  url: `https://open.spotify.com/track/${t.id}`,
  source: 'SPOTIFY',
  requestedBy: by,
  addedAt: new Date().toISOString(),
});

export interface SpotifyShelf {
  id: string;
  name: string;
  count: number | null;
  cover: string | null;
}

export async function spotifyShelves(userId: string): Promise<SpotifyShelf[]> {
  const res = await spotify<{ items: Array<{ id: string; name: string; tracks?: { total: number }; items?: { total: number }; images?: Array<{ url: string }> | null } | null> }>(userId, 'me/playlists?limit=50');
  return (res?.items ?? []).flatMap((p) => (p ? [{ id: p.id, name: p.name, count: p.tracks?.total ?? p.items?.total ?? null, cover: p.images?.[0]?.url ?? null }] : []));
}

export async function spotifyTracks(userId: string, id: string, by: TrackRequester): Promise<Track[]> {
  if (id !== 'liked' && !/^[A-Za-z0-9]{10,40}$/.test(id)) return [];
  type Page = { items: Array<{ track?: SpotifyItem | null; item?: SpotifyItem | null }>; next: string | null };
  const out: Track[] = [];
  let base = id === 'liked' ? 'me/tracks' : `playlists/${id}/items`;
  for (let offset = 0; offset < 500; offset += 50) {
    let page = await spotify<Page>(userId, `${base}?limit=50&offset=${offset}`);
    if (!page && offset === 0 && id !== 'liked') {
      base = `playlists/${id}/tracks`;
      page = await spotify<Page>(userId, `${base}?limit=50&offset=0`);
    }
    if (!page) break;
    for (const row of page.items) {
      const t = row.track ?? row.item;
      if (t?.id && !t.is_local && t.artists) out.push(fromSpotify(t, by));
    }
    if (!page.next) break;
  }
  return out;
}
