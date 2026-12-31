import { EXTRA_COMMANDS } from '../modules/extras/commands.js';
import { Collection, REST, Routes } from 'discord.js';
import { helpCommand } from '../commands/general/help.js';
import { invitesCommand } from '../modules/invites/commands/invitesCommand.js';
import { pullverseCommand, pullverseAnnouncementsCommand } from '../commands/general/pullverse.js';
import { botCommand } from '../commands/general/bot.js';
import { ticketCommand } from '../commands/general/ticket.js';
import { askCommand } from '../commands/general/ask.js';
import { summarizeCommand } from '../commands/general/summarize.js';
import { formCommand } from '../commands/general/form.js';
import { imagineCommand } from '../commands/general/imagineCommand.js';
import { clearCommand } from '../commands/admin/clear.js';
import { settingsCommand } from '../commands/admin/settings.js';
import { permissionsCommand } from '../commands/admin/permissionsCommand.js';
import { aiSetupCommand } from '../commands/admin/aiSetupCommand.js';
import { statusCommand } from '../commands/admin/statusCommand.js';
import { godmodeCommand } from '../commands/admin/godmodeCommand.js';
import { rescueCommand } from '../commands/admin/rescueCommand.js';
import { moduleCommand } from '../commands/admin/moduleCommand.js';
import { setupCommand } from '../commands/admin/setupCommand.js';
import { appearanceCommand } from '../commands/admin/appearanceCommand.js';
import { copyScriptMenu, messageCommand } from '../commands/admin/messageCommand.js';
import { languageCommand } from '../commands/general/language.js';
import { warnCommand } from '../modules/moderation/commands/warn.js';
import { warningsCommand } from '../modules/moderation/commands/warnings.js';
import { timeoutCommand } from '../modules/moderation/commands/timeout.js';
import { untimeoutCommand } from '../modules/moderation/commands/untimeout.js';
import { kickCommand } from '../modules/moderation/commands/kick.js';
import { banCommand } from '../modules/moderation/commands/ban.js';
import { unbanCommand } from '../modules/moderation/commands/unban.js';
import { slowmodeCommand } from '../modules/moderation/commands/slowmode.js';
import { lockCommand } from '../modules/moderation/commands/lock.js';
import { unlockCommand } from '../modules/moderation/commands/unlock.js';
import { nicknameCommand } from '../modules/moderation/commands/nickname.js';
import { rankCommand } from '../modules/leveling/commands/rank.js';
import { leaderboardCommand } from '../modules/leveling/commands/leaderboard.js';
import { xpCommand } from '../modules/leveling/commands/xpAdmin.js';
import { giveawayCommand } from '../modules/giveaways/commands/giveawayCommand.js';
import { suggestCommand } from '../modules/suggestions/commands/suggestCommand.js';
import { antiraidCommand } from '../modules/antiRaid/commands/antiraidCommand.js';
import { verificationCommand } from '../modules/welcome/commands/verificationCommand.js';
import { welcomeCommand } from '../modules/welcome/commands/welcomeCommand.js';
import { economyCommand } from '../modules/economy/commands/economyCommand.js';
import {
  dailyCommand,
  workCommand,
  balanceCommand,
  payCommand,
  gambleCommand,
  robCommand,
  shopCommand,
} from '../modules/economy/commands/economyShortcuts.js';
import { protectionCommand } from '../modules/protections/protectionCommand.js';
import { automodCommand } from '../modules/automod/commands/automodCommand.js';
import { musicCommand } from '../commands/music/music.js';
import {
  playCommand,
} from '../commands/music/musicShortcuts.js';
import { playlistCommand } from '../commands/music/playlistBrowser.js';
import { joinCommand, disconnectCommand, voiceStatusCommand } from '../commands/music/voiceCommands.js';
import { pollCommand } from '../modules/polls/commands/pollCommand.js';
import { nativeAutomodCommand } from '../modules/nativeAutomod/commands/nativeAutomodCommand.js';
import { eventCommand } from '../modules/events/eventsCommand.js';
import { voiceCommand } from '../modules/voice/commands/voiceCommand.js';
import { starboardCommand } from '../modules/starboard/commands/starboardCommand.js';
import { stickyCommand } from '../modules/stickyMessages/commands/stickyCommand.js';
import { reminderCommand } from '../modules/reminders/commands/reminderCommand.js';
import { afkCommand } from '../modules/afk/commands/afkCommand.js';
import { countingCommand } from '../modules/counting/commands/countingCommand.js';
import { statsCommand } from '../modules/stats/commands/statsCommand.js';
import { statrolesCommand } from '../modules/statroles/commands/statrolesCommand.js';
import { elevateCommand } from '../modules/secureroles/commands/elevateCommand.js';
import { previewMessagesCommand } from '../modules/preview/commands/previewMessagesCommand.js';
import { reportCommand, REPORT_CONTEXT_MENUS } from '../modules/reports/commands/reportCommands.js';
import { birthdayCommand } from '../modules/birthdays/commands/birthdayCommand.js';
import { riotCommand } from '../modules/riot/riotCommand.js';
import { tagCommand } from '../modules/tags/commands/tagCommand.js';
import { serverStatsCommand } from '../modules/serverStats/commands/serverStatsCommand.js';
import { logsCommand } from '../modules/logs/commands/logsCommand.js';
import { highlightCommand } from '../modules/highlights/commands/highlightCommand.js';
import { streamerCommand } from '../modules/streamers/commands/streamerCommand.js';
import { blackjackCommand, rouletteCommand, diceCommand, casinoCommand } from '../modules/games/commands/gamesCommand.js';
import { spotifyCommand } from '../commands/music/spotifyCommand.js';
import { funMasterCommand } from '../commands/fun/funCommands.js';
import { lastfmCommand } from '../commands/fun/lastfmCommands.js';
import { tiktokCommand } from '../commands/fun/tiktokCommand.js';
import { pinterestCommand } from '../commands/fun/pinterestCommand.js';
import { instagramCommand } from '../commands/fun/instagramCommand.js';
import { twitterCommand } from '../commands/fun/twitterCommand.js';
import { serverCommand } from '../modules/serverInfo/serverCommand.js';
import { modCommand } from '../modules/moderation/commands/mod.js';

import { config } from '../config.js';
import { Command } from '../types/command.js';
import { logger } from '../utils/logger.js';
import { commandTranslations } from '../services/commandTranslations.js';
import { setCommandIds } from '../services/commandMentions.js';
import { BotErrorIncidentService } from '../modules/botControl/services/botErrorIncidentService.js';

class CommandRegistry {
  private commands = new Collection<string, Command>();

  constructor() {
    this.register(botCommand);
    this.register(invitesCommand);
    this.register(pullverseCommand);
    this.register(pullverseAnnouncementsCommand);
    this.register(helpCommand);
    this.register(settingsCommand);
    this.register(permissionsCommand);
    this.register(aiSetupCommand);
    this.register(statusCommand);
    this.register(godmodeCommand);
    this.register(rescueCommand);
    this.register(moduleCommand);
    this.register(setupCommand);
    this.register(languageCommand);
    this.register(messageCommand);
    this.register(appearanceCommand);
    this.register(ticketCommand);
    this.register(askCommand);
    this.register(imagineCommand);
    this.register(summarizeCommand);
    this.register(formCommand);
    this.register(clearCommand);
    this.register(warnCommand);
    this.register(warningsCommand);
    this.register(timeoutCommand);
    this.register(untimeoutCommand);
    this.register(kickCommand);
    this.register(banCommand);
    this.register(unbanCommand);
    this.register(slowmodeCommand);
    this.register(lockCommand);
    this.register(unlockCommand);
    this.register(nicknameCommand);
    this.register(rankCommand);
    this.register(leaderboardCommand);
    this.register(xpCommand);
    this.register(giveawayCommand);
    this.register(suggestCommand);
    this.register(antiraidCommand);
    this.register(verificationCommand);
    this.register(welcomeCommand);
    this.register(economyCommand);
    this.register(dailyCommand);
    this.register(workCommand);
    this.register(balanceCommand);
    this.register(payCommand);
    this.register(gambleCommand);
    this.register(robCommand);
    this.register(shopCommand);
    this.register(protectionCommand);
    this.register(automodCommand);
    this.register(musicCommand);
    this.register(playCommand);
    this.register(joinCommand);
    this.register(disconnectCommand);
    this.register(voiceStatusCommand);
    this.register(playlistCommand);

    this.register(spotifyCommand);
    this.register(pollCommand);
    this.register(nativeAutomodCommand);
    this.register(eventCommand);
    this.register(voiceCommand);
    this.register(starboardCommand);
    this.register(stickyCommand);
    this.register(reminderCommand);
    this.register(afkCommand);
    this.register(countingCommand);
    this.register(statsCommand);
    this.register(statrolesCommand);
    this.register(elevateCommand);
    this.register(previewMessagesCommand);
    this.register(reportCommand);
    this.register(birthdayCommand);
    this.register(riotCommand);
    this.register(tagCommand);
    this.register(serverStatsCommand);
    this.register(logsCommand);
    this.register(highlightCommand);
    this.register(streamerCommand);
    this.register(blackjackCommand);
    this.register(rouletteCommand);
    this.register(diceCommand);
    this.register(casinoCommand);
    this.register(funMasterCommand);
    this.register(lastfmCommand);
    this.register(tiktokCommand);
    this.register(pinterestCommand);
    this.register(instagramCommand);
    this.register(twitterCommand);
    this.register(serverCommand);
    this.register(modCommand);
    for (const command of EXTRA_COMMANDS) this.register(command);
  }

  public register(command: Command) {
    this.commands.set(command.name.toLowerCase(), command);

    logger.info(`Commande enregistrée : ${command.name}`);
  }

  public getCommand(name: string): Command | undefined {
    return this.commands.get(name.toLowerCase());
  }

  public getAllCommands(): Command[] {
    return Array.from(this.commands.values());
  }
  public async deploySlashCommands(fillTranslations = true): Promise<void> {
    const slashDataList = this.getAllCommands()
      .map((cmd) => commandTranslations.localize(cmd.slashData.toJSON()));
    const contextMenus = [...REPORT_CONTEXT_MENUS, copyScriptMenu].map((m) => m.data.toJSON());

    const rest = new REST({ version: '10' }).setToken(config.token);

    try {
      logger.info(`Déploiement de ${slashDataList.length} slash commands...`);
      const live = (await rest.get(Routes.applicationCommands(config.clientId)).catch(() => [])) as Array<{ type?: number; name: string; description?: string; handler?: number; integration_types?: number[]; contexts?: number[] }>;
      const entry = live
        .filter((c) => c.type === 4)
        .map(({ type, name, description, handler, integration_types, contexts }) => ({ type, name, description, handler, integration_types, contexts }));
      const deployed = (await rest.put(
        Routes.applicationCommands(config.clientId),
        { body: [...slashDataList, ...contextMenus, ...entry] }
      )) as Array<{ id: string; name: string }>;
      setCommandIds(deployed);
      logger.success('Slash commands déployées globalement avec succès (tous les serveurs, propagation ~1h).');
      if (fillTranslations) {
        const texts: string[] = [];
        const collect = (n: { description?: string; options?: unknown[] }) => {
          if (n.description) texts.push(n.description);
          for (const o of n.options ?? []) collect(o as typeof n);
        };
        slashDataList.forEach((j) => collect(j as never));
        void commandTranslations
          .fill(texts)
          .then((added) => (added > 0 ? this.deploySlashCommands(false) : undefined))
          .catch((err) => logger.warn('Traductions des commandes slash :', err?.message));
      }
    } catch (error) {
      logger.error('Erreur lors du déploiement des slash commands :', error);
      const detail = error instanceof Error ? error.message : String(error);
      const errors = BotErrorIncidentService.getInstance();
      errors.recordError(`Déploiement des commandes slash refusé par Discord (${slashDataList.length} commandes) : ${detail}`, 'slash-commands', 'critical');
      errors.createOrUpdateIncident('Commandes slash non synchronisées', 'critical', detail, ['slash-commands']);
    }
  }
}

export const commandRegistry = new CommandRegistry();
