import { ApplicationCommandType, AttachmentBuilder, ChannelType, ContextMenuCommandBuilder, MessageFlags, PermissionFlagsBits, SlashCommandBuilder, type Guild, type GuildMember, type Message, type MessageContextMenuCommandInteraction, type TextBasedChannel } from 'discord.js';
import { decodeScript, encodeScript, fillVariables, scriptFromMessage, type Script } from '../../modules/messages/messageScript.js';
import type { Command, CommandContext } from '../../types/command.js';
import { baseEmbed } from '../../utils/embeds.js';
import { trg } from '../../utils/tr.js';
import { classic } from '../../utils/v2Adapter.js';

const EDITOR = 'https://discord.ethone.dev/bot/editeur';

export function scriptVariables(guild: Guild, member: GuildMember, channelId: string): Record<string, string> {
  return {
    user: `<@${member.id}>`,
    'user.name': member.displayName,
    'user.avatar': member.displayAvatarURL({ size: 256, extension: 'png' }),
    server: guild.name,
    'server.icon': guild.iconURL({ size: 256, extension: 'png' }) ?? member.client.user.displayAvatarURL({ size: 256, extension: 'png' }),
    count: String(guild.memberCount),
    channel: `<#${channelId}>`,
  };
}

export function scriptPayload(script: Script, vars: Record<string, string>) {
  const m = fillVariables(script, vars);
  const allowedMentions = { parse: [] as never[] };
  return m.v2
    ? { components: m.components as never[], flags: MessageFlags.IsComponentsV2 as const, allowedMentions }
    : classic({ content: m.content?.slice(0, 2000) ?? '', embeds: (m.embeds ?? []) as never[], components: (m.components ?? []) as never[], allowedMentions });
}

export function scriptOf(message: Message): Script | null {
  return scriptFromMessage({ v2: message.flags.has(MessageFlags.IsComponentsV2), content: message.content, embeds: message.embeds.map((e) => e.toJSON() as never), components: message.components.map((c) => c.toJSON() as never) });
}

function scriptReply(guild: Guild | null, script: Script | null) {
  if (!script) return { embeds: [baseEmbed('error').setDescription(trg(guild, 'Ce message ne peut pas être copié : il est vide ou ne contient que des éléments interactifs.'))], flags: MessageFlags.Ephemeral as const };
  const code = encodeScript(script);
  const url = `${EDITOR}#${code}`;
  return {
    embeds: [baseEmbed('success').setDescription(`${trg(guild, 'Script copié. Renvoie-le avec `/message envoyer`, ou modifie-le dans l’éditeur.')}\n${url.length < 1900 ? `[${trg(guild, 'Ouvrir dans l’éditeur')}](${url})` : EDITOR}`)],
    files: [new AttachmentBuilder(Buffer.from(code), { name: 'message-etho.txt' })],
    flags: MessageFlags.Ephemeral as const,
  };
}

async function readScript(ctx: CommandContext): Promise<Script | null> {
  const typed = ctx.options.getString('script');
  if (typed) return decodeScript(typed);
  const file = ctx.options.getAttachment('fichier');
  if (!file || file.size > 100_000 || !file.url.startsWith('https://cdn.discordapp.com/')) return null;
  const res = await fetch(file.url, { signal: AbortSignal.timeout(8000) }).catch(() => null);
  return res?.ok ? decodeScript(await res.text()) : null;
}

async function findMessage(ctx: CommandContext, url: string): Promise<Message | null> {
  const m = url.match(/^https:\/\/(?:\w+\.)?discord(?:app)?\.com\/channels\/(\d+)\/(\d+)\/(\d+)$/);
  if (!m || !ctx.guild || m[1] !== ctx.guild.id) return null;
  const channel = await ctx.guild.channels.fetch(m[2]).catch(() => null);
  if (!channel?.isTextBased() || !channel.permissionsFor(ctx.member!)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory])) return null;
  return channel.messages.fetch(m[3]).catch(() => null);
}

export const messageCommand: Command = {
  name: 'message',
  description: 'Envoie, modifie ou copie un message créé dans l\'éditeur',
  category: 'Administration',
  userPermissions: [PermissionFlagsBits.ManageMessages],
  slashData: new SlashCommandBuilder()
    .setName('message')
    .setDescription('Messages créés dans l\'éditeur')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addSubcommand((s) => s.setName('editeur').setDescription('Ouvre l\'éditeur de messages'))
    .addSubcommand((s) =>
      s
        .setName('envoyer')
        .setDescription('Envoie un message à partir d\'un script')
        .addStringOption((o) => o.setName('script').setDescription('Script copié depuis l\'éditeur (etho1…)').setMaxLength(6000))
        .addAttachmentOption((o) => o.setName('fichier').setDescription('Script en fichier .txt, s\'il est long'))
        .addChannelOption((o) => o.setName('salon').setDescription('Salon d\'envoi (celui-ci par défaut)').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.PublicThread, ChannelType.PrivateThread))
    )
    .addSubcommand((s) =>
      s
        .setName('modifier')
        .setDescription('Remplace un message déjà envoyé par le bot')
        .addStringOption((o) => o.setName('lien').setDescription('Lien du message').setRequired(true).setMaxLength(200))
        .addStringOption((o) => o.setName('script').setDescription('Script copié depuis l\'éditeur (etho1…)').setMaxLength(6000))
        .addAttachmentOption((o) => o.setName('fichier').setDescription('Script en fichier .txt, s\'il est long'))
    )
    .addSubcommand((s) => s.setName('copier').setDescription('Transforme un message existant en script').addStringOption((o) => o.setName('lien').setDescription('Lien du message').setRequired(true).setMaxLength(200))),
  execute: async (ctx) => {
    const { guild, member } = ctx;
    if (!guild || !member || !ctx.channelId) return;
    const say = (tone: 'success' | 'error', text: string) => ctx.reply({ embeds: [ctx.createEmbed(tone).setDescription(text)], ephemeral: true });
    const sub = ctx.options.getSubcommand();
    if (sub === 'editeur') return say('success', `${trg(guild, 'Compose ton message, copie le script, puis envoie-le avec `/message envoyer`.')}\n${EDITOR}`);
    await ctx.deferReply({ ephemeral: true });
    if (sub === 'copier') {
      const message = await findMessage(ctx, ctx.options.getString('lien', true));
      if (!message) return say('error', trg(guild, 'Message introuvable. Copie son lien depuis ce serveur.'));
      const { flags: _flags, ...reply } = scriptReply(guild, scriptOf(message));
      return ctx.reply(reply);
    }
    const script = await readScript(ctx);
    if (!script) return say('error', `${trg(guild, 'Script illisible. Copie-le en entier depuis l’éditeur :')} ${EDITOR}`);
    if (sub === 'modifier') {
      const message = await findMessage(ctx, ctx.options.getString('lien', true));
      if (!message || message.author.id !== ctx.client.user!.id) return say('error', trg(guild, 'Seuls les messages envoyés par le bot peuvent être modifiés.'));
      if (message.flags.has(MessageFlags.IsComponentsV2) && !script.v2) return say('error', trg(guild, 'Ce message utilise les nouveaux composants : choisis ce format dans l’éditeur.'));
      const payload = scriptPayload(script, scriptVariables(guild, member, message.channelId));
      await message.edit(script.v2 ? { ...payload, content: null, embeds: [] } : payload);
      return say('success', trg(guild, 'Message mis à jour.'));
    }
    const target = (ctx.options.getChannel('salon') ? await guild.channels.fetch(ctx.options.getChannel('salon', true).id).catch(() => null) : ctx.channel) as (TextBasedChannel & { permissionsFor?: (m: GuildMember) => { has(p: bigint[]): boolean } | null }) | null;
    if (!target || !('send' in target) || !target.permissionsFor?.(member)?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages])) return say('error', trg(guild, 'Tu n’as pas le droit d’écrire dans ce salon.'));
    try {
      const sent = await target.send(scriptPayload(script, scriptVariables(guild, member, target.id)));
      return say('success', `${trg(guild, 'Message envoyé.')} ${sent.url}`);
    } catch {
      return say('error', trg(guild, 'Envoi refusé par Discord. Vérifie les droits du bot dans ce salon et les liens d’images.'));
    }
  },
};

export const copyScriptMenu = {
  data: new ContextMenuCommandBuilder().setName('Copier le script').setType(ApplicationCommandType.Message).setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  run: async (interaction: MessageContextMenuCommandInteraction) => {
    await interaction.reply(scriptReply(interaction.guild, scriptOf(interaction.targetMessage as Message)));
  },
};
