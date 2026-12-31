import { mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Client } from 'discord.js';

process.env.DISCORD_TOKEN ||= 'preview';
process.env.CLIENT_ID ||= '1';
const box = mkdtempSync(path.join(tmpdir(), 'hub-'));
mkdirSync(path.join(box, 'data'));
process.chdir(box);

const express = (await import('express')).default;
const { createHubRouter } = await import('../src/modules/hub/hubRoutes.js');
const { issueToken } = await import('../src/modules/hub/hubAuth.js');
const { isModuleEnabled, setModuleEnabled } = await import('../src/services/moduleRegistry.js');
const { musicService } = await import('../src/modules/music/services/musicService.js');
const { mixTracks } = await import('../src/modules/hub/hubCatalog.js');

const GUILD = '111111111111111111';
const people = ['Joueur 1', 'Joueur 2', 'Joueur 3'];
const channel: Record<string, unknown> = { id: '222222222222222222', name: 'Vocal test' };
const members = new Map(
  people.map((name, i) => {
    const id = `33333333333333333${i}`;
    return [id, { id, displayName: name, user: { tag: name, bot: false }, voice: { channel, channelId: channel.id }, permissions: { has: () => i === 0 }, roles: { cache: new Map() }, displayAvatarURL: () => '' }];
  })
);
channel.members = members;
const guild = { id: GUILD, name: 'Serveur test', iconURL: () => null, members: { cache: members, me: { voice: { channel, channelId: channel.id } }, fetch: async () => null }, roles: { cache: new Map() }, channels: { cache: new Map() } };
const client = { guilds: { cache: new Map([[GUILD, guild]]) } } as unknown as Client;

if (!isModuleEnabled(GUILD, 'music')) setModuleEnabled(GUILD, 'music', true);
const player = musicService.getPlayer(GUILD, true)!;
const state = player.getState.bind(player);
const started = Date.now();
player.getState = () => {
  const s = state();
  const playing = Boolean(s.currentTrack);
  return { ...s, voiceChannel: { id: String(channel.id), name: 'Vocal test' }, status: playing ? 'PLAYING' : 'IDLE', position: playing ? ((Date.now() - started) / 1000) % (s.currentTrack!.duration || 200) : 0, duration: s.currentTrack?.duration ?? 0, canSeek: true };
};
player.playClip = async () => true;
player.endClips = async () => undefined;
const [first, ...rest] = await mixTracks('charts', GUILD, { id: '333333333333333330', tag: 'Joueur 1' });
if (first) {
  player.queue.setCurrentTrack(first);
  for (const t of rest.slice(0, 14)) player.queue.add(t, 500, true);
}

const app = express();
app.use(express.json());
app.use('/hub', createHubRouter(client, { preview: true }));
const port = Number(process.env.PORT || 4178);
app.listen(port, '127.0.0.1', () => {
  for (const id of members.keys()) console.log(`http://localhost:${port}/hub/#g=${GUILD}&t=${issueToken(id)}`);
});
