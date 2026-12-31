import express, { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { config } from '../../config.js';
import { authMiddleware, DiscordUserPayload } from '../middleware/auth.js';
import { logger } from '../../utils/logger.js';
import { trq } from '../../utils/tr.js';

export const authRouter = express.Router();

// The session cookie must only travel over HTTPS in production. When the
// dashboard is served over HTTPS we also send it cross-origin (Secure + None);
// otherwise (local dev) Lax is enough and Secure would drop the cookie.
const COOKIE_IS_HTTPS = !!config.dashboardUrl && config.dashboardUrl.startsWith('https');
const TOKEN_COOKIE_OPTIONS = {
  path: '/',
  httpOnly: true,
  secure: COOKIE_IS_HTTPS,
  sameSite: (COOKIE_IS_HTTPS ? 'none' : 'lax') as 'none' | 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

const isLocalUrl = (u: string): boolean => /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(u);

/**
 * URL publique de CE serveur (là où Discord renverra le code OAuth). DASHBOARD_URL
 * n'est pas utilisable seul : par défaut il vaut http://localhost:3001, ce qui envoyait
 * Discord vers localhost et empêchait toute connexion depuis le site en production.
 * On utilise donc, dans l'ordre : BOT_PUBLIC_URL, DASHBOARD_URL si ce n'est pas du
 * localhost, puis l'hôte réel de la requête (reverse proxy Caddy → bot.ethone.dev).
 */
function getRedirectUri(req: Request): string {
  const explicit = process.env.BOT_PUBLIC_URL?.replace(/\/$/, '');
  if (explicit) return `${explicit}/api/auth/callback`;
  if (config.dashboardUrl && config.dashboardUrl.startsWith('http') && !isLocalUrl(config.dashboardUrl)) {
    return `${config.dashboardUrl}/api/auth/callback`;
  }
  const protocol = req.headers['x-forwarded-proto'] || req.protocol;
  const host = req.headers['x-forwarded-host'] || req.get('host');
  return `${protocol}://${host}/api/auth/callback`;
}

const ALLOWED_RETURN_ORIGINS = new Set(['https://ethone.dev', 'https://www.ethone.dev', 'https://discord.ethone.dev', ...(process.env.ALLOW_LOCALHOST_CORS === 'true' ? ['http://localhost:3000', 'http://localhost:5173'] : [])]);
const RETURN_COOKIE = 'auth_return';
const STATE_COOKIE = 'auth_state';

/** Cookies posés selon le protocole RÉEL de la requête (HTTPS derrière Caddy), pas selon DASHBOARD_URL. */
function cookieOptionsFor(req: Request) {
  const https = String(req.headers['x-forwarded-proto'] || req.protocol) === 'https';
  return { ...TOKEN_COOKIE_OPTIONS, secure: https, sameSite: (https ? 'none' : 'lax') as 'none' | 'lax' };
}

/** Retour vers l'app iOS (session Web système) : jamais le jeton dans l'URL, seulement un code à usage unique. */
export const MOBILE_RETURN = 'ethone://discord-auth';
const MOBILE_CODE_TTL_MS = 60_000;
const mobileCodes = new Map<string, { token: string; expires: number }>();

export function issueMobileCode(token: string, now: number = Date.now()): string {
  for (const [code, entry] of mobileCodes) if (entry.expires <= now) mobileCodes.delete(code);
  const code = randomBytes(24).toString('base64url');
  mobileCodes.set(code, { token, expires: now + MOBILE_CODE_TTL_MS });
  return code;
}

/** Échange un code contre le jeton ; le code est détruit dans tous les cas (usage unique). */
export function consumeMobileCode(code: unknown, now: number = Date.now()): string | null {
  if (typeof code !== 'string' || !code) return null;
  const entry = mobileCodes.get(code);
  mobileCodes.delete(code);
  if (!entry || entry.expires <= now) return null;
  return entry.token;
}

export function safeReturnUrl(raw: unknown): string | null {
  if (typeof raw !== 'string' || !raw) return null;
  if (raw === MOBILE_RETURN) return raw;
  try {
    const u = new URL(raw);
    return ALLOWED_RETURN_ORIGINS.has(u.origin) ? u.toString() : null;
  } catch {
    return null;
  }
}

/**
 * GET /api/auth/login
 * Redirige l'utilisateur vers Discord OAuth2
 */
authRouter.get('/login', (req: Request, res: Response) => {
  if (!config.clientSecret) {
    res.redirect(`/?error=no_client_secret`);
    return;
  }

  const redirectUri = getRedirectUri(req);
  // Où ramener l'utilisateur après la connexion (le site, pas la racine du bot).
  const returnTo = safeReturnUrl(req.query.return_to);
  if (returnTo) res.cookie(RETURN_COOKIE, returnTo, { ...cookieOptionsFor(req), maxAge: 10 * 60 * 1000 });
  // Anti « login CSRF » : un jeton aléatoire lié à ce navigateur, que Discord nous renvoie et qu'on revérifie au retour.
  const state = randomBytes(24).toString('hex');
  res.cookie(STATE_COOKIE, state, { ...cookieOptionsFor(req), maxAge: 10 * 60 * 1000 });
  const discordAuthUrl =
    `https://discord.com/oauth2/authorize?client_id=${config.clientId}` +
    `&response_type=code&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&scope=identify%20guilds` +
    `&state=${state}` +
    `&prompt=${req.query.silent === '1' ? 'none' : 'consent'}`;

  res.redirect(discordAuthUrl);
});

const devUserPayload: DiscordUserPayload = {
  id: 'dev-admin-user',
  username: 'Administrateur',
  discriminator: '0001',
  avatar: null,
  globalName: 'Admin ETHONE',
  accessToken: 'dev-token',
};

/**
 * POST & GET /api/auth/dev-login — issues an admin session with NO OAuth.
 * Gated behind ALLOW_DEV_AUTH_BYPASS so it can't be reached in production
 * (where it would let anyone mint a `dev-admin-user` cookie).
 */
authRouter.all('/dev-login', (req: Request, res: Response) => {
  if (process.env.ALLOW_DEV_AUTH_BYPASS !== 'true' || process.env.NODE_ENV !== 'development') {
    res.status(404).json({ error: trq('Not found') });
    return;
  }
  const token = jwt.sign(devUserPayload, config.jwtSecret, { expiresIn: '7d' });

  res.cookie('token', token, TOKEN_COOKIE_OPTIONS);

  if (req.method === 'POST') {
    res.json({ success: true, user: devUserPayload, token });
  } else {
    res.redirect('/');
  }
});

/**
 * GET /api/auth/callback
 * Échange le code temporaire contre le token d'accès Discord
 */
authRouter.get('/callback', async (req: Request, res: Response): Promise<void> => {
  const code = req.query.code as string;
  if (!code) {
    const back = safeReturnUrl(req.cookies?.[RETURN_COOKIE]);
    if (req.query.error && back) {
      res.clearCookie(STATE_COOKIE, { path: '/' });
      res.clearCookie(RETURN_COOKIE, { path: '/' });
      const url = new URL(back);
      url.searchParams.set('bot_auth', 'failed');
      res.redirect(url.toString());
      return;
    }
    res.redirect('/?error=no_code');
    return;
  }

  const expectedState = String(req.cookies?.[STATE_COOKIE] || '');
  const givenState = String(req.query.state || '');
  res.clearCookie(STATE_COOKIE, { path: '/' });
  const stateOk =
    expectedState.length > 0 &&
    expectedState.length === givenState.length &&
    timingSafeEqual(Buffer.from(expectedState), Buffer.from(givenState));
  if (!stateOk) {
    res.redirect('/?error=invalid_state');
    return;
  }

  const redirectUri = getRedirectUri(req);

  try {
    const tokenRes = await fetch('https://discord.com/api/v10/oauth2/token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
      }),
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text();
      logger.error('Erreur échange token Discord OAuth2 :', errBody);
      res.redirect('/?error=token_exchange_failed');
      return;
    }

    const tokenData = (await tokenRes.json()) as { access_token: string };
    const accessToken = tokenData.access_token;

    // Récupérer le profil utilisateur Discord
    const userRes = await fetch('https://discord.com/api/v10/users/@me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!userRes.ok) {
      res.redirect('/?error=user_fetch_failed');
      return;
    }

    const userProfile = (await userRes.json()) as {
      id: string;
      username: string;
      discriminator: string;
      avatar: string | null;
      global_name?: string | null;
    };

    const payload: DiscordUserPayload = {
      id: userProfile.id,
      username: userProfile.username,
      discriminator: userProfile.discriminator,
      avatar: userProfile.avatar,
      globalName: userProfile.global_name,
      accessToken,
    };

    const token = jwt.sign(payload, config.jwtSecret, { expiresIn: '7d' });

    const returnTo = safeReturnUrl(req.cookies?.[RETURN_COOKIE]);
    res.clearCookie(RETURN_COOKIE, { path: '/' });
    if (returnTo === MOBILE_RETURN) {
      res.redirect(`${MOBILE_RETURN}?code=${encodeURIComponent(issueMobileCode(token))}`);
      return;
    }
    res.cookie('token', token, cookieOptionsFor(req));
    res.redirect(returnTo ?? 'https://ethone.dev/discord');
  } catch (err) {
    logger.error('Erreur lors du callback OAuth2 :', err);
    res.redirect('/?error=server_error');
  }
});

/**
 * POST /api/auth/mobile/exchange { code }
 * Échange le code à usage unique remis à l'app iOS contre le jeton de session (utilisé en `Authorization: Bearer`).
 */
authRouter.post('/mobile/exchange', (req: Request, res: Response) => {
  const token = consumeMobileCode(req.body?.code);
  if (!token) {
    res.status(401).json({ error: trq('Code invalide ou expiré.') });
    return;
  }
  res.json({ token });
});

/**
 * GET /api/auth/me
 * Renvoie les informations de l'utilisateur actuellement connecté
 */
// La session garde l'avatar du jour de la connexion : on relit le profil Discord actuel (au plus toutes les 5 min).
const FRESH_PROFILE_TTL_MS = 5 * 60_000;
const freshProfiles = new Map<string, { at: number; data: Partial<Pick<DiscordUserPayload, 'username' | 'globalName' | 'avatar'>> }>();

async function freshDiscordProfile(userId: string, accessToken?: string) {
  const hit = freshProfiles.get(userId);
  if (hit && Date.now() - hit.at < FRESH_PROFILE_TTL_MS) return hit.data;
  let data: Partial<Pick<DiscordUserPayload, 'username' | 'globalName' | 'avatar'>> = {};
  if (accessToken) {
    try {
      const r = await fetch('https://discord.com/api/v10/users/@me', {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(4000),
      });
      if (r.ok) {
        const u = (await r.json()) as { id: string; username: string; global_name: string | null; avatar: string | null };
        if (u.id === userId) data = { username: u.username, globalName: u.global_name, avatar: u.avatar };
      }
    } catch {
      // Discord injoignable : on garde les infos de la session.
    }
  }
  freshProfiles.set(userId, { at: Date.now(), data });
  return data;
}

authRouter.get('/me', authMiddleware, async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json({ error: trq('Non connecté') });
    return;
  }
  const { accessToken, ...safeUser } = req.user;
  res.json({ user: { ...safeUser, ...(await freshDiscordProfile(safeUser.id, accessToken)) } });
});

/**
 * POST /api/auth/logout
 * Déconnecte l'utilisateur et détruit le cookie de session
 */
authRouter.post('/logout', (req: Request, res: Response) => {
  const { maxAge: _maxAge, ...clear } = cookieOptionsFor(req);
  res.clearCookie('token', clear);
  res.json({ success: true });
});
