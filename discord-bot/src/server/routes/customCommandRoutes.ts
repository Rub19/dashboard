import express, { Request, Response } from 'express';
import { Client } from 'discord.js';
import { customCommandStorage } from '../../modules/customCommands/storage/customCommandStorage.js';
import { scheduleCustomCommandSync } from '../../modules/customCommands/services/customCommandSync.js';
import { commandRegistry } from '../../handlers/commandHandler.js';
import { CustomCommandSchema } from '../../modules/customCommands/types/customCommand.js';
import { CUSTOM_COMMAND_TEMPLATES } from '../../modules/customCommands/services/commandTemplates.js';
import { CommandVariableEngine } from '../../modules/customCommands/services/commandVariableEngine.js';
import { CommandActionExecutor } from '../../modules/customCommands/services/commandActionExecutor.js';
import { logger } from '../../utils/logger.js';
import { emitConfigUpdated } from '../../services/syncConfigEmitter.js';
import { handleRouteError, handleClientError } from '../utils/routeError.js';
import { trq } from '../../utils/tr.js';

const MAX_COMMANDS_PER_GUILD = 50;

export function createCustomCommandRouter(client: Client) {
  const router = express.Router({ mergeParams: true });

  // 1. List
  router.get('/list', (req: Request, res: Response): void => {
    const guildId = String(req.params.guildId);
    const commands = customCommandStorage.getCommands(guildId);
    res.json({ commands });
  });

  // 2. Templates list
  router.get('/templates', (_req: Request, res: Response): void => {
    res.json({ templates: CUSTOM_COMMAND_TEMPLATES });
  });

  // 3. Detail
  router.get('/:id', (req: Request, res: Response): void => {
    const id = String(req.params.id);
    const cmd = customCommandStorage.getById(id);
    // Jamais la commande d'un autre serveur, même avec son identifiant.
    if (!cmd || cmd.guildId !== String(req.params.guildId)) {
      res.status(404).json({ error: trq('Commande introuvable') });
      return;
    }
    res.json({ command: cmd });
  });

  // 4. Create
  router.post('/create', (req: Request, res: Response): void => {
    const guildId = String(req.params.guildId);
    const existing = customCommandStorage.getCommands(guildId);

    if (existing.length >= MAX_COMMANDS_PER_GUILD) {
      res.status(400).json({ error: trq('Limite de {MAX_COMMANDS_PER_GUILD} commandes atteinte.', { MAX_COMMANDS_PER_GUILD }) });
      return;
    }

    const { name } = req.body;
    if (!name) {
      res.status(400).json({ error: trq('Nom de commande requis') });
      return;
    }

    if (commandRegistry.getCommand(String(name))) {
      res.status(400).json({ error: trq('Ce nom est réservé par une commande système existante.') });
      return;
    }

    const existsAlready = customCommandStorage.getByName(guildId, name);
    if (existsAlready) {
      res.status(409).json({ error: trq('Une commande nommée "{name}" existe déjà.', { name }) });
      return;
    }

    try {
      const cmd = customCommandStorage.create({ ...req.body, guildId });
      emitConfigUpdated('customCommands', guildId, cmd, 'DASHBOARD', req.user?.id);
      scheduleCustomCommandSync(guildId);
      res.json({ success: true, command: cmd });
    } catch (err: any) {
      handleClientError(err, res, 'Données de commande invalides');
    }
  });

  // 5. Create from template
  router.post('/from-template', (req: Request, res: Response): void => {
    const guildId = String(req.params.guildId);
    const { templateName } = req.body;

    const tpl = CUSTOM_COMMAND_TEMPLATES.find((t) => t.name === templateName);
    if (!tpl) {
      res.status(404).json({ error: trq('Template introuvable') });
      return;
    }

    let name = tpl.name!;
    const existing = customCommandStorage.getByName(guildId, name);
    if (existing) {
      name = `${name}_copy`;
    }

    try {
      const cmd = customCommandStorage.create({ ...tpl, name, guildId });
      emitConfigUpdated('customCommands', guildId, cmd, 'DASHBOARD', req.user?.id);
      scheduleCustomCommandSync(guildId);
      res.json({ success: true, command: cmd });
    } catch (err: any) {
      handleClientError(err, res, 'Erreur création depuis template');
    }
  });

  // 6. Update
  router.put('/:id', (req: Request, res: Response): void => {
    const guildId = String(req.params.guildId);
    const id = String(req.params.id);
    const existing = customCommandStorage.getById(id);

    if (!existing || existing.guildId !== guildId) {
      res.status(404).json({ error: trq('Commande introuvable') });
      return;
    }

    try {
      const updated = customCommandStorage.update(id, req.body);
      emitConfigUpdated('customCommands', guildId, updated, 'DASHBOARD', req.user?.id);
      scheduleCustomCommandSync(guildId);
      res.json({ success: true, command: updated });
    } catch (err: any) {
      handleClientError(err, res, 'Données invalides');
    }
  });

  // 7. Duplicate
  router.post('/:id/duplicate', (req: Request, res: Response): void => {
    const guildId = String(req.params.guildId);
    const id = String(req.params.id);
    const existing = customCommandStorage.getById(id);

    if (!existing || existing.guildId !== guildId) {
      res.status(404).json({ error: trq('Commande introuvable') });
      return;
    }

    const dup = customCommandStorage.duplicate(id);
    if (!dup) {
      res.status(500).json({ error: trq('Erreur lors de la duplication') });
      return;
    }

    emitConfigUpdated('customCommands', guildId, dup, 'DASHBOARD', req.user?.id);

    scheduleCustomCommandSync(guildId);
    res.json({ success: true, command: dup });
  });

  // 8. Toggle enabled
  router.post('/:id/toggle', (req: Request, res: Response): void => {
    const guildId = String(req.params.guildId);
    const id = String(req.params.id);
    const existing = customCommandStorage.getById(id);

    if (!existing || existing.guildId !== guildId) {
      res.status(404).json({ error: trq('Commande introuvable') });
      return;
    }

    const updated = customCommandStorage.update(id, { enabled: !existing.enabled });
    emitConfigUpdated('customCommands', guildId, updated, 'DASHBOARD', req.user?.id);
    scheduleCustomCommandSync(guildId);
    res.json({ success: true, command: updated });
  });

  // 9. Delete
  router.delete('/:id', (req: Request, res: Response): void => {
    const guildId = String(req.params.guildId);
    const id = String(req.params.id);
    const existing = customCommandStorage.getById(id);

    if (!existing || existing.guildId !== guildId) {
      res.status(404).json({ error: trq('Commande introuvable') });
      return;
    }

    const ok = customCommandStorage.delete(id);
    scheduleCustomCommandSync(guildId);
    res.json({ success: ok });
  });

  // 10. Test / Preview (simulation only, no real dangerous actions)
  router.post('/:id/test', async (req: Request, res: Response): Promise<void> => {
    const guildId = String(req.params.guildId);
    const id = String(req.params.id);
    const cmd = customCommandStorage.getById(id);

    if (!cmd || cmd.guildId !== guildId) {
      res.status(404).json({ error: trq('Commande introuvable') });
      return;
    }

    const mockCtx = {
      guild: { name: 'Mon Serveur', id: guildId, memberCount: 128 } as any,
      member: {
        id: '000000001',
        displayName: 'ExampleUser',
        user: { username: 'ExampleUser', id: '000000001' },
      } as any,
      channel: { name: 'général', id: '000000002' } as any,
      args: req.body.args || {},
    };

    const previews: any[] = [];

    const replyFn = async (payload: any) => {
      previews.push({
        content: payload.content || null,
        embed: payload.embeds?.[0]?.toJSON?.() || null,
        buttons: payload.components?.length > 0,
      });
    };

    try {
      // Only execute send_response type actions in test mode
      for (const block of cmd.conditions) {
        const condResult = true; // Always true in test mode
        const actions = condResult ? block.thenActions : (block.elseActions || []);
        for (const action of actions.filter((a) => a.type === 'send_response')) {
          if (action.response) {
            await replyFn(CommandActionExecutor.buildReply(action.response, mockCtx as any));
          }
        }
      }

      for (const action of cmd.defaultActions.filter((a) => a.type === 'send_response')) {
        if (action.response) {
          await replyFn(CommandActionExecutor.buildReply(action.response, mockCtx as any));
        }
      }

      res.json({ success: true, previews });
    } catch (err: any) {
      handleRouteError(err, res, 'Erreur de simulation');
    }
  });

  // 11. Variable preview
  router.post('/preview-variables', (req: Request, res: Response): void => {
    const { text, args } = req.body;
    const mockCtx = {
      guild: { name: 'Mon Serveur', id: String(req.params.guildId), memberCount: 128 } as any,
      member: {
        id: '000000001',
        displayName: 'ExampleUser',
        user: { username: 'ExampleUser', id: '000000001' },
      } as any,
      channel: { name: 'général', id: '000000002' } as any,
      args: args || {},
    };

    const resolved = CommandVariableEngine.replace(String(text || ''), mockCtx as any);
    res.json({ resolved });
  });

  return router;
}
