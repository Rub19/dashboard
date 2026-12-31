import { getAppEmoji } from '../services/appEmojis.js';
import {
  BaseGuildTextChannel,
  BaseGuildVoiceChannel,
  CommandInteraction,
  DMChannel,
  GuildMember,
  Message,
  MessageComponentInteraction,
  MessageFlags,
  MessageFlagsBitField,
  ModalSubmitInteraction,
  ThreadChannel,
  User,
} from 'discord.js';

type Json = Record<string, any>;

const MAX_TEXT = 4000;
const MAX_COMPONENTS = 40;
const STATE = Symbol('v2State');
const CLASSIC = Symbol('classic');

export const classic = <T extends object>(payload: T): T => Object.defineProperty(payload, CLASSIC, { value: true, enumerable: true });

function looseFiles(files: any[], top: Json[]): Json[] | null {
  const used = JSON.stringify(top);
  const out: Json[] = [];
  for (const file of files) {
    const name = typeof file === 'string' ? file.split(/[\\/]/).pop() : file?.name;
    if (!name) return null;
    const url = `attachment://${name}`;
    if (used.includes(url)) continue;
    out.push(/\.(png|jpe?g|gif|webp)$/i.test(name) ? { type: 12, items: [{ media: { url } }] } : { type: 13, file: { url } });
  }
  return out;
}

const json = (v: any): any => (v && typeof v.toJSON === 'function' ? v.toJSON() : v);
const textOf = (c: Json): number => (c.type === 10 ? String(c.content ?? '').length : 0);

function walk(list: Json[], fn: (c: Json) => void): void {
  for (const c of list) {
    fn(c);
    if (Array.isArray(c.components)) walk(c.components, fn);
  }
}

function measure(list: Json[]): { text: number; count: number; texts: Json[] } {
  let text = 0;
  let count = 0;
  const texts: Json[] = [];
  walk(list, (c) => {
    count++;
    text += textOf(c);
    if (c.type === 10) texts.push(c);
  });
  return { text, count, texts };
}

function trimToBudget(list: Json[]): void {
  let { text, texts } = measure(list);
  while (text > MAX_TEXT && texts.length) {
    const longest = texts.reduce((a, b) => (String(a.content).length >= String(b.content).length ? a : b));
    const over = text - MAX_TEXT;
    const cur = String(longest.content);
    const keep = Math.max(0, cur.length - over - 1);
    longest.content = keep > 0 ? `${cur.slice(0, keep)}…` : '…';
    ({ text, texts } = measure(list));
    if (keep === 0) texts = texts.filter((t) => t !== longest);
  }
}

function stamp(ts: unknown): string {
  const ms = typeof ts === 'string' ? Date.parse(ts) : typeof ts === 'number' ? ts : NaN;
  return Number.isFinite(ms) ? `<t:${Math.floor(ms / 1000)}:f>` : '';
}

function headerOf(e: Json): string {
  if (!e.author?.name) return '';
  const key = String(e.author.icon_url ?? '').match(/\/bot-icons\/(\w+)\./)?.[1];
  const emoji = key ? getAppEmoji(`etho_${key}`) : undefined;
  const name = e.author.url ? `[${e.author.name}](${e.author.url})` : e.author.name;
  return emoji ? `${emoji} **${name}**` : `-# ${name}`;
}

export function embedToContainer(raw: any): Json | null {
  const e: Json = json(raw) ?? {};
  const head = [
    headerOf(e),
    e.title ? `### ${e.url ? `[${e.title}](${e.url})` : e.title}` : '',
    e.description ?? '',
  ]
    .filter(Boolean)
    .join('\n');
  const children: Json[] = [];
  const thumb = e.thumbnail?.url;
  if (head && thumb) children.push({ type: 9, components: [{ type: 10, content: head }], accessory: { type: 11, media: { url: thumb } } });
  else if (head) children.push({ type: 10, content: head });

  const fields = (e.fields ?? []) as Array<{ name?: string; value?: string }>;
  if (fields.length) {
    if (children.length) children.push({ type: 14, divider: true, spacing: 1 });
    const blank = (s?: string) => !s || !s.replace(/[​\s]/g, '');
    const body = fields.map((f) => (blank(f.name) ? String(f.value ?? '') : blank(f.value) ? `**${f.name}**` : `**${f.name}**\n${f.value}`)).join('\n\n');
    children.push({ type: 10, content: body });
  }
  if (e.image?.url) children.push({ type: 12, items: [{ media: { url: e.image.url } }] });
  const brandOnly = /^ethone$/i.test(String(e.footer?.text ?? '').trim());
  const foot = brandOnly ? '' : [e.footer?.text ?? '', stamp(e.timestamp)].filter(Boolean).join(' · ');
  if (foot) children.push({ type: 10, content: `-# ${foot}` });
  if (!children.length) return null;
  return { type: 17, ...(typeof e.color === 'number' ? { accent_color: e.color } : {}), components: children };
}

const hasEmbeds = (o: Json): boolean => Array.isArray(o.embeds) && o.embeds.length > 0;
const isV2Flags = (flags: unknown): boolean => flags != null && new MessageFlagsBitField(flags as any).has(MessageFlags.IsComponentsV2);

export function toV2(options: Json, force = false): Json | null {
  const embeds = (options.embeds ?? []).map(embedToContainer).filter(Boolean) as Json[];
  const content = typeof options.content === 'string' && options.content.trim() ? options.content : '';
  if (!embeds.length && !content && !force) return null;
  const rows = ((options.components ?? []) as any[]).map(json);
  const top: Json[] = [];
  if (content) top.push({ type: 10, content });
  top.push(...embeds);
  const last = embeds[embeds.length - 1];
  if (last && rows.length) last.components.push(...rows);
  else top.push(...rows);
  const loose = looseFiles((options.files ?? []) as any[], top);
  if (!loose) return null;
  top.push(...loose);
  if (!top.length) return null;
  trimToBudget(top);
  if (measure(top).count > MAX_COMPONENTS && !force) return null;

  const out: Json = { ...options, components: top };
  delete out.embeds;
  delete out.content;
  delete out.ephemeral;
  delete out.componentsV2;
  let flags = options.flags != null ? new MessageFlagsBitField(options.flags).bitfield : 0;
  if (options.ephemeral) flags |= MessageFlags.Ephemeral;
  out.flags = Number(flags) | MessageFlags.IsComponentsV2;
  return out;
}

type Mode = 'new' | 'target';

export function adapt(options: unknown, mode: Mode, targetIsV2: boolean | undefined): { options: unknown; v2: boolean | undefined } {
  if (!options || typeof options !== 'object' || options.constructor?.name === 'MessagePayload') {
    if (typeof options === 'string' && mode === 'target' && targetIsV2) return { options: toV2({ content: options }, true), v2: true };
    return { options, v2: targetIsV2 };
  }
  const o = options as Json;
  if (isV2Flags(o.flags)) return { options, v2: true };
  if (mode === 'target' && targetIsV2 === true) {
    if (!hasEmbeds(o) && !(typeof o.content === 'string' && o.content)) {
      const clean = { ...o };
      delete clean.embeds;
      delete clean.content;
      return { options: clean, v2: true };
    }
    return { options: toV2(o, true) ?? options, v2: true };
  }
  if (mode === 'target' && targetIsV2 === false) return { options, v2: false };
  if (!hasEmbeds(o) || o.poll || o.stickers?.length || (o as any)[CLASSIC]) return { options, v2: targetIsV2 };
  const converted = toV2(o);
  return converted ? { options: converted, v2: true } : { options, v2: false };
}

const messageIsV2 = (m: any): boolean => Boolean(m?.flags?.has?.(MessageFlags.IsComponentsV2));

let installed = false;

export function installV2Adapter(): void {
  if (installed || process.env.V2_RESPONSES === '0') return;
  installed = true;

  for (const proto of [CommandInteraction.prototype, MessageComponentInteraction.prototype, ModalSubmitInteraction.prototype] as any[]) {
    const { reply, editReply, followUp, update, deferUpdate } = proto;

    if (reply) {
      proto.reply = function (this: any, options: unknown) {
        const r = adapt(options, 'new', undefined);
        this[STATE] = r.v2 ?? false;
        return reply.call(this, r.options);
      };
    }
    if (editReply) {
      proto.editReply = function (this: any, options: unknown) {
        const r = adapt(options, 'target', this[STATE]);
        if (r.v2 !== undefined) this[STATE] = r.v2;
        return editReply.call(this, r.options);
      };
    }
    if (followUp) {
      proto.followUp = function (this: any, options: unknown) {
        return followUp.call(this, adapt(options, 'new', undefined).options);
      };
    }
    if (update) {
      proto.update = function (this: any, options: unknown) {
        const r = adapt(options, 'target', messageIsV2(this.message));
        this[STATE] = r.v2;
        return update.call(this, r.options);
      };
    }
    if (deferUpdate) {
      proto.deferUpdate = function (this: any, ...args: unknown[]) {
        this[STATE] = messageIsV2(this.message);
        return deferUpdate.apply(this, args);
      };
    }
  }

  for (const proto of [BaseGuildTextChannel.prototype, BaseGuildVoiceChannel.prototype, ThreadChannel.prototype, DMChannel.prototype, User.prototype, GuildMember.prototype] as any[]) {
    const { send } = proto;
    proto.send = function (this: any, options: unknown) {
      return send.call(this, adapt(options, 'new', undefined).options);
    };
  }
  const answer = Message.prototype.reply;
  Message.prototype.reply = function (this: Message, options: any) {
    return answer.call(this, adapt(options, 'new', undefined).options as any);
  } as typeof answer;

  const edit = Message.prototype.edit;
  Message.prototype.edit = function (this: Message, options: any) {
    return edit.call(this, adapt(options, 'target', messageIsV2(this)).options as any);
  };
}

export function acceptMenuItems(client: { actions?: any }): void {
  const action = client.actions?.InteractionCreate;
  if (!action) return;
  const handle = action.handle;
  action.handle = function (data: any) {
    if (data?.type === 3 && data.data?.component_type === 26) data.data.component_type = 2;
    return handle.call(this, data);
  };
}
