import { PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';
import { Command, CommandContext } from '../../types/command.js';
import { MODULES, isModuleEnabled, setModuleEnabled } from '../../services/moduleRegistry.js';
import { noticeEmbed } from '../../utils/embeds.js';
import { formatString, getTranslation } from '../../utils/i18n.js';
import { guildConfigService } from '../../services/guildConfigService.js';
import { guildSetupService } from '../../services/guildSetupService.js';
import { settingsDef, settingsView } from '../../modules/extras/panel.js';
import { trg } from '../../utils/tr.js';

function findModule(guildId: string, query: string) {
  const q = query.trim().toLowerCase();
  return MODULES.find((m) => m.id === q || [m.label, trg(guildId, m.label)].some((x) => x.toLowerCase() === q));
}

export const moduleCommand: Command = {
  name: 'module',
  description: 'Active ou désactive un module du bot sur ce serveur (modération, musique, tickets, sondages...)',
  category: 'Administration',
  userPermissions: [PermissionFlagsBits.ManageGuild],
  slashData: new SlashCommandBuilder()
    .setName('module')
    .setDescription('Active ou désactive un module du bot sur ce serveur')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption((opt) => opt.setName('nom').setDescription('Module à activer ou désactiver').setRequired(false).setAutocomplete(true))
    .addBooleanOption((opt) => opt.setName('activer').setDescription('Activer (True) ou désactiver (False)').setRequired(false)),

  async autocomplete(interaction) {
    const focused = interaction.options.getFocused().toLowerCase();
    const guildId = interaction.guildId;
    const t = getTranslation(guildConfigService.getConfig(guildId).language);
    const choices = MODULES.filter((m) => !focused || m.id.includes(focused) || trg(guildId, m.label).toLowerCase().includes(focused))
      .slice(0, 25)
      .map((m) => ({
        name: `${m.emoji} ${trg(guildId, m.label)}${guildId ? (isModuleEnabled(guildId, m.id) ? t.module_choice_enabled : t.module_choice_disabled) : ''}`.slice(0, 100),
        value: m.id,
      }));
    await interaction.respond(choices);
  },

  async execute(ctx: CommandContext): Promise<void> {
    const t = getTranslation(ctx.guildConfig.language);
    if (!ctx.guild) {
      await ctx.reply({ embeds: [noticeEmbed('error', t.guild_only_reserved)], ephemeral: true });
      return;
    }
    const guildId = ctx.guild.id;

    const wanted = ctx.interaction.options.getString('nom');
    const active = ctx.interaction.options.getBoolean('activer');
    if (!wanted) return void (await ctx.reply(guildSetupService.buildPanel(guildId) as never));

    const def = findModule(guildId, wanted);
    if (!def) return void (await ctx.reply({ embeds: [noticeEmbed('error', formatString(t.module_unknown, { module: wanted }))], ephemeral: true }));
    if (active !== null) setModuleEnabled(guildId, def.id, active, 'DISCORD_COMMAND', ctx.author.id);
    await ctx.interaction.reply(settingsView(ctx.guild, settingsDef(def.id)!));
  },
};
