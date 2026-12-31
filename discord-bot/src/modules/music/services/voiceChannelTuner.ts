import { Client, PermissionFlagsBits } from 'discord.js';
import { logger } from '../../../utils/logger.js';
import { musicPersistence } from '../storage/musicPersistence.js';
import type { GuildMusicState } from '../types/music.js';
import { musicEventBus } from './musicEventBus.js';

export function voiceStatusText(state: GuildMusicState): string {
  if (!state.currentTrack || state.status === 'IDLE') return '';
  return `♪ ${state.currentTrack.title} · ${state.currentTrack.artist}`.slice(0, 120);
}

class VoiceChannelTuner {
  private client: Client | null = null;
  private last = new Map<string, { channelId: string; text: string }>();
  private tuned = new Set<string>();

  public initialize(client: Client): void {
    if (this.client) return;
    this.client = client;
    musicEventBus.on('stateUpdate', (state: GuildMusicState) => void this.apply(state));
  }

  private async write(channelId: string, status: string): Promise<void> {
    await this.client?.rest
      .put(`/channels/${channelId}/voice-status`, { body: { status } })
      .catch((err) => logger.warn(`[Musique] Statut du salon ${channelId} refusé :`, err?.message ?? err));
  }

  private async apply(state: GuildMusicState): Promise<void> {
    const settings = musicPersistence.getSettings(state.guildId);
    const guild = this.client?.guilds.cache.get(state.guildId);
    const before = this.last.get(state.guildId);
    const channelId = state.voiceChannel?.id ?? null;
    const text = settings.voiceStatus ? voiceStatusText(state) : '';

    if (before && (before.channelId !== channelId || !text)) {
      this.last.delete(state.guildId);
      await this.write(before.channelId, '');
    }
    if (!guild?.members.me || !channelId) return;
    const channel = guild.channels.cache.get(channelId);
    if (!channel?.isVoiceBased()) return;
    const perms = channel.permissionsFor(guild.members.me);

    if (text && this.last.get(state.guildId)?.text !== text && perms?.has(PermissionFlagsBits.SetVoiceChannelStatus)) {
      this.last.set(state.guildId, { channelId, text });
      await this.write(channelId, text);
    }
    if (settings.maxBitrate && !this.tuned.has(channelId) && channel.bitrate < guild.maximumBitrate && perms?.has(PermissionFlagsBits.ManageChannels)) {
      this.tuned.add(channelId);
      await channel.setBitrate(guild.maximumBitrate).catch((err) => logger.warn('[Musique] Débit du salon :', err?.message ?? err));
    }
  }
}

export const voiceChannelTuner = new VoiceChannelTuner();
