import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  GuildMember,
  MessageActionRowComponentBuilder,
  MessageComponentInteraction,
  MessageFlags,
  StringSelectMenuBuilder,
  type InteractionReplyOptions,
} from 'discord.js';
import { guildConfigService } from '../../../services/guildConfigService.js';
import { buttonRow, container, footer, formatDuration, menuRow, sectionWithThumbnail, separator, statsLine, text, toneToColor, V2_EPHEMERAL_FLAGS, V2_FLAGS } from '../../../utils/components.js';
import { baseEmbed } from '../../../utils/embeds.js';
import { formatString, getTranslation } from '../../../utils/i18n.js';
import { trg } from '../../../utils/tr.js';
import { icon } from '../../../utils/v2.js';
import { liveLyricsFull, lyricsCard, startLiveLyrics, stopLiveLyrics } from '../services/liveLyrics.js';
import { FILTER_PRESETS } from '../services/musicFilters.js';
import { musicService } from '../services/musicService.js';
import { GuildMusicState, Track } from '../types/music.js';

export interface V2Payload {
  components: ContainerBuilder[];
}

const PAGE = 10;
const button = (id: string, name: string, fallback: string, style = ButtonStyle.Secondary) => new ButtonBuilder().setCustomId(id).setEmoji(icon(`p_${name}`, fallback)).setStyle(style);
const link = (t: Track) => (t.url?.startsWith('http') && !t.url.includes('/hub/file/') ? `[${t.title}](${t.url})` : t.title);
const SOURCE: Record<string, string> = { YOUTUBE: 'YouTube', SPOTIFY: 'Spotify', SOUNDCLOUD: 'SoundCloud' };
const accent = (guildId: string) => toneToColor('primary', guildConfigService.getConfig(guildId).primaryColor);
const openButton = (guildId: string) => button('music_open', 'open', '↗️', ButtonStyle.Primary).setLabel(trg(guildId, 'Ouvrir le lecteur'));
const cover = (t: Track, lines: string[]) => (t.thumbnail?.startsWith('https://') ? sectionWithThumbnail(lines, t.thumbnail, t.title.slice(0, 200)) : text(lines.join('\n')));

export class DiscordMusicPanel {
  public static createProgressBar(currentSec: number, totalSec: number, length: number = 16): string {
    if (!totalSec || totalSec <= 0) return '━'.repeat(Math.floor(length / 2)) + '●' + '━'.repeat(Math.ceil(length / 2) - 1);
    const ratio = Math.min(1, Math.max(0, currentSec / totalSec));
    const filled = Math.round(ratio * length);
    return '━'.repeat(Math.max(0, filled - 1)) + '●' + '━'.repeat(Math.max(0, length - filled));
  }

  public static formatTime(seconds: number): string {
    return formatDuration(seconds);
  }

  public static buildPanelMessage(state: GuildMusicState): V2Payload {
    const g = state.guildId;
    const track = state.currentTrack;
    const playing = state.status === 'PLAYING';
    if (!track) {
      return {
        components: [
          container(accent(g), [
            text(`## ${trg(g, 'Rien ne joue')}\n${trg(g, 'Rejoins un salon vocal et lance un titre avec `/play`, ou ouvre le lecteur pour chercher, voir les paroles et lancer un duel.')}`),
            buttonRow(openButton(g), button('music_stats', 'stats', '📊').setLabel(trg(g, 'Stats'))),
          ]),
        ],
      };
    }
    const repeat = state.repeatMode === 'OFF' ? null : trg(g, state.repeatMode === 'SONG' ? 'Titre en boucle' : 'File en boucle');
    const filter = state.filter?.preset ? FILTER_PRESETS[state.filter.preset]?.label : null;
    return {
      components: [
        container(accent(g), [
          cover(track, [
            `## ${link(track)}`,
            `${track.artist}${SOURCE[track.source] ? ` · ${SOURCE[track.source]}` : ''}`,
            `-# ${trg(g, 'Ajouté par {nom}', { nom: track.requestedBy.tag })}`,
          ]),
          text(`\`${formatDuration(state.position)}\` ${this.createProgressBar(state.position, state.duration)} \`${formatDuration(state.duration)}\``),
          buttonRow(
            button('music_prev', 'prev', '⏮️').setDisabled(!state.history?.length),
            button('music_playpause', playing ? 'pause' : 'play', playing ? '⏸️' : '▶️', ButtonStyle.Primary),
            button('music_skip', 'next', '⏭️'),
            button('music_shuffle', 'shuffle', '🔀').setDisabled(state.queueLength < 2),
            button('music_repeat', 'repeat', '🔁', state.repeatMode === 'OFF' ? ButtonStyle.Secondary : ButtonStyle.Success)
          ),
          buttonRow(
            button('music_lyrics', 'mic', '🎤').setLabel(trg(g, 'Paroles en direct')),
            button('music_queue', 'list', '📜').setLabel(trg(g, 'File ({n})', { n: state.queueLength })),
            button('music_stats', 'stats', '📊').setLabel(trg(g, 'Stats')),
            button('music_fav', 'heart', '❤️')
          ),
          ...menuRow('music_more', trg(g, 'Plus d’options'), [
            { value: 'filters', label: trg(g, 'Filtres'), emoji: icon('p_tune', '🎚️') },
            { value: 'volup', label: trg(g, 'Monter le volume'), emoji: icon('p_volume', '🔊') },
            { value: 'voldown', label: trg(g, 'Baisser le volume'), emoji: icon('p_mute', '🔉') },
            { value: 'save', label: trg(g, 'Enregistrer la file en playlist'), emoji: icon('p_shelf', '📚') },
            { value: 'stop', label: trg(g, 'Arrêter et vider la file'), emoji: icon('p_stop', '⏹️'), danger: true },
          ], [openButton(g)]),
          footer([state.voiceChannel && `<#${state.voiceChannel.id}>`, state.muted ? trg(g, 'Son coupé') : `${trg(g, 'Volume')} ${state.volume} %`, repeat, filter].filter(Boolean).join(' · ')),
        ]),
      ],
    };
  }

  public static buildQueuedCard(track: Track, position: number, guildId: string, playlistCount?: number): V2Payload {
    const many = playlistCount && playlistCount > 1;
    const lines = many
      ? [`### ${trg(guildId, '{n} titres ajoutés', { n: playlistCount })}`, `${position === 0 ? trg(guildId, 'En lecture') : trg(guildId, 'À suivre')} : ${link(track)}`]
      : [`### ${link(track)}`, track.artist, `-# ${trg(guildId, 'Ajouté en position {n}', { n: position })} · ${formatDuration(track.duration)}`];
    return {
      components: [
        container(accent(guildId), [
          cover(track, lines),
          buttonRow(
            button('music_panel', 'play', '▶️').setLabel(trg(guildId, 'Lecteur')),
            button('music_queue', 'list', '📜').setLabel(trg(guildId, 'File')),
            button('music_lyrics', 'mic', '🎤').setLabel(trg(guildId, 'Paroles en direct')),
            openButton(guildId)
          ),
        ]),
      ],
    };
  }

  public static buildQueueCard(state: GuildMusicState, page = 0): V2Payload {
    const g = state.guildId;
    const queue = state.queue || [];
    const pages = Math.max(1, Math.ceil(queue.length / PAGE));
    const at = Math.min(Math.max(0, page), pages - 1);
    const total = queue.reduce((a, q) => a + (q.duration || 0), 0);
    const lines = queue.slice(at * PAGE, (at + 1) * PAGE).map((q, i) => `\`${at * PAGE + i + 1}\` **${link(q)}** · ${q.artist}\n-# ${formatDuration(q.duration)} · ${q.requestedBy.tag}`);
    return {
      components: [
        container(accent(g), [
          text(`## ${trg(g, 'File d’attente')}`),
          state.currentTrack && text(`${trg(g, 'En lecture')} : **${link(state.currentTrack)}** · ${state.currentTrack.artist}`),
          separator(),
          text(lines.length ? lines.join('\n').slice(0, 3400) : trg(g, 'La file est vide. Ajoute un titre avec `/play`.')),
          buttonRow(
            button(`music_queue:${at - 1}`, 'back', '◀️').setDisabled(at === 0),
            new ButtonBuilder().setCustomId('music_page').setLabel(`${at + 1} / ${pages}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
            button(`music_queue:${at + 1}`, 'play', '▶️').setDisabled(at >= pages - 1),
            button('music_shuffle', 'shuffle', '🔀').setDisabled(queue.length < 2),
            openButton(g)
          ),
          footer(`${trg(g, '{n} titres', { n: queue.length })} · ${formatDuration(total)}`),
        ]),
      ],
    };
  }

  public static buildStatsCard(guildId: string, userId: string): V2Payload {
    const s = musicService.getStats(guildId);
    const h = Math.floor(s.totalListeningSeconds / 3600);
    const m = Math.round((s.totalListeningSeconds % 3600) / 60);
    const mine = s.topRequesters.find((r) => r.userId === userId);
    const rows = (list: string[]) => (list.length ? list.map((v, i) => `\`${i + 1}\` ${v}`).join('\n') : trg(guildId, 'Rien à afficher pour l’instant.'));
    return {
      components: [
        container(accent(guildId), [
          text(`## ${trg(guildId, 'Stats musique du serveur')}`),
          statsLine([`**${s.totalTracksPlayed}** ${trg(guildId, 'titres joués')}`, `**${h} h ${m} min** ${trg(guildId, 'd’écoute')}`, mine && `**${mine.count}** ${trg(guildId, 'lancés par toi')}`]),
          separator(),
          text(`### ${trg(guildId, 'Titres les plus joués')}\n${rows(s.topTracks.slice(0, 5).map((t) => `**${t.title}** · ${t.artist} (${t.count})`))}`),
          text(`### ${trg(guildId, 'Qui lance le plus')}\n${rows(s.topRequesters.slice(0, 5).map((r) => `${/^\d+$/.test(r.userId) ? `<@${r.userId}>` : r.userTag} (${r.count})`))}`),
        ]),
      ],
    };
  }

  public static buildFiltersCard(state: GuildMusicState): V2Payload {
    const g = state.guildId;
    const f = state.filter ?? { preset: null, bass: 0, treble: 0 };
    const tone = (n: number) => `${n > 0 ? '+' : ''}${n} dB`;
    return {
      components: [
        container(accent(g), [
          text(`## ${trg(g, 'Filtres')}\n${trg(g, 'Basses')} ${tone(f.bass)} · ${trg(g, 'Aigus')} ${tone(f.treble)}`),
          new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
            new StringSelectMenuBuilder().setCustomId('music_filter').addOptions(
              { value: 'none', label: trg(g, 'Aucun filtre'), default: !f.preset },
              ...Object.entries(FILTER_PRESETS).map(([value, p]) => ({ value, label: p.label, default: f.preset === value }))
            )
          ),
          buttonRow(
            new ButtonBuilder().setCustomId('music_tone:bass:-2').setLabel(`${trg(g, 'Basses')} −`).setStyle(ButtonStyle.Secondary).setDisabled(f.bass <= -6),
            new ButtonBuilder().setCustomId('music_tone:bass:2').setLabel(`${trg(g, 'Basses')} +`).setStyle(ButtonStyle.Secondary).setDisabled(f.bass >= 6),
            new ButtonBuilder().setCustomId('music_tone:treble:-2').setLabel(`${trg(g, 'Aigus')} −`).setStyle(ButtonStyle.Secondary).setDisabled(f.treble <= -6),
            new ButtonBuilder().setCustomId('music_tone:treble:2').setLabel(`${trg(g, 'Aigus')} +`).setStyle(ButtonStyle.Secondary).setDisabled(f.treble >= 6)
          ),
        ]),
      ],
    };
  }

  public static async openActivity(interaction: { launchActivity(): Promise<unknown>; reply(o: InteractionReplyOptions): Promise<unknown>; guildId: string | null }): Promise<void> {
    try {
      await interaction.launchActivity();
    } catch {
      await interaction.reply({ embeds: [baseEmbed('error').setDescription(trg(interaction.guildId, 'Le lecteur plein écran n’est pas encore disponible ici. Les boutons du panneau et les commandes `/music` fonctionnent.'))], flags: MessageFlags.Ephemeral });
    }
  }

  public static async handleButtonInteraction(interaction: MessageComponentInteraction): Promise<void> {
    const guild = interaction.guild;
    if (!guild) return;
    const g = guild.id;
    const picked = interaction.isStringSelectMenu() ? interaction.values[0] : '';
    const raw = interaction.customId === 'music_more' ? `music_${picked}` : interaction.customId.replace(/^music_more:/, 'music_');
    const [customId, arg, amount] = raw.split(':');
    const member = interaction.member instanceof GuildMember ? interaction.member : null;
    const t = getTranslation(guildConfigService.getConfig(g).language);
    const say = (tone: 'success' | 'error', message: string) => interaction.reply({ embeds: [baseEmbed(tone).setDescription(message)], flags: MessageFlags.Ephemeral });

    if (customId === 'music_open') return this.openActivity(interaction);
    if (customId === 'music_queue') {
      const card = this.buildQueueCard(musicService.getState(g), Number(arg) || 0);
      await (arg ? interaction.update({ ...card, flags: V2_FLAGS }) : interaction.reply({ ...card, flags: V2_EPHEMERAL_FLAGS }));
      return;
    }
    if (customId === 'music_panel') return void (await interaction.reply({ ...this.buildPanelMessage(musicService.getState(g)), flags: V2_EPHEMERAL_FLAGS }));
    if (customId === 'music_stats') return void (await interaction.reply({ ...this.buildStatsCard(g, interaction.user.id), flags: V2_EPHEMERAL_FLAGS, allowedMentions: { parse: [] } }));
    if (customId === 'music_fav') {
      const { currentTrack } = musicService.getState(g);
      if (!currentTrack) return void (await say('error', trg(g, 'Rien ne joue pour le moment.')));
      const { isFavorite } = musicService.toggleFavorite(g, interaction.user.id, currentTrack);
      await say('success', isFavorite ? trg(g, '**{titre}** est dans tes favoris.', { titre: currentTrack.title }) : trg(g, '**{titre}** n’est plus dans tes favoris.', { titre: currentTrack.title }));
      return;
    }

    const voice = member?.voice?.channel;
    if (!voice) return void (await say('error', t.voice_required));
    const botVoice = guild.members.me?.voice?.channel;
    if (botVoice && botVoice.id !== voice.id) return void (await say('error', formatString(t.voice_different, { channel: `<#${botVoice.id}>` })));

    if (customId === 'music_lyrics') {
      if (!musicService.getState(g).currentTrack) return void (await say('error', trg(g, 'Rien ne joue pour le moment.')));
      if (liveLyricsFull(g)) return void (await say('error', trg(g, 'Trop de paroles en direct en ce moment. Ouvre le lecteur pour les voir.')));
      await this.sendLiveLyrics(interaction, g);
      return;
    }
    if (customId === 'music_lyrics_stop') {
      await interaction.deferUpdate();
      await stopLiveLyrics(g);
      return;
    }
    if (customId === 'music_save') {
      const st = musicService.getState(g);
      const tracks = [...(st.currentTrack ? [st.currentTrack] : []), ...st.queue];
      if (!tracks.length) return void (await say('error', trg(g, 'Rien ne joue pour le moment.')));
      const list = musicService.createPlaylist(g, `${trg(g, 'File du')} ${new Date().toLocaleDateString('fr-FR')}`, { id: interaction.user.id, tag: interaction.user.tag }, tracks);
      await say('success', trg(g, 'Playlist **{nom}** enregistrée ({n} titres).', { nom: list.name, n: tracks.length }));
      return;
    }
    if (customId === 'music_filters') return void (await interaction.reply({ ...this.buildFiltersCard(musicService.getState(g)), flags: V2_EPHEMERAL_FLAGS }));
    if (customId === 'music_filter' || customId === 'music_tone') {
      const f = musicService.getState(g).filter ?? { preset: null, bass: 0, treble: 0 };
      const patch = customId === 'music_filter' ? { preset: picked === 'none' ? null : picked } : arg === 'bass' ? { bass: f.bass + Number(amount) } : { treble: f.treble + Number(amount) };
      const res = musicService.setFilter(g, patch, member);
      if (!res.success) return void (await say('error', res.error ?? t.music_volume_failed));
      await interaction.update({ ...this.buildFiltersCard(musicService.getState(g)), flags: V2_FLAGS });
      return;
    }

    const state = musicService.getState(g);
    const run = async (): Promise<{ success: boolean; error?: string } | null> => {
      switch (customId) {
        case 'music_playpause': return state.status === 'PLAYING' ? musicService.pause(g, member) : musicService.resume(g, member);
        case 'music_skip': return musicService.skip(g, member);
        case 'music_prev': return musicService.previous(g, member);
        case 'music_stop': return musicService.stop(g, member);
        case 'music_shuffle': return musicService.shuffle(g, member);
        case 'music_repeat': return musicService.setRepeatMode(g, state.repeatMode === 'OFF' ? 'QUEUE' : state.repeatMode === 'QUEUE' ? 'SONG' : 'OFF', member);
        case 'music_voldown': return musicService.setVolume(g, Math.max(0, state.volume - 10), member);
        case 'music_volup': return musicService.setVolume(g, Math.min(100, state.volume + 10), member);
        default: return null;
      }
    };
    await interaction.deferUpdate().catch(() => null);
    const res = await run();
    if (!res) return;
    if (!res.success) {
      await interaction.followUp({ embeds: [baseEmbed('error').setDescription(res.error ?? trg(g, 'Action impossible pour le moment.'))], flags: MessageFlags.Ephemeral });
      return;
    }
    await new Promise((r) => setTimeout(r, 300));
    const updated = this.buildPanelMessage(musicService.getState(g));
    await interaction.editReply({ ...updated, embeds: [], content: null, flags: V2_FLAGS }).catch(() => interaction.followUp({ ...updated, flags: V2_EPHEMERAL_FLAGS }).catch(() => null));
  }

  public static async sendLiveLyrics(interaction: { reply(o: InteractionReplyOptions & { withResponse: true }): Promise<{ resource: { message: import('discord.js').Message | null } | null }> }, guildId: string): Promise<void> {
    const { currentTrack, position } = musicService.getState(guildId);
    const res = await interaction.reply({ ...lyricsCard(guildId, currentTrack, undefined, position, true), flags: V2_FLAGS, withResponse: true });
    const message = res.resource?.message;
    if (message) startLiveLyrics(guildId, message);
  }
}
