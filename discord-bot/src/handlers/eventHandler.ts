import { welcomeService } from '../modules/welcome/services/welcomeService.js';
import { recordDiscordSanction } from '../modules/moderation/services/sanctionPipeline.js';
import { sanctionConfig } from '../modules/moderation/sanctionConfig.js';
import { memberEvents } from '../modules/moderation/storage/memberEvents.js';
import { enforceBlacklistOnJoin } from '../services/blacklistService.js';
import { onMemberJoin as captchaOnJoin } from '../services/captchaService.js';
import { onPresenceUpdate as supportersOnPresenceUpdate, onUserUpdate as supportersOnUserUpdate, startSupportersSweep, syncSupporter } from '../services/supportersService.js';
import { Client, Events, AuditLogEvent, GuildMember, Role } from 'discord.js';
import { isModuleEnabled } from '../services/moduleRegistry.js';
import { recordDeparture, scheduleDepartureRestart } from '../services/departedGuilds.js';
import { logService } from '../modules/logs/services/logService.js';
import { onInteractionCreate } from '../events/interactionCreate.js';
import { onMessageCreate } from '../events/messageCreate.js';
import { onReady } from '../events/ready.js';
import { onGuildMemberAdd } from '../events/guildMemberAdd.js';
import { onGuildMemberRemove } from '../events/guildMemberRemove.js';
import {
  handleMessageDelete,
  handleMessageDeleteBulk,
  handleMessageUpdate,
} from '../modules/logs/events/messageLogs.js';
import {
  handleGuildBanAdd,
  handleGuildBanRemove,
  handleGuildMemberUpdate,
} from '../modules/logs/events/memberLogs.js';
import {
  handleRoleCreate,
  handleRoleDelete,
  handleRoleUpdate,
} from '../modules/logs/events/roleLogs.js';
import {
  handleChannelCreate,
  handleChannelDelete,
  handleChannelUpdate,
} from '../modules/logs/events/channelLogs.js';
import { handlePositionEntry, type PositionEntry } from '../modules/logs/events/positionLogs.js';
import { handleVoiceStateUpdate } from '../modules/logs/events/voiceLogs.js';
import { handleEmojiCreate, handleEmojiDelete } from '../modules/logs/events/emojiLogs.js';
import { handleThreadCreate, handleThreadDelete } from '../modules/logs/events/threadLogs.js';
import { handleInviteCreateLog, handleInviteDeleteLog } from '../modules/logs/events/inviteLogs.js';
import { voiceStayService } from '../modules/music/services/voiceStayService.js';
import { handleGuildUpdate } from '../modules/logs/events/serverLogs.js';
import { ownerShieldService } from '../modules/security/services/ownerShieldService.js';
import { autoRoleService } from '../modules/roles/services/autoRoleService.js';
import { protectionEngine } from '../modules/protections/protectionEngine.js';
import { raidDetectionService } from '../modules/antiRaid/services/raidDetectionService.js';
import { autoModService } from '../modules/automod/services/autoModService.js';
import { inviteSnapshotService } from '../modules/invites/services/inviteSnapshotService.js';
import { voiceService } from '../modules/voice/services/voiceService.js';
import { starboardService } from '../modules/starboard/services/starboardService.js';
import { healthStatusService } from '../services/resilience/healthStatusService.js';
import { BotTelemetryService } from '../modules/botControl/services/botTelemetryService.js';
import { BotEventBusService } from '../modules/botControl/services/botEventBusService.js';
import { LIVE_DISCORD_EVENTS, guildIdOfEvent, notifyDiscordState } from '../services/discordStateNotifier.js';
import { guildSetupService } from '../services/guildSetupService.js';
import { guildJoinService } from '../services/guildJoinService.js';
import { statsCollector } from '../modules/stats/services/statsCollector.js';
import { guardMemberUpdate as guardSecureRoles } from '../modules/secureroles/services/secureRolesService.js';
import { logger } from '../utils/logger.js';
import * as extras from '../modules/extras/server.js';
import { archivePins } from '../modules/extras/automation.js';
import { onAutoModBlock, onHappening, onReactionEvent, onVoiceEvent, remember } from '../modules/extras/events.js';
import { onBump, onDirectMessage, onThreadReply } from '../modules/extras/community.js';
import { config } from '../config.js';

let isEventsRegistered = false;

const quiet = (what: string) => (err: unknown) => logger.warn(`[Extras] ${what} :`, err);

/** Un module désactivé sur un serveur ne réagit à aucun événement de ce serveur (le gestionnaire ne fait rien du tout). */
const moduleOn = (guildId: string | null | undefined, moduleId: string): boolean => Boolean(guildId) && isModuleEnabled(guildId as string, moduleId);

export function registerEvents(client: Client): void {
  protectionEngine.init(client);
  if (isEventsRegistered) {
    logger.warn('[EventHandler] Events already registered. Skipping duplicate registration.');
    return;
  }
  isEventsRegistered = true;
  ownerShieldService.setClient(client);

  // Single wiring point for the Bot Control Performance tab's real
  // "events/minute" throughput figure — counts every gateway event the
  // client actually emits, rather than instrumenting each handler below
  // individually. Pure pass-through wrapper, doesn't change dispatch order.
  // Guarded: a real discord.js Client always has .emit (it extends
  // EventEmitter), but a simplified test mock might not — skip patching
  // rather than throw in that case.
  if (typeof client.emit === 'function') {
    const botTelemetryService = BotTelemetryService.getInstance();
    const originalEmit = client.emit.bind(client) as (event: string, ...args: unknown[]) => boolean;
    const eventBus = BotEventBusService.getInstance();
    client.emit = ((event: string, ...args: unknown[]) => {
      botTelemetryService.incrementEventCount();
      // « debug » et « raw » sont du bruit interne de discord.js, pas des événements métier.
      if (event === 'debug' || event === 'raw') return originalEmit(event, ...args);
      // Changement d'état côté Discord (rôle, salon, membre, serveur) : prévenir les dashboards ouverts.
      const liveKind = LIVE_DISCORD_EVENTS[event];
      if (liveKind) {
        const liveGuildId = guildIdOfEvent(event, args[0]);
        if (liveGuildId) notifyDiscordState(liveGuildId, liveKind, event);
      }
      const started = performance.now();
      let ok = true;
      try {
        return originalEmit(event, ...args);
      } catch (err) {
        ok = false;
        throw err;
      } finally {
        eventBus.recordEvent(String(event), Math.round((performance.now() - started) * 10) / 10, ok);
      }
    }) as typeof client.emit;
  }

  // Gateway Lifecycle & Resilience Events
  client.on(Events.ShardDisconnect, (event, shardId) => {
    logger.error(`[Gateway] Shard ${shardId} disconnected: ${event?.reason || 'Unknown reason'}`);
    healthStatusService.setSubsystemState('gateway', 'DOWN', 0, 'Gateway Shard disconnected');
    healthStatusService.recordIncident({
      service: 'Discord Gateway',
      incident: `Shard ${shardId} Disconnected`,
      severity: 'CRITICAL',
      status: 'RECOVERING',
      impact: 'Bot offline from Gateway',
      recoveryType: 'AUTOMATIC',
      retriesCount: 1,
      result: 'Awaiting automatic reconnect',
    });
  });

  client.on(Events.ShardReconnecting, (shardId) => {
    logger.warn(`[Gateway] Shard ${shardId} reconnecting...`);
    healthStatusService.setSubsystemState('gateway', 'DEGRADED', 0, 'Reconnecting');
    healthStatusService.setSystemState('RECOVERING', `Gateway shard ${shardId} reconnecting...`);
  });

  client.on(Events.ShardResume, (shardId, replayedEvents) => {
    logger.success(`[Gateway] Shard ${shardId} resumed successfully (${replayedEvents} replayed events)`);
    healthStatusService.setSubsystemState('gateway', 'UP', client.ws.ping || 15);
    healthStatusService.setSystemState('HEALTHY', 'Gateway connection resumed');
  });

  client.on(Events.Error, (err) => {
    logger.error('[Discord Client Error]:', err);
    healthStatusService.recordIncident({
      service: 'Discord Gateway',
      incident: err.message || 'Client Socket Error',
      severity: 'WARNING',
      status: 'INVESTIGATING',
      impact: 'Transient network failure',
      recoveryType: 'AUTOMATIC',
      retriesCount: 1,
      result: 'Handled by client',
    });
  });

  // Base Events
  client.once(Events.ClientReady, (c) => onReady(c));
  client.on(Events.InteractionCreate, (interaction) => onInteractionCreate(interaction));
  client.on(Events.MessageCreate, (message) => {
    onMessageCreate(message);
    if (message.inGuild()) {
      onBump(message);
      void extras.onGuildMessage(message).catch(quiet('message'));
      void onThreadReply(message).catch(quiet('réponse de l’équipe'));
    } else if (message.author.id !== config.botOwnerId) {
      void onDirectMessage(message).catch(quiet('message privé'));
    }
    void protectionEngine.onMessage(message).catch((err) => logger.warn('[Protections] message :', err?.message));
  });
  client.on(Events.GuildMemberAdd, (member) => {
    void enforceBlacklistOnJoin(member);
    void protectionEngine.onMemberAdd(member).catch((err) => logger.warn('[Protections] arrivée :', err?.message));
    void captchaOnJoin(member).catch((err) => logger.warn('[Captcha] arrivée :', err?.message));
    void syncSupporter(member);
    onGuildMemberAdd(member);
    void extras.onJoin(member).catch(quiet('arrivée'));
    void onHappening(member, { on: 'join' }).catch(quiet('action sur événement'));
    if (sanctionConfig.get(member.guild.id).history.joins) memberEvents.add(member.guild.id, member.id, { type: 'join' });
  });
  // Soutiens : tag du serveur affiché ou retiré du profil
  client.on(Events.UserUpdate, (_old, user) => {
    void supportersOnUserUpdate(client, user);
    void extras.onUserUpdate(client, user.id).catch(quiet('profil'));
  });
  client.on(Events.PresenceUpdate, (_old, presence) => {
    void supportersOnPresenceUpdate(presence);
    if (presence.member) void extras.syncSupport(presence.member).catch(quiet('statut'));
  });
  startSupportersSweep(client);
  client.on(Events.GuildMemberRemove, (member) => {
    onGuildMemberRemove(member);
    void extras.onLeave(member).catch(quiet('départ'));
    void onHappening(member, { on: 'leave' }).catch(quiet('action sur événement'));
    if (sanctionConfig.get(member.guild.id).history.joins) memberEvents.add(member.guild.id, member.id, { type: 'leave' });
    ownerShieldService.handleGuildMemberRemove(member);
  });

  // Invite Tracker Events
  client.on(Events.InviteCreate, (invite) => {
    if (moduleOn(invite.guild?.id, 'invites')) inviteSnapshotService.handleInviteCreate(invite);
    void handleInviteCreateLog(invite);
  });
  client.on(Events.InviteDelete, (invite) => {
    if (moduleOn(invite.guild?.id, 'invites')) inviteSnapshotService.handleInviteDelete(invite);
    void handleInviteDeleteLog(invite);
  });

  // Logs : Emojis & Fils
  client.on(Events.GuildEmojiCreate, (emoji) => void handleEmojiCreate(emoji));
  client.on(Events.GuildEmojiDelete, (emoji) => {
    protectionEngine.snapEmoji(emoji);
    void handleEmojiDelete(emoji);
  });
  client.on(Events.GuildStickerDelete, (sticker) => protectionEngine.snapSticker(sticker));
  client.on(Events.ThreadCreate, (thread, newlyCreated) => void handleThreadCreate(thread, newlyCreated));
  client.on(Events.ThreadDelete, (thread) => void handleThreadDelete(thread));

  // Logs : Messages
  client.on(Events.MessageDelete, (message) => {
    handleMessageDelete(message);
    void protectionEngine.onMessageDelete(message).catch(() => {});
    if (moduleOn(message.guildId, 'automod')) autoModService.handleMessageDelete(message);
    if (moduleOn(message.guildId, 'starboard')) starboardService.handleMessageDelete(message);
    remember(message);
  });
  client.on(Events.AutoModerationActionExecution, (e) => void onAutoModBlock(e).catch(quiet('sanction AutoMod')));
  client.on(Events.MessageBulkDelete, (messages, channel) => {
    handleMessageDeleteBulk(messages, channel);
    for (const message of messages.values()) remember(message);
  });
  client.on(Events.MessageUpdate, (oldMsg, newMsg) => {
    handleMessageUpdate(oldMsg, newMsg);
    if (!newMsg.partial && newMsg.inGuild()) onBump(newMsg);
  });

  // Logs & Sécurité : Membres
  client.on(Events.GuildMemberUpdate, (oldMember, newMember) => {
    handleGuildMemberUpdate(oldMember, newMember);
    void extras.onMemberUpdate(oldMember, newMember).catch(quiet('membre'));
    if (!oldMember.partial && oldMember.nickname !== newMember.nickname && sanctionConfig.get(newMember.guild.id).history.joins) memberEvents.add(newMember.guild.id, newMember.id, { type: 'nick', value: newMember.nickname });
    if (moduleOn(newMember.guild.id, 'automod')) autoModService.handleMemberProfile(newMember);
    ownerShieldService.handleGuildMemberUpdate(oldMember as GuildMember, newMember);
    void syncSupporter(newMember);
    void guardSecureRoles(oldMember as GuildMember, newMember).catch((err) => logger.warn('[SecureRoles] garde-fou :', err?.message));
    // Auto-Role "attendre le filtrage des règles" : reprend l'attribution une fois `pending` passé à false.
    if (moduleOn(newMember.guild.id, 'welcome') && (oldMember as GuildMember).pending && !newMember.pending) {
      void welcomeService.handleScreeningPassed(newMember).catch((err) => logger.warn('[Welcome] filtrage des règles :', err?.message));
    }
    if (moduleOn(newMember.guild.id, 'roles') && (oldMember as GuildMember).pending && !newMember.pending) {
      void autoRoleService.handleScreeningPassed(newMember).catch((err) => logger.warn('[AutoRole] filtrage des règles :', err?.message));
    }
  });
  client.on(Events.GuildBanAdd, (ban) => {
    handleGuildBanAdd(ban);
    ownerShieldService.handleGuildBanAdd(ban);
  });
  client.on(Events.GuildBanRemove, (ban) => handleGuildBanRemove(ban));

  // Logs & Sécurité : Rôles
  client.on(Events.GuildRoleCreate, (role) => {
    handleRoleCreate(role);
    if (moduleOn(role.guild.id, 'security')) raidDetectionService.handleRoleEvent('ROLE_CREATE', role);
  });
  client.on(Events.GuildRoleDelete, (role) => {
    protectionEngine.snapRole(role);
    extras.onRoleDeleted(role);
    handleRoleDelete(role);
    if (moduleOn(role.guild.id, 'security')) raidDetectionService.handleRoleEvent('ROLE_DELETE', role);
  });
  client.on(Events.GuildRoleUpdate, (oldRole, newRole) => {
    handleRoleUpdate(oldRole, newRole);
    protectionEngine.onRolePosition(oldRole as Role, newRole as Role);
    ownerShieldService.handleGuildRoleUpdate(oldRole as Role, newRole as Role);
  });

  // Logs & Sécurité : Salons
  client.on(Events.ChannelCreate, (channel) => {
    handleChannelCreate(channel);
    extras.onChannelCreated(channel);
    if ('guild' in channel && channel.guild && moduleOn(channel.guild.id, 'security')) {
      raidDetectionService.handleChannelEvent('CHANNEL_CREATE', channel as any);
    }
  });
  client.on(Events.ChannelDelete, (channel) => {
    if ('guild' in channel && channel.guild) protectionEngine.snapChannel(channel as any);
    handleChannelDelete(channel);
    if ('guild' in channel && channel.guild) {
      if (moduleOn(channel.guild.id, 'security')) raidDetectionService.handleChannelEvent('CHANNEL_DELETE', channel as any);
    }
  });
  client.on(Events.ChannelUpdate, (oldChan, newChan) => handleChannelUpdate(oldChan, newChan));

  // Audit Logs (Mass ban/kick, webhooks, bots)
  client.on(Events.GuildAuditLogEntryCreate, (entry, guild) => {
    void protectionEngine.onAuditEntry(guild, entry as any);
    recordDiscordSanction(client, guild, entry as any);
    handlePositionEntry(guild, entry as unknown as PositionEntry);
    if (moduleOn(guild.id, 'security')) raidDetectionService.handleAuditLog(guild, entry);

    if (
      entry.action === AuditLogEvent.WebhookCreate ||
      entry.action === AuditLogEvent.WebhookDelete ||
      entry.action === AuditLogEvent.WebhookUpdate
    ) {
      const type =
        entry.action === AuditLogEvent.WebhookCreate
          ? 'WEBHOOK_CREATE'
          : entry.action === AuditLogEvent.WebhookDelete
          ? 'WEBHOOK_DELETE'
          : 'WEBHOOK_UPDATE';

      logService.emit({
        guildId: guild.id,
        module: 'WEBHOOKS',
        type,
        actor: {
          id: entry.executorId || 'unknown',
          tag: entry.executor?.tag || 'Inconnu',
          avatar: entry.executor?.displayAvatarURL(),
        },
        target: {
          id: entry.targetId || 'webhook',
          type: 'WEBHOOK',
          name: `Webhook ${entry.targetId || ''}`,
        },
        reason: entry.reason || 'Action sur un Webhook',
      });
    } else if (entry.action === AuditLogEvent.BotAdd) {
      logService.emit({
        guildId: guild.id,
        module: 'BOTS',
        type: 'BOT_ADD',
        actor: {
          id: entry.executorId || 'unknown',
          tag: entry.executor?.tag || 'Inconnu',
          avatar: entry.executor?.displayAvatarURL(),
        },
        target: {
          id: entry.targetId || 'bot',
          type: 'USER',
          name: `Bot ${entry.targetId || ''}`,
        },
        reason: entry.reason || "Ajout d'un bot sur le serveur",
      });
    }
  });

  // Logs & Gestion Salons : Vocal
  client.on(Events.VoiceStateUpdate, (oldState, newState) => {
    const guildId = newState.guild.id;
    handleVoiceStateUpdate(oldState, newState);
    // Salons vocaux temporaires : un module désactivé ne crée ni ne supprime aucun salon.
    if (isModuleEnabled(guildId, 'voice')) voiceService.handleVoiceStateUpdate(oldState, newState);
    if (isModuleEnabled(guildId, 'roles')) void autoRoleService.handleVoiceState(oldState, newState).catch((err) => logger.warn('[AutoRole] rôles en vocal :', err?.message));
    void onVoiceEvent(oldState, newState).catch(quiet('action sur événement'));
    voiceStayService.onVoiceStateUpdate(oldState, newState);
    if (isModuleEnabled(guildId, 'stats')) statsCollector.onVoiceStateUpdate(oldState, newState);
    ownerShieldService.handleVoiceStateUpdate(oldState, newState);
  });

  // Logs : Serveur
  client.on(Events.GuildUpdate, (oldGuild, newGuild) => handleGuildUpdate(oldGuild, newGuild));
  // Nouveau serveur : socle actif, tout le reste désactivé, panneau de configuration rapide posté
  client.on(Events.GuildCreate, (guild) => {
    guildSetupService.provision(guild).catch((err) => logger.error('[Setup] Initialisation du serveur impossible :', err));
    guildJoinService.sendJoinWelcome(guild).catch((err) => logger.error('[Join] Envoi du message d\'accueil impossible :', err));
  });
  client.on(Events.GuildDelete, (guild) => {
    if (guild.available === false) return; // panne Discord, pas un départ : rien à effacer
    recordDeparture(guild.id, guild.name || guild.id);
    scheduleDepartureRestart();
    ownerShieldService.handleGuildDelete(guild);
  });

  // Starboard : réactions ⭐
  client.on(Events.MessageReactionAdd, (reaction, user) => {
    if (moduleOn(reaction.message.guildId, 'stats')) void statsCollector.onReaction(reaction).catch(() => {});
    if (moduleOn(reaction.message.guildId, 'starboard')) starboardService.handleReactionAdd(reaction, user);
    void onReactionEvent(reaction, user, true).catch(quiet('action sur événement'));
  });
  client.on(Events.MessageReactionRemove, (reaction, user) => {
    if (moduleOn(reaction.message.guildId, 'starboard')) starboardService.handleReactionRemove(reaction, user);
    void onReactionEvent(reaction, user, false).catch(quiet('action sur événement'));
    void protectionEngine.onReactionRemove(reaction, user).catch(() => {});
  });
  client.on(Events.ChannelPinsUpdate, (channel) => void archivePins(channel).catch(quiet('archive des épingles')));
  client.on(Events.MessageReactionRemoveAll, (message) => {
    if (moduleOn(message.guildId, 'starboard')) starboardService.handleReactionClear(message);
  });
  client.on(Events.MessageReactionRemoveEmoji, (reaction) => {
    if (moduleOn(reaction.message.guildId, 'starboard')) starboardService.handleReactionClear(reaction.message);
  });
}
