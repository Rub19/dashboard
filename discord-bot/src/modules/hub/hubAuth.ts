import { createHmac } from 'node:crypto';
import type { Client, Guild, GuildMember } from 'discord.js';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../../config.js';
import { isModuleEnabled } from '../../services/moduleRegistry.js';

const SECRET = createHmac('sha256', config.jwtSecret).update('ethone-hub').digest('hex');

export interface HubSession {
  guild: Guild;
  member: GuildMember;
}

export const issueToken = (userId: string): string => jwt.sign({ sub: userId, typ: 'hub' }, SECRET, { expiresIn: '12h' });

export function readToken(token: string | undefined): string | null {
  if (!token) return null;
  try {
    const p = jwt.verify(token, SECRET, { algorithms: ['HS256'] }) as { sub?: string; typ?: string };
    return p.typ === 'hub' && p.sub ? p.sub : null;
  } catch {
    return null;
  }
}

export async function exchangeCode(code: string): Promise<string | null> {
  const res = await fetch('https://discord.com/api/v10/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, grant_type: 'authorization_code', code }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return null;
  const { access_token } = (await res.json()) as { access_token?: string };
  if (!access_token) return null;
  const me = await fetch('https://discord.com/api/v10/users/@me', { headers: { Authorization: `Bearer ${access_token}` }, signal: AbortSignal.timeout(8000) });
  if (!me.ok) return null;
  return ((await me.json()) as { id?: string }).id ?? null;
}

export function hubGuard(client: Client) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const userId = readToken(req.headers.authorization?.replace(/^Bearer /, ''));
    if (!userId) {
      res.status(401).json({ error: 'session' });
      return;
    }
    req.user = { id: userId } as Request['user'];
    const guildId = String(req.headers['x-guild'] ?? '');
    const guild = /^\d{5,25}$/.test(guildId) ? client.guilds.cache.get(guildId) : undefined;
    const member = guild ? guild.members.cache.get(userId) ?? (await guild.members.fetch(userId).catch(() => null)) : null;
    if (!guild || !member) {
      res.status(403).json({ error: 'guild' });
      return;
    }
    if (!isModuleEnabled(guild.id, 'music')) {
      res.status(403).json({ error: 'disabled' });
      return;
    }
    res.locals.hub = { guild, member } satisfies HubSession;
    next();
  };
}
