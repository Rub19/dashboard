import express, { type Request, type Response } from 'express';
import type { Client } from 'discord.js';
import { z } from 'zod';
import { appealService } from '../../modules/moderation/services/appealService.js';
import { authMiddleware } from '../middleware/auth.js';
import { rateLimit } from '../middleware/antiAbuseMiddleware.js';
import { trq } from '../../utils/tr.js';

export const appealBody = z
  .object({
    guildId: z.string().regex(/^\d{17,20}$/),
    caseNumber: z.number().int().positive(),
    answer: z.string().trim().min(10).max(1000),
  })
  .strict();

export function createAppealRouter(client: Client): express.Router {
  const router = express.Router();
  router.use(authMiddleware);

  router.get('/', (req: Request, res: Response) => {
    res.json({ user: { username: req.user!.globalName || req.user!.username }, cases: appealService.mine(client, req.user!.id) });
  });

  router.post('/', rateLimit('SENSITIVE'), async (req: Request, res: Response): Promise<void> => {
    const body = appealBody.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: trq('Ta réponse doit faire entre 10 et 1 000 caractères.') });
    const { guildId, caseNumber, answer } = body.data;
    const problem = await appealService.submit(client, guildId, caseNumber, { id: req.user!.id, tag: req.user!.username }, answer);
    if (problem) return void res.status(409).json({ error: problem });
    res.json({ success: true });
  });

  return router;
}
