import { Message } from 'discord.js';
import { autoModService } from '../modules/automod/services/autoModService.js';
import { levelingService } from '../modules/leveling/services/levelingService.js';
import { economyService } from '../modules/economy/services/economyService.js';
import { analyticsService } from '../modules/analytics/services/analyticsService.js';
import { raidDetectionService } from '../modules/antiRaid/services/raidDetectionService.js';
import { aiService } from '../modules/ai/services/aiService.js';
import { stickyService } from '../modules/stickyMessages/services/stickyService.js';
import { afkService } from '../modules/afk/services/afkService.js';
import { countingService } from '../modules/counting/services/countingService.js';
import { statsCollector } from '../modules/stats/services/statsCollector.js';
import { highlightService } from '../modules/highlights/services/highlightService.js';
import { discordOwnerPanel } from '../modules/presence/ui/discordOwnerPanel.js';
import { config } from '../config.js';
import { syncEngine } from '../services/syncEngine.js';
import { logger } from '../utils/logger.js';
import { isModuleEnabled } from '../services/moduleRegistry.js';

export async function onMessageCreate(message: Message) {
  if (message.author.bot) return;
  if (message.guildId) {
    syncEngine.emit(
      'DISCORD_EVENT',
      {
        kind: 'message',
        authorTag: message.author.tag,
        channelId: message.channelId,
      },
      message.guildId,
      'DISCORD_EVENT',
      message.author.id
    );
  }
  if (!message.guild) {
    if (message.author.id === config.botOwnerId) {
      await discordOwnerPanel.sendOwnerPanel(message);
    }
    return;
  }
  if (message.mentions.has(message.client.user?.id || '') && message.author.id === config.botOwnerId) {
    const text = message.content.toLowerCase();
    if (text.includes('status') || text.includes('statut') || text.includes('presence') || text.includes('panel')) {
      await discordOwnerPanel.sendOwnerPanel(message);
      return;
    }
  }
  const guildId = message.guild.id;
  const on = (moduleId: string) => isModuleEnabled(guildId, moduleId);
  if (on('sticky')) stickyService.handleMessage(message);
  if (on('afk')) afkService.handleMessage(message).catch(() => {});
  if (on('counting')) countingService.handleMessage(message).catch(() => {});
  if (on('stats')) statsCollector.recordMessage(message);
  if (on('highlights')) highlightService.handleMessage(message).catch(() => {});
  try {
    if (on('security')) await raidDetectionService.handleMessage(message);
  } catch (err) {
    logger.error('[messageCreate] raidDetectionService.handleMessage a échoué :', err);
  }
  let triggered = false;
  try {
    triggered = on('automod') ? await autoModService.processMessage(message) : false;
  } catch (err) {
    logger.error('[messageCreate] autoModService.processMessage a échoué :', err);
  }
  if (triggered) {
    return;
  }
  try {
    if (on('leveling')) await levelingService.handleMessage(message);
  } catch (err) {
    logger.error('[messageCreate] levelingService.handleMessage a échoué :', err);
  }
  if (message.guild && !message.author.bot && on('economy')) {
    try {
      economyService.earnPassive(
        message.guild.id,
        { id: message.author.id, username: message.author.username, avatarUrl: message.author.displayAvatarURL() },
        message.content.trim().length
      );
    } catch (err) {
      logger.error('[messageCreate] economyService.earnPassive a échoué :', err);
    }
  }
  try {
    analyticsService.recordMessage(message);
  } catch (err) {
    logger.error('[messageCreate] analyticsService.recordMessage a échoué :', err);
  }
  try {
    if (on('ai')) await aiService.handleMessage(message);
  } catch (err) {
    logger.error('[messageCreate] aiService.handleMessage a échoué :', err);
  }
}
