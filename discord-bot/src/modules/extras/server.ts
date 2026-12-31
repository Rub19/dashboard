import { ActivityType, ChannelType, PermissionFlagsBits, type Client, type Guild, type GuildMember, type Message, type PartialGuildMember, type Role, type GuildChannel } from 'discord.js';
import { isModuleEnabled } from '../../services/moduleRegistry.js';
import { logger } from '../../utils/logger.js';
import { isSensitiveRole } from '../../utils/roleSafety.js';
import { trg } from '../../utils/tr.js';
import { applySanction } from '../moderation/services/sanctionPipeline.js';
import { ownerImmunityService } from '../../services/ownerImmunityService.js';
import type { RolePair } from './fields.js';
import { autoReact } from './automation.js';
import { autoReply, takeTurn } from './replies.js';
import { onHappening } from './events.js';
import { extrasStore } from './store.js';

export const on = (guildId: string, id: string): boolean => isModuleEnabled(guildId, id);

const warn = (what: string) => (err: unknown) => {
  logger.warn(`[Extras] ${what} : ${err instanceof Error ? err.message : String(err)}`);
  return null;
};

export const isStaff = (member: GuildMember | null | undefined): boolean => Boolean(member?.permissions.has(PermissionFlagsBits.ManageMessages));

export const manageable = (role: Role | undefined): role is Role => Boolean(role && !role.managed && role.id !== role.guild.id && role.editable);

export interface Isolated {
  members: Record<string, { roles: string[]; by: string; at: number; reason: string }>;
}
const isolated = (guildId: string): Isolated => extrasStore.state<Isolated>(guildId, 'quarantine', { members: {} });
export const quarantineList = (guildId: string) => isolated(guildId).members;

export async function quarantineMember(member: GuildMember, by: { id: string; tag: string }, reason: string, source: 'MANUAL' | 'SECURITY' = 'MANUAL'): Promise<string | null> {
  const { guild } = member;
  const t = (s: string) => trg(guild, s);
  if (!on(guild.id, 'quarantine')) return t('Allume d’abord le module Quarantaine.');
  const role = guild.roles.cache.get(String(extrasStore.values(guild.id, 'quarantine').role));
  if (!manageable(role)) return t('Choisis un rôle de quarantaine placé sous celui d’Etho.');
  if (member.id === guild.ownerId || ownerImmunityService.isOwnerImmune(member.id) || member.id === guild.client.user.id) return t('Ce membre est protégé.');
  if (!member.manageable) return t('Rôle du membre au-dessus de celui d’Etho.');
  const state = isolated(guild.id);
  if (state.members[member.id]) return t('Ce membre est déjà en quarantaine.');
  const removed = member.roles.cache.filter((r) => manageable(r)).map((r) => r.id);
  state.members[member.id] = { roles: removed, by: by.id, at: Date.now(), reason };
  extrasStore.save();
  try {
    await member.roles.set([...member.roles.cache.filter((r) => r.managed).keys(), role.id], reason.slice(0, 400));
  } catch (err) {
    delete state.members[member.id];
    extrasStore.save();
    warn('quarantaine')(err);
    return t('Permission manquante pour Etho.');
  }
  if (member.voice.channelId) await member.voice.disconnect(reason.slice(0, 400)).catch(warn('déconnexion vocale'));
  await applySanction(guild.client, { guildId: guild.id, userId: member.id, moderator: by, action: 'QUARANTINE', reason, source, notify: false }).catch(warn('dossier de quarantaine'));
  return null;
}

export async function releaseMember(guild: Guild, userId: string, by: string): Promise<string | null> {
  const state = isolated(guild.id);
  const entry = state.members[userId];
  if (!entry) return trg(guild, 'Ce membre n’est pas en quarantaine.');
  const member = await guild.members.fetch(userId).catch(() => null);
  if (member) {
    const jail = extrasStore.values(guild.id, 'quarantine').role;
    const back = entry.roles.filter((id) => manageable(guild.roles.cache.get(id)));
    const kept = member.roles.cache.filter((r) => r.id !== jail && r.id !== guild.id).map((r) => r.id);
    try {
      await member.roles.set([...new Set([...kept, ...back])], `Sortie de quarantaine par ${by}`);
    } catch (err) {
      warn('sortie de quarantaine')(err);
      return trg(guild, 'Permission manquante pour Etho.');
    }
  }
  delete state.members[userId];
  extrasStore.save();
  return null;
}

export async function hideChannels(guild: Guild): Promise<{ done: number; failed: number } | null> {
  const values = extrasStore.values(guild.id, 'quarantine');
  const role = guild.roles.cache.get(String(values.role));
  if (!role) return null;
  let done = 0;
  let failed = 0;
  for (const channel of guild.channels.cache.values()) {
    if (channel.isThread()) continue;
    const open = channel.id === values.room;
    const synced = channel.parentId && channel.permissionsLocked && !open;
    if (synced) continue;
    const ok = await (channel as GuildChannel).permissionOverwrites.edit(role, { ViewChannel: open, SendMessages: open }).then(() => true).catch(() => false);
    if (ok) done++;
    else failed++;
  }
  return { done, failed };
}

async function honeypot(message: Message<true>): Promise<boolean> {
  const { guildId, member } = message;
  if (!on(guildId, 'honeypot')) return false;
  const v = extrasStore.values(guildId, 'honeypot');
  if (message.channelId !== v.channel || !member || isStaff(member) || member.roles.cache.some((r) => (v.exempt as string[]).includes(r.id))) return false;
  await message.delete().catch(warn('salon piège'));
  const reason = trg(guildId, 'Message envoyé dans le salon piège');
  const me = message.client.user;
  if (v.punish === 'QUARANTINE') {
    const problem = await quarantineMember(member, { id: me.id, tag: me.tag }, reason, 'SECURITY');
    if (problem) logger.warn(`[Extras] salon piège : ${problem}`);
    return true;
  }
  const result = await applySanction(message.client, {
    guildId,
    userId: member.id,
    moderator: { id: me.id, tag: me.tag },
    action: v.punish as 'SOFTBAN' | 'BAN' | 'TIMEOUT',
    durationSeconds: v.punish === 'TIMEOUT' ? 86400 : null,
    reason,
    source: 'SECURITY',
    notify: false,
  });
  if (!result.ok) logger.warn(`[Extras] salon piège : ${result.error}`);
  return true;
}

const has = (list: unknown, id: string): boolean => (list as string[]).includes(id);

export const isMedia = (m: { attachments: { size: number }; content: string; stickers?: { size: number } }): boolean => m.attachments.size > 0 || (m.stickers?.size ?? 0) > 0 || /https?:\/\/\S+/i.test(m.content);

async function autoChannel(message: Message<true>): Promise<void> {
  if (message.system || !on(message.guildId, 'autochannels')) return;
  const v = extrasStore.values(message.guildId, 'autochannels');
  const { channelId, channel } = message;
  if (has(v.media, channelId) && !message.author.bot && !isStaff(message.member) && !isMedia(message)) {
    await message.delete().catch(warn('salon d’images'));
    return;
  }
  if (has(v.publish, channelId) && channel.type === ChannelType.GuildAnnouncement) await message.crosspost().catch(warn('publication'));
  if (message.author.bot && !message.webhookId) return;
  if (has(v.react, channelId)) {
    for (const emoji of String(v.reactions).split(/\s+/).filter(Boolean).slice(0, 5)) await message.react(emoji).catch(warn('réaction'));
  }
  if (has(v.threads, channelId) && !message.hasThread) {
    const name = message.content.replace(/<[^>]+>|https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim().slice(0, 80) || message.author.displayName;
    await message.startThread({ name }).catch(warn('fil automatique'));
  }
}

export async function onGuildMessage(message: Message<true>): Promise<void> {
  if (!message.author.bot && !message.webhookId && (await honeypot(message))) return;
  await autoChannel(message);
  if (!message.author.bot && !message.webhookId && !message.system && on(message.guildId, 'autoreply')) await autoReply(message, extrasStore.values(message.guildId, 'autoreply'));
  if (!message.author.bot && !message.webhookId && !message.system && on(message.guildId, 'autoreact')) await autoReact(message);
}

export async function cleanChannels(client: Client): Promise<void> {
  for (const guild of client.guilds.cache.values()) {
    if (!on(guild.id, 'autochannels')) continue;
    const v = extrasStore.values(guild.id, 'autochannels');
    const limit = Date.now() - Number(v.cleanAfter) * 60_000;
    for (const id of v.clean as string[]) {
      const channel = guild.channels.cache.get(id);
      if (!channel?.isTextBased()) continue;
      const messages = await channel.messages.fetch({ limit: 100, cache: false }).catch(warn('nettoyage'));
      const old = messages?.filter((m) => !m.pinned && m.createdTimestamp < limit && m.createdTimestamp > Date.now() - 13.9 * 86_400_000);
      if (old?.size) await channel.bulkDelete(old, true).catch(warn('nettoyage'));
    }
  }
}

export interface Personal {
  roles: Record<string, { roleId: string; shared: string[] }>;
}
export const personal = (guildId: string): Personal => extrasStore.state<Personal>(guildId, 'personalroles', { roles: {} });

export function mayOwnRole(member: GuildMember): boolean {
  const allowed = extrasStore.values(member.guild.id, 'personalroles').allowed as string[];
  return allowed.length ? member.roles.cache.some((r) => allowed.includes(r.id)) : Boolean(member.premiumSinceTimestamp);
}

export async function dropPersonal(guild: Guild, userId: string): Promise<boolean> {
  const state = personal(guild.id);
  const mine = state.roles[userId];
  if (!mine) return false;
  delete state.roles[userId];
  extrasStore.save();
  await guild.roles.cache.get(mine.roleId)?.delete('Rôle personnel supprimé').catch(warn('rôle personnel'));
  return true;
}

export const linkedChanges = (links: RolePair[], added: string[], removed: string[], current: string[]): { add: string[]; remove: string[] } => {
  const add = new Set<string>();
  const remove = new Set<string>();
  for (const l of links) {
    if (added.includes(l.when)) (l.mode === 'add' ? add : remove).add(l.then);
    if (removed.includes(l.when) && l.mode === 'add') remove.add(l.then);
  }
  for (const id of add) remove.delete(id);
  return { add: [...add].filter((id) => !current.includes(id)), remove: [...remove].filter((id) => current.includes(id)) };
};

const nicks = (guildId: string): { names: Record<string, string> } => extrasStore.state(guildId, 'nicklock', { names: {} as Record<string, string> });

export function lockNick(guildId: string, userId: string, name: string | null): void {
  if (name) nicks(guildId).names[userId] = name;
  else delete nicks(guildId).names[userId];
  extrasStore.save();
}

async function holdNick(member: GuildMember): Promise<void> {
  if (!on(member.guild.id, 'nicklock')) return;
  const name = nicks(member.guild.id).names[member.id];
  if (name && member.nickname !== name && member.manageable) await member.setNickname(name, 'Pseudo verrouillé').catch(warn('pseudo verrouillé'));
}

export function cleanName(name: string): string {
  return name.normalize('NFKC').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, '').replace(/^[\s!-/]+/, '').trim().slice(0, 32);
}

async function tidyNick(member: GuildMember): Promise<void> {
  const { guild } = member;
  if (!on(guild.id, 'nickclean') || member.user.bot || !member.manageable || isStaff(member)) return;
  if (on(guild.id, 'nicklock') && nicks(guild.id).names[member.id]) return;
  if ((extrasStore.values(guild.id, 'nickclean').exempt as string[]).some((id) => member.roles.cache.has(id))) return;
  const name = cleanName(member.displayName) || trg(guild, 'Membre');
  if (name !== member.displayName) await member.setNickname(name, 'Pseudo nettoyé').catch(warn('nettoyage de pseudo'));
}

export function supports(rule: { tag: boolean; status: string }, seen: { tag: boolean; status: string | null }): boolean | null {
  if (rule.tag && seen.tag) return true;
  if (!rule.status) return rule.tag ? false : null;
  if (seen.status === null) return null;
  return seen.status.toLowerCase().includes(rule.status.toLowerCase());
}

export async function syncSupport(member: GuildMember): Promise<void> {
  const { guild } = member;
  if (!on(guild.id, 'supportrole') || member.user.bot || quarantineList(guild.id)[member.id]) return;
  const v = extrasStore.values(guild.id, 'supportrole');
  const role = guild.roles.cache.get(String(v.role));
  if (!manageable(role) || isSensitiveRole(role)) return;
  const { presence, user } = member;
  const status = !presence || presence.status === 'offline' ? null : (presence.activities.find((a) => a.type === ActivityType.Custom)?.state ?? '');
  const want = supports({ tag: Boolean(v.tag), status: String(v.status).trim() }, { tag: Boolean(user.primaryGuild?.identityEnabled) && user.primaryGuild?.identityGuildId === guild.id, status });
  if (want === null || want === member.roles.cache.has(role.id)) return;
  const changed = await (want ? member.roles.add(role, 'Rôle de soutien') : member.roles.remove(role, 'Rôle de soutien')).then(() => true, warn('rôle de soutien'));
  const thanks = guild.channels.cache.get(String(v.thanks));
  if (!changed || !want || !v.thanksText || !thanks?.isSendable() || !takeTurn(`thanks:${guild.id}:${member.id}`, 86_400)) return;
  await thanks.send({ content: String(v.thanksText).replaceAll('{membre}', () => `<@${member.id}>`), allowedMentions: { users: [member.id] } }).catch(warn('remerciement'));
}

export async function onUserUpdate(client: Client, userId: string): Promise<void> {
  for (const guild of client.guilds.cache.values()) {
    const member = guild.members.cache.get(userId);
    if (member) await Promise.all([syncSupport(member), tidyNick(member)]);
  }
}

export async function onMemberUpdate(old: GuildMember | PartialGuildMember, member: GuildMember): Promise<void> {
  const { guild } = member;
  if (!old.partial && !old.premiumSinceTimestamp && member.premiumSinceTimestamp) await onHappening(member, { on: 'boost' });
  await holdNick(member);
  if (old.partial || old.displayName !== member.displayName) await tidyNick(member);
  if (old.partial) return;
  const added = member.roles.cache.filter((r) => !old.roles.cache.has(r.id)).map((r) => r.id);
  const removed = old.roles.cache.filter((r) => !member.roles.cache.has(r.id)).map((r) => r.id);
  const boostLost = Boolean(old.premiumSinceTimestamp) && !member.premiumSinceTimestamp;
  if (!added.length && !removed.length && !boostLost) return;
  if (on(guild.id, 'personalroles') && personal(guild.id).roles[member.id] && !mayOwnRole(member)) await dropPersonal(guild, member.id);
  if (!on(guild.id, 'rolelinks') || quarantineList(guild.id)[member.id]) return;
  const change = linkedChanges(extrasStore.values(guild.id, 'rolelinks').links as RolePair[], added, removed, [...member.roles.cache.keys()]);
  const safe = (ids: string[], giving: boolean) => ids.filter((id) => {
    const role = guild.roles.cache.get(id);
    return manageable(role) && !(giving && isSensitiveRole(role));
  });
  const add = safe(change.add, true);
  const remove = safe(change.remove, false);
  if (add.length) await member.roles.add(add, 'Liaison de rôles').catch(warn('liaison de rôles'));
  if (remove.length) await member.roles.remove(remove, 'Liaison de rôles').catch(warn('liaison de rôles'));
}

const leavers = (guildId: string): { members: Record<string, { roles: string[]; at: number }> } => extrasStore.state(guildId, 'stickyroles', { members: {} as Record<string, { roles: string[]; at: number }> });

export async function onLeave(member: GuildMember | PartialGuildMember): Promise<void> {
  const { guild } = member;
  if (on(guild.id, 'personalroles')) await dropPersonal(guild, member.id);
  if (!on(guild.id, 'stickyroles') || member.partial) return;
  const v = extrasStore.values(guild.id, 'stickyroles');
  const jail = extrasStore.values(guild.id, 'quarantine').role;
  const roles = member.roles.cache.filter((r) => r.id !== guild.id && r.id !== jail && !isSensitiveRole(r) && !(v.exempt as string[]).includes(r.id)).map((r) => r.id);
  const state = leavers(guild.id);
  const limit = Date.now() - Number(v.days) * 86_400_000;
  for (const [id, entry] of Object.entries(state.members)) if (entry.at < limit) delete state.members[id];
  if (roles.length) state.members[member.id] = { roles, at: Date.now() };
  extrasStore.save();
}

export async function onJoin(member: GuildMember): Promise<void> {
  const { guild } = member;
  await holdNick(member);
  await tidyNick(member);
  await syncSupport(member);
  if (on(guild.id, 'quarantine') && quarantineList(guild.id)[member.id]) {
    const role = guild.roles.cache.get(String(extrasStore.values(guild.id, 'quarantine').role));
    if (manageable(role)) await member.roles.add(role, 'Quarantaine toujours en cours').catch(warn('quarantaine au retour'));
    return;
  }
  if (!on(guild.id, 'stickyroles')) return;
  const state = leavers(guild.id);
  const entry = state.members[member.id];
  if (!entry) return;
  const v = extrasStore.values(guild.id, 'stickyroles');
  delete state.members[member.id];
  extrasStore.save();
  if (entry.at < Date.now() - Number(v.days) * 86_400_000) return;
  const back = entry.roles.filter((id) => {
    const role = guild.roles.cache.get(id);
    return manageable(role) && !isSensitiveRole(role) && !(v.exempt as string[]).includes(id);
  });
  if (back.length) await member.roles.add(back, 'Rôles rendus au retour').catch(warn('rôles persistants'));
}

export interface LostRole {
  id: string;
  name: string;
  color: number;
  hoist: boolean;
  mentionable: boolean;
  permissions: string;
  position: number;
  members: string[];
  channels: Array<{ id: string; allow: string; deny: string }>;
  at: number;
}
export const lostRoles = (guildId: string): { list: LostRole[] } => extrasStore.state(guildId, 'rolerestore', { list: [] as LostRole[] });

export function onRoleDeleted(role: Role): void {
  const { guild } = role;
  if (role.managed || !on(guild.id, 'rolerestore')) return;
  if (Object.values(personal(guild.id).roles).some((p) => p.roleId === role.id)) return;
  const state = lostRoles(guild.id);
  state.list.unshift({
    id: role.id,
    name: role.name,
    color: role.color,
    hoist: role.hoist,
    mentionable: role.mentionable,
    permissions: role.permissions.bitfield.toString(),
    position: role.position,
    members: guild.members.cache.filter((m) => (m as unknown as { _roles: string[] })._roles?.includes(role.id)).map((m) => m.id),
    channels: [...guild.channels.cache.values()].flatMap((c) => {
      const o = 'permissionOverwrites' in c ? c.permissionOverwrites.cache.get(role.id) : undefined;
      return o ? [{ id: c.id, allow: o.allow.bitfield.toString(), deny: o.deny.bitfield.toString() }] : [];
    }),
    at: Date.now(),
  });
  state.list.length = Math.min(state.list.length, Number(extrasStore.values(guild.id, 'rolerestore').keep));
  extrasStore.save();
}

export async function restoreRole(guild: Guild, lostId: string, by: GuildMember): Promise<{ role: Role; members: number; missed: number } | string> {
  const state = lostRoles(guild.id);
  const lost = state.list.find((r) => r.id === lostId);
  if (!lost) return trg(guild, 'Ce rôle n’est plus en mémoire.');
  const me = guild.members.me!;
  const permissions = BigInt(lost.permissions);
  if (!me.permissions.has(permissions)) return trg(guild, 'Ce rôle a des permissions qu’Etho n’a pas.');
  if (!by.permissions.has(permissions) && by.id !== guild.ownerId) return trg(guild, 'Ce rôle a des permissions que tu n’as pas.');
  let role: Role;
  try {
    role = await guild.roles.create({ name: lost.name, colors: { primaryColor: lost.color }, hoist: lost.hoist, mentionable: lost.mentionable, permissions, reason: `Rôle restauré par ${by.user.tag}` });
  } catch (err) {
    warn('restauration de rôle')(err);
    return trg(guild, 'Permission manquante pour Etho.');
  }
  state.list = state.list.filter((r) => r !== lost);
  extrasStore.save();
  await role.setPosition(Math.max(1, Math.min(lost.position, me.roles.highest.position - 1))).catch(warn('position du rôle'));
  for (const o of lost.channels) {
    const channel = guild.channels.cache.get(o.id);
    if (!channel || channel.isThread()) continue;
    const next = [...(channel as GuildChannel).permissionOverwrites.cache.values(), { id: role.id, allow: BigInt(o.allow), deny: BigInt(o.deny) }];
    await (channel as GuildChannel).permissionOverwrites.set(next).catch(warn('salon du rôle'));
  }
  let members = 0;
  for (const id of lost.members) {
    const member = await guild.members.fetch(id).catch(() => null);
    if (member && (await member.roles.add(role, 'Rôle restauré').then(() => true).catch(() => false))) members++;
  }
  return { role, members, missed: lost.members.length - members };
}

export function onChannelCreated(channel: GuildChannel): void {
  const { guild } = channel;
  if (!on(guild.id, 'quarantine') || channel.permissionsLocked) return;
  const role = guild.roles.cache.get(String(extrasStore.values(guild.id, 'quarantine').role));
  if (role) void channel.permissionOverwrites.edit(role, { ViewChannel: false }).catch(warn('salon caché'));
}
