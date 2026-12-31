import type { GuildBasedChannel, Guild } from 'discord.js';

const OBFUSCATED = 1 << 17;

export const isHiddenChannel = (channel: unknown): boolean => (Number((channel as { flags?: { bitfield?: number } } | null)?.flags?.bitfield ?? 0) & OBFUSCATED) !== 0;

export const visibleChannels = (guild: Guild) => guild.channels.cache.filter((c: GuildBasedChannel) => !isHiddenChannel(c));

export const channelName = (channel: { name?: string | null } | null | undefined, gone: string, hidden: string): string => (channel ? (isHiddenChannel(channel) ? hidden : channel.name ?? gone) : gone);
