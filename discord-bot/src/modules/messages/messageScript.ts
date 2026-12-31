import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { z } from 'zod';

export const PREFIX = 'etho1.';
const MAX_JSON = 64 * 1024;

const link = z.string().max(2048).regex(/^(https?:\/\/\S+|\{[a-z.]+\})$/i);
const color = z.number().int().min(0).max(0xffffff);
const media = z.object({ url: link });
const emoji = z.object({ id: z.string().regex(/^\d{15,25}$/).optional(), name: z.string().max(64).optional(), animated: z.boolean().optional() });

const textNode = z.object({ type: z.literal(10), content: z.string().min(1).max(4000) });
const linkButton = z.object({ type: z.literal(2), style: z.literal(5), label: z.string().max(80).optional(), url: link, emoji: emoji.optional() }).refine((b) => b.label || b.emoji);
const menuItem = z.object({ type: z.literal(26), style: z.literal(3), label: z.string().min(1).max(80), description: z.string().max(100).optional(), url: link, emoji: emoji.optional() });
const menu = z.object({ type: z.literal(25), groups: z.array(z.object({ label: z.string().max(80).optional(), components: z.array(menuItem).min(1).max(8) })).min(1).max(8) });
const row = z.object({ type: z.literal(1), components: z.array(z.union([linkButton, menu])).min(1).max(5) });
const thumbnail = z.object({ type: z.literal(11), media, description: z.string().max(1024).optional(), spoiler: z.boolean().optional(), size: z.number().int().min(0).max(4).optional() });
const section = z.object({ type: z.literal(9), components: z.array(textNode).min(1).max(3), accessory: z.union([thumbnail, linkButton, menu]) });
const gallery = z.object({ type: z.literal(12), items: z.array(z.object({ media, description: z.string().max(1024).optional(), spoiler: z.boolean().optional() })).min(1).max(10) });
const rule = z.object({ type: z.literal(14), divider: z.boolean().optional(), spacing: z.union([z.literal(1), z.literal(2)]).optional() });
const inner = z.union([textNode, row, section, gallery, rule]);
const collapsible = z.object({
  type: z.literal(24),
  items: z.array(z.object({ label: z.string().min(1).max(100), description: z.string().max(100).optional(), expanded: z.boolean().optional(), components: z.array(inner).min(1).max(20) })).min(1).max(10),
});
const box = z.object({ type: z.literal(17), accent_color: color.nullable().optional(), spoiler: z.boolean().optional(), components: z.array(z.union([textNode, row, section, gallery, rule, collapsible])).min(1).max(39) });

const embed = z
  .object({
    title: z.string().max(256).optional(),
    description: z.string().max(4096).optional(),
    url: link.optional(),
    color: color.optional(),
    timestamp: z.string().datetime().optional(),
    author: z.object({ name: z.string().min(1).max(256), url: link.optional(), icon_url: link.optional() }).optional(),
    footer: z.object({ text: z.string().min(1).max(2048), icon_url: link.optional() }).optional(),
    image: media.optional(),
    thumbnail: media.optional(),
    fields: z.array(z.object({ name: z.string().min(1).max(256), value: z.string().min(1).max(1024), inline: z.boolean().optional() })).max(25).optional(),
  })
  .refine((e) => e.title || e.description || e.author || e.footer || e.image || e.thumbnail || e.fields?.length);

export const ScriptSchema = z
  .union([
    z.object({ v2: z.literal(true), components: z.array(z.union([box, textNode, row, section, gallery, rule, collapsible])).min(1).max(40) }),
    z.object({ v2: z.literal(false), content: z.string().max(2000).optional(), embeds: z.array(embed).max(10).optional(), components: z.array(row).max(5).optional() }).refine((m) => m.content || m.embeds?.length),
  ])
  .superRefine((m, ctx) => {
    const { nodes, chars } = measure(m);
    if (m.v2 && nodes > 40) ctx.addIssue({ code: 'custom', message: 'nodes' });
    if (m.v2 && chars > 4000) ctx.addIssue({ code: 'custom', message: 'chars' });
    if (!m.v2 && (m.embeds ?? []).reduce((n, e) => n + JSON.stringify([e.title, e.description, e.author?.name, e.footer?.text, e.fields]).length, 0) > 6600) ctx.addIssue({ code: 'custom', message: 'chars' });
  });
export type Script = z.infer<typeof ScriptSchema>;

type Node = Record<string, any>;
const isObject = (v: unknown): v is Node => typeof v === 'object' && v !== null;

export function measure(m: { components?: unknown[] }): { nodes: number; chars: number } {
  let nodes = 0;
  let chars = 0;
  const walk = (n: Node): void => {
    nodes += 1;
    if (n.type === 10) chars += String(n.content ?? '').length;
    for (const c of n.components ?? []) walk(c);
    if (n.accessory) walk(n.accessory);
    for (const g of n.groups ?? []) for (const c of g.components) walk(c);
    for (const i of n.type === 24 ? n.items : []) for (const c of i.components) walk(c);
  };
  for (const c of m.components ?? []) if (isObject(c)) walk(c);
  return { nodes, chars };
}

export const encodeScript = (script: Script): string => PREFIX + deflateRawSync(Buffer.from(JSON.stringify(script))).toString('base64url');

export function decodeScript(raw: string): Script | null {
  const code = raw.trim().replace(/^https:\/\/\S*#/, '');
  if (!code.startsWith(PREFIX)) return null;
  try {
    const json = inflateRawSync(Buffer.from(code.slice(PREFIX.length), 'base64url'), { maxOutputLength: MAX_JSON }).toString('utf8');
    const parsed = ScriptSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function prune(n: Node): Node | null {
  if (n.type === 2 && n.style !== 5) return null;
  if (n.type === 26 && n.style !== 3) return null;
  if ([3, 5, 6, 7, 8, 13].includes(n.type)) return null;
  const out: Node = {};
  for (const [k, v] of Object.entries(n)) if (k !== 'id' && k !== 'custom_id' && k !== 'disabled' && v !== null && v !== undefined) out[k] = v;
  const kids = (list: Node[]) => list.map(prune).filter((c): c is Node => c !== null);
  if (Array.isArray(n.components)) out.components = kids(n.components);
  if (n.type === 24) out.items = n.items.map((i: Node) => ({ ...i, components: kids(i.components) })).filter((i: Node) => i.components.length);
  if (n.type === 25) out.groups = n.groups.map((g: Node) => ({ ...g, components: kids(g.components) })).filter((g: Node) => g.components.length);
  if (n.accessory) out.accessory = prune(n.accessory);
  if (n.type === 9 && !out.accessory) return out.components.length === 1 ? out.components[0] : { type: 10, content: out.components.map((c: Node) => c.content).join('\n') };
  if ([out.components, out.items && n.type === 24 ? out.items : null, out.groups].some((l) => Array.isArray(l) && !l.length)) return null;
  return out;
}

export function scriptFromMessage(m: { v2: boolean; content?: string; embeds?: Node[]; components?: Node[] }): Script | null {
  const components = (m.components ?? []).map(prune).filter((c): c is Node => c !== null);
  const embeds = (m.embeds ?? []).filter((e) => !e.type || e.type === 'rich').map(({ type: _type, ...e }) => e);
  const raw = m.v2 ? { v2: true, components } : { v2: false, ...(m.content ? { content: m.content } : {}), ...(embeds.length ? { embeds } : {}), ...(components.length ? { components } : {}) };
  const parsed = ScriptSchema.safeParse(JSON.parse(JSON.stringify(raw)));
  return parsed.success ? parsed.data : null;
}

export function fillVariables<T>(value: T, vars: Record<string, string>): T {
  if (typeof value === 'string') return value.replace(/\{([a-z.]+)\}/gi, (all, k: string) => vars[k.toLowerCase()] ?? all) as T;
  if (Array.isArray(value)) return value.map((v) => fillVariables(v, vars)) as T;
  if (isObject(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fillVariables(v, vars)])) as T;
  return value;
}
