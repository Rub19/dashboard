import fs from 'node:fs';
import path from 'node:path';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonInteraction,
  ButtonStyle,
  Client,
  EmbedBuilder,
  GuildMember,
  MessageFlags,
  ModalBuilder,
  ModalSubmitInteraction,
  TextInputBuilder,
  TextInputStyle,
  type BaseMessageOptions,
} from 'discord.js';
import { moderationRepository } from '../storage/moderationRepository.js';
import { sanctionConfig } from '../sanctionConfig.js';
import { CaseService } from './caseService.js';
import { ACTION_LABEL, activeWarns, canModerate, human, isOpen } from './sanctionPipeline.js';
import { caseVars, renderTemplate } from '../sanctionMessages.js';
import { logger } from '../../../utils/logger.js';
import { trg } from '../../../utils/tr.js';

export type Appeal = {
  id: string;
  guildId: string;
  caseNumber: number;
  userId: string;
  userTag: string;
  action: string;
  answer: string;
  status: 'pending' | 'accepted' | 'refused';
  createdAt: string;
  decidedAt?: string;
  decidedBy?: string;
  channelId?: string;
  messageId?: string;
};

const FILE = path.resolve(process.cwd(), 'data', 'appeals.json');
const STATUS_LABEL = { pending: 'En attente', accepted: 'Acceptée', refused: 'Refusée' } as const;

class AppealService {
  private list: Appeal[] = [];
  private sending = new Set<string>();

  constructor() {
    try {
      if (fs.existsSync(FILE)) this.list = JSON.parse(fs.readFileSync(FILE, 'utf-8'));
    } catch (err) {
      logger.error('Erreur chargement appeals.json :', err);
    }
  }

  private save() {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(this.list, null, 2), 'utf-8');
  }

  forGuild(guildId: string): Appeal[] {
    return this.list.filter((a) => a.guildId === guildId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  pendingCount(guildId: string): number {
    return this.list.filter((a) => a.guildId === guildId && a.status === 'pending').length;
  }

  private card(a: Appeal, note?: string): BaseMessageOptions {
    const c = moderationRepository.getCaseByNumber(a.guildId, a.caseNumber);
    const t = (s: string, v?: Record<string, string | number>) => trg(a.guildId, s, v);
    const e = new EmbedBuilder()
      .setColor(a.status === 'pending' ? 0xffc53d : a.status === 'accepted' ? 0x4cc38a : 0xf2555a)
      .setTitle(`📨 ${t('Appel')} · ${t('dossier n°{n}', { n: a.caseNumber })}`)
      .setDescription(`<@${a.userId}> (${a.userTag}) ${t('conteste :')} **${t(ACTION_LABEL[(c?.action ?? a.action) as keyof typeof ACTION_LABEL] ?? a.action)}**\n> ${(c?.reason ?? '').slice(0, 300)}`)
      .addFields({ name: sanctionConfig.get(a.guildId).appeals.question || t('Pourquoi lever cette sanction ?'), value: a.answer.slice(0, 1024) || '—' })
      .setFooter({ text: a.status === 'pending' ? t('En attente de décision') : `${t(STATUS_LABEL[a.status])}${a.decidedBy ? ` ${t('par {who}', { who: a.decidedBy })}` : ''}` })
      .setTimestamp(new Date(a.createdAt));
    if (note) e.addFields({ name: t('Discussion'), value: note });
    const components =
      a.status === 'pending'
        ? [
            new ActionRowBuilder<ButtonBuilder>().addComponents(
              new ButtonBuilder().setCustomId(`appeal:accept:${a.id}`).setLabel(t('Accepter')).setStyle(ButtonStyle.Success),
              new ButtonBuilder().setCustomId(`appeal:refuse:${a.id}`).setLabel(t('Refuser')).setStyle(ButtonStyle.Danger),
              new ButtonBuilder().setCustomId(`appeal:discuss:${a.id}`).setLabel(t('En discuter')).setStyle(ButtonStyle.Secondary)
            ),
          ]
        : [];
    return { embeds: [e], components, allowedMentions: { parse: [] } };
  }

  /** Peut-on encore faire appel de ce dossier ? Renvoie la raison du refus sinon. */
  private blocker(guildId: string, caseNumber: number, userId: string): string | null {
    const cfg = sanctionConfig.get(guildId).appeals;
    const c = moderationRepository.getCaseByNumber(guildId, caseNumber);
    const t = (s: string, v?: Record<string, string | number>) => trg(guildId, s, v);
    if (!cfg.enabled || !cfg.channelId) return t('Les appels sont fermés sur ce serveur.');
    if (!c || c.userId !== userId) return t('Dossier introuvable.');
    if (!(cfg.actions as string[]).includes(c.action)) return t("Cette sanction ne peut pas faire l'objet d'un appel.");
    if (!isOpen(c)) return t('Cette sanction est déjà levée.');
    if (Date.now() - Date.parse(c.createdAt) > cfg.windowDays * 86400_000) return t('Le délai pour faire appel ({n} jours) est dépassé.', { n: cfg.windowDays });
    if (this.list.some((a) => a.guildId === guildId && a.caseNumber === caseNumber)) return t('Tu as déjà fait appel de cette sanction.');
    return null;
  }

  async handleButton(interaction: ButtonInteraction): Promise<void> {
    const [, kind, ...rest] = interaction.customId.split(':');
    if (kind === 'open') {
      const [guildId, num] = rest;
      const why = this.blocker(guildId, Number(num), interaction.user.id);
      if (why) return void (await interaction.reply({ content: why, flags: MessageFlags.Ephemeral }));
      const question = sanctionConfig.get(guildId).appeals.question || trg(guildId, 'Pourquoi lever cette sanction ?');
      await interaction.showModal(
        new ModalBuilder()
          .setCustomId(`appeal:modal:${guildId}:${num}`)
          .setTitle(`${trg(guildId, 'Appel')} · ${trg(guildId, 'dossier n°{n}', { n: num })}`)
          .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(new TextInputBuilder().setCustomId('answer').setLabel(question.slice(0, 45)).setStyle(TextInputStyle.Paragraph).setMinLength(10).setMaxLength(1000).setRequired(true)))
      );
      return;
    }
    const appeal = this.list.find((a) => a.id === rest[0]);
    if (!appeal || !interaction.guild) return void (await interaction.reply({ content: trg(interaction.guildId, 'Appel introuvable.'), flags: MessageFlags.Ephemeral }));
    const cfg = sanctionConfig.get(appeal.guildId).appeals;
    const member = interaction.member as GuildMember | null;
    if (!canModerate(member) && !cfg.deciderRoleIds.some((id) => member?.roles.cache.has(id))) {
      return void (await interaction.reply({ content: trg(appeal.guildId, 'Seuls les rôles qui décident peuvent traiter un appel.'), flags: MessageFlags.Ephemeral }));
    }
    if (kind === 'discuss') {
      const thread = interaction.message.hasThread ? interaction.message.thread : await interaction.message.startThread({ name: trg(appeal.guildId, 'Appel n°{n}', { n: appeal.caseNumber }).slice(0, 100) }).catch(() => null);
      return void (await interaction.reply({ content: thread ? `${trg(appeal.guildId, 'Discussion')} : <#${thread.id}>` : trg(appeal.guildId, 'Impossible de créer le fil (permission « Créer des fils publics »).'), flags: MessageFlags.Ephemeral }));
    }
    const res = await this.decide(interaction.client, appeal.guildId, appeal.id, kind === 'accept', { id: interaction.user.id, tag: interaction.user.tag });
    if (!res.ok) return void (await interaction.reply({ content: res.error, flags: MessageFlags.Ephemeral }));
    await interaction.update(this.card(res.appeal));
  }

  mine(client: Client, userId: string) {
    return [...client.guilds.cache.values()].flatMap((guild) => {
      const cfg = sanctionConfig.get(guild.id).appeals;
      if (!cfg.enabled || !cfg.channelId) return [];
      return moderationRepository
        .getUserCases(guild.id, userId)
        .filter((c) => (cfg.actions as string[]).includes(c.action))
        .map((c) => {
          const past = this.list.find((a) => a.guildId === guild.id && a.caseNumber === c.caseNumber);
          return {
            guild: { id: guild.id, name: guild.name, icon: guild.iconURL({ size: 128 }) },
            caseNumber: c.caseNumber,
            action: c.action,
            reason: c.reason ?? '',
            createdAt: c.createdAt,
            question: cfg.question || '',
            appeal: past ? { status: past.status, createdAt: past.createdAt, decidedAt: past.decidedAt ?? null } : null,
            blocked: past ? null : this.blocker(guild.id, c.caseNumber, userId),
          };
        });
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async submit(client: Client, guildId: string, caseNumber: number, user: { id: string; tag: string }, answer: string): Promise<string | null> {
    const why = this.blocker(guildId, caseNumber, user.id);
    if (why) return why;
    const key = `${guildId}:${caseNumber}`;
    if (this.sending.has(key)) return trg(guildId, 'Tu as déjà fait appel de cette sanction.');
    this.sending.add(key);
    try {
      const guild = client.guilds.cache.get(guildId);
      const cfg = sanctionConfig.get(guildId).appeals;
      const channel = guild && cfg.channelId ? guild.channels.cache.get(cfg.channelId) : null;
      if (!guild || !channel?.isSendable()) return trg(guildId, "Le salon des appels est introuvable : préviens l'équipe.");
      const c = moderationRepository.getCaseByNumber(guildId, caseNumber)!;
      const appeal: Appeal = {
        id: `${guildId}-${caseNumber}-${Date.now().toString(36)}`,
        guildId,
        caseNumber,
        userId: user.id,
        userTag: user.tag,
        action: c.action,
        answer,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      const mentions = cfg.mentionRoleIds.map((id) => `<@&${id}>`).join(' ');
      const msg = await channel.send({ ...this.card(appeal), content: mentions || undefined, allowedMentions: { roles: cfg.mentionRoleIds } }).catch(() => null);
      if (!msg) return trg(guildId, "Envoi impossible dans le salon des appels : préviens l'équipe.");
      appeal.channelId = msg.channelId;
      appeal.messageId = msg.id;
      this.list.push(appeal);
      this.save();
      moderationRepository.updateCase(guildId, caseNumber, { appealStatus: 'PENDING' });
      return null;
    } finally {
      this.sending.delete(key);
    }
  }

  async handleModal(interaction: ModalSubmitInteraction): Promise<void> {
    const [, , guildId, num] = interaction.customId.split(':');
    const problem = await this.submit(interaction.client, guildId, Number(num), interaction.user, interaction.fields.getTextInputValue('answer').trim());
    await interaction.reply({ content: problem ?? trg(guildId, "Ton appel a bien été envoyé à l'équipe. Tu recevras sa réponse en message privé."), flags: MessageFlags.Ephemeral });
  }

  /** Accepte (lève la sanction) ou refuse un appel, depuis Discord ou le dashboard. */
  async decide(client: Client, guildId: string, id: string, accept: boolean, by: { id: string; tag: string }): Promise<{ ok: true; appeal: Appeal } | { ok: false; error: string }> {
    const appeal = this.list.find((a) => a.guildId === guildId && a.id === id);
    if (!appeal) return { ok: false, error: trg(guildId, 'Appel introuvable.') };
    if (appeal.status !== 'pending') return { ok: false, error: trg(guildId, 'Cet appel est déjà traité.') };
    if (accept) {
      const r = CaseService.revertCase(client, guildId, appeal.caseNumber, by, 'Appel accepté');
      if (!r.success && !/déjà/.test(r.error ?? '')) return { ok: false, error: r.error ?? trg(guildId, 'Levée impossible.') };
    }
    appeal.status = accept ? 'accepted' : 'refused';
    appeal.decidedAt = new Date().toISOString();
    appeal.decidedBy = by.tag;
    this.save();
    moderationRepository.updateCase(guildId, appeal.caseNumber, { appealStatus: accept ? 'ACCEPTED' : 'REJECTED' });
    const guild = client.guilds.cache.get(guildId);
    const user = await client.users.fetch(appeal.userId).catch(() => null);
    const tpl = sanctionConfig.get(guildId).messages[accept ? 'appealAccepted' : 'appealRefused'];
    const appealedCase = moderationRepository.getCaseByNumber(guildId, appeal.caseNumber);
    if (tpl.enabled && guild && appealedCase) {
      await user?.send(renderTemplate(tpl, caseVars(guild, appealedCase, ACTION_LABEL[appealedCase.action], activeWarns(guildId, appeal.userId), human), { server: guild.iconURL({ size: 256 }) })).catch(() => null);
    } else await user
      ?.send({
        embeds: [
          new EmbedBuilder()
            .setColor(accept ? 0x4cc38a : 0xf2555a)
            .setAuthor({ name: guild?.name ?? trg(guildId, 'Serveur'), iconURL: guild?.iconURL() ?? undefined })
            .setDescription(trg(guildId, accept ? 'Ton appel du dossier n°{n} est **accepté** : la sanction est levée.' : 'Ton appel du dossier n°{n} est **refusé** : la sanction est maintenue.', { n: appeal.caseNumber })),
        ],
      })
      .catch(() => null);
    if (appeal.channelId && appeal.messageId && guild) {
      const ch = guild.channels.cache.get(appeal.channelId);
      if (ch?.isTextBased()) {
        const msg = await ch.messages.fetch(appeal.messageId).catch(() => null);
        await msg?.edit(this.card(appeal)).catch(() => null);
      }
    }
    return { ok: true, appeal };
  }
}

export const appealService = new AppealService();
