import { SlashCommandBuilder } from "discord.js";
import { Command, CommandContext } from "../../types/command.js";
import { tiktokService } from "../../modules/fun/services/tiktokService.js";
import { buildTikTokUserEmbed, buildTikTokVideoEmbed } from "../../modules/fun/ui/tiktokEmbeds.js";
import { trg } from '../../utils/tr.js';

export const tiktokCommand: Command = {
  name: "tiktok",
  description: "Recherche de profils et inspection de vidéos TikTok",
  category: "Fun",
  slashData: new SlashCommandBuilder()
    .setName("tiktok")
    .setDescription("Recherche de profils et inspection de vidéos TikTok")
    .addSubcommand((sub) =>
      sub
        .setName("user")
        .setDescription("Affiche le profil et le lien d'un créateur TikTok")
        .addStringOption((opt) => opt.setName("username").setDescription("Pseudo TikTok").setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName("video")
        .setDescription("Inspecte et affiche une vidéo TikTok")
        .addStringOption((opt) => opt.setName("url").setDescription("URL de la vidéo TikTok").setRequired(true))
    ),
  execute: async (ctx: CommandContext): Promise<void> => {
    const sub = (ctx.interaction as any).options.getSubcommand();
    if (sub === "user") {
      const username = (ctx.interaction as any).options.getString("username", true);
      const user = tiktokService.getUserInfo(username);
      const { embed, row } = buildTikTokUserEmbed(user);
      await ctx.reply({ embeds: [embed], components: [row] });
      return;
    }
    if (sub === "video") {
      await ctx.interaction.deferReply();
      const url = (ctx.interaction as any).options.getString("url", true);
      const video = await tiktokService.getVideoInfo(url);
      if (!video) {
        await ctx.interaction.editReply({ content: trg(ctx, '❌ URL TikTok invalide ou vidéo inaccessible.') });
        return;
      }
      const { embed, row } = buildTikTokVideoEmbed(video);
      await ctx.interaction.editReply({ embeds: [embed], components: [row] });
      return;
    }
  },
};
