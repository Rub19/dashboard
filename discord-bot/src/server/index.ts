import fs from 'node:fs';
import { requestLang, translateFields } from '../utils/tr.js';
import http from 'node:http';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import { Client } from 'discord.js';
import express, { Request, Response } from 'express';
import { config } from '../config.js';
import { logger } from '../utils/logger.js';
import { authRouter } from './routes/authRoutes.js';
import { createGuildRouter } from './routes/guildRoutes.js';
import { getModuleStatus, setModuleEnabled } from './moduleStatus.js';
import { MODULES, applyModuleSelection } from '../services/moduleRegistry.js';
import { createAppealRouter } from './routes/appealRoutes.js';
import { createPublicRouter } from './routes/publicRoutes.js';
import { createModuleRouter } from './routes/moduleRoutes.js';
import { createSettingsRouter } from './routes/settingsRoutes.js';
import { createModerationRouter } from './routes/moderationRoutes.js';
import { createWelcomeRouter } from './routes/welcomeRoutes.js';
import { createTicketRouter } from './routes/ticketRoutes.js';
import { createBadgeRouter } from './routes/badgeRoutes.js';
import { createSanctionsRouter } from './routes/sanctionsRoutes.js';
import { assetPath } from '../modules/welcome/storage/welcomeAssets.js';
import { createLogRouter } from './routes/logRoutes.js';
import { createRoleRouter } from './routes/roleRoutes.js';
import { createSecurityRouter } from './routes/securityRoutes.js';
import { createAntiRaidRouter } from './routes/antiRaidRoutes.js';
import { createAntiNukeRouter } from './routes/antiNukeRoutes.js';
import { createAutoModRouter } from './routes/autoModRoutes.js';
import { createLevelingRouter } from './routes/levelingRoutes.js';
import { createEconomyRouter } from './routes/economyRoutes.js';
import { createGiveawayRouter } from './routes/giveawayRoutes.js';
import { createValorantRecapRouter } from './routes/valorantRecapRoutes.js';
import { createSharedSpaceRouter } from './routes/sharedSpaceRoutes.js';
import { createInternalSharedSpaceRouter } from './routes/internalSharedSpaceRoutes.js';
import { createAnalyticsRouter } from './routes/analyticsRoutes.js';
import { createSuggestionRouter } from './routes/suggestionRoutes.js';
import { createCustomCommandRouter } from './routes/customCommandRoutes.js';
import { createMusicRouter } from './routes/musicRoutes.js';
import { createSpotifyRouter } from './routes/spotifyRoutes.js';
import { funRouter } from './routes/funRoutes.js';
import { createInviteRouter } from './routes/inviteRoutes.js';
import { createVoiceRouter } from './routes/voiceRoutes.js';
import { createBackupRouter } from './routes/backupRoutes.js';
import { createAiRouter } from './routes/aiRoutes.js';
import { createFormRouter } from './routes/formRoutes.js';
import { createPollRouter } from './routes/pollRoutes.js';
import { createNativeAutomodRouter } from './routes/nativeAutomodRoutes.js';
import { createStarboardRouter } from './routes/starboardRoutes.js';
import { createStickyRouter } from './routes/stickyRoutes.js';
import { createReminderRouter } from './routes/reminderRoutes.js';
import { reminderService } from '../modules/reminders/services/reminderService.js';
import { createAfkRouter } from './routes/afkRoutes.js';
import { createCountingRouter } from './routes/countingRoutes.js';
import { createExtrasRouter } from './routes/extrasRoutes.js';
import { createStatsRouter } from './routes/statsRoutes.js';
import { createStatrolesRouter } from './routes/statrolesRoutes.js';
import { createSecureRolesRouter } from './routes/secureRolesRoutes.js';
import { createReportSystemRouter } from './routes/reportsRoutes.js';
import { createBirthdayRouter } from './routes/birthdayRoutes.js';
import { createHubRouter } from '../modules/hub/hubRoutes.js';
import { createTagRouter } from './routes/tagRoutes.js';
import { createServerStatsRouter } from './routes/serverStatsRoutes.js';
import { serverStatsService } from '../modules/serverStats/services/serverStatsService.js';
import { autoRoleService } from '../modules/roles/services/autoRoleService.js';
import { createHighlightsRouter } from './routes/highlightsRoutes.js';
import { birthdayService } from '../modules/birthdays/services/birthdayService.js';
import { riotService } from '../modules/riot/riotService.js';
import { createEventRouter } from './routes/events.js';
import { createCalendarRouter } from './routes/calendar.js';
import { createServerRouter } from './routes/serverRoutes.js';
import { createStreamerRouter } from './routes/streamerRoutes.js';
import { streamerService } from '../modules/streamers/services/streamerService.js';
import { createGamesRoutes } from './routes/gamesRoutes.js';
import { createConsoleRouter } from './routes/consoleRoutes.js';
import { createProtectionRouter } from './routes/protectionRoutes.js';
import { startOffsiteBackups } from '../services/offsiteBackupService.js';
import { startWeeklySecurityReports } from '../services/weeklySecurityReportService.js';
import { startPullverseFeed } from '../services/pullverseFeedService.js';
import { autoScanScheduler } from '../modules/server/services/securityScanService.js';
import { gamesService } from '../modules/games/services/gamesService.js';
import { createBotControlRouter } from './routes/botControlRoutes.js';
import { createPresenceRouter } from './routes/presenceRoutes.js';
import { createOwnerShieldRouter } from './routes/ownerShieldRoutes.js';
import { createSyncRouter, createGuildSyncRouter } from './routes/syncRoutes.js';
import { createResilienceRouter } from './routes/resilienceRoutes.js';
import { eventsSchedulerService } from '../modules/events/eventsSchedulerService.js';
import { eventsAutomationService } from '../modules/events/eventsAutomationService.js';
import { authMiddleware, requireBotOwner } from './middleware/auth.js';
import { createGuildAuthMiddleware } from './middleware/guildAuth.js';
import { requireSharedSpacesKey } from './middleware/internalAuth.js';
import { rateLimit } from './middleware/antiAbuseMiddleware.js';
import { BotTelemetryService } from '../modules/botControl/services/botTelemetryService.js';
import { startBotTelemetrySync } from '../modules/botControl/services/botTelemetrySyncService.js';

export function startWebServer(client: Client): http.Server {
  const app = express();
  // Caddy est devant l'API : sans cela, req.ip vaut toujours 127.0.0.1 et TOUS les visiteurs partagent le même compteur de débit
  // (un client qui insiste bloquait tout le monde). 'loopback' ne fait confiance qu'à Caddy : l'adresse réelle est celle qu'il ajoute.
  app.set('trust proxy', 'loopback');

  // Ne pas annoncer la technologie du serveur, et poser les en-têtes de sécurité de base sur toute réponse.
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    // Réponses d'API (sessions, données de serveurs) : jamais mises en cache par un navigateur ou un intermédiaire.
    if (req.path.startsWith('/api')) res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Middleware de sécurité et parsing
  app.use(
    cors({
      origin: [
        config.dashboardUrl,
        'https://ethone.dev',
        'https://www.ethone.dev',
        // Sous-domaine optionnel de la page vitrine du bot (Cloudflare Pages, même projet que ethone.dev).
        'https://discord.ethone.dev',
        // Origines locales (avec cookies !) uniquement quand on le demande explicitement, jamais en production.
        ...(process.env.ALLOW_LOCALHOST_CORS === 'true' ? ['http://localhost:5173', 'http://localhost:3000'] : []),
      ],
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use((req, _res, next) => requestLang.run(String(req.cookies?.ethone_lang ?? 'fr'), next));
  app.use(/^\/api\/guilds\/[^/]+\/(security|anti-raid|invites|backups|forms|polls|statroles|server)(\/|$)/, (req, res, next) => {
    if (req.method !== 'GET' || /config/i.test(req.originalUrl)) return next();
    const json = res.json.bind(res);
    res.json = (body: unknown) => json(translateFields(body));
    next();
  });
  // Les émojis arrivent en base64 (256 Ko max côté Discord ≈ 350 Ko encodés) : limite relevée pour cette seule route.
  const jsonDefault = express.json();
  const jsonEmoji = express.json({ limit: '600kb' });
  const jsonAsset = express.json({ limit: '6mb' });
  app.use((req, res, next) =>
    (req.method === 'POST' && /\/welcome\/assets\/?$/.test(req.path) ? jsonAsset : req.method === 'POST' && /\/server\/emojis\/?$/.test(req.path) ? jsonEmoji : jsonDefault)(req, res, next)
  );
  app.get('/api/public/welcome-assets/:guildId/:file', (req, res) => {
    const file = assetPath(String(req.params.guildId), String(req.params.file));
    if (!file) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(file);
  });

  app.use('/hub', createHubRouter(client));

  // Protection volumétrique globale (Rate limit baseline 120 req/min par IP/User)
  app.use('/api', rateLimit('READ', { customLimit: 120, customWindowMs: 60000 }));

  // Enregistrement des routes API
  app.use('/api/auth', authRouter);

  // Chiffres globaux du bot pour la vue d'ensemble d'un serveur (uniquement deux compteurs, pas de télémétrie).
  app.get('/api/guilds/:guildId/bot/overview', authMiddleware, createGuildAuthMiddleware(client), (_req, res) => {
    const snapshot = BotTelemetryService.getInstance().getTelemetrySnapshot(client);
    res.json({ snapshot: { guildsCount: snapshot.guildsCount, cachedUsersCount: snapshot.cachedUsersCount } });
  });
  // Interrupteur général de chaque module (pastilles « actif / désactivé » du hub).
  app.get('/api/guilds/:guildId/module-status', authMiddleware, createGuildAuthMiddleware(client), (req, res) => {
    res.json({ modules: getModuleStatus(String(req.params.guildId)) });
  });
  // Interrupteur d'un module depuis le hub du dashboard (même effet que /module sur Discord).
  app.put('/api/guilds/:guildId/module-status/:moduleId', authMiddleware, createGuildAuthMiddleware(client), (req, res) => {
    const enabled = req.body?.enabled;
    if (typeof enabled !== 'boolean') {
      res.status(400).json({ error: 'La propriété "enabled" (boolean) est requise' });
      return;
    }
    const guildId = String(req.params.guildId);
    if (!setModuleEnabled(guildId, String(req.params.moduleId), enabled, 'DASHBOARD', req.user?.id)) {
      res.status(404).json({ error: 'Module introuvable' });
      return;
    }
    res.json({ success: true, modules: getModuleStatus(guildId) });
  });
  // Sélection en bloc (configuration rapide) : les modules listés sont activés, tous les autres désactivés.
  app.put('/api/guilds/:guildId/module-status', authMiddleware, createGuildAuthMiddleware(client), (req, res) => {
    const ids = req.body?.enabled;
    if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string')) {
      res.status(400).json({ error: 'La propriété "enabled" (liste d\'identifiants de modules) est requise' });
      return;
    }
    const known = new Set(MODULES.map((m) => m.id));
    const unknown = (ids as string[]).filter((id) => !known.has(id));
    if (unknown.length > 0) {
      res.status(400).json({ error: `Modules inconnus : ${unknown.slice(0, 5).join(', ')}` });
      return;
    }
    const guildId = String(req.params.guildId);
    applyModuleSelection(guildId, ids as string[], 'DASHBOARD', req.user?.id);
    res.json({ success: true, modules: getModuleStatus(guildId) });
  });
  // Page vitrine du bot : compteurs globaux et liste des commandes (sans authentification, lecture seule).
  app.use('/api/public', createPublicRouter(client));
  app.use('/api/appeals', createAppealRouter(client));
  app.use('/api/guilds', createGuildRouter(client));
  app.use('/api/guilds', createSettingsRouter(client));
  app.use('/api/guilds', createModuleRouter(client));
  app.use(
    '/api/guilds/:guildId/moderation',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createModerationRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/welcome',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createWelcomeRouter(client)
  );
  app.use('/api/guilds/:guildId/badges', authMiddleware, createGuildAuthMiddleware(client), createBadgeRouter(client));
  app.use('/api/guilds/:guildId/sanctions', authMiddleware, createGuildAuthMiddleware(client), createSanctionsRouter(client));
  app.use(
    '/api/guilds/:guildId/tickets',
    authMiddleware,
    createGuildAuthMiddleware(client, { allowBotOwnerOverride: false }),
    createTicketRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/logs',
    authMiddleware,
    createGuildAuthMiddleware(client, { allowBotOwnerOverride: false }),
    createLogRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/roles',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createRoleRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/security',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createSecurityRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/anti-raid',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createAntiRaidRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/anti-nuke',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createAntiNukeRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/automod',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createAutoModRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/leveling',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createLevelingRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/economy',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createEconomyRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/giveaways',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createGiveawayRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/valorant',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createValorantRecapRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/shared-space',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createSharedSpaceRouter(client)
  );
  app.use('/api/internal/shared-spaces', requireSharedSpacesKey, createInternalSharedSpaceRouter(client));
  app.use(
    '/api/guilds/:guildId/analytics',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createAnalyticsRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/suggestions',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createSuggestionRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/custom-commands',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createCustomCommandRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/music',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createMusicRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/spotify',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createSpotifyRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/fun',
    authMiddleware,
    createGuildAuthMiddleware(client),
    funRouter
  );
  app.use(
    '/api/guilds/:guildId/invites',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createInviteRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/voice',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createVoiceRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/backups',
    authMiddleware,
    createGuildAuthMiddleware(client, { allowBotOwnerOverride: false }),
    createBackupRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/ai',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createAiRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/forms',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createFormRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/polls',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createPollRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/automod-native',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createNativeAutomodRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/events',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createEventRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/starboard',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createStarboardRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/sticky',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createStickyRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/reminders',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createReminderRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/afk',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createAfkRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/report-system',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createReportSystemRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/secure-roles',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createSecureRolesRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/statroles',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createStatrolesRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/stats',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createStatsRouter(client)
  );
  app.use('/api/guilds/:guildId/extras', authMiddleware, createGuildAuthMiddleware(client), createExtrasRouter(client));
  app.use(
    '/api/guilds/:guildId/counting',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createCountingRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/birthdays',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createBirthdayRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/tags',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createTagRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/server-stats',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createServerStatsRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/highlights',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createHighlightsRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/calendar',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createCalendarRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/server',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createServerRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/streamers',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createStreamerRouter(client)
  );
  app.use(
    '/api/guilds/:guildId/console',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createConsoleRouter(client)
  );
  app.use('/api/guilds/:guildId/protections', authMiddleware, createGuildAuthMiddleware(client), createProtectionRouter(client));
  app.use(
    '/api/guilds/:guildId/games',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createGamesRoutes(client)
  );
  // Présence du bot dans une liste de serveurs : accessible publiquement (lecture seule,
  // renvoie uniquement l'intersection avec les ids demandés, jamais la liste complète).
  // Permet au dashboard d'indiquer « Bot présent » et de trier les serveurs sans exiger
  // une session Discord distincte sur le domaine du bot.
  app.get('/api/guild-presence', (req, res) => {
    const raw = String(req.query.ids || '');
    const ids = raw.split(',').map((s) => s.trim()).filter((s) => /^\d{15,22}$/.test(s)).slice(0, 200);
    const present = ids.filter((id) => client.guilds.cache.has(id));
    const details = present.map((id) => {
      const g = client.guilds.cache.get(id)!;
      return { id, memberCount: g.memberCount ?? null, joinedAt: g.joinedAt?.toISOString() ?? null };
    });
    res.json({ present, details });
  });

  app.use(
    '/api/bot',
    authMiddleware,
    requireBotOwner,
    createBotControlRouter(client)
  );
  app.use(
    '/api/bot/presence',
    authMiddleware,
    requireBotOwner,
    createPresenceRouter(client)
  );
  app.use(
    '/api/bot/owner-shield',
    authMiddleware,
    requireBotOwner,
    createOwnerShieldRouter(client)
  );
  app.use(
    '/api/sync',
    createSyncRouter()
  );
  app.use(
    '/api/guilds/:guildId/sync',
    authMiddleware,
    createGuildAuthMiddleware(client),
    createGuildSyncRouter()
  );
  app.use(
    '/api/resilience',
    authMiddleware,
    requireBotOwner,
    createResilienceRouter()
  );

  // Initialisation des services de fond Événements 2.0
  eventsSchedulerService.initialize(client);
  eventsAutomationService.initialize(client);

  // Scheduler des rappels personnels (tick 30s)
  reminderService.initialize(client);

  // Scheduler des anniversaires (tick 15 min)
  birthdayService.initialize(client);
  riotService.initialize(client);

  // Scheduler des salons compteurs (tick 5 min)
  serverStatsService.initialize(client);

  // Scan de sécurité automatique (rapport quotidien ou hebdomadaire, opt-in par serveur)
  autoScanScheduler.initialize(client);

  // Synchronisation programmée des Auto-Rôles (vérifie chaque heure les serveurs dus)
  autoRoleService.initialize(client);

  // Scheduler des alertes de stream (Twitch, YouTube, Kick)
  streamerService.init(client);

  // Module Mini-Jeux & Casino Communautaire (Blackjack, Roulette, Dés)
  gamesService.init(client);

  // Synchro Supabase de la télémétrie (Centre de contrôle du dashboard, RLS owner only)
  startBotTelemetrySync(client);
  startOffsiteBackups();
  startWeeklySecurityReports(client);
  startPullverseFeed(client);

  // Route de santé de l'API
  app.get('/api/health', (req: Request, res: Response) => {
    res.json({
      status: 'ok',
      botOnline: client.isReady(),
      uptimeMs: client.uptime,
      pingMs: Number.isFinite(client.ws.ping) && client.ws.ping >= 0 ? Math.round(client.ws.ping) : null,
      guildCount: client.guilds.cache.size,
      version: '1.0.0',
    });
  });

  app.get('/', (req: Request, res: Response) => {
    res.send(`
      <!DOCTYPE html>
      <html>
      <head><title>ETHONE Discord Bot Dashboard</title></head>
      <body style="font-family: sans-serif; background: #08090C; color: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 90vh;">
        <h1>🚀 ETHONE Discord Bot API</h1>
        <p>Le backend de l'API est en ligne sur le port ${config.port}.</p>
      </body>
      </html>
    `);
  });

  const server = app.listen(config.port, () => {
    logger.success(`Serveur API Bot en ligne sur le port ${config.port} (Dashboard : ${config.dashboardUrl})`);
  });

  return server;
}
