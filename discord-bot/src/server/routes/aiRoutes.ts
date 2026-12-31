import { Router, Request, Response } from 'express';
import { Client } from 'discord.js';
import { z } from 'zod';
import { aiService } from '../../modules/ai/services/aiService.js';
import { aiRepository } from '../../modules/ai/storage/aiRepository.js';
import { logger } from '../../utils/logger.js';
import { requireStringParam } from '../utils/params.js';
import { emitConfigUpdated } from '../../services/syncConfigEmitter.js';
import { aiDailyBudget } from '../../modules/ai/services/aiDailyBudget.js';
import { trq } from '../../utils/tr.js';
import { visibleChannels } from '../../utils/hiddenChannels.js';

const PersonalitySchema = z
  .object({
    name: z.string().max(80),
    description: z.string().max(500),
    avatarUrl: z.string().url().max(1000),
    tone: z.enum(['FRIENDLY', 'PROFESSIONAL', 'CASUAL', 'FUNNY', 'CONCISE', 'DETAILED', 'TECHNICAL', 'CUSTOM']),
    sliders: z.object({
      friendly: z.number().min(0).max(100),
      humor: z.number().min(0).max(100),
      formality: z.number().min(0).max(100),
      verbosity: z.number().min(0).max(100),
      creativity: z.number().min(0).max(100),
    }),
    systemInstructions: z.string().max(4000),
    language: z.enum(['auto', 'fr', 'en', 'de', 'es', 'it', 'custom']),
    replyInUserLanguage: z.boolean(),
  })
  .partial();

const ToolsSchema = z
  .object({
    readKnowledge: z.boolean(),
    readAllowedChannels: z.boolean(),
    createThreads: z.boolean(),
    sendMessages: z.boolean(),
    ticketHandoff: z.boolean(),
    summarizeChannels: z.boolean(),
    moderationAssist: z.boolean(),
  })
  .partial();

const ChannelRuleSchema = z.object({
  channelId: z.string().regex(/^\d{5,25}$/),
  channelName: z.string().max(100).optional(),
  isCategory: z.boolean().optional(),
  mode: z.enum(['AUTOMATIC', 'MENTION_ONLY', 'COMMAND_ONLY', 'REPLY', 'HYBRID', 'DISABLED', 'INHERIT']),
  knowledgeSourceIds: z.array(z.string().max(64)).max(50).optional(),
  threadModeEnabled: z.boolean().optional(),
  maxHistoryMessages: z.number().int().min(1).max(50).optional(),
});

const KnowledgeSchema = z.object({
  title: z.string().min(1).max(200),
  type: z.enum(['TEXT', 'FAQ', 'DOC', 'URL', 'DISCORD']).optional(),
  content: z.string().min(1).max(50000),
  scope: z.enum(['GLOBAL', 'CHANNEL', 'ROLE', 'ASSISTANT']).optional(),
  allowedChannelIds: z.array(z.string().max(64)).max(100).optional(),
  allowedRoleIds: z.array(z.string().max(64)).max(100).optional(),
});

export function createAiRouter(client: Client): Router {
  const router = Router({ mergeParams: true });

  // 1. Vue d'ensemble & KPIs
  router.get('/overview', (req: Request, res: Response) => {
    try {
      const guildId = requireStringParam(req.params.guildId, 'guildId');
      const overview = aiService.getOverview(guildId);
      res.json(overview);
    } catch (err: any) {
      logger.error('Erreur GET /ai/overview :', err);
      res.status(500).json({ error: trq('Erreur serveur') });
    }
  });

  // 2. Personnalité de l'IA
  router.get('/personality', (req: Request, res: Response) => {
    try {
      const guildId = requireStringParam(req.params.guildId, 'guildId');
      const settings = aiRepository.getSettings(guildId);
      res.json(settings.personality);
    } catch (err: any) {
      logger.error('Erreur GET /ai/personality :', err);
      res.status(500).json({ error: trq('Erreur serveur') });
    }
  });

  router.put('/personality', (req: Request, res: Response) => {
    const parsed = PersonalitySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Personnalité invalide.' });
      return;
    }
    try {
      const guildId = requireStringParam(req.params.guildId, 'guildId');
      const updated = aiService.updatePersonality(guildId, parsed.data);
      emitConfigUpdated('ai', guildId, updated, 'DASHBOARD', req.user?.id);
      res.json(updated.personality);
    } catch (err: any) {
      logger.error('Erreur PUT /ai/personality :', err);
      res.status(500).json({ error: trq('Erreur serveur') });
    }
  });

  // 2b. Réglages de comportement (mode global, anti-hallucination, sources,
  // mémoire, budget, salon IA dédié, génération d'images, humeur du Thon,
  // mots bannis) — whitelist explicite pour ne jamais laisser le dashboard
  // toucher provider/model/clés via cette route.
  const PAID_KEYS: Record<string, string | undefined> = { OPENROUTER: 'OPENROUTER_API_KEY', OPENAI: 'OPENAI_API_KEY', GROQ: 'GROQ_API_KEY' };
  const BEHAVIOR_FIELDS = (settings: ReturnType<typeof aiRepository.getSettings>) => ({
    enabled: settings.enabled,
    defaultMode: settings.defaultMode,
    hallucinationMode: settings.hallucinationMode,
    showSources: settings.showSources,
    memory: settings.memory,
    dailyBudgetTokens: settings.dailyBudgetTokens,
    // Le budget ne compte que si un fournisseur payant est réellement branché (clé présente sur le VPS).
    paidProvider: settings.provider !== 'BUILTIN' && Boolean(PAID_KEYS[settings.provider] && process.env[PAID_KEYS[settings.provider]!]),
    budgetUsedToday: aiDailyBudget.used(settings.guildId),
    dedicatedChannelId: settings.dedicatedChannelId ?? null,
    allowImageGeneration: settings.allowImageGeneration ?? false,
    bannedWords: settings.bannedWords ?? [],
    thonMood: settings.thonMood ?? 'SAGE',
  });

  router.get('/settings', (req: Request, res: Response) => {
    try {
      const guildId = requireStringParam(req.params.guildId, 'guildId');
      res.json(BEHAVIOR_FIELDS(aiRepository.getSettings(guildId)));
    } catch (err: any) {
      logger.error('Erreur GET /ai/settings :', err);
      res.status(500).json({ error: trq('Erreur serveur') });
    }
  });

  router.put('/settings', (req: Request, res: Response) => {
    try {
      const guildId = requireStringParam(req.params.guildId, 'guildId');
      const body = req.body || {};
      const patch: Record<string, unknown> = {};
      if (typeof body.enabled === 'boolean') patch.enabled = body.enabled;
      // Valeurs connues seulement : une chaîne quelconque casserait le moteur IA.
      if (['AUTOMATIC', 'MENTION_ONLY', 'COMMAND_ONLY', 'REPLY', 'HYBRID', 'DISABLED'].includes(body.defaultMode)) patch.defaultMode = body.defaultMode;
      if (['STRICT', 'BALANCED', 'CREATIVE'].includes(body.hallucinationMode)) patch.hallucinationMode = body.hallucinationMode;
      if (['ALWAYS', 'WHEN_USED', 'NEVER'].includes(body.showSources)) patch.showSources = body.showSources;
      // Plafonné : réglé par n'importe quel serveur, il ne doit jamais autoriser une consommation illimitée.
      if (typeof body.dailyBudgetTokens === 'number' && Number.isFinite(body.dailyBudgetTokens) && body.dailyBudgetTokens >= 0) {
        patch.dailyBudgetTokens = Math.min(1_000_000, Math.round(body.dailyBudgetTokens));
      }
      if (body.memory && typeof body.memory === 'object') {
        const current = aiRepository.getSettings(guildId).memory;
        patch.memory = { ...current, ...body.memory };
      }
      if ((typeof body.dedicatedChannelId === 'string' && /^(\d{5,25})?$/.test(body.dedicatedChannelId)) || body.dedicatedChannelId === null) {
        patch.dedicatedChannelId = body.dedicatedChannelId;
      }
      if (typeof body.allowImageGeneration === 'boolean') patch.allowImageGeneration = body.allowImageGeneration;
      if (Array.isArray(body.bannedWords) && body.bannedWords.every((w: unknown) => typeof w === 'string')) {
        patch.bannedWords = body.bannedWords.slice(0, 200).map((w: string) => w.slice(0, 50));
      }
      if (['SAGE', 'GAMER_SARCASTIQUE', 'PROTECTEUR', 'CYBERPUNK', 'CUSTOM'].includes(body.thonMood)) {
        patch.thonMood = body.thonMood;
      }
      const updated = aiRepository.saveSettings(guildId, patch as any);
      emitConfigUpdated('ai', guildId, updated, 'DASHBOARD', req.user?.id);
      res.json(BEHAVIOR_FIELDS(updated));
    } catch (err: any) {
      logger.error('Erreur PUT /ai/settings :', err);
      res.status(500).json({ error: trq('Erreur serveur') });
    }
  });

  // 3. Salons & Overrides
  router.get('/channels', (req: Request, res: Response) => {
    try {
      const guildId = requireStringParam(req.params.guildId, 'guildId');
      const settings = aiRepository.getSettings(guildId);
      const guild = client.guilds.cache.get(guildId);
      const textChannels = guild
        ? visibleChannels(guild)
            .filter((c) => c.isTextBased() && !c.isThread())
            .map((c) => ({ id: c.id, name: c.name }))
            .sort((a, b) => a.name.localeCompare(b.name))
        : [];
      res.json({
        textChannels,
        defaultMode: settings.defaultMode,
        channelRules: settings.channelRules,
        allowedChannels: settings.allowedChannelIds,
        blockedChannels: settings.blockedChannelIds,
      });
    } catch (err: any) {
      logger.error('Erreur GET /ai/channels :', err);
      res.status(500).json({ error: trq('Erreur serveur') });
    }
  });

  router.put('/channels', (req: Request, res: Response) => {
    try {
      const guildId = requireStringParam(req.params.guildId, 'guildId');
      const parsed = ChannelRuleSchema.safeParse(req.body?.rule);
      if (!parsed.success) {
        return res.status(400).json({ error: trq('Règle de salon invalide') });
      }
      const rule = parsed.data;
      // « INHERIT » retire la règle : le salon reprend le mode général.
      const updated =
        rule.mode === 'INHERIT'
          ? aiRepository.saveSettings(guildId, {
              channelRules: Object.fromEntries(Object.entries(aiRepository.getSettings(guildId).channelRules).filter(([id]) => id !== rule.channelId)),
            })
          : aiService.updateChannelRule(guildId, {
              channelId: rule.channelId,
              channelName: rule.channelName ?? client.guilds.cache.get(guildId)?.channels.cache.get(rule.channelId)?.name ?? rule.channelId,
              isCategory: rule.isCategory ?? false,
              mode: rule.mode,
              knowledgeSourceIds: rule.knowledgeSourceIds ?? [],
              threadModeEnabled: rule.threadModeEnabled ?? false,
              maxHistoryMessages: rule.maxHistoryMessages ?? 10,
            });
      emitConfigUpdated('ai', guildId, updated, 'DASHBOARD', req.user?.id);
      res.json(updated.channelRules);
    } catch (err: any) {
      logger.error('Erreur PUT /ai/channels :', err);
      res.status(500).json({ error: trq('Erreur serveur') });
    }
  });

  // 4. Base de connaissances (RAG)
  router.get('/knowledge', (req: Request, res: Response) => {
    try {
      const guildId = requireStringParam(req.params.guildId, 'guildId');
      const sources = aiRepository.getKnowledgeSources(guildId);
      res.json({ sources, total: sources.length });
    } catch (err: any) {
      logger.error('Erreur GET /ai/knowledge :', err);
      res.status(500).json({ error: trq('Erreur serveur') });
    }
  });

  router.post('/knowledge', (req: Request, res: Response) => {
    const parsed = KnowledgeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Source de connaissance invalide.' });
      return;
    }
    const { title, type, content, scope, allowedChannelIds, allowedRoleIds } = parsed.data;
    try {
      const guildId = requireStringParam(req.params.guildId, 'guildId');

      const source = aiRepository.saveKnowledgeSource({
        id: `kn-${Date.now().toString(36)}`,
        guildId,
        title,
        type: type || 'TEXT',
        content,
        scope: scope || 'GLOBAL',
        allowedChannelIds,
        allowedRoleIds,
        tokenCount: Math.ceil(content.length / 4),
        status: 'READY',
        updatedAt: new Date().toISOString(),
      });

      res.status(201).json(source);
    } catch (err: any) {
      logger.error('Erreur POST /ai/knowledge :', err);
      res.status(500).json({ error: trq('Erreur serveur') });
    }
  });

  router.delete('/knowledge/:id', (req: Request, res: Response) => {
    try {
      const guildId = requireStringParam(req.params.guildId, 'guildId');
      const id = requireStringParam(req.params.id, 'id');
      const success = aiRepository.deleteKnowledgeSource(guildId, id);
      if (!success) {
        return res.status(404).json({ error: trq('Source introuvable') });
      }
      res.json({ success: true, message: trq('Source supprimée') });
    } catch (err: any) {
      logger.error('Erreur DELETE /ai/knowledge/:id :', err);
      res.status(500).json({ error: trq('Erreur serveur') });
    }
  });

  // 5. Outils & Permissions
  router.get('/tools', (req: Request, res: Response) => {
    try {
      const guildId = requireStringParam(req.params.guildId, 'guildId');
      const settings = aiRepository.getSettings(guildId);
      res.json(settings.tools);
    } catch (err: any) {
      logger.error('Erreur GET /ai/tools :', err);
      res.status(500).json({ error: trq('Erreur serveur') });
    }
  });

  router.put('/tools', (req: Request, res: Response) => {
    const parsed = ToolsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Permissions invalides.' });
      return;
    }
    try {
      const guildId = requireStringParam(req.params.guildId, 'guildId');
      const updated = aiService.updateTools(guildId, parsed.data);
      emitConfigUpdated('ai', guildId, updated, 'DASHBOARD', req.user?.id);
      res.json(updated.tools);
    } catch (err: any) {
      logger.error('Erreur PUT /ai/tools :', err);
      res.status(500).json({ error: trq('Erreur serveur') });
    }
  });

  // 6. Mémoire & Confidentialité
  router.get('/memory', (req: Request, res: Response) => {
    try {
      const guildId = requireStringParam(req.params.guildId, 'guildId');
      const settings = aiRepository.getSettings(guildId);
      res.json(settings.memory);
    } catch (err: any) {
      logger.error('Erreur GET /ai/memory :', err);
      res.status(500).json({ error: trq('Erreur serveur') });
    }
  });

  router.delete('/memory/user/:userId', (req: Request, res: Response) => {
    try {
      const guildId = requireStringParam(req.params.guildId, 'guildId');
      const userId = requireStringParam(req.params.userId, 'userId');
      const removed = aiRepository.forgetUserData(guildId, userId);
      res.json({ success: true, removedCount: removed });
    } catch (err: any) {
      logger.error('Erreur DELETE /ai/memory/user/:userId :', err);
      res.status(500).json({ error: trq('Erreur serveur') });
    }
  });

  // 7. Analytics & Feedback
  router.get('/analytics', (req: Request, res: Response) => {
    try {
      const guildId = requireStringParam(req.params.guildId, 'guildId');
      const analytics = aiRepository.getAnalytics(guildId);
      res.json(analytics);
    } catch (err: any) {
      logger.error('Erreur GET /ai/analytics :', err);
      res.status(500).json({ error: trq('Erreur serveur') });
    }
  });

  // 8. Playground de Test
  router.post('/test', async (req: Request, res: Response) => {
    try {
      const guildId = requireStringParam(req.params.guildId, 'guildId');
      const { query } = req.body;
      if (!query || typeof query !== 'string') {
        return res.status(400).json({ error: trq('La requête est requise') });
      }
      const testResult = await aiService.testPlayground(guildId, query);
      res.json(testResult);
    } catch (err: any) {
      logger.error('Erreur POST /ai/test :', err);
      res.status(500).json({ error: trq('Erreur lors du test playground') });
    }
  });

  // 9. Publication de la version Draft
  router.post('/publish', (req: Request, res: Response) => {
    try {
      const guildId = requireStringParam(req.params.guildId, 'guildId');
      const published = aiService.publishDraft(guildId);
      res.json(published);
    } catch (err: any) {
      logger.error('Erreur POST /ai/publish :', err);
      res.status(500).json({ error: trq('Erreur lors de la publication') });
    }
  });

  return router;
}
