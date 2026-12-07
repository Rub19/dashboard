import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { Command, CommandContext } from '../../../types/command.js';
import { formatString, getTranslation } from '../../../utils/i18n.js';
import { buildSanctionHistoryCard } from '../utils/sanctionCard.js';
import { memberHistory } from '../interactions/modButtonHandler.js';

export const warningsCommand: Command = {
  name: 'warnings',
  description: 'Affiche l’historique des sanctions et avertissements d’un membre (Modération)',
  category: 'Modération',
  userPermissions: [PermissionFlagsBits.ModerateMembers],
  slashData: new SlashCommandBuilder()
    .setName('warnings')
    .setDescription('Affiche l’historique des sanctions d’un membre')
    .addUserOption((opt) => opt.setName('membre').setDescription('Membre ciblé').setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(ctx: CommandContext): Promise<void> {
    const conf = ctx.guildConfig;
    const t = getTranslation(conf.language);

    if (!ctx.guild) {
      await ctx.reply({ embeds: [ctx.createEmbed('error').setDescription(t.guild_only_command)] });
      return;
    }

    let targetId: string | undefined;

    targetId = ctx.interaction.options.getUser('membre', true).id;

    if (!targetId) {
      await ctx.reply({ embeds: [ctx.createEmbed('error').setDescription(formatString(t.mod_usage, { emoji: conf.emojis.error, usage: '/warnings membre:@membre' }))] });
      return;
    }

    // Différer immédiatement : le fetch de l'utilisateur ci-dessous peut dépasser la fenêtre
    // de 3s de Discord et invalider le token d'interaction ("Unknown interaction" / 10062).
    await ctx.deferReply();

    const sanctions = memberHistory(ctx.guild.id, targetId);
    const targetUser = await ctx.client.users.fetch(targetId).catch(() => null);

    await ctx.reply({
      components: [
        buildSanctionHistoryCard({
          guildConfig: conf,
          targetTag: targetUser?.tag || targetId,
          targetId,
          targetAvatarUrl: targetUser?.displayAvatarURL() || null,
          sanctions,
        }),
      ],
      componentsV2: true,
    });
  },
};
