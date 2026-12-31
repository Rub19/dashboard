import { randomBytes } from 'node:crypto';
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const DIR = path.resolve('data', 'hub-files');
const TTL = 24 * 3600_000;
const PER_USER = 10;
export const MAX_UPLOAD = 12 * 1024 * 1024;

const uploads = new Map<string, number[]>();

export function audioType(buf: Buffer): string | null {
  const at = (offset: number, text: string) => buf.subarray(offset, offset + text.length).toString('latin1') === text;
  if (at(0, 'fLaC')) return 'flac';
  if (at(0, 'OggS')) return 'ogg';
  if (at(0, 'RIFF') && at(8, 'WAVE')) return 'wav';
  if (at(4, 'ftypM4A')) return 'm4a';
  if (at(0, 'ID3') || (buf[0] === 0xff && (buf[1] & 0xe6) === 0xe2)) return 'mp3';
  return null;
}

export function imageType(buf: Buffer): string | null {
  if (buf.subarray(0, 4).toString('hex') === '89504e47') return 'image/png';
  if (buf.subarray(0, 3).toString('hex') === 'ffd8ff') return 'image/jpeg';
  if (buf.subarray(0, 4).toString('latin1') === 'GIF8') return 'image/gif';
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

export function purgeFiles(now = Date.now()): void {
  mkdirSync(DIR, { recursive: true });
  for (const name of readdirSync(DIR)) {
    const file = path.join(DIR, name);
    if (now - statSync(file).mtimeMs > TTL) rmSync(file, { force: true });
  }
}

export function storeAudio(userId: string, buf: Buffer): { name: string } | { error: 'type' | 'quota' } {
  const ext = audioType(buf);
  if (!ext) return { error: 'type' };
  const now = Date.now();
  const recent = (uploads.get(userId) ?? []).filter((t) => now - t < TTL);
  if (recent.length >= PER_USER) return { error: 'quota' };
  uploads.set(userId, [...recent, now]);
  purgeFiles(now);
  const name = `${randomBytes(16).toString('hex')}.${ext}`;
  writeFileSync(path.join(DIR, name), buf);
  return { name };
}

export const removeAudio = (name: string): void => rmSync(path.join(DIR, name), { force: true });

export const audioPath = (name: string): string | null => (/^[a-f0-9]{32}\.(mp3|ogg|wav|flac|m4a)$/.test(name) ? path.join(DIR, name) : null);
