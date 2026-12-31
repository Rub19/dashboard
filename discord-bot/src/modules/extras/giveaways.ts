import type { Guild, GuildMember } from 'discord.js';
import { trg } from '../../utils/tr.js';
import { lastDays } from '../stats/services/statsQueries.js';
import { statsStorage } from '../stats/storage/statsStorage.js';
import { inviteRepository } from '../invites/storage/inviteRepository.js';
import { isSensitiveRole } from '../../utils/roleSafety.js';
import { manageable, on } from './server.js';
import { extrasStore } from './store.js';

const holds = (member: GuildMember, roles: unknown): boolean => (roles as string[]).some((id) => member.roles.cache.has(id));

export function giveawayRule(member: GuildMember): true | string | null {
  const { guild } = member;
  if (!guild || !on(guild.id, 'giveawayplus')) return null;
  const v = extrasStore.values(guild.id, 'giveawayplus');
  if (holds(member, v.blocked)) return trg(guild, 'un de tes rôles ne peut pas participer');
  if (holds(member, v.bypass)) return true;
  const invites = Number(v.invites);
  if (invites && on(guild.id, 'invites')) {
    const have = inviteRepository.getLeaderboard(guild.id).find((e) => e.userId === member.id)?.validInvites ?? 0;
    if (have < invites) return trg(guild, 'il faut {n} invitations, tu en as {have}', { n: invites, have });
  }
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

export async function rewardWinners(guild: Guild, winners: string[], replaced: string[] = []): Promise<void> {
  if (!on(guild.id, 'giveawayplus')) return;
  const role = guild.roles.cache.get(String(extrasStore.values(guild.id, 'giveawayplus').winner));
  if (!manageable(role) || isSensitiveRole(role)) return;
  const change = async (id: string, add: boolean) => {
    const member = await guild.members.fetch(id).catch(() => null);
    await (add ? member?.roles.add(role, 'Giveaway gagné') : member?.roles.remove(role, 'Giveaway retiré au sort'))?.catch(() => null);
  };
  await Promise.all([...winners.map((id) => change(id, true)), ...replaced.filter((id) => !winners.includes(id)).map((id) => change(id, false))]);
}
