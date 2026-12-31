import express, { type Request, type Response } from 'express';
import type { Client } from 'discord.js';
import { EXTRAS, EXTRA_BY_ID } from '../../modules/extras/catalog.js';
import { runAction, saveExtra } from '../../modules/extras/panel.js';
import { missingFields } from '../../modules/extras/fields.js';
import { extrasStore } from '../../modules/extras/store.js';
import { isModuleEnabled } from '../../services/moduleRegistry.js';
import { trq } from '../../utils/tr.js';

export function createExtrasRouter(client: Client) {
  const router = express.Router({ mergeParams: true });
  const view = (guildId: string, id: string) => {
    const def = EXTRA_BY_ID.get(id)!;
    const values = extrasStore.values(guildId, id);
    return { ...def, enabled: isModuleEnabled(guildId, id), values, missing: missingFields(def, values).map((f) => f.key) };
  };

  router.get('/', (req: Request, res: Response) => {
    res.json({ extras: EXTRAS.map((e) => view(String(req.params.guildId), e.id)) });
  });

  router.put('/:id', (req: Request, res: Response): void => {
    const guild = client.guilds.cache.get(String(req.params.guildId));
    const def = EXTRA_BY_ID.get(String(req.params.id));
    if (!guild || !def) return void res.status(404).json({ error: trq('Module introuvable') });
    if (!saveExtra(guild, def, req.body, 'DASHBOARD', req.user?.id)) return void res.status(400).json({ error: trq('Configuration invalide') });
    res.json(view(guild.id, def.id));
  });

  router.post('/:id/actions/:action', async (req: Request, res: Response): Promise<void> => {
    const guild = client.guilds.cache.get(String(req.params.guildId));
    const def = EXTRA_BY_ID.get(String(req.params.id));
    if (!guild || !def) return void res.status(404).json({ error: trq('Module introuvable') });
    const r = await runAction(guild, def, String(req.params.action));
    if (r.ok) res.json({ message: r.message });
    else res.status(400).json({ error: r.message });
  });

  return router;
}
