import { OverwriteType, PermissionFlagsBits, type Client, type Guild, type GuildMember, type Message, type TextBasedChannel } from 'discord.js';
import { createHash } from 'node:crypto';
import { footer, separator, text } from '../../utils/components.js';
import { logger } from '../../utils/logger.js';
import { isSensitiveRole } from '../../utils/roleSafety.js';
import { trg } from '../../utils/tr.js';
import { panel } from './community.js';
import type { Item } from './fields.js';
import { findReply } from './replies.js';
import { isOpenAt, parisNow } from './schedule.js';
import { manageable, on } from './server.js';
import { extrasStore } from './store.js';

const warn = (what: string) => (err: unknown) => {
  logger.warn(`[Extras] ${what} : ${err instanceof Error ? err.message : String(err)}`);
  return null;
};

const keyOf = (item: Item): string => createHash('sha1').update(JSON.stringify(item)).digest('hex').slice(0, 12);

export function messageDue(every: string, hour: number, last: string | undefined, now = new Date()): string | null {
  const p = parisNow(now);
  const step = every.match(/^h(\d+)$/)?.[1];
  const key = step ? `${p.day}-${p.hour}` : p.day;
  if (now.getUTCMinutes() > 9 || last === key) return null;
  if (step) return p.hour % Number(step) === 0 ? key : null;
  if (p.hour !== hour) return null;
  if (every === 'month') return p.date === 1 ? key : null;
  return every === 'day' || every === p.weekday.toLowerCase() ? key : null;
}

interface Sent {
  at: string;
  message: string | null;
}

export async function scheduledMessages(guild: Guild, now = new Date()): Promise<void> {
  const v = extrasStore.values(guild.id, 'schedules');
  const items = v.messages as Item[];
  const state = extrasStore.state<Record<string, Sent>>(guild.id, 'schedules', {});
  const keys = new Set(items.map(keyOf));
  for (const k of Object.keys(state)) if (!keys.has(k)) delete state[k];
  for (const item of items) {
    const key = keyOf(item);
    const due = messageDue(String(item.every), Number(item.hour), state[key]?.at, now);
    if (!due) continue;
    const channel = guild.channels.cache.get(String(item.channel));
    const before = state[key]?.message;
    state[key] = { at: due, message: null };
    if (channel?.isSendable()) {
      if (v.replace && before) await channel.messages.delete(before).catch(() => null);
      const vars: Record<string, string> = { serveur: guild.name, membres: String(guild.memberCount) };
      const content = String(item.text).replace(/\{(\w+)\}/g, (all, k: string) => vars[k] ?? all).slice(0, 2000);
      state[key].message = (await channel.send({ content, allowedMentions: { parse: ['roles', 'users'] } }).catch(warn('message programmé')))?.id ?? null;
    }
    extrasStore.save();
  }
}

export async function nightClose(guild: Guild, now = new Date()): Promise<void> {
  const active = on(guild.id, 'nightclose');
  const closed = extrasStore.state<Record<string, boolean>>(guild.id, 'nightclose', {});
  if (!active && !Object.keys(closed).length) return;
  const v = extrasStore.values(guild.id, 'nightclose');
  const shut = active && !isOpenAt(Number(v.open), Number(v.close), now);
  const wanted = new Set(shut ? (v.channels as string[]) : []);
  for (const id of new Set([...wanted, ...Object.keys(closed)])) {
    if (wanted.has(id) === id in closed) continue;
    const channel = guild.channels.cache.get(id);
    if (!channel || !('permissionOverwrites' in channel)) {
      delete closed[id];
      extrasStore.save();
      continue;
    }
    const current = channel.permissionOverwrites.cache.get(guild.id);
    if (wanted.has(id)) {
      if (current?.deny.has(PermissionFlagsBits.SendMessages)) continue;
      const allowed = current?.allow.has(PermissionFlagsBits.SendMessages) ?? false;
      if (!(await channel.permissionOverwrites.edit(guild.id, { SendMessages: false }, { type: OverwriteType.Role, reason: 'Salon fermé la nuit' }).catch(warn('fermeture du salon')))) continue;
      closed[id] = allowed;
      if (v.notice && channel.isSendable()) await channel.send(panel([text(`🌙 ${trg(guild, 'Salon fermé jusqu’à {h} h.', { h: Number(v.open) })}`)])).catch(warn('annonce de fermeture'));
    } else {
      if (!(await channel.permissionOverwrites.edit(guild.id, { SendMessages: closed[id] ? true : null }, { type: OverwriteType.Role, reason: 'Salon rouvert' }).catch(warn('réouverture du salon')))) continue;
      delete closed[id];
      if (v.notice && channel.isSendable()) await channel.send(panel([text(`☀️ ${trg(guild, 'Le salon est rouvert.')}`)])).catch(warn('annonce de réouverture'));
    }
    extrasStore.save();
  }
}

const busy = new Set<string>();

export async function archivePins(channel: TextBasedChannel): Promise<void> {
  if (channel.isDMBased() || !on(channel.guildId, 'pinarchive') || busy.has(channel.id)) return;
  const { guild } = channel;
  const v = extrasStore.values(guild.id, 'pinarchive');
  const target = guild.channels.cache.get(String(v.channel));
  const watched = v.channels as string[];
  if (!target?.isSendable() || target.id === channel.id || (watched.length && !watched.includes(channel.id))) return;
  busy.add(channel.id);
  try {
    const seen = extrasStore.state<{ ids: string[] }>(guild.id, 'pinarchive', { ids: [] });
    const pins = await channel.messages.fetchPins().catch(warn('lecture des épingles'));
    for (const { message } of [...(pins?.items ?? [])].reverse()) {
      if (seen.ids.includes(message.id)) continue;
      const files = message.attachments.map((a) => `[${a.name.replace(/[[\]]/g, '')}](${a.url})`).slice(0, 10);
      const sent = await target
        .send(panel([text(`### 📌 <#${channel.id}>`), text([message.content.slice(0, 3000), files.join(' ')].filter(Boolean).join('\n') || trg(guild, 'Message sans texte')), separator(), footer(`<@${message.author.id}> · <t:${Math.floor(message.createdTimestamp / 1000)}:f> · [${trg(guild, 'Voir le message')}](${message.url})`)]))
        .catch(warn('archive des épingles'));
      if (!sent) return;
      seen.ids = [...seen.ids, message.id].slice(-1000);
      extrasStore.save();
      if (v.unpin) await message.unpin('Archivé par Etho').catch(warn('retrait de l’épingle'));
    }
  } finally {
    busy.delete(channel.id);
  }
}

const bare = (emoji: unknown): string => String(emoji).trim().replace(/\uFE0F/g, '');
export const linkOf = (link: unknown): { channel: string; message: string } | null => {
  const m = String(link).match(/(\d{17,20})\/(\d{17,20})\/?$/);
  return m && { channel: m[1], message: m[2] };
};

export async function reactionRole(member: GuildMember, messageId: string, emoji: string[], added: boolean): Promise<void> {
  const { guild } = member;
  if (!on(guild.id, 'reactionroles')) return;
  for (const item of extrasStore.values(guild.id, 'reactionroles').links as Item[]) {
    if (linkOf(item.message)?.message !== messageId || !emoji.includes(bare(item.emoji))) continue;
    const role = guild.roles.cache.get(String(item.role));
    if (!manageable(role) || (added && isSensitiveRole(role)) || member.roles.cache.has(role.id) === added) continue;
    await (added ? member.roles.add(role, 'Rôle par réaction') : member.roles.remove(role, 'Rôle par réaction')).catch(warn('rôle par réaction'));
  }
}

export async function placeReactions(guild: Guild): Promise<void> {
  for (const item of extrasStore.values(guild.id, 'reactionroles').links as Item[]) {
    const link = linkOf(item.message);
    const channel = link && guild.channels.cache.get(link.channel);
    if (!link || !channel?.isTextBased()) continue;
    const message = await channel.messages.fetch(link.message).catch(() => null);
    await message?.react(String(item.emoji).trim()).catch(warn('réaction du message'));
  }
}

export async function autoReact(message: Message<true>): Promise<void> {
  if (!message.content) return;
  const v = extrasStore.values(message.guildId, 'autoreact');
  const channels = v.channels as string[];
  if (channels.length && !channels.includes(message.channelId)) return;
  const list = (v.words as Item[]).filter((i) => findReply([{ word: String(i.word), text: '' }], message.content, false));
  for (const item of list.slice(0, 3)) await message.react(String(item.emoji).trim()).catch(warn('réaction automatique'));
}

export async function automations(client: Client): Promise<void> {
  for (const guild of client.guilds.cache.values()) {
    if (on(guild.id, 'schedules')) await scheduledMessages(guild).catch(warn('messages programmés'));
    await nightClose(guild).catch(warn('salons fermés la nuit'));
  }
}
