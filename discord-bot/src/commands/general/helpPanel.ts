import {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  ButtonBuilder,
  ButtonInteraction,
  ButtonStyle,
  ContainerBuilder,
  MessageActionRowComponentBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuInteraction,
  StringSelectMenuOptionBuilder,
} from 'discord.js';
import { Command } from '../../types/command.js';
import { GuildConfig } from '../../types/guildConfig.js';
import { guildConfigService } from '../../services/guildConfigService.js';
import { config } from '../../config.js';
import { BRAND_ACCENT, icon } from '../../utils/v2.js';
import { container, footer, sectionWithThumbnail, separator, text, V2_FLAGS } from '../../utils/components.js';
import { formatString, getTranslation, type TranslationDictionary } from '../../utils/i18n.js';
import { HIDDEN_COMMANDS } from '../../services/publicCommandCatalog.js';
import { tr } from '../../utils/tr.js';
import { cmd as cmdMention } from '../../services/commandMentions.js';

export interface HelpCategoryMeta {
  id: string;
  name: string;
  icon: string;
  emoji: string;
  commandNames: string[];
}

export const HELP_CATEGORIES: HelpCategoryMeta[] = [
  { id: 'ai', name: 'IA', icon: 'ai', emoji: '🤖', commandNames: 'ask summarize imagine ai-setup'.split(' ') },
  { id: 'moderation', name: 'Modération', icon: 'moderation', emoji: '🛡️', commandNames: 'mod warn warnings timeout untimeout kick ban unban clear slowmode lock unlock nickname report quarantaine salon'.split(' ') },
  { id: 'security', name: 'Sécurité', icon: 'security', emoji: '🔒', commandNames: 'protection antiraid automod automod-native verification elevate logs restaurer-role'.split(' ') },
  { id: 'leveling', name: 'Niveaux et économie', icon: 'level', emoji: '⭐', commandNames: 'rank leaderboard xp economy balance daily work pay shop rob gamble blackjack roulette dice casino'.split(' ') },
  { id: 'community', name: 'Communauté', icon: 'giveaway', emoji: '🎁', commandNames: 'giveaway poll suggest event birthday starboard sticky counting highlight streamer stats statroles confession role-perso jeu'.split(' ') },
  { id: 'voice_music', name: 'Musique et vocal', icon: 'music', emoji: '🎵', commandNames: 'music play playlist join disconnect voice voice-status spotify lastfm'.split(' ') },
  { id: 'support', name: 'Tickets et formulaires', icon: 'ticket', emoji: '🎫', commandNames: 'ticket form'.split(' ') },
  { id: 'admin', name: 'Réglages', icon: 'p_gear', emoji: '⚙️', commandNames: 'setup settings module bienvenue message apparence language permissions previewmessages server serverstats status pullverse-annonces'.split(' ') },
  { id: 'fun', name: 'Réseaux et médias', icon: 'p_play', emoji: '▶️', commandNames: 'fun riot tiktok pinterest instagram twitter pullverse'.split(' ') },
  { id: 'general', name: 'Général', icon: 'ethone', emoji: 'ℹ️', commandNames: 'help bot ping afk reminder tag todo'.split(' ') },
];

export const catEmoji = (cat: HelpCategoryMeta): string => icon(cat.icon, cat.emoji);

export function localizeCategory(cat: HelpCategoryMeta, t: TranslationDictionary): { name: string; description: string } {
  return { name: t[`help_cat_${cat.id}_name` as keyof TranslationDictionary], description: t[`help_cat_${cat.id}_desc` as keyof TranslationDictionary] };
}

export function getCommandSubcommandNames(cmd: Command): string[] {
  if (!cmd.slashData) return [];
  let json: { options?: Array<{ name: string; type: number }> };
  try {
    json = (cmd.slashData as { toJSON: () => typeof json }).toJSON();
  } catch {
    return [];
  }
  return (json.options || []).filter((opt) => opt.type === ApplicationCommandOptionType.Subcommand).map((opt) => opt.name);
}

export function buildCommandSyntax(cmd: Command, t: TranslationDictionary = getTranslation('fr')): string {
  const subcommands = getCommandSubcommandNames(cmd);
  if (subcommands.length === 0) return cmdMention(cmd.name);
  const maxShown = 4;
  const shown = subcommands.slice(0, maxShown).map((s) => cmdMention(`${cmd.name} ${s}`));
  const remaining = subcommands.length - maxShown;
  return remaining > 0 ? `${shown.join(', ')}${formatString(t.help_more_others, { count: remaining })}` : shown.join(', ');
}

export function resolveCategoryCommands(cat: HelpCategoryMeta, allCommands: Command[]): Command[] {
  allCommands = allCommands.filter((cmd) => !HIDDEN_COMMANDS.has(cmd.name));
  const wanted = new Set(cat.commandNames);
  if (cat.id === 'general') {
    const categorized = new Set(HELP_CATEGORIES.flatMap((c) => c.commandNames));
    return allCommands.filter((cmd) => wanted.has(cmd.name.toLowerCase()) || !categorized.has(cmd.name.toLowerCase()));
  }
  return allCommands.filter((cmd) => wanted.has(cmd.name.toLowerCase()));
}

export interface HelpView {
  components: ContainerBuilder[];
}
export class HelpPanel {
  public static buildView(params: {
    categoryKey?: string;
    guildConfig: GuildConfig;
    requesterTag: string;
    requesterAvatarUrl?: string;
    botAvatarUrl?: string;
    commands?: Command[];
  }): HelpView {
    const { categoryKey = 'home', guildConfig, requesterTag, botAvatarUrl = 'https://ethone.dev/icons/ethone-icon-512.png?v=r2', commands = [] } = params;
    const t = getTranslation(guildConfig.language);
    const isHome = categoryKey === 'home';
    const parts: Parameters<typeof container>[1] = [];

    if (isHome) {
      parts.push(
        sectionWithThumbnail(
          [
            `## ${t.help_home_heading}`,
            formatString(t.help_home_counts, { commands: commands.filter((c) => !HIDDEN_COMMANDS.has(c.name)).length, modules: HELP_CATEGORIES.length }),
            t.help_home_hint,
          ],
          botAvatarUrl,
          guildConfig.botName,
        ),
        separator(),
        text(
          HELP_CATEGORIES.map((cat) => {
            const list = resolveCategoryCommands(cat, commands);
            const order = (c: Command) => (cat.commandNames.indexOf(c.name) + 100) % 100;
            return `${catEmoji(cat)} **${localizeCategory(cat, t).name}**\n${[...list].sort((x, y) => order(x) - order(y)).slice(0, 4).map((c) => cmdMention(c.name)).join('  ')}${list.length > 4 ? `  +${list.length - 4}` : ''}`;
          }).join('\n'),
        ),
      );
    } else {
      const idx = HELP_CATEGORIES.findIndex((c) => c.id === categoryKey);
      const cat = idx >= 0 ? HELP_CATEGORIES[idx] : HELP_CATEGORIES[0];
      const localizedCat = localizeCategory(cat, t);
      const categoryCommands = resolveCategoryCommands(cat, commands);
      parts.push(
        sectionWithThumbnail(
          [
            `## ${catEmoji(cat)} ${localizedCat.name}`,
            localizedCat.description,
            formatString(t.help_module_subtitle, { index: (idx >= 0 ? idx : 0) + 1, total: HELP_CATEGORIES.length, count: categoryCommands.length }),
          ],
          botAvatarUrl,
          localizedCat.name,
        ),
        separator(),
      );
      if (categoryCommands.length === 0) {
        parts.push(text(t.help_module_empty));
      } else {
        const blocks: string[] = [];
        for (const cmd of categoryCommands) {
          blocks.push(`**/${cmd.name}** ${tr(guildConfig.language, cmd.description)}\n${buildCommandSyntax(cmd, t)}`);
        }
        for (let i = 0; i < blocks.length; i += 6) {
          parts.push(text(blocks.slice(i, i + 6).join('\n\n')));
        }
      }
    }
    const selectRow = new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('help_select_category')
        .setPlaceholder(t.help_select_placeholder)
        .addOptions(
          new StringSelectMenuOptionBuilder().setLabel(t.help_select_home_label).setValue('home').setDescription(t.help_select_home_desc).setDefault(isHome),
          ...HELP_CATEGORIES.map((c) =>
            new StringSelectMenuOptionBuilder()
              .setLabel(`${localizeCategory(c, t).name} (${resolveCategoryCommands(c, commands).length})`)
              .setEmoji(catEmoji(c))
              .setValue(c.id)
              .setDescription(localizeCategory(c, t).description.slice(0, 95))
              .setDefault(categoryKey === c.id),
          ),
        ),
    );
    let prevCatId = 'home';
    let nextCatId = 'home';
    if (isHome) {
      prevCatId = HELP_CATEGORIES[HELP_CATEGORIES.length - 1].id;
      nextCatId = HELP_CATEGORIES[0].id;
    } else {
      const idx = HELP_CATEGORIES.findIndex((c) => c.id === categoryKey);
      prevCatId = idx <= 0 ? 'home' : HELP_CATEGORIES[idx - 1].id;
      nextCatId = idx >= HELP_CATEGORIES.length - 1 ? 'home' : HELP_CATEGORIES[idx + 1].id;
    }
    const navRow = new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
      new ButtonBuilder().setCustomId(`help_btn_nav:${prevCatId}`).setEmoji(icon('p_back', '◀️')).setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('help_btn_home').setLabel(t.help_btn_home).setStyle(ButtonStyle.Secondary).setDisabled(isHome),
      new ButtonBuilder().setCustomId(`help_btn_nav:${nextCatId}`).setEmoji(icon('p_next', '▶️')).setStyle(ButtonStyle.Secondary),
    );
    if (config.dashboardUrl) {
      navRow.addComponents(new ButtonBuilder().setLabel('Console').setStyle(ButtonStyle.Link).setURL(config.dashboardUrl));
    }

    parts.push(separator(false), selectRow, navRow, footer(formatString(t.help_footer_requested_by, { tag: requesterTag })));
    return { components: [container(BRAND_ACCENT, parts)] };
  }

  public static async handleSelectMenu(interaction: StringSelectMenuInteraction): Promise<void> {
    await this.render(interaction, interaction.values[0] || 'home');
  }

  public static async handleButton(interaction: ButtonInteraction): Promise<void> {
    const id = interaction.customId;
    const target = id.startsWith('help_btn_nav:') ? id.replace('help_btn_nav:', '') : 'home';
    await this.render(interaction, target);
  }

  private static async render(interaction: ButtonInteraction | StringSelectMenuInteraction, categoryKey: string): Promise<void> {
    const conf = guildConfigService.getConfig(interaction.guildId);
    const { commandRegistry } = await import('../../handlers/commandHandler.js');
    const view = HelpPanel.buildView({
      categoryKey,
      guildConfig: conf,
      requesterTag: interaction.user.username,
      requesterAvatarUrl: interaction.user.displayAvatarURL(),
      botAvatarUrl: interaction.client.user?.displayAvatarURL(),
      commands: commandRegistry.getAllCommands(),
    });
    try {
      await interaction.update({ ...view, embeds: [], content: null, flags: V2_FLAGS } as any);
    } catch {
      await interaction.reply({ ...view, flags: V2_FLAGS }).catch(() => {});
    }
  }
}
