import { VoiceBasedChannel } from 'discord.js';
import type { Player } from 'shoukaku';
import { GuildMusicState, MusicFilterState, PlayerStatus, Track, VoiceChannelInfo } from '../types/music.js';
import { MusicQueue } from './musicQueue.js';
import { musicPersistence } from '../storage/musicPersistence.js';
import { musicProviderManager } from '../providers/musicProvider.js';
import { lavalinkManager } from './lavalinkManager.js';
import { logger } from '../../../utils/logger.js';
import { voiceStayService } from './voiceStayService.js';
import { musicNotifier } from './musicNotifier.js';
import type { IGuildMusicPlayer } from './guildMusicPlayer.js';
import { buildFilters, filterSpeed, NO_FILTER, normalizeFilter } from './musicFilters.js';

/**
 * Same public surface as GuildMusicPlayer (native backend) so musicService,
 * the dashboard routes and the slash commands don't know which backend is
 * running. Audio is entirely handled by the Lavalink server.
 */
export class LavalinkMusicPlayer implements IGuildMusicPlayer {
  public readonly guildId: string;
  public readonly queue: MusicQueue;

  private player: Player | null = null;
  private currentVoiceChannel: VoiceChannelInfo | null = null;
  private status: PlayerStatus = 'IDLE';
  private volume = 75;
  private muted = false;
  private previousVolume = 75;
  private position = 0; // ms, from Lavalink playerUpdate
  private positionAt = 0; // Date.now() when `position` was sampled
  private disconnectTimer: NodeJS.Timeout | null = null;
  private onStateChangeCallback?: (state: GuildMusicState) => void;
  private listenersBound = false;
  private lastException = '';
  private filter: MusicFilterState = { ...NO_FILTER };
  private clip: { status: PlayerStatus; position: number } | null = null;
  /** URLs déjà essayées (et mortes) par titre : évite de reboucler sur le même résultat SoundCloud. */
  private triedUrls = new Map<string, Set<string>>();
  /** Filet de sécurité : si un `exception` n'est suivi d'aucun `end`/`start`, on lance le repli nous-mêmes. */
  private exceptionTimer: NodeJS.Timeout | null = null;

  private clearExceptionTimer(): void {
    if (this.exceptionTimer) {
      clearTimeout(this.exceptionTimer);
      this.exceptionTimer = null;
    }
  }
  /** Titres déjà relancés après un « stuck » (une seule reprise par titre). */
  private stuckRetried = new Set<string>();

  constructor(guildId: string, onStateChange?: (state: GuildMusicState) => void) {
    this.guildId = guildId;
    this.queue = new MusicQueue(guildId);
    this.onStateChangeCallback = onStateChange;
    const settings = musicPersistence.getSettings(guildId);
    this.volume = settings.defaultVolume || 75;
    this.previousVolume = this.volume;
  }

  public setStateCallback(cb: (state: GuildMusicState) => void): void {
    this.onStateChangeCallback = cb;
  }

  private emitState(): void {
    const state = this.getState();
    this.onStateChangeCallback?.(state);
    if (this.status === 'IDLE' && this.queue.isEmpty() && !state.currentTrack) {
      musicPersistence.clearQueueState(this.guildId);
    } else {
      musicPersistence.saveQueueState(this.guildId, this.queue.toSnapshot(), this.currentVoiceChannel?.id || null, this.status);
    }
  }

  private currentPositionSeconds(): number {
    const base = this.position;
    const extra = this.status === 'PLAYING' && this.positionAt ? (Date.now() - this.positionAt) * filterSpeed(this.filter) : 0;
    return Math.max(0, Math.floor((base + extra) / 1000));
  }

  public getState(): GuildMusicState {
    const currentTrack = this.queue.getCurrentTrack();
    return {
      guildId: this.guildId,
      voiceChannel: this.currentVoiceChannel,
      status: this.clip ? 'PLAYING' : this.status,
      currentTrack,
      position: currentTrack ? this.currentPositionSeconds() : 0,
      duration: currentTrack ? currentTrack.duration : 0,
      volume: this.volume,
      muted: this.muted,
      previousVolume: this.previousVolume,
      repeatMode: this.queue.getRepeatMode(),
      shuffle: this.queue.isShuffle(),
      queue: this.queue.getTracks(),
      queueLength: this.queue.size(),
      history: this.queue.getHistory(),
      canSeek: currentTrack ? currentTrack.duration > 0 : false,
      filter: { ...this.filter },
      speed: filterSpeed(this.filter),
      updatedAt: new Date().toISOString(),
    };
  }

  public async connect(channel: VoiceBasedChannel): Promise<boolean> {
    try {
      const player = await lavalinkManager.join(this.guildId, channel.id);
      if (!player) {
        logger.error(`[Lavalink] Impossible de rejoindre ${channel.name} (guild ${this.guildId}) — nœud absent ?`);
        return false;
      }
      // Après un redémarrage de Lavalink (ou une perte du nœud), Shoukaku détruit l'ancien lecteur
      // et `join` en renvoie un NOUVEAU : sans ce reset, `listenersBound` restait à true et le
      // nouveau lecteur n'avait aucun écouteur (ni start/end/exception → pas de repli SoundCloud,
      // pas de passage au titre suivant).
      if (this.player !== player) this.listenersBound = false;
      this.player = player;
      this.currentVoiceChannel = { id: channel.id, name: channel.name };
      this.bindListeners(player);
      await player.setGlobalVolume(this.muted ? 0 : this.volume).catch((err) => logger.warn(`[Lavalink] setGlobalVolume a échoué (guild ${this.guildId}) :`, err));
      if (this.filter.preset || this.filter.bass || this.filter.treble) await player.setFilters(buildFilters(this.filter)).catch(() => undefined);
      this.cancelDisconnectTimer();
      this.emitState();
      logger.info(`[Lavalink] Connecté à "${channel.name}" (guild ${this.guildId}, ping ${player.ping} ms)`);
      // Le bot revient dans ce salon s'il en est exclu ou déplacé ; seul /disconnect l'en fait partir.
      voiceStayService.remember(this.guildId, channel.id);
      return true;
    } catch (err) {
      logger.error(`[Lavalink] Erreur connexion vocale guild ${this.guildId} :`, err);
      return false;
    }
  }

  private bindListeners(player: Player): void {
    if (this.listenersBound) return;
    this.listenersBound = true;

    player.on('start', (data) => {
      if (this.clip) return;
      this.clearExceptionTimer();
      this.status = 'PLAYING';
      this.position = 0;
      this.positionAt = Date.now();
      this.cancelDisconnectTimer();
      // Un flux HTTP direct (yt-dlp) s'appelle « Unknown title » côté Lavalink : on affiche le vrai titre.
      logger.info(`[Lavalink] ▶ "${this.queue.getCurrentTrack()?.title ?? data.track.info.title}" (guild ${this.guildId})`);
      this.emitState();
    });

    player.on('update', (data) => {
      if (this.clip) return;
      this.position = data.state.position || 0;
      this.positionAt = Date.now();
    });

    player.on('end', (data) => {
      if (this.clip) return;
      this.clearExceptionTimer();
      // 'replaced' = we called playTrack again, 'stopped' = we called stop():
      // both are driven by us, only natural ends advance the queue.
      if (data.reason === 'replaced' || data.reason === 'stopped' || data.reason === 'cleanup') return;
      if (data.reason === 'loadFailed') {
        logger.error(`[Lavalink] Chargement impossible pour "${data.track.info.title}" (guild ${this.guildId}).`);
        void this.recoverFromLoadFailure();
        return;
      }
      // Fin « naturelle » MAIS bien trop tôt : SoundCloud annonce la durée complète et ne sert
      // souvent qu'un extrait (~30 s) ou coupe le flux. On le détecte (position finale très en
      // dessous de la durée annoncée) et on passe au résultat SoundCloud suivant au lieu de
      // laisser la musique s'arrêter en plein milieu.
      const current = this.queue.getCurrentTrack();
      if (data.reason === 'finished' && current && current.duration > 45) {
        const playedSec = this.position / 1000;
        if (playedSec > 0 && playedSec < current.duration - 20 && playedSec < current.duration * 0.85) {
          logger.warn(
            `[Lavalink] Fin prématurée de "${current.title}" à ${Math.round(playedSec)}s sur ${current.duration}s (${current.url}) — essai d'une autre source (guild ${this.guildId}).`
          );
          lavalinkManager.markPreviewUrl(current.url);
          void this.recoverFromLoadFailure();
          return;
        }
      }
      void this.handleTrackEnd();
    });

    player.on('exception', (data) => {
      if (this.clip) return;
      logger.error(`[Lavalink] Exception (${data.exception.severity}) guild ${this.guildId} : ${data.exception.message} — ${data.exception.cause}`);
      // Pas de message ici : le 'end' (loadFailed) qui suit tente d'abord un
      // repli SoundCloud et n'alerte que si celui-ci échoue aussi.
      this.lastException = `${data.exception.message}${data.exception.cause ? ` — ${data.exception.cause}` : ''}`;
      // Normalement Lavalink envoie ensuite un `end` (loadFailed) qui déclenche le repli. On a vu
      // des cas où il n'arrive pas : après 4 s sans `end` ni `start`, on lance le repli.
      this.clearExceptionTimer();
      const trackId = this.queue.getCurrentTrack()?.id;
      this.exceptionTimer = setTimeout(() => {
        this.exceptionTimer = null;
        if (this.queue.getCurrentTrack()?.id !== trackId) return;
        logger.warn(`[Lavalink] Aucun \`end\` après l'exception (guild ${this.guildId}) — repli forcé.`);
        void this.recoverFromLoadFailure();
      }, 4000);
      this.exceptionTimer.unref?.();
    });

    player.on('stuck', (data) => {
      if (this.clip) return;
      const current = this.queue.getCurrentTrack();
      const key = current?.id ?? data.track.info.identifier;
      // Un blocage ponctuel (CPU du VPS saturé, réseau) ne doit pas sauter le morceau : on
      // relance UNE fois au même endroit avant de passer au suivant.
      if (current?.encoded && this.player && !this.stuckRetried.has(key)) {
        this.stuckRetried.add(key);
        if (this.stuckRetried.size > 50) this.stuckRetried.clear();
        logger.warn(`[Lavalink] Lecture bloquée ${data.thresholdMs} ms sur "${data.track.info.title}" — reprise à ${Math.round(this.position / 1000)}s (guild ${this.guildId}).`);
        void this.player
          .playTrack({ track: { encoded: current.encoded }, position: Math.max(0, Math.floor(this.position)) })
          .catch(() => void this.handleTrackEnd());
        return;
      }
      logger.warn(`[Lavalink] Lecture bloquée ${data.thresholdMs} ms sur "${data.track.info.title}" (guild ${this.guildId}) — titre suivant.`);
      void this.handleTrackEnd();
    });

    player.on('closed', (data) => {
      logger.warn(`[Lavalink] WebSocket vocal fermé (${data.code}${data.byRemote ? ', par Discord' : ''}) ${data.reason || ''} (guild ${this.guildId})`);
      if (data.code === 4014 || data.code === 4006) {
        // Kicked / channel deleted / session invalid: reflect it in state.
        this.player = null;
        this.listenersBound = false;
        this.currentVoiceChannel = null;
        this.clip = null;
        this.status = 'IDLE';
        this.emitState();
      }
    });
  }

  public async playTrack(track: Track): Promise<boolean> {
    if (!this.player) {
      logger.error(`[Lavalink] playTrack sans connexion vocale (guild ${this.guildId})`);
      return false;
    }
    try {
      // Le titre demandé apparaît tout de suite (panneau, dashboard) pendant que la source audio se prépare.
      this.clip = null;
      this.queue.setCurrentTrack(track);
      this.position = 0;
      this.positionAt = Date.now();
      this.status = 'PLAYING';
      this.emitState();
      const ready = await lavalinkManager.ensureEncoded(track, track.requestedBy);
      if (!ready?.encoded) {
        logger.error(`[Lavalink] Impossible d’encoder "${track.title}" (${track.url}) — titre suivant.`);
        void musicNotifier.error(this.guildId, track.title, "Aucune source Lavalink n'a pu charger ce titre (recherche vide ou refusée).");
        // Le titre affiché d'avance n'a jamais démarré : on l'oublie pour qu'un mode « répéter le titre » ne le rejoue pas en boucle.
        this.queue.setCurrentTrack(null);
        void this.handleTrackEnd();
        return false;
      }
      if (ready.source === 'SOUNDCLOUD' && ready.url) this.markTried(track.id, ready.url);
      const toPlay = ready;
      this.queue.setCurrentTrack(toPlay);
      this.position = 0;
      this.positionAt = Date.now();
      await this.player.playTrack({ track: { encoded: toPlay.encoded as string } });
      await this.player.setGlobalVolume(this.muted ? 0 : this.volume);
      musicPersistence.addHistory(this.guildId, ready);
      this.status = 'PLAYING';
      this.emitState();
      this.preloadNextTrack();
      return true;
    } catch (err) {
      logger.error(`[Lavalink] Erreur lecture "${track.title}" guild ${this.guildId} :`, err);
      this.queue.setCurrentTrack(null);
      void this.handleTrackEnd();
      return false;
    }
  }

  public preloadNextTrack(): void {
    const next = this.queue.peek();
    if (!next || next.encoded) return;
    lavalinkManager.ensureEncoded(next, next.requestedBy).then((ready) => {
      if (ready?.encoded) {
        next.encoded = ready.encoded;
        next.source = ready.source;
        next.url = ready.url || next.url;
        next.duration = ready.duration || next.duration;
        logger.info(`[Lavalink] Pré-chargement réussi pour "${next.title}" (guild ${this.guildId})`);
      }
    }).catch((err) => {
      logger.warn(`[Lavalink] Échec pré-chargement pour "${next.title}" :`, err);
    });
  }

  /**
   * YouTube a trouvé le titre mais refuse de le streamer (IP de datacenter
   * bloquée, connexion exigée…). On retente une fois sur SoundCloud, qui n'a
   * pas ce blocage ; si ça échoue aussi, on prévient dans le salon et on passe
   * au titre suivant.
   */
  private markTried(id: string, url: string): void {
    if (this.triedUrls.size > 100) this.triedUrls.clear();
    const set = this.triedUrls.get(id) ?? new Set<string>();
    set.add(url);
    this.triedUrls.set(id, set);
  }

  private async recoverFromLoadFailure(): Promise<void> {
    const current = this.queue.getCurrentTrack();
    if (!current) {
      logger.warn(`[Lavalink] Repli demandé mais aucun titre courant (guild ${this.guildId}) — rien à remplacer.`);
    }
    if (current && current.source !== 'DIRECT' && this.player) {
      const tried = this.triedUrls.get(current.id) ?? new Set<string>();
      const firstAttempt = tried.size === 0;
      if (current.url) this.markTried(current.id, current.url);
      // Jusqu'à 4 essais par titre : YouTube refusé → 1er résultat SoundCloud → 404/mort → suivant…
      if (tried.size < 4) {
        const [alt] = await lavalinkManager.resolveSoundCloudCandidates(current, current.requestedBy, this.triedUrls.get(current.id) ?? tried, 3);
        if (alt?.encoded) {
          try {
            this.markTried(current.id, alt.url);
            this.queue.setCurrentTrack(alt);
            this.position = 0;
            this.positionAt = Date.now();
            await this.player.playTrack({ track: { encoded: alt.encoded } });
            lavalinkManager.markYoutubeBlocked();
            logger.info(`[Lavalink] Repli SoundCloud pour "${current.title}" → "${alt.title}" ${alt.duration}s ${alt.url} (guild ${this.guildId})`);
            if (firstAttempt) {
              void musicNotifier.notice(
                this.guildId,
                current.title,
                current.source === 'SPOTIFY'
                  ? "Spotify ne fournit pas l'audio : le morceau est joué depuis SoundCloud (même titre, choisi par durée)."
                  : 'YouTube refuse le streaming depuis ce serveur — lecture via SoundCloud à la place.'
              );
            }
            return;
          } catch (err) {
            logger.warn('[Lavalink] Repli SoundCloud impossible :', err);
          }
        }
      }
    }
    void musicNotifier.error(this.guildId, current?.title ?? 'Titre inconnu', this.lastException || 'Chargement impossible.');
    void this.handleTrackEnd();
  }

  private async handleTrackEnd(): Promise<void> {
    this.position = 0;
    this.positionAt = 0;
    const nextTrack = this.queue.next();
    if (nextTrack) {
      await this.playTrack(nextTrack);
      return;
    }
    const settings = musicPersistence.getSettings(this.guildId);
    if (settings.autoplay) {
      const history = this.queue.getHistory();
      const last = history[0];
      const query = last ? `${last.artist} ${last.title}`.trim() : 'lofi chill';
      const results = await musicProviderManager.search(query, { id: 'autoplay', tag: 'ETHONE Autoplay' }, 5);
      const candidate = results.find((t) => !history.some((h) => h.id === t.id || h.title === t.title)) || results[0];
      if (candidate) {
        await this.playTrack(candidate);
        return;
      }
    }
    this.status = 'IDLE';
    this.emitState();
    this.scheduleDisconnect();
  }

  public pause(): boolean {
    if (this.clip || !this.player || this.status !== 'PLAYING') return false;
    this.position = this.currentPositionSeconds() * 1000;
    this.positionAt = 0;
    this.status = 'PAUSED';
    void this.player.setPaused(true).catch((err) => logger.warn('[Lavalink] pause :', err));
    this.emitState();
    return true;
  }

  public resume(): boolean {
    if (this.clip || !this.player || this.status !== 'PAUSED') return false;
    this.positionAt = Date.now();
    this.status = 'PLAYING';
    void this.player.setPaused(false).catch((err) => logger.warn('[Lavalink] resume :', err));
    this.emitState();
    return true;
  }

  public async skip(): Promise<Track | null> {
    if (!this.player) return null;
    const next = this.queue.next();
    if (next) {
      await this.playTrack(next);
      return next;
    }
    this.stop();
    return null;
  }

  public async previous(): Promise<Track | null> {
    const prev = this.queue.previous();
    if (prev) {
      await this.playTrack(prev);
      return prev;
    }
    return null;
  }

  public stop(): void {
    this.clip = null;
    this.queue.reset();
    void this.player?.stopTrack().catch(() => {});
    this.status = 'IDLE';
    this.position = 0;
    this.positionAt = 0;
    this.emitState();
    this.scheduleDisconnect();
  }

  public seek(positionSeconds: number): boolean {
    const current = this.queue.getCurrentTrack();
    if (this.clip || !this.player || !current || positionSeconds < 0 || (current.duration > 0 && positionSeconds > current.duration)) return false;
    this.position = positionSeconds * 1000;
    this.positionAt = this.status === 'PLAYING' ? Date.now() : 0;
    void this.player.seekTo(positionSeconds * 1000).catch((err) => logger.warn('[Lavalink] seek :', err));
    this.emitState();
    return true;
  }

  public setFilter(next: MusicFilterState): boolean {
    this.position = this.currentPositionSeconds() * 1000;
    this.positionAt = this.status === 'PLAYING' ? Date.now() : 0;
    this.filter = normalizeFilter(next);
    void this.player?.setFilters(buildFilters(this.filter)).catch((err) => logger.warn('[Lavalink] filtres :', err));
    this.emitState();
    return true;
  }

  public isClipping(): boolean {
    return this.clip !== null;
  }

  public async playClip(track: Track, startSeconds: number): Promise<boolean> {
    if (!this.player) return false;
    const ready = await lavalinkManager.ensureEncoded(track, track.requestedBy);
    if (!ready?.encoded || !this.player) return false;
    if (!this.clip) {
      this.clip = { status: this.status, position: this.currentPositionSeconds() };
      this.cancelDisconnectTimer();
      this.clearExceptionTimer();
    }
    try {
      await this.player.setPaused(false);
      await this.player.playTrack({ track: { encoded: ready.encoded }, position: Math.max(0, Math.floor(startSeconds * 1000)) });
      return true;
    } catch (err) {
      logger.warn(`[Lavalink] Extrait impossible pour "${track.title}" (guild ${this.guildId}) :`, err);
      return false;
    }
  }

  public async endClips(): Promise<void> {
    const saved = this.clip;
    if (!saved || !this.player) return;
    const current = this.queue.getCurrentTrack();
    if (current?.encoded) {
      try {
        await this.player.playTrack({ track: { encoded: current.encoded }, position: saved.position * 1000 });
        if (saved.status === 'PAUSED') await this.player.setPaused(true);
        this.position = saved.position * 1000;
        this.positionAt = saved.status === 'PLAYING' ? Date.now() : 0;
        this.status = saved.status;
        this.clip = null;
        this.emitState();
        return;
      } catch (err) {
        logger.warn(`[Lavalink] Reprise impossible après les extraits (guild ${this.guildId}) :`, err);
      }
    }
    await this.player.stopTrack().catch(() => undefined);
    this.clip = null;
    await this.handleTrackEnd();
  }

  public setVolume(vol: number): void {
    const clamped = Math.max(0, Math.min(100, vol));
    this.volume = clamped;
    this.muted = clamped === 0;
    void this.player?.setGlobalVolume(clamped).catch((err) => logger.warn('[Lavalink] volume :', err));
    this.emitState();
  }

  public toggleMute(): void {
    if (this.muted) {
      this.volume = this.previousVolume || 75;
      this.muted = false;
    } else {
      this.previousVolume = this.volume;
      this.volume = 0;
      this.muted = true;
    }
    void this.player?.setGlobalVolume(this.volume).catch(() => {});
    this.emitState();
  }

  public disconnect(): void {
    this.clip = null;
    this.cancelDisconnectTimer();
    this.queue.reset();
    void lavalinkManager.leave(this.guildId);
    this.player = null;
    this.listenersBound = false;
    this.currentVoiceChannel = null;
    this.status = 'IDLE';
    this.position = 0;
    this.positionAt = 0;
    this.emitState();
  }

  private scheduleDisconnect(): void {
    this.cancelDisconnectTimer();
    const settings = musicPersistence.getSettings(this.guildId);
    if (settings.stayChannelId) return; // mode 24h/24 : on reste dans le vocal
    if (!settings.autoDisconnectSeconds || settings.autoDisconnectSeconds <= 0) return;
    this.disconnectTimer = setTimeout(() => {
      if (this.status === 'IDLE' && this.queue.isEmpty()) {
        logger.info(`[Lavalink] Auto-déconnexion après inactivité guild ${this.guildId}`);
        this.disconnect();
      }
    }, settings.autoDisconnectSeconds * 1000);
    this.disconnectTimer.unref();
  }

  private cancelDisconnectTimer(): void {
    if (this.disconnectTimer) {
      clearTimeout(this.disconnectTimer);
      this.disconnectTimer = null;
    }
  }
}
