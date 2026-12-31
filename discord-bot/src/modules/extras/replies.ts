import type { Message } from 'discord.js';
import { logger } from '../../utils/logger.js';
import type { AutoReply } from './fields.js';

const plain = (s: string): string => s.normalize('NFKC').toLowerCase().trim();
const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function findReply(replies: AutoReply[], content: string, exact: boolean): AutoReply | undefined {
  const text = plain(content);
  return replies.find((r) => (exact ? text === plain(r.word) : new RegExp(`(?<![\\p{L}\\p{N}])${escape(plain(r.word))}(?![\\p{L}\\p{N}])`, 'u').test(text)));
}

const last = new Map<string, number>();

export function takeTurn(key: string, seconds: number, now = Date.now()): boolean {
  const before = last.get(key);
  if (before !== undefined && now - before < seconds * 1000) return false;
  last.delete(key);
  last.set(key, now);
  if (last.size > 5000) last.delete(last.keys().next().value as string);
  return true;
}

export async function autoReply(message: Message<true>, values: Record<string, unknown>): Promise<void> {
  const channels = values.channels as string[];
  const exempt = values.exempt as string[];
  if (!message.content || (channels.length && !channels.includes(message.channelId)) || message.member?.roles.cache.some((r) => exempt.includes(r.id))) return;
  const found = findReply(values.replies as AutoReply[], message.content, values.match === 'exact');
  if (!found || !takeTurn(`${message.guildId}:${message.author.id}:${plain(found.word)}`, Number(values.cooldown))) return;
  await message
    .reply({ content: found.text.replaceAll('{membre}', () => message.member?.displayName ?? message.author.displayName).slice(0, 2000), allowedMentions: { parse: [], repliedUser: false } })
    .catch((err) => logger.warn(`[Extras] réponse automatique : ${err instanceof Error ? err.message : String(err)}`));
}
