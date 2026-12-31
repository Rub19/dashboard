import { logger } from '../../../utils/logger.js';
import type { Track } from '../types/music.js';

export interface LyricWord {
  t: number;
  text: string;
}

export interface LyricLine {
  t: number;
  text: string;
  end?: number;
  words?: LyricWord[];
}

export interface LyricsSheet {
  synced: boolean;
  precise: boolean;
  lines: LyricLine[];
}

interface LrcLibEntry {
  duration?: number;
  instrumental?: boolean;
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
  hasWordSync?: boolean;
  lyricsfile?: string | null;
}

export function parseLrc(raw: string): LyricLine[] {
  const out: LyricLine[] = [];
  for (const row of raw.split(/\r?\n/)) {
    const stamps = [...row.matchAll(/\[(\d{1,3}):(\d{1,2}(?:\.\d{1,3})?)\]/g)];
    if (!stamps.length) continue;
    const text = row.replace(/\[[^\]]*\]/g, '').trim();
    for (const s of stamps) out.push({ t: Number(s[1]) * 60 + Number(s[2]), text });
  }
  return out.sort((a, b) => a.t - b.t);
}

function scalar(raw: string): string {
  if (raw.startsWith("'")) return raw.slice(1, raw.endsWith("'") ? -1 : undefined).replaceAll("''", "'");
  if (!raw.startsWith('"')) return raw;
  try {
    return JSON.parse(raw) as string;
  } catch {
    return raw.slice(1, -1);
  }
}

export function parseWordFile(raw: string): LyricLine[] {
  const out: LyricLine[] = [];
  let word: LyricWord | null = null;
  for (const row of raw.split(/\r?\n/)) {
    const m = row.match(/^( *)(- )?(text|start_ms|end_ms): ?(.*)$/);
    if (!m) continue;
    const [, pad, dash, key, value] = m;
    const line = out.at(-1);
    if (key === 'text') {
      if (dash && pad.length < 2) {
        out.push({ t: 0, text: scalar(value), words: [] });
        word = null;
      } else if (dash && line) {
        word = { t: 0, text: scalar(value) };
        line.words!.push(word);
      }
    } else if (line) {
      const seconds = Number(value) / 1000;
      if (!Number.isFinite(seconds)) continue;
      if (word && pad.length > 2) {
        if (key === 'start_ms') word.t = seconds;
      } else if (key === 'start_ms') line.t = seconds;
      else line.end = seconds;
    }
  }
  return out.map((l) => (l.words!.length ? { ...l, text: l.words!.map((w) => w.text).join('').trim() } : { t: l.t, end: l.end, text: l.text }));
}

export function spreadWords(lines: LyricLine[]): LyricLine[] {
  return lines.map((line, i) => {
    if (line.words?.length || !line.text) return line;
    const chunks = line.text.match(/\S+\s*/g) ?? [];
    const room = Math.max(0.4, (line.end ?? lines[i + 1]?.t ?? line.t + 8) - line.t);
    const span = Math.min(room, Math.max(1, line.text.length * 0.085));
    const total = chunks.reduce((n, c) => n + c.length + 1, 0);
    let at = 0;
    const words = chunks.map((text) => {
      const t = line.t + (at / total) * span;
      at += text.length + 1;
      return { t, text };
    });
    return { ...line, end: line.t + span, words };
  });
}

export function lineAt(lines: LyricLine[], seconds: number): number {
  let i = lines.length - 1;
  while (i >= 0 && lines[i].t > seconds) i--;
  return i;
}

export function cleanTitle(title: string): string {
  return title
    .replace(/[([][^)\]]*(official|video|audio|lyrics?|clip|visualizer|hd|4k|remaster)[^)\]]*[)\]]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const HEADERS = { 'User-Agent': 'discord-music-bot/1.0' };

class LyricsService {
  private cache = new Map<string, LyricsSheet | null>();

  private async query(path: string): Promise<LrcLibEntry[] | null> {
    const res = await fetch(`https://lrclib.net/api/${path}`, { headers: HEADERS, signal: AbortSignal.timeout(8000) });
    if (res.status === 404) return [];
    if (!res.ok) return null;
    const json = (await res.json()) as LrcLibEntry | LrcLibEntry[];
    return Array.isArray(json) ? json : [json];
  }

  public async get(track: Track): Promise<LyricsSheet | null> {
    const title = cleanTitle(track.title);
    const artist = track.artist.split(',')[0].trim();
    const key = `${artist}|${title}`.toLowerCase();
    if (this.cache.has(key)) return this.cache.get(key) ?? null;
    try {
      const params = new URLSearchParams({ track_name: title, artist_name: artist });
      let found = track.duration > 0 ? await this.query(`get?${params}&duration=${track.duration}`) : [];
      if (!found?.some((e) => e.hasWordSync)) {
        const more = await this.query(`search?${params}`);
        if (found === null && more === null) return null;
        found = [...(found ?? []), ...(more ?? [])];
      }
      const near = found.filter((e) => !track.duration || !e.duration || Math.abs(e.duration - track.duration) <= 6);
      const exact = near.find((e) => e.hasWordSync && e.lyricsfile);
      const words = exact?.lyricsfile ? parseWordFile(exact.lyricsfile) : [];
      const synced = near.find((e) => e.syncedLyrics);
      const plain = near.find((e) => e.plainLyrics) ?? found.find((e) => e.plainLyrics);
      const sheet: LyricsSheet | null = words.some((l) => l.words)
        ? { synced: true, precise: true, lines: spreadWords(words) }
        : synced?.syncedLyrics
          ? { synced: true, precise: false, lines: spreadWords(parseLrc(synced.syncedLyrics)) }
          : plain?.plainLyrics
            ? { synced: false, precise: false, lines: plain.plainLyrics.split(/\r?\n/).map((text) => ({ t: -1, text })) }
            : null;
      if (this.cache.size > 300) this.cache.clear();
      this.cache.set(key, sheet);
      return sheet;
    } catch (err) {
      logger.warn('[Paroles] Service injoignable :', (err as Error)?.message ?? err);
      return null;
    }
  }
}

export const lyricsService = new LyricsService();
