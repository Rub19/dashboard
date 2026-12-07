import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { Command, CommandContext } from '../../../types/command.js';
import { runSanctionCommand } from './sanctionRunner.js';

export const untimeoutCommand: Command = {
  name: 'untimeout',
  description: 'Retire le mute d’un membre (Modération)',
  category: 'Modération',
  userPermissions: [PermissionFlagsBits.ModerateMembers],
  slashData: new SlashCommandBuilder()
    .setName('untimeout')
    .setDescription('Retire le mute d’un membre')
    .addUserOption((opt) => opt.setName('membre').setDescription('Membre').setRequired(true))
    .addStringOption((opt) => opt.setName('raison').setDescription('Raison').setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(ctx: CommandContext): Promise<void> {
    await runSanctionCommand(ctx, {
      action: 'UNTIMEOUT',
      targetId: ctx.interaction.options.getUser('membre', true).id,
      reason: ctx.interaction.options.getString('raison'),
    });
  },
};
