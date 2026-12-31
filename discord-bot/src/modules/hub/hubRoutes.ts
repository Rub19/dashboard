import { createHash } from 'node:crypto';
import { Client, PermissionFlagsBits } from 'discord.js';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { config } from '../../config.js';
import { rateLimit } from '../../server/middleware/antiAbuseMiddleware.js';
import { fetchPublicImage } from '../../utils/publicImageFetch.js';
import { logger } from '../../utils/logger.js';
import { trg } from '../../utils/tr.js';
import { lavalinkManager } from '../music/services/lavalinkManager.js';
import { lyricsService } from '../music/services/lyricsService.js';
import { FILTER_PRESETS } from '../music/services/musicFilters.js';
import { MusicPermissionService } from '../music/services/musicPermissionService.js';
import { musicService } from '../music/services/musicService.js';
import { musicPersistence } from '../music/storage/musicPersistence.js';
import type { Track } from '../music/types/music.js';
import { spotifyService } from '../spotify/services/spotifyService.js';
import { battleView, getBattle, isBattlePlaying, openBattle, seatOf, touchBattle } from './hubBattles.js';
import { buildHome, mixTracks, spotifyShelves, spotifyTracks } from './hubCatalog.js';
import { audioPath, imageType, MAX_UPLOAD, purgeFiles, removeAudio, storeAudio } from './hubFiles.js';
import { exchangeCode, hubGuard, issueToken, type HubSession } from './hubAuth.js';
import { buildHubAssets, type HubAssets } from './hubAssets.js';
import { fromKeys, imageRef, imageUrl, toCard, trackKey } from './trackRegistry.js';

const key = z.string().regex(/^[a-f0-9]{16}$/);
const keys = z.array(key).min(1).max(500);
const index = z.number().int().min(0).max(1000);

export const HubAction = z.discriminatedUnion('do', [
  z.object({ do: z.enum(['pause', 'resume', 'skip', 'previous', 'stop', 'mute', 'shuffle', 'clear', 'fav']) }),
  z.object({ do: z.literal('seek'), to: z.number().min(0).max(86400) }),
  z.object({ do: z.literal('volume'), to: z.number().int().min(0).max(100) }),
  z.object({ do: z.literal('repeat'), to: z.enum(['OFF', 'SONG', 'QUEUE']) }),
  z.object({ do: z.literal('filter'), preset: z.string().max(20).nullable().optional(), bass: z.number().min(-6).max(6).optional(), treble: z.number().min(-6).max(6).optional() }),
  z.object({ do: z.literal('move'), from: index, to: index, key }),
  z.object({ do: z.literal('remove'), index, key }),
  z.object({ do: z.literal('jump'), index, key }),
  z.object({ do: z.literal('add'), keys, next: z.boolean().optional() }),
  z.object({ do: z.literal('favTrack'), key }),
  z.object({ do: z.literal('playlist.create'), name: z.string().trim().min(1).max(60), keys: keys.optional() }),
  z.object({ do: z.literal('playlist.add'), id: z.string().max(40), keys }),
  z.object({ do: z.literal('playlist.remove'), id: z.string().max(40), index }),
  z.object({ do: z.literal('playlist.delete'), id: z.string().max(40) }),
  z.object({ do: z.literal('settings'), stay: z.boolean().optional(), autoplay: z.boolean().optional(), voiceStatus: z.boolean().optional(), maxBitrate: z.boolean().optional(), autoShuffle: z.boolean().optional(), volume: z.number().int().min(1).max(100).optional(), dj: z.string().regex(/^\d{17,20}$/).nullable().optional() }),
  z.object({ do: z.enum(['battle.open', 'battle.sit', 'battle.leave', 'battle.start', 'battle.close']) }),
  z.object({ do: z.literal('battle.pick'), key, start: z.number().int().min(0).max(86400) }),
  z.object({ do: z.literal('battle.vote'), side: z.enum(['holder', 'challenger']) }),
]);
type HubActionInput = z.infer<typeof HubAction>;

const session = (res: Response): HubSession => res.locals.hub as HubSession;

const requester = ({ member }: HubSession) => ({ id: member.id, tag: member.user.tag, avatar: member.displayAvatarURL({ size: 64, extension: 'png' }) });

function voiceError({ guild, member }: HubSession): string | null {
  const mine = member.voice.channelId;
  if (!mine) return trg(guild, 'Rejoins un salon vocal pour écouter.');
  const bot = guild.members.me?.voice.channelId;
  return bot && bot !== mine ? trg(guild, 'Le bot joue dans un autre salon vocal.') : null;
}

type Outcome = { ok: true; note?: string } | { ok: false; error: string };
const done = (r: { success: boolean; error?: string }, guild: HubSession['guild']): Outcome => (r.success ? { ok: true } : { ok: false, error: r.error ?? trg(guild, 'Action impossible pour le moment.') });

async function act(s: HubSession, a: HubActionInput): Promise<Outcome> {
  const { guild, member } = s;
  const id = guild.id;
  const fail = (error: string): Outcome => ({ ok: false, error });
  const gone = () => fail(trg(guild, 'La liste a changé, réessaie.'));

  if (a.do === 'favTrack' || a.do === 'fav') {
    const track = 'key' in a ? fromKeys([a.key])[0] : musicService.getState(id).currentTrack;
    if (!track) return gone();
    musicService.toggleFavorite(id, member.id, track);
    return { ok: true };
  }
  if (a.do.startsWith('playlist.')) return playlistAct(s, a);
  if (a.do === 'settings') {
    if (!member.permissions.has(PermissionFlagsBits.ManageGuild)) return fail(trg(guild, 'Il faut la permission « Gérer le serveur ».'));
    if (a.dj && !guild.roles.cache.has(a.dj)) return gone();
    if (a.stay && !member.voice.channelId) return fail(trg(guild, 'Rejoins un salon vocal pour écouter.'));
    musicService.updateSettings(id, {
      ...(a.stay !== undefined ? { stayChannelId: a.stay ? member.voice.channelId : null } : {}),
      ...(a.autoplay !== undefined ? { autoplay: a.autoplay } : {}),
      ...(a.voiceStatus !== undefined ? { voiceStatus: a.voiceStatus } : {}),
      ...(a.maxBitrate !== undefined ? { maxBitrate: a.maxBitrate } : {}),
      ...(a.autoShuffle !== undefined ? { autoShuffle: a.autoShuffle } : {}),
      ...(a.volume !== undefined ? { defaultVolume: a.volume } : {}),
      ...(a.dj !== undefined ? { djMode: Boolean(a.dj), djRoleId: a.dj } : {}),
    });
    return { ok: true };
  }

  const wrong = voiceError(s);
  if (wrong) return fail(wrong);
  if (a.do.startsWith('battle.')) return battleAct(s, a);
  const queue = musicService.getPlayer(id, false)?.queue;
  if (isBattlePlaying(id) && (a.do !== 'add' || !queue?.getCurrentTrack())) return fail(trg(guild, 'Un duel est en cours : attends la fin de la manche.'));

  switch (a.do) {
    case 'pause': return done(musicService.pause(id, member), guild);
    case 'resume': return done(musicService.resume(id, member), guild);
    case 'skip': return done(await musicService.skip(id, member), guild);
    case 'previous': return done(await musicService.previous(id, member), guild);
    case 'stop': return done(musicService.stop(id, member), guild);
    case 'mute': return done(musicService.toggleMute(id, member), guild);
    case 'shuffle': return done(musicService.shuffle(id, member), guild);
    case 'clear': return done(musicService.clearQueue(id, member), guild);
    case 'seek': return done(musicService.seek(id, a.to, member), guild);
    case 'volume': return done(musicService.setVolume(id, a.to, member), guild);
    case 'repeat': return done(musicService.setRepeatMode(id, a.to, member), guild);
    case 'filter': {
      const { do: _, ...filter } = a;
      return done(musicService.setFilter(id, filter, member), guild);
    }
    case 'add': {
      const tracks = fromKeys(a.keys);
      if (!tracks.length) return gone();
      return done(await musicService.play(guild, member, '', { tracks, playNext: a.next }), guild);
    }
    case 'move':
    case 'remove':
    case 'jump': {
      const at = a.do === 'move' ? a.from : a.index;
      const track = queue?.getTracks()[at];
      if (!track || trackKey(track) !== a.key) return gone();
      if (a.do === 'remove') return done(musicService.removeFromQueue(id, at, member), guild);
      if (a.do === 'move') return done(musicService.reorderQueue(id, at, a.to, member), guild);
      const allowed = MusicPermissionService.canExecuteAction(member, id, 'SKIP');
      if (!allowed.allowed) return fail(allowed.reason ?? '');
      if (at > 0) {
        const moved = musicService.reorderQueue(id, at, 0, member);
        if (!moved.success) return done(moved, guild);
      }
      return done(await musicService.skip(id, member), guild);
    }
    default: return gone();
  }
}

function playlistAct(s: HubSession, a: HubActionInput): Outcome {
  const { guild, member } = s;
  const fail = (error: string): Outcome => ({ ok: false, error });
  if (a.do === 'playlist.create') {
    if (musicService.getPlaylists(guild.id).length >= 100) return fail(trg(guild, 'Ce serveur a déjà 100 playlists.'));
    musicService.createPlaylist(guild.id, a.name, { id: member.id, tag: member.user.tag }, a.keys ? fromKeys(a.keys) : []);
    return { ok: true };
  }
  if (a.do !== 'playlist.add' && a.do !== 'playlist.remove' && a.do !== 'playlist.delete') return fail('');
  const list = musicService.getPlaylists(guild.id).find((p) => p.id === a.id);
  if (!list) return fail(trg(guild, 'Playlist introuvable ou vide.'));
  if (list.createdBy.id !== member.id && !member.permissions.has(PermissionFlagsBits.ManageGuild)) return fail(trg(guild, 'Seul son créateur peut modifier cette playlist.'));
  if (a.do === 'playlist.delete') {
    musicService.deletePlaylist(guild.id, list.id);
    return { ok: true };
  }
  const tracks = a.do === 'playlist.add' ? [...list.tracks, ...fromKeys(a.keys)].slice(0, 500) : list.tracks.filter((_, i) => i !== a.index);
  musicPersistence.savePlaylist(guild.id, { ...list, tracks, updatedAt: new Date().toISOString() });
  return { ok: true };
}

async function battleAct(s: HubSession, a: HubActionInput): Promise<Outcome> {
  const { guild, member } = s;
  const no = (error: string): Outcome => ({ ok: false, error });
  touchBattle(guild.id);
  if (a.do === 'battle.open') {
    const opened = await openBattle(guild, member);
    if (!opened) return no(trg(guild, 'Impossible d’ouvrir un duel ici.'));
    opened.sit(seatOf(member));
    return { ok: true };
  }
  const battle = getBattle(guild.id);
  if (!battle) return no(trg(guild, 'Ce duel est terminé.'));
  const boss = battle.hostId === member.id || member.permissions.has(PermissionFlagsBits.ManageGuild);
  switch (a.do) {
    case 'battle.sit': return battle.sit(seatOf(member)) ? { ok: true } : no(trg(guild, 'Plus de place dans ce duel.'));
    case 'battle.leave': battle.leave(member.id); return { ok: true };
    case 'battle.start': return boss && battle.start(Date.now()) ? { ok: true } : no(trg(guild, 'Il faut au moins deux joueurs, et c’est l’hôte qui lance.'));
    case 'battle.close':
      if (!boss) return no(trg(guild, 'Seul l’hôte peut fermer le duel.'));
      await battle.close();
      return { ok: true };
    case 'battle.pick': {
      const track = fromKeys([a.key])[0];
      return track && battle.pick(member.id, { ...track, requestedBy: requester(s) }, a.start) ? { ok: true } : no(trg(guild, 'Choix refusé : la manche a commencé.'));
    }
    case 'battle.vote': return battle.vote(member.id, a.side) ? { ok: true } : no(trg(guild, 'Tu ne peux pas voter dans ce duel.'));
    default: return no('');
  }
}

function stateView(s: HubSession, rev: string) {
  const { guild, member } = s;
  const st = musicService.getState(guild.id);
  const bot = guild.members.me?.voice.channel;
  const cards = st.queue.map(toCard);
  const nextRev = createHash('sha1').update(cards.map((c) => c.k).join()).digest('hex').slice(0, 10);
  const room = bot ?? member.voice.channel;
  const set = musicService.getSettings(guild.id);
  const battle = getBattle(guild.id);
  const cur = st.currentTrack;
  const favs = cur ? musicService.getFavorites(guild.id, member.id) : [];
  return {
    guild: { id: guild.id, name: guild.name, icon: imageRef(guild.iconURL({ size: 128, extension: 'png' })) },
    me: {
      id: member.id,
      name: member.displayName,
      img: imageRef(member.displayAvatarURL({ size: 128, extension: 'png' })),
      voice: Boolean(member.voice.channelId),
      same: Boolean(member.voice.channelId) && (!bot || bot.id === member.voice.channelId),
      admin: member.permissions.has(PermissionFlagsBits.ManageGuild),
    },
    channel: room?.name ?? null,
    listeners: room ? [...room.members.values()].filter((m) => !m.user.bot).slice(0, 50).map((m) => ({ id: m.id, name: m.displayName, img: imageRef(m.displayAvatarURL({ size: 64, extension: 'png' })) })) : [],
    player: {
      status: st.status,
      track: cur ? toCard(cur) : null,
      fav: Boolean(cur && favs.some((t) => t.url === cur.url || t.id === cur.id)),
      pos: st.position,
      dur: st.duration,
      volume: st.volume,
      muted: st.muted,
      repeat: st.repeatMode,
      canSeek: st.canSeek,
      filter: st.filter ?? null,
      speed: st.speed ?? 1,
    },
    rev: nextRev,
    ...(nextRev === rev ? {} : { queue: cards }),
    settings: { stay: Boolean(set.stayChannelId), autoplay: set.autoplay, voiceStatus: set.voiceStatus, maxBitrate: set.maxBitrate, autoShuffle: set.autoShuffle, volume: set.defaultVolume, dj: set.djMode ? set.djRoleId : null },
    battle: battle ? battleView(battle, member.id) : null,
  };
}

const wrap = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => {
  fn(req, res).catch(next);
};

const limit = (actionName: string, perMinute: number) => rateLimit('READ', { actionName, customLimit: perMinute, customWindowMs: 60_000 });

export function createHubRouter(client: Client, options: { preview?: boolean } = {}): express.Router {
  const router = express.Router();
  let assets: HubAssets | null = null;
  const ready = buildHubAssets({ clientId: config.clientId, preview: options.preview })
    .then((built) => {
      assets = built;
    })
    .catch((err) => logger.error('[Hub] Interface non construite :', err));
  purgeFiles();

  router.use((_req, res, next) => {
    res.removeHeader('X-Frame-Options');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' https://discord.com https://*.discord.com https://*.discordsays.com; frame-ancestors https://discord.com https://*.discord.com https://*.discordsays.com; base-uri 'none'; form-action 'none'"
    );
    next();
  });

  router.get('/img/:key', limit('hub-img', 600), wrap(async (req, res) => {
    const url = imageUrl(String(req.params.key));
    const buf = url ? await fetchPublicImage(url, { timeoutMs: 6000, maxBytes: 4 * 1024 * 1024 }) : null;
    const type = buf ? imageType(buf) : null;
    if (!buf || !type) return res.status(404).end();
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'public, max-age=86400, immutable');
    return res.end(buf);
  }));

  router.get('/file/:name', limit('hub-file', 120), (req, res) => {
    const file = audioPath(String(req.params.name));
    if (!file) {
      res.status(404).end();
      return;
    }
    res.sendFile(file, { headers: { 'Cache-Control': 'private, max-age=3600' } }, (err) => {
      if (err && !res.headersSent) res.status(404).end();
    });
  });

  const api = express.Router();
  router.use('/api', api);
  api.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  api.post('/token', limit('hub-token', 20), wrap(async (req, res) => {
    const code = z.string().min(5).max(200).safeParse(req.body?.code);
    const userId = code.success ? await exchangeCode(code.data) : null;
    return userId ? res.json({ token: issueToken(userId) }) : res.status(401).json({ error: 'session' });
  }));
  api.use(hubGuard(client));

  api.get('/state', limit('hub-state', 180), (req, res) => {
    res.json(stateView(session(res), String(req.query.rev ?? '')));
  });

  api.post('/do', limit('hub-do', 150), wrap(async (req, res) => {
    const parsed = HubAction.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'invalid' });
    const s = session(res);
    const out = await act(s, parsed.data);
    return out.ok ? res.json({ state: stateView(s, '') }) : res.status(409).json({ error: out.error });
  }));

  api.get('/filters', (_req, res) => {
    res.json({ presets: Object.entries(FILTER_PRESETS).map(([id, p]) => ({ id, label: p.label, group: p.group })) });
  });

  api.get('/roles', limit('hub-roles', 30), (_req, res) => {
    const { guild, member } = session(res);
    if (!member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      res.status(403).json({ error: 'server' });
      return;
    }
    res.json({ roles: [...guild.roles.cache.values()].filter((r) => r.id !== guild.id && !r.managed).sort((x, y) => y.position - x.position).map((r) => ({ id: r.id, name: r.name })) });
  });

  api.get('/home', limit('hub-home', 30), wrap(async (_req, res) => {
    const s = session(res);
    const h = await buildHome(s.guild.id, requester(s));
    const cover = (m: (typeof h.mixes)[number]) => ({ ...m, cover: imageRef(m.cover) });
    return res.json({ mine: h.mine.map(toCard), last: h.last.map(toCard), everyone: h.everyone.map(toCard), mixes: h.mixes.map(cover), releases: h.releases.map(cover) });
  }));

  api.get('/mix/:id', limit('hub-mix', 60), wrap(async (req, res) => {
    const s = session(res);
    return res.json({ tracks: (await mixTracks(String(req.params.id), s.guild.id, requester(s))).map(toCard) });
  }));

  api.get('/search', limit('hub-search', 60), wrap(async (req, res) => {
    const q = z.string().trim().min(1).max(300).safeParse(req.query.q);
    if (!q.success) return res.json({ tracks: [] });
    const s = session(res);
    const by = requester(s);
    const src = String(req.query.src ?? '');
    let tracks: Track[];
    if (/^https?:\/\//i.test(q.data)) tracks = await musicService.resolveLink(q.data, by);
    else if (src === 'soundcloud') tracks = await lavalinkManager.searchSoundCloud(q.data, by, 15);
    else if (src === 'youtube') tracks = await lavalinkManager.resolve(q.data, by, { limit: 15, spotify: false });
    else tracks = await musicService.search(q.data, s.member, 15);
    return res.json({ tracks: tracks.map(toCard) });
  }));

  api.get('/lyrics', limit('hub-lyrics', 60), wrap(async (_req, res) => {
    const track = musicService.getState(session(res).guild.id).currentTrack;
    return res.json({ k: track ? trackKey(track) : null, sheet: track ? await lyricsService.get(track) : null });
  }));

  api.get('/library', limit('hub-library', 40), wrap(async (req, res) => {
    const k = String(req.query.k ?? '');
    const { guild, member } = session(res);
    const linked = spotifyService.isConnected(member.id);
    return res.json({
      favorites: musicService.getFavorites(guild.id, member.id).length,
      playlists: musicService.getPlaylists(guild.id).map((p) => ({
        id: p.id,
        name: p.name,
        by: p.createdBy.tag,
        count: p.tracks.length,
        covers: [...new Set(p.tracks.map((x) => x.thumbnail).filter(Boolean))].slice(0, 4).map(imageRef),
        at: k ? p.tracks.findIndex((x) => trackKey(x) === k) : -1,
        editable: p.createdBy.id === member.id || member.permissions.has(PermissionFlagsBits.ManageGuild),
      })),
      spotify: linked
        ? { linked: true, lists: (await spotifyShelves(member.id)).map((p) => ({ ...p, cover: imageRef(p.cover) })) }
        : { linked: false, login: spotifyService.getLoginUrl(member.id) },
    });
  }));

  api.get('/library/:kind/:id', limit('hub-library', 40), wrap(async (req, res) => {
    const s = session(res);
    const id = String(req.params.id);
    let tracks: Track[] = [];
    if (req.params.kind === 'spotify') tracks = await spotifyTracks(s.member.id, id, requester(s));
    else if (id === 'favorites') tracks = musicService.getFavorites(s.guild.id, s.member.id);
    else tracks = musicService.getPlaylists(s.guild.id).find((p) => p.id === id)?.tracks ?? [];
    return res.json({ tracks: tracks.map(toCard) });
  }));

  api.post('/upload', limit('hub-upload', 10), express.raw({ type: () => true, limit: MAX_UPLOAD }), wrap(async (req, res) => {
    const s = session(res);
    const wrong = voiceError(s);
    if (wrong) return res.status(409).json({ error: wrong });
    if (!Buffer.isBuffer(req.body)) return res.status(400).json({ error: 'invalid' });
    const saved = storeAudio(s.member.id, req.body);
    if ('error' in saved) {
      return res.status(400).json({ error: saved.error === 'type' ? trg(s.guild, 'Fichier refusé : mp3, ogg, wav, flac ou m4a seulement.') : trg(s.guild, 'Limite de 10 fichiers par jour atteinte.') });
    }
    const base = process.env.BOT_PUBLIC_URL || 'https://bot.ethone.dev';
    const [track] = await lavalinkManager.resolve(`${base}/hub/file/${saved.name}`, requester(s), { limit: 1 });
    if (!track) {
      removeAudio(saved.name);
      return res.status(400).json({ error: trg(s.guild, 'Ce fichier ne peut pas être lu.') });
    }
    let raw = '';
    try {
      raw = decodeURIComponent(String(req.headers['x-name'] ?? ''));
    } catch {
      raw = '';
    }
    const title = raw.replace(/\.[a-z0-9]+$/i, '').replace(/[\p{C}[\]()*_~`|<>]/gu, ' ').trim().slice(0, 100);
    const known = track.title && !/unknown/i.test(track.title);
    return res.json({ tracks: [toCard({ ...track, title: known ? track.title : title || trg(s.guild, 'Fichier audio'), artist: /unknown|inconnu/i.test(track.artist) ? s.member.displayName : track.artist, thumbnail: '' })] });
  }));

  router.get('/:file', (req, res, next) => {
    const f = assets?.files.get(String(req.params.file));
    if (!f) return next();
    res.setHeader('Content-Type', f.type);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.end(f.body);
  });
  router.get('/', wrap(async (_req, res) => {
    await ready;
    if (!assets) return res.status(503).end();
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    return res.end(assets.html);
  }));
  router.use((_req, res) => {
    res.status(404).end();
  });
  router.use((err: { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
    const tooBig = err.status === 413;
    if (!tooBig) logger.error('[Hub] Requête en échec :', err);
    if (!res.headersSent) res.status(tooBig ? 413 : 500).json({ error: tooBig ? 'too_big' : 'server' });
  });
  return router;
}
