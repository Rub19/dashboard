import {
  ActionRowBuilder,
  ButtonBuilder,
  ContainerBuilder,
  MessageActionRowComponentBuilder,
  MessageComponentInteraction,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} from 'discord.js';

/** Flags à passer à interaction.reply()/editReply()/update() pour un message V2. */
export const V2_FLAGS = MessageFlags.IsComponentsV2;
export const V2_EPHEMERAL_FLAGS = MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral;
import { BRAND_COLORS } from './embeds.js';
import { resolveHexColor } from '../types/guildConfig.js';

/**
 * Helpers Components V2 (ContainerBuilder & co) — le "chrome" moderne des
 * réponses du bot, en remplacement des embeds classiques sur les commandes
 * les plus vues (/rank, /leaderboard, /economy, /help).
 *
 * Toute réponse construite ici DOIT être envoyée avec `componentsV2: true`
 * via CommandContext.reply()/editReply(), qui pose le flag IsComponentsV2.
 * Contraintes Discord à garder en tête : pas de `content`/`embeds` mélangés
 * avec des composants V2, 40 composants max par message, 4000 caractères de
 * texte au total.
 */

export type ContainerTone = 'primary' | 'secondary' | 'success' | 'error' | 'warning' | 'info' | 'neutral';

export function toneToColor(tone: ContainerTone, guildHex?: string | null): number {
  if (guildHex) return resolveHexColor(guildHex, BRAND_COLORS[tone] ?? BRAND_COLORS.primary);
  return BRAND_COLORS[tone] ?? BRAND_COLORS.primary;
}

export function text(content: string): TextDisplayBuilder {
  return new TextDisplayBuilder().setContent(content);
}

export function separator(divider = true, large = false): SeparatorBuilder {
  return new SeparatorBuilder()
    .setDivider(divider)
    .setSpacing(large ? SeparatorSpacingSize.Large : SeparatorSpacingSize.Small);
}

/** Bloc texte(s) + vignette à droite (avatar, icône...). */
export function sectionWithThumbnail(lines: string[], thumbnailUrl: string, description?: string): SectionBuilder {
  const section = new SectionBuilder();
  for (const line of lines.slice(0, 3)) {
    section.addTextDisplayComponents(text(line));
  }
  const thumb = new ThumbnailBuilder().setURL(thumbnailUrl);
  if (description) thumb.setDescription(description);
  section.setThumbnailAccessory(thumb);
  return section;
}

/** Bloc texte(s) + bouton à droite. */
export function sectionWithButton(lines: string[], button: ButtonBuilder): SectionBuilder {
  const section = new SectionBuilder();
  for (const line of lines.slice(0, 3)) {
    section.addTextDisplayComponents(text(line));
  }
  section.setButtonAccessory(button);
  return section;
}

export function buttonRow(...buttons: ButtonBuilder[]): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(...buttons.slice(0, 5));
}

/**
 * Conteneur avec barre d'accent colorée. `parts` accepte les builders V2
 * (TextDisplay, Section, Separator, ActionRow) dans l'ordre d'affichage.
 */
export type ContainerPart =
  | TextDisplayBuilder
  | SectionBuilder
  | SeparatorBuilder
  | ActionRowBuilder<MessageActionRowComponentBuilder>
  | RawPart
  | null
  | false
  | undefined;

export function container(color: number, parts: ContainerPart[]): ContainerBuilder {
  const c = new ContainerBuilder().setAccentColor(color);
  for (const part of parts) {
    if (!part) continue;
    if (part instanceof TextDisplayBuilder) c.addTextDisplayComponents(part);
    else if (part instanceof SectionBuilder) c.addSectionComponents(part);
    else if (part instanceof SeparatorBuilder) c.addSeparatorComponents(part);
    else if (part instanceof ActionRowBuilder) c.addActionRowComponents(part as ActionRowBuilder<MessageActionRowComponentBuilder>);
    else (c.components as unknown[]).push(part);
  }
  return c;
}

/** Ligne "clé · clé · clé" en petit texte, pour les stats sous un titre. */
export function statsLine(items: Array<string | null | undefined | false>): TextDisplayBuilder {
  return text(items.filter(Boolean).join('  ·  '));
}

/** mm:ss (ou h:mm:ss au-delà d'une heure). */
export function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '∞';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Barre de progression textuelle (même rendu que LevelCalculator.renderProgressBar, mais ici pour tout le bot). */
export function progressBar(percent: number, length = 12): string {
  const filled = Math.min(length, Math.max(0, Math.round((percent / 100) * length)));
  return '█'.repeat(filled) + '░'.repeat(length - filled);
}

/** Pied de page discret (petit texte gris) — équivalent du footer d'embed. */
export function footer(content: string): TextDisplayBuilder {
  return text(`-# ${content}`);
}

export interface RawPart {
  toJSON(): Record<string, unknown>;
}

export interface MenuItem {
  value: string;
  label: string;
  emoji?: string;
  description?: string;
  danger?: boolean;
}

export const experimentalComponents = (): boolean => process.env.EXPERIMENTAL_COMPONENTS !== '0';

const emojiPart = (value: string): Record<string, unknown> => {
  const m = value.match(/^<(a?):(\w+):(\d+)>$/);
  return m ? { animated: Boolean(m[1]), name: m[2], id: m[3] } : { name: value };
};

const raw = (json: Record<string, unknown>): RawPart => ({ toJSON: () => json });

export interface Fold {
  label: string;
  description?: string;
  expanded?: boolean;
  parts: ContainerPart[];
}

export function collapsibles(folds: Fold[]): ContainerPart[] {
  const kept = (parts: ContainerPart[]) => parts.filter((p): p is Exclude<ContainerPart, null | false | undefined> => Boolean(p));
  if (!experimentalComponents()) return folds.flatMap((f) => [text(f.description ? `### ${f.label}\n-# ${f.description}` : `### ${f.label}`), ...kept(f.parts)]);
  return [
    raw({
      type: 24,
      items: folds.slice(0, 10).map((f) => ({
        label: f.label.slice(0, 100),
        ...(f.description ? { description: f.description.slice(0, 100) } : {}),
        expanded: f.expanded ?? false,
        components: kept(f.parts).map((p) => p.toJSON()),
      })),
    }),
  ];
}

export const collapsible = (label: string, parts: ContainerPart[], options: { description?: string; expanded?: boolean } = {}): ContainerPart[] => collapsibles([{ label, parts, ...options }]);

export function menuRow(customId: string, placeholder: string, items: MenuItem[], buttons: ButtonBuilder[] = []): ContainerPart[] {
  const list = items.slice(0, 25);
  if (experimentalComponents() && list.length <= 8) {
    return [
      raw({
        type: 1,
        components: [
          ...buttons.map((b) => b.toJSON()),
          {
            type: 25,
            groups: [
              {
                components: list.map((i) => ({
                  type: 26,
                  custom_id: `${customId}:${i.value}`,
                  label: i.label.slice(0, 80),
                  ...(i.danger ? { style: 2 } : {}),
                  ...(i.emoji ? { emoji: emojiPart(i.emoji) } : {}),
                  ...(i.description ? { description: i.description.slice(0, 100) } : {}),
                })),
              },
            ],
          },
        ],
      }),
    ];
  }
  const select = new StringSelectMenuBuilder()
    .setCustomId(customId)
    .setPlaceholder(placeholder.slice(0, 150))
    .addOptions(list.map((i) => ({ value: i.value, label: i.label.slice(0, 100), ...(i.emoji ? { emoji: i.emoji } : {}), ...(i.description ? { description: i.description.slice(0, 100) } : {}) })));
  return [buttons.length > 0 && buttonRow(...buttons), new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(select)];
}

export function menuChoice(interaction: MessageComponentInteraction): string {
  return interaction.isStringSelectMenu() ? interaction.values[0] : interaction.customId.slice(interaction.customId.lastIndexOf(':') + 1);
}
