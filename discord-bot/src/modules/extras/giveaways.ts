import type { Guild, GuildMember } from 'discord.js';
import { trg } from '../../utils/tr.js';
import { lastDays } from '../stats/services/statsQueries.js';
import { statsStorage } from '../stats/storage/statsStorage.js';
import { on } from './server.js';
import { extrasStore } from './store.js';

const holds = (member: GuildMember, roles: unknown): boolean => (roles as string[]).some((id) => member.roles.cache.has(id));

export function giveawayRule(member: GuildMember): true | string | null {
  const { guild } = member;
  if (!guild || !on(guild.id, 'giveawayplus')) return null;
  const v = extrasStore.values(guild.id, 'giveawayplus');
  if (holds(member, v.blocked)) return trg(guild, 'un de tes rôles ne peut pas participer');
  if (holds(member, v.bypass)) return true;
  const wanted = Number(v.messages);
  if (!wanted || !on(guild.id, 'stats')) return null;
  const sent = lastDays(7).reduce((n, day) => n + (statsStorage.peekDay(guild.id, day)?.byUser[member.id] ?? 0), 0);
  return sent >= wanted ? null : trg(guild, 'il faut {n} messages sur 7 jours, tu en as {sent}', { n: wanted, sent });
}

export function drawPool(guild: Guild, ids: string[]): string[] {
  if (!on(guild.id, 'giveawayplus')) return [...ids];
  const v = extrasStore.values(guild.id, 'giveawayplus');
  return ids.flatMap((id) => {
    const member = guild.members.cache.get(id);
    return Array<string>(member && holds(member, v.bonus) ? 1 + Number(v.entries) : 1).fill(id);
  });
}
