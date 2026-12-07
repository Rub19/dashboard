import { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageActionRowComponentBuilder } from 'discord.js';
import { Command, CommandContext } from '../../types/command.js';
import { HelpPanel, HELP_CATEGORIES, catEmoji, getCommandSubcommandNames, localizeCategory } from './helpPanel.js';
import { formatString, getTranslation } from '../../utils/i18n.js';
import { container, footer, sectionWithThumbnail, separator, text } from '../../utils/components.js';
import { BRAND_COLORS } from '../../utils/embeds.js';
import { cmd as cmdMention } from '../../services/commandMentions.js';

export const helpCommand: Command = {
  name: 'help',
  description: 'Affiche le centre d\'aide interactif et le catalogue des commandes',
  category: 'Général',
  slashData: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Affiche le centre d\'aide interactif et le catalogue des commandes')
    .addStringOption((opt) =>
      opt
        .setName('module')
        .setDescription('Ouvrir directement la page d\'un module spécifique')
        .setRequired(false)
        .addChoices(
          { name: '🏠 Accueil (Vue d\'ensemble)', value: 'home' },
          ...HELP_CATEGORIES.map((c) => ({
            name: `${c.emoji} ${c.name}`.slice(0, 100),
            value: c.id,
          }))
        )
    )
    .addStringOption((opt) =>
      opt
        .setName('commande')
        .setDescription('Afficher la fiche détaillée d\'une commande spécifique')
        .setRequired(false)
        .setAutocomplete(true)
    ),
  execute: async (ctx: CommandContext) => {
    const { commandRegistry } = await import('../../handlers/commandHandler.js');
    const t = getTranslation(ctx.guildConfig.language);

    const specificCmdName = ctx.interaction.options.getString('commande');
    if (specificCmdName) {
      const cleanName = specificCmdName.replace(/^[/!]/, '').toLowerCase();
      const cmd = commandRegistry.getCommand(cleanName);

      if (cmd) {
        let permissionsText = t.help_perm_everyone;
        if (cmd.userPermissions && cmd.userPermissions.length > 0) {
          permissionsText = `\`${cmd.userPermissions.join(', ')}\``;
        }
        const subcommands = getCommandSubcommandNames(cmd);
        const maxShown = 5;
        const examplesText =
          subcommands.length > 0
            ? subcommands
                .slice(0, maxShown)
                .map((s) => `• ${cmdMention(`${cmd.name} ${s}`)}`)
                .join('\n') +
              (subcommands.length > maxShown
                ? formatString(t.help_more_subcommands, { count: subcommands.length - maxShown })
                : '')
            : `• ${cmdMention(cmd.name)}`;

        const cat = HELP_CATEGORIES.find((c) => c.commandNames.includes(cmd.name));
        const card = container(cat?.color ?? BRAND_COLORS.info, [
          sectionWithThumbnail(
            [`## 📖 /${cmd.name}`, cmd.description || t.help_no_description, `-# ${cat ? `${catEmoji(cat)}${localizeCategory(cat, t).name}` : cmd.category || t.help_default_category}`],
            ctx.client.user?.displayAvatarURL() || 'https://ethone.dev/icons/ethone-icon-512.png?v=r2',
            cmd.name,
          ),
          separator(),
          text(formatString(t.help_card_perms, { permissions: permissionsText })),
          text(formatString(t.help_card_examples, { examples: examplesText })),
          separator(false),
          new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
            new ButtonBuilder().setCustomId('help_btn_home').setLabel(t.help_btn_catalogue).setEmoji('📚').setStyle(ButtonStyle.Primary),
            ...(cat ? [new ButtonBuilder().setCustomId(`help_btn_nav:${cat.id}`).setLabel(localizeCategory(cat, t).name).setEmoji(catEmoji(cat)).setStyle(ButtonStyle.Secondary)] : []),
          ),
          footer(`${ctx.guildConfig.botName} · ${t.help_card_footer} · support@ethone.dev`),
        ]);
        await ctx.reply({ components: [card], componentsV2: true });
        return;
      }
    }

    const rawChoice = ctx.interaction.options.getString('module') || 'home';

    const matchedCategory = HELP_CATEGORIES.find(
      (c) => c.id === rawChoice || c.name.toLowerCase().includes(rawChoice)
    );

    const categoryKey = rawChoice === 'home' ? 'home' : matchedCategory ? matchedCategory.id : 'home';

    const view = HelpPanel.buildView({
      categoryKey,
      guildConfig: ctx.guildConfig,
      requesterTag: ctx.author.username,
      requesterAvatarUrl: ctx.author.displayAvatarURL(),
      botAvatarUrl: ctx.client.user?.displayAvatarURL(),
      commands: commandRegistry.getAllCommands(),
    });

    await ctx.reply({ components: view.components, componentsV2: true });
  },
};

