import { ButtonBuilder, ButtonStyle, MessageFlags, type Message } from 'discord.js';
import { buttonRow, container, footer, sectionWithThumbnail, separator, text } from '../../../utils/components.js';
import { BRAND_COLORS } from '../../../utils/embeds.js';
import { trg } from '../../../utils/tr.js';
import { icon } from '../../../utils/v2.js';
import type { Track } from '../types/music.js';
import { lineAt, lyricsService, type LyricLine, type LyricsSheet } from './lyricsService.js';
import { musicService } from './musicService.js';

const BEAT = 1200;
const LEAD = 0.7;
const MAX_SESSIONS = 40;
const LIFE = 3 * 3600_000;

interface Session {
  message: Message;
  startedAt: number;
  trackId: string;
  sheet: LyricsSheet | null | undefined;
  shown: string;
  busy: boolean;
  idle: number;
}

const sessions = new Map<string, Session>();
let timer: NodeJS.Timeout | null = null;

const clean = (value: string): string => value.replace(/([\\*_~`|>#[\]])/g, '\\$1').replace(/@/g, '@\u200b');

export function karaokeLine(line: LyricLine, seconds: number): string {
  if (!line.text) return '♪';
  const sung = (line.words ?? []).filter((w) => w.t <= seconds).map((w) => w.text).join('').trim();
  const rest = line.text.slice(sung.length).trim();
  if (!line.words || !line.text.startsWith(sung)) return clean(line.text);
  return [sung && `__${clean(sung)}__`, rest && clean(rest)].filter(Boolean).join(' ');
}

export function lyricsBody(sheet: LyricsSheet, seconds: number): string {
  if (!sheet.synced) return sheet.lines.map((l) => clean(l.text)).join('\n').slice(0, 3000);
  const at = lineAt(sheet.lines, seconds);
  const small = (l: LyricLine | undefined) => (l?.text ? `-# ${clean(l.text)}` : '');
  const now = sheet.lines[at];
  return [small(sheet.lines[at - 1]), `## ${now ? karaokeLine(now, seconds) : '♪'}`, small(sheet.lines[at + 1]), small(sheet.lines[at + 2])].filter(Boolean).join('\n');
}

export function lyricsCard(guildId: string, track: Track | null, sheet: LyricsSheet | null | undefined, seconds: number, live: boolean) {
  const head = track
    ? track.thumbnail.startsWith('https://')
      ? sectionWithThumbnail([`**${clean(track.title)}**\n-# ${clean(track.artist)}`], track.thumbnail)
      : text(`**${clean(track.title)}**\n-# ${clean(track.artist)}`)
    : text(`**${trg(guildId, 'Rien ne joue pour le moment.')}**`);
  const body = !track ? null : sheet === undefined ? trg(guildId, 'Recherche des paroles…') : sheet ? lyricsBody(sheet, seconds) : trg(guildId, 'Pas de paroles pour ce titre.');
  return {
    components: [
      container(BRAND_COLORS.primary, [
        head,
        body ? separator() : null,
        body ? text(body) : null,
        sheet && !sheet.synced && footer(trg(guildId, 'Paroles sans minutage pour ce titre.')),
        buttonRow(
          ...(live ? [new ButtonBuilder().setCustomId('music_lyrics_stop').setLabel(trg(guildId, 'Arrêter les paroles')).setEmoji(icon('p_close', '✖️')).setStyle(ButtonStyle.Secondary)] : []),
          new ButtonBuilder().setCustomId('music_open').setLabel(trg(guildId, 'Ouvrir le lecteur')).setEmoji(icon('p_open', '↗️')).setStyle(ButtonStyle.Primary)
        ),
      ]),
    ],
    allowedMentions: { parse: [] as never[] },
  };
}

async function beat(guildId: string, s: Session): Promise<void> {
  const state = musicService.getState(guildId);
  const track = state.currentTrack;
  s.idle = track ? 0 : s.idle + 1;
  if (s.idle > 25 || Date.now() - s.startedAt > LIFE) return stopLiveLyrics(guildId);
  if (!track) return;
  if (track.id !== s.trackId) {
    s.trackId = track.id;
    s.sheet = undefined;
    s.sheet = await lyricsService.get(track);
  }
  const body = s.sheet ? lyricsBody(s.sheet, state.position + LEAD) : String(s.sheet);
  const mark = `${s.trackId}|${body}`;
  if (mark === s.shown) return;
  s.shown = mark;
  await s.message.edit({ ...lyricsCard(guildId, track, s.sheet, state.position + LEAD, true), flags: MessageFlags.IsComponentsV2 });
}

function tick(): void {
  for (const [guildId, s] of sessions) {
    if (s.busy) continue;
    s.busy = true;
    beat(guildId, s)
      .catch(() => sessions.delete(guildId))
      .finally(() => {
        s.busy = false;
      });
  }
  if (!sessions.size && timer) {
    clearInterval(timer);
    timer = null;
  }
}

export function startLiveLyrics(guildId: string, message: Message): void {
  const previous = sessions.get(guildId);
  if (previous) void finish(guildId, previous);
  sessions.set(guildId, { message, startedAt: Date.now(), trackId: '', sheet: undefined, shown: '', busy: false, idle: 0 });
  timer ??= setInterval(tick, BEAT);
}

export const liveLyricsFull = (guildId: string): boolean => !sessions.has(guildId) && sessions.size >= MAX_SESSIONS;

async function finish(guildId: string, s: Session): Promise<void> {
  const { currentTrack, position } = musicService.getState(guildId);
  await s.message.edit({ ...lyricsCard(guildId, currentTrack, s.sheet ?? null, position, false), flags: MessageFlags.IsComponentsV2 }).catch(() => null);
}

export async function stopLiveLyrics(guildId: string): Promise<void> {
  const s = sessions.get(guildId);
  if (!s) return;
  sessions.delete(guildId);
  await finish(guildId, s);
}
