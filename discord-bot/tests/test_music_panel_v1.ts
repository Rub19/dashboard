import assert from 'node:assert/strict';
import { karaokeLine, lyricsBody, lyricsCard } from '../src/modules/music/services/liveLyrics.js';
import { DiscordMusicPanel } from '../src/modules/music/ui/discordMusicPanel.js';
import type { GuildMusicState, Track } from '../src/modules/music/types/music.js';
import { renewPalette } from '../src/services/guildConfigService.js';
import { acceptMenuItems, embedToContainer } from '../src/utils/v2Adapter.js';

const track: Track = { id: 't', title: 'Titre', artist: 'Artiste', duration: 200, thumbnail: 'https://e.test/a.png', url: 'https://e.test/t', source: 'SPOTIFY', requestedBy: { id: '1', tag: 'moi' }, addedAt: '' };
const state = { guildId: '9', voiceChannel: { id: '2', name: 'v' }, status: 'PLAYING', currentTrack: track, position: 50, duration: 200, volume: 75, muted: false, previousVolume: 75, repeatMode: 'OFF', shuffle: false, queue: Array.from({ length: 23 }, () => track), queueLength: 23, history: [], canSeek: true, updatedAt: '' } as GuildMusicState;

const ids = (node: any): string[] => [node.custom_id, ...(node.components ?? []).flatMap(ids), ...(node.groups ?? []).flatMap(ids), ...(node.accessory ? ids(node.accessory) : [])].filter(Boolean);
const count = (node: any): number => 1 + (node.components ?? []).reduce((n: number, c: any) => n + count(c), 0) + (node.groups ?? []).reduce((n: number, g: any) => n + g.components.length, 0) + (node.accessory ? 1 : 0);
const cards = [DiscordMusicPanel.buildPanelMessage(state), DiscordMusicPanel.buildPanelMessage({ ...state, currentTrack: null }), DiscordMusicPanel.buildQueueCard(state, 99), DiscordMusicPanel.buildFiltersCard(state), DiscordMusicPanel.buildQueuedCard(track, 1, '9'), DiscordMusicPanel.buildStatsCard('9', '1')].map((c) => c.components[0].toJSON() as any);
for (const c of cards) {
  assert.ok(count(c) <= 40);
  assert.equal(new Set(ids(c)).size, ids(c).length);
  for (const row of c.components.filter((x: any) => x.type === 1)) assert.ok(row.components.length <= 5);
}
for (const id of ['music_lyrics', 'music_queue', 'music_stats', 'music_shuffle', 'music_open', 'music_more:filters']) assert.ok(ids(cards[0]).includes(id), id);
assert.ok(JSON.stringify(cards[2]).includes('3 / 3'));

const line = { t: 1, text: "it's *so* late", words: [{ t: 1, text: "it's " }, { t: 2, text: '*so* ' }, { t: 3, text: 'late' }] };
assert.equal(karaokeLine(line, 2.5), "__it's \\*so\\*__ late");
assert.match(lyricsBody({ synced: true, precise: true, lines: [line, { t: 5, text: 'fin' }] }, 0), /^## ♪\n-# it's/);
assert.ok(lyricsCard('9', null, null, 0, true).components[0].toJSON());

assert.equal((renewPalette({ primaryColor: '#5865F2', botName: 'x' }) as any).primaryColor, undefined);
assert.equal((renewPalette({ primaryColor: '#112233' }) as any).primaryColor, '#112233');
assert.equal(embedToContainer({ description: 'a', footer: { text: 'ETHONE' }, timestamp: '2026-01-01' })!.components.length, 1);

const seen: number[] = [];
const client = { actions: { InteractionCreate: { handle: (d: any) => seen.push(d.data.component_type) } } };
acceptMenuItems(client);
client.actions.InteractionCreate.handle({ type: 3, data: { component_type: 26 } });
assert.deepEqual(seen, [2]);
console.log('OK panneau musique');
process.exit(0);
