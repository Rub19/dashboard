import type { Guild } from 'discord.js';
import { z } from 'zod';
import { imageType } from '../hub/hubFiles.js';
import { fetchPublicImage } from '../../utils/publicImageFetch.js';

export const NAME_FONTS = [
  { id: 11, label: 'Discord' },
  { id: 3, label: 'Sakura' },
  { id: 4, label: 'Jellybean' },
  { id: 6, label: 'Modern' },
  { id: 7, label: 'Medieval' },
  { id: 8, label: '8Bit' },
  { id: 10, label: 'Vampyre' },
  { id: 12, label: 'Tempo' },
  { id: 13, label: 'Monkey Bars' },
  { id: 14, label: 'Mainframe' },
  { id: 15, label: 'Headbang' },
  { id: 16, label: 'Journal' },
] as const;

export const NAME_EFFECTS = [
  { id: 1, label: 'Uni', colors: 1 },
  { id: 2, label: 'Dégradé', colors: 2 },
  { id: 3, label: 'Néon', colors: 1 },
  { id: 4, label: 'Toon', colors: 1 },
  { id: 5, label: 'Pop', colors: 1 },
  { id: 6, label: 'Glow', colors: 2 },
  { id: 7, label: 'Prisme', colors: 2 },
  { id: 8, label: 'Gummy', colors: 2 },
] as const;

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const ProfileSchema = z.object({
  nick: z.string().trim().max(32).nullable().optional(),
  bio: z.string().trim().max(190).nullable().optional(),
  avatarUrl: z.string().url().max(500).nullable().optional(),
  bannerUrl: z.string().url().max(500).nullable().optional(),
  style: z
    .object({
      font: z.number().refine((v) => NAME_FONTS.some((f) => f.id === v)),
      effect: z.number().refine((v) => NAME_EFFECTS.some((f) => f.id === v)),
      colors: z.array(hex).min(1).max(2),
    })
    .nullable()
    .optional(),
});
export type ProfileInput = z.infer<typeof ProfileSchema>;
export type ProfileResult = { ok: true; styled: boolean } | { ok: false; reason: 'image' | 'rate' | 'ignored' | 'refused' };

export function styleBody(style: NonNullable<ProfileInput['style']> | null): Record<string, unknown> {
  if (!style) return { display_name_font_id: null, display_name_effect_id: null, display_name_colors: null };
  const need = NAME_EFFECTS.find((e) => e.id === style.effect)!.colors;
  const colors = style.colors.slice(0, need).map((c) => parseInt(c.slice(1), 16));
  while (colors.length < need) colors.push(colors[0]);
  return { display_name_font_id: style.font, display_name_effect_id: style.effect, display_name_colors: colors };
}

async function dataUri(url: string): Promise<string | null> {
  const buf = await fetchPublicImage(url, { timeoutMs: 8000, maxBytes: 8 * 1024 * 1024 });
  const type = buf && imageType(buf);
  return buf && type ? `data:${type};base64,${buf.toString('base64')}` : null;
}

export async function applyProfile(guild: Guild, input: ProfileInput): Promise<ProfileResult> {
  const body: Record<string, unknown> = {};
  if (input.nick !== undefined) body.nick = input.nick || null;
  if (input.bio !== undefined) body.bio = input.bio || null;
  for (const [key, url] of [['avatar', input.avatarUrl], ['banner', input.bannerUrl]] as const) {
    if (url === undefined) continue;
    body[key] = url ? await dataUri(url) : null;
    if (url && !body[key]) return { ok: false, reason: 'image' };
  }
  if (input.style !== undefined) Object.assign(body, styleBody(input.style));
  if (!Object.keys(body).length) return { ok: true, styled: false };
  try {
    const res = (await guild.client.rest.patch(`/guilds/${guild.id}/members/@me`, { body, reason: 'Etho · Apparence du bot' })) as Record<string, any>;
    const got = res.display_name_styles ?? res.user?.display_name_styles ?? res;
    const styled = Boolean(got?.font_id ?? got?.display_name_font_id);
    return input.style && !styled ? { ok: false, reason: 'ignored' } : { ok: true, styled };
  } catch (err) {
    const status = (err as { status?: number }).status;
    return { ok: false, reason: status === 429 || /rate|trop|fast/i.test(String((err as Error).message)) ? 'rate' : 'refused' };
  }
}
