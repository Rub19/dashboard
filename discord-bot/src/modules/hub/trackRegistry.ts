import { createHash } from 'node:crypto';
import type { Track } from '../music/types/music.js';

const MAX = 4000;

class Lru<T> {
  private map = new Map<string, T>();

  public set(key: string, value: T): void {
    this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > MAX) this.map.delete(this.map.keys().next().value as string);
  }

  public get(key: string): T | undefined {
    const value = this.map.get(key);
    if (value !== undefined) this.set(key, value);
    return value;
  }
}

const tracks = new Lru<Track>();
const images = new Lru<string>();

const hash = (value: string): string => createHash('sha1').update(value).digest('hex').slice(0, 16);

export const trackKey = (t: Track): string => hash(`${t.id}|${t.url}|${t.title}|${t.artist}`);

export interface TrackCard {
  k: string;
  title: string;
  artist: string;
  dur: number;
  img: string | null;
  src: string;
  url: string | null;
  by: { id: string; tag: string; img: string | null } | null;
}

export function imageRef(url: string | null | undefined): string | null {
  if (!url || !url.startsWith('https://')) return null;
  const key = hash(url);
  images.set(key, url);
  return `img/${key}`;
}

export const imageUrl = (key: string): string | undefined => images.get(key);

export function toCard(track: Track): TrackCard {
  const k = trackKey(track);
  tracks.set(k, track);
  const by = track.requestedBy;
  return {
    k,
    title: track.title,
    artist: track.artist,
    dur: track.duration || 0,
    img: imageRef(track.thumbnail),
    src: track.source,
    url: /^https:\/\//.test(track.url) && !track.url.includes('/hub/file/') ? track.url : null,
    by: by?.id ? { id: by.id, tag: by.tag, img: imageRef(by.avatar) } : null,
  };
}

export function fromKeys(keys: string[]): Track[] {
  return keys.map((k) => tracks.get(k)).filter((t): t is Track => Boolean(t));
}

export function uniqueTracks(list: Track[]): Track[] {
  const seen = new Set<string>();
  return list.filter((t) => {
    const id = `${t.title}|${t.artist}`.toLowerCase();
    return seen.has(id) ? false : Boolean(seen.add(id));
  });
}
