import { ChannelType, PermissionFlagsBits, type GuildMember, type VoiceChannel } from 'discord.js';

export function randomVoiceChannel(member: GuildMember, exclude: string | null = null): VoiceChannel | null {
  const { Connect, ViewChannel } = PermissionFlagsBits;
  const open = member.guild.channels.cache.filter((c): c is VoiceChannel => {
    if (c.type !== ChannelType.GuildVoice || c.id === exclude || c.id === member.voice.channelId || c.id === member.guild.afkChannelId) return false;
    const people = c.members.filter((m) => !m.user.bot).size;
    if (!people || (c.userLimit > 0 && c.members.size >= c.userLimit)) return false;
    const everyone = c.permissionsFor(member.guild.roles.everyone);
    return Boolean(everyone?.has([Connect, ViewChannel]) && c.permissionsFor(member)?.has([Connect, ViewChannel]));
  });
  return open.random() ?? null;
}
