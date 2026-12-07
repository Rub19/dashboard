import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  SlashCommandBuilder,
} from 'discord.js';
import { Command, CommandContext } from '../../types/command.js';
import { funService } from '../../modules/fun/services/funService.js';
import {
  buildGameEmbed,
  buildLyricsEmbed,
  buildMovieEmbed,
  buildQuoteEmbed,
  buildReverseImageEmbed,
  buildTvShowEmbed,
} from '../../modules/fun/ui/funEmbeds.js';
import { trg } from '../../utils/tr.js';

async function lyrics(ctx: CommandContext): Promise<void> {
  const query = ctx.options.getString('query', true);
  await ctx.deferReply(false);
  const found = await funService.getLyrics(query);
  if (!found) {
    await ctx.editReply({ content: trg(ctx, '❌ Aucune parole trouvée pour **{query}**.', { query }) });
    return;
  }
  await ctx.editReply({ embeds: [buildLyricsEmbed(found)] });
}

async function quote(ctx: CommandContext): Promise<void> {
  const text = ctx.options.getString('text', true);
  const author = ctx.options.getString('author') || '';
  const memberName = author.trim() || ctx.member?.displayName || ctx.user.username;
  await ctx.reply({ embeds: [buildQuoteEmbed(text, memberName, ctx.user.displayAvatarURL())] });
}

async function imageSearch(ctx: CommandContext, engine: 'google' | 'duckduckgo'): Promise<void> {
  const query = ctx.options.getString('search', true);
  await ctx.deferReply(false);
  const google = engine === 'google';
  const color = google ? 0x4285f4 : 0xf97316;
  const galleryUrl = google
    ? `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(query)}`
    : `https://duckduckgo.com/?q=${encodeURIComponent(query)}&iax=images&ia=images`;
  const images = await funService.searchImages(query, 1);

  if (images.length === 0) {
    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle(google ? trg(ctx, '🔍 Google Images : {query}', { query }) : trg(ctx, '🔍 Images DuckDuckGo : {query}', { query }))
      .setDescription(
        google
          ? trg(ctx, 'Consultez directement la galerie Google Images pour : **{query}**', { query })
          : trg(ctx, 'Consultez directement la galerie DuckDuckGo pour : **{query}**', { query })
      )
      .setURL(galleryUrl);
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setLabel(google ? trg(ctx, 'Ouvrir sur Google Images') : trg(ctx, 'Ouvrir sur DuckDuckGo'))
        .setStyle(ButtonStyle.Link)
        .setURL(galleryUrl)
    );
    await ctx.editReply({ embeds: [embed], components: [row] });
    return;
  }

  const img = images[0];
  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(`🖼️ ${img.title}`)
    .setImage(img.fullUrl)
    .setFooter({ text: google ? trg(ctx, 'Etho Fun • Google & Web Image') : trg(ctx, 'Etho Fun • DuckDuckGo Image') })
    .setTimestamp();
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setLabel(trg(ctx, 'Image originale')).setStyle(ButtonStyle.Link).setURL(img.fullUrl),
    new ButtonBuilder()
      .setLabel(google ? trg(ctx, 'Recherche Google') : trg(ctx, 'Recherche DuckDuckGo'))
      .setStyle(ButtonStyle.Link)
      .setURL(galleryUrl)
  );
  await ctx.editReply({ embeds: [embed], components: [row] });
}

async function reverseImage(ctx: CommandContext): Promise<void> {
  const url = ctx.options.getAttachment('fichier')?.url ?? ctx.options.getString('url');
  if (!url || !url.startsWith('http')) {
    await ctx.reply({ content: trg(ctx, '❌ Veuillez fournir une URL d\'image valide (http:// ou https://) ou joindre une image.'), ephemeral: true });
    return;
  }
  const { embed, row } = buildReverseImageEmbed(funService.getReverseImageLinks(url));
  await ctx.reply({ embeds: [embed], components: [row] });
}

async function lookup(ctx: CommandContext, kind: 'tvshow' | 'movie' | 'game'): Promise<void> {
  const title = ctx.options.getString('title', true);
  await ctx.deferReply(false);
  if (kind === 'tvshow') {
    const show = await funService.getTvShow(title);
    if (!show) {
      await ctx.editReply({ content: trg(ctx, '❌ Aucune série trouvée pour **{title}**.', { title }) });
      return;
    }
    const { embed, row } = buildTvShowEmbed(show);
    await ctx.editReply({ embeds: [embed], components: [row] });
    return;
  }
  if (kind === 'movie') {
    const movie = await funService.getMovie(title);
    if (!movie) {
      await ctx.editReply({ content: trg(ctx, '❌ Aucun film trouvé pour **{title}**.', { title }) });
      return;
    }
    const { embed, row } = buildMovieEmbed(movie);
    await ctx.editReply({ embeds: [embed], components: [row] });
    return;
  }
  const game = await funService.getGame(title);
  if (!game) {
    await ctx.editReply({ content: trg(ctx, '❌ Aucun jeu trouvé pour **{title}**.', { title }) });
    return;
  }
  const { embed, row } = buildGameEmbed(game);
  await ctx.editReply({ embeds: [embed], components: [row] });
}

export const funMasterCommand: Command = {
  name: 'fun',
  description: 'Commandes de divertissement et médias (lyrics, quote, movie, tvshow, game, image)',
  category: 'Fun',
  slashData: new SlashCommandBuilder()
    .setName('fun')
    .setDescription('Commandes de divertissement et médias')
    .addSubcommand((sub) =>
      sub
        .setName('lyrics')
        .setDescription('Paroles d\'une chanson')
        .addStringOption((opt) => opt.setName('query').setDescription('Titre du morceau et artiste').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('quote')
        .setDescription('Met une phrase en citation')
        .addStringOption((opt) => opt.setName('text').setDescription('Texte de la citation').setRequired(true))
        .addStringOption((opt) => opt.setName('author').setDescription('Auteur').setRequired(false))
    )
    .addSubcommand((sub) =>
      sub
        .setName('image')
        .setDescription('Cherche une image sur Google')
        .addStringOption((opt) => opt.setName('search').setDescription('Recherche').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('duckduckgoimage')
        .setDescription('Cherche une image sur DuckDuckGo')
        .addStringOption((opt) => opt.setName('search').setDescription('Recherche').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('reverseimage')
        .setDescription('Recherche inversée d\'une image')
        .addAttachmentOption((opt) => opt.setName('fichier').setDescription('Image à rechercher').setRequired(false))
        .addStringOption((opt) => opt.setName('url').setDescription('URL de l\'image').setRequired(false))
    )
    .addSubcommand((sub) =>
      sub
        .setName('tvshow')
        .setDescription('Infos sur une série')
        .addStringOption((opt) => opt.setName('title').setDescription('Titre de la série').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('movie')
        .setDescription('Infos sur un film')
        .addStringOption((opt) => opt.setName('title').setDescription('Titre du film').setRequired(true))
    )
    .addSubcommand((sub) =>
      sub
        .setName('game')
        .setDescription('Infos sur un jeu vidéo')
        .addStringOption((opt) => opt.setName('title').setDescription('Titre du jeu').setRequired(true))
    ),
  execute: async (ctx: CommandContext): Promise<void> => {
    switch (ctx.options.getSubcommand()) {
      case 'lyrics':
        return lyrics(ctx);
      case 'quote':
        return quote(ctx);
      case 'image':
        return imageSearch(ctx, 'google');
      case 'duckduckgoimage':
        return imageSearch(ctx, 'duckduckgo');
      case 'reverseimage':
        return reverseImage(ctx);
      case 'tvshow':
        return lookup(ctx, 'tvshow');
      case 'movie':
        return lookup(ctx, 'movie');
      case 'game':
        return lookup(ctx, 'game');
    }
  },
};
