import type { AutoModerationActionExecution, GuildMember, Message, MessageReaction, PartialGuildMember, PartialMessage, PartialMessageReaction, PartialUser, User, VoiceState } from 'discord.js';
import { logger } from '../../utils/logger.js';
import { isSensitiveRole } from '../../utils/roleSafety.js';
import { trg } from '../../utils/tr.js';
import { ownerImmunityService } from '../../services/ownerImmunityService.js';
import { applySanction } from '../moderation/services/sanctionPipeline.js';
import { reactionRole } from './automation.js';
import type { EventRule } from './fields.js';
import { takeTurn } from './replies.js';
import { isStaff, manageable, on } from './server.js';
import { extrasStore } from './store.js';

const warn = (what: string) => (err: unknown) => void logger.warn(`[Extras] ${what} : ${err instanceof Error ? err.message : String(err)}`);

export interface Happening {
  on: EventRule['on'];
  emoji?: string[];
  level?: [number, number];
}

export function matches(rule: EventRule, seen: Happening): boolean {
  if (rule.on !== seen.on) return false;
  if (seen.emoji) return seen.emoji.includes(rule.match.trim().replace(/\uFE0F/g, ''));
  if (seen.level && rule.match) return seen.level[0] < Number(rule.match) && seen.level[1] >= Number(rule.match);
  return true;
}

export async function onHappening(member: GuildMember | PartialGuildMember, seen: Happening): Promise<void> {
  const { guild } = member;
  if (member.user?.bot || !on(guild.id, 'eventrules')) return;
  const rules = extrasStore.values(guild.id, 'eventrules').rules as EventRule[];
  for (const [n, rule] of rules.entries()) {
    if (!matches(rule, seen)) continue;
    if (rule.do === 'message') {
      const channel = guild.channels.cache.get(String(rule.channel));
      if (!channel?.isSendable() || !takeTurn(`event:${guild.id}:${member.id}:${n}`, 30)) continue;
      const name = member.displayName ?? member.user?.username ?? '';
      const vars: Record<string, string> = { membre: seen.on === 'leave' ? name : `<@${member.id}>`, pseudo: name, serveur: guild.name, membres: String(guild.memberCount), niveau: String(seen.level?.[1] ?? '') };
      const content = rule.text.replace(/\{(\w+)\}/g, (all, key: string) => vars[key] ?? all).slice(0, 2000);
      await channel.send({ content, allowedMentions: { users: [member.id] } }).catch(warn('message sur événement'));
      continue;
    }
    if (seen.on === 'leave' || member.partial) continue;
    const role = guild.roles.cache.get(String(rule.role));
    if (!manageable(role) || (rule.do === 'add' && isSensitiveRole(role)) || member.roles.cache.has(role.id) === (rule.do === 'add')) continue;
    await (rule.do === 'add' ? member.roles.add(role, 'Action sur événement') : member.roles.remove(role, 'Action sur événement')).catch(warn('rôle sur événement'));
  }
}

export async function onReactionEvent(reaction: MessageReaction | PartialMessageReaction, user: User | PartialUser, added: boolean): Promise<void> {
  const { guild } = reaction.message;
  if (!guild || user.bot || !(on(guild.id, 'eventrules') || on(guild.id, 'reactionroles'))) return;
  const { id, name } = reaction.emoji;
  const member = await guild.members.fetch(user.id).catch(() => null);
  if (!member) return;
  const emoji = [id && `<:${name}:${id}>`, id && `<a:${name}:${id}>`, id, !id && name?.replace(/\uFE0F/g, '')].filter((e): e is string => Boolean(e));
  await reactionRole(member, reaction.message.id, emoji, added);
  await onHappening(member, { on: added ? 'reaction' : 'unreaction', emoji });
}

export async function onVoiceEvent(before: VoiceState, after: VoiceState): Promise<void> {
  if (!before.channelId && after.channelId && after.member) await onHappening(after.member, { on: 'voice' });
}

export async function onAutoModBlock(e: AutoModerationActionExecution): Promise<void> {
  const { guild } = e;
  if (e.action.type !== 1 || !on(guild.id, 'automodsanction') || !takeTurn(`automod:${guild.id}:${e.userId}`, 60)) return;
  const v = extrasStore.values(guild.id, 'automodsanction');
  const member = await guild.members.fetch(e.userId).catch(() => null);
  if (!member || member.id === guild.ownerId || member.user.bot || isStaff(member) || ownerImmunityService.isOwnerImmune(member.id) || member.roles.cache.some((r) => (v.exempt as string[]).includes(r.id))) return;
  const me = guild.client.user;
  const rule = guild.autoModerationRules.cache.get(e.ruleId)?.name;
  const result = await applySanction(guild.client, {
    guildId: guild.id,
    userId: member.id,
    moderator: { id: me.id, tag: me.tag },
    action: v.punish as 'WARN' | 'TIMEOUT' | 'KICK' | 'SOFTBAN' | 'BAN',
    durationSeconds: v.punish === 'TIMEOUT' ? Number(v.minutes) * 60 : null,
    reason: rule ? trg(guild, 'Message bloqué par l’AutoMod de Discord : {rule}', { rule }) : trg(guild, 'Message bloqué par l’AutoMod de Discord'),
    source: 'AUTOMOD',
    notify: false,
  });
  if (!result.ok) logger.warn(`[Extras] sanction AutoMod : ${result.error}`);
}

export interface Deleted {
  author: string;
  content: string;
  files: string[];
  at: number;
}

const deleted = new Map<string, Deleted[]>();
const PER_CHANNEL = 10;

export function remember(message: Message | PartialMessage): void {
  if (message.partial || !message.guildId || message.author.bot || message.system || !on(message.guildId, 'snipe')) return;
  if (!message.content && !message.attachments.size) return;
  if ((extrasStore.values(message.guildId, 'snipe').ignored as string[]).includes(message.channelId)) return;
  const list = [{ author: message.author.id, content: message.content.slice(0, 1000), files: message.attachments.map((a) => a.name).slice(0, 5), at: Date.now() }, ...(deleted.get(message.channelId) ?? [])];
  deleted.delete(message.channelId);
  deleted.set(message.channelId, list.slice(0, PER_CHANNEL));
  if (deleted.size > 2000) deleted.delete(deleted.keys().next().value as string);
}

export function recall(guildId: string, channelId: string, now = Date.now()): Deleted[] {
  const v = extrasStore.values(guildId, 'snipe');
  if ((v.ignored as string[]).includes(channelId)) return [];
  const list = (deleted.get(channelId) ?? []).filter((d) => d.at > now - Number(v.minutes) * 60_000);
  if (list.length) deleted.set(channelId, list);
  else deleted.delete(channelId);
  return list;
}
