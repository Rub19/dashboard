import { SlashCommandBuilder } from "discord.js";
import { Command, CommandContext } from "../../types/command.js";
import { twitterService } from "../../modules/fun/services/twitterService.js";
import { buildTwitterPostEmbed, buildTwitterUserEmbed } from "../../modules/fun/ui/twitterEmbeds.js";
import { trg } from '../../utils/tr.js';

export const twitterCommand: Command = {
  name: "twitter",
  description: "Recherche de profils et inspection de posts X / Twitter",
  category: "Fun",
  slashData: new SlashCommandBuilder()
    .setName("twitter")
    .setDescription("Recherche de profils et inspection de posts X / Twitter")
    .addSubcommand((sub) =>
      sub
        .setName("user")
        .setDescription("Affiche le profil d'un compte sur X")
        .addStringOption((opt) => opt.setName("username").setDescription("Pseudo X").setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName("post")
        .setDescription("Inspecte et affiche un post X / Twitter")
        .addStringOption((opt) => opt.setName("url").setDescription("URL ou identifiant du tweet").setRequired(true))
    ),
  execute: async (ctx: CommandContext): Promise<void> => {
    const sub = (ctx.interaction as any).options.getSubcommand();
    if (sub === "user") {
      const username = (ctx.interaction as any).options.getString("username", true);
      const user = twitterService.getUserInfo(username);
      const { embed, row } = buildTwitterUserEmbed(user);
      await ctx.reply({ embeds: [embed], components: [row] });
      return;
    }
    if (sub === "post") {
      const url = (ctx.interaction as any).options.getString("url", true);
      const post = twitterService.getPostInfo(url);
      const { embed, row } = buildTwitterPostEmbed(post);
      await ctx.reply({ embeds: [embed], components: [row] });
      return;
    }
  },
};
