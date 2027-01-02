import { checkBotHealth } from "./services/bot-monitor.js";
import { authenticateRequest } from "./middleware/auth.js";
import { applyCors, assertCors, evaluateCors, preflightResponse } from "./middleware/cors.js";
import { httpError, normalizeError } from "./middleware/errors.js";
import { applyEdgeRateLimit, applyUserRateLimit } from "./middleware/rate-limit.js";
import { findRoute, routesForPath } from "./router.js";
import { requestIdFor, writeRequestLog } from "./utils/observability.js";
import { errorResponse, routeResult, successResponse } from "./utils/response.js";
import { mailReceiveHandler } from "./routes/mail.js";
import { sendScheduledMessages } from "./services/mail-client.js";
import { processOutbox } from "./services/mail-outbox.js";
import { AiQuotaManager } from "./services/ai-quota-durable-object.js";

function securityHeaders(response, route) {
  const headers = new Headers(response.headers);
  // Framing is DENY/'none' by default for every route. A route explicitly
  // marked embeddable (route.js's `embeddable: true`, currently only the
  // friend-game iframe embed) gets a narrow exception instead: framing is
  // allowed, but only from ETHONE's own origins, never left wide open.
  // That route serves a full self-contained HTML/CSS/JS page (the game
  // itself, not JSON), so it also needs script-src/style-src to allow its
  // own inline <script>/<style> to actually run — default-src 'none' was
  // silently blocking both, leaving an unstyled, non-functional page
  // rendered inside the iframe. The game has no external resource loads
  // (no images, fetches, or storage), so nothing else needs opening up.
  if (route?.embeddable === true) {
    headers.set("content-security-policy", "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors https://ethone.dev https://*.pages.dev; base-uri 'none'; form-action 'none'");
  } else {
    headers.set("content-security-policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    headers.set("x-frame-options", "DENY");
  }
  headers.set("permissions-policy", "camera=(), microphone=(), geolocation=()");
  headers.set("cross-origin-resource-policy", "cross-origin");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

const DEFAULT_BODY_LIMIT = 16 * 1024;
const MEGABYTE = 1024 * 1024;
const BODY_LIMITS = Object.freeze({
  "google-drive.upload": Infinity,
  "google-drive.upload.chunk": Infinity,
  "cloud.drops.upload": Infinity,
  "games.dino.override.set": Infinity,
  "mail.send": 30 * MEGABYTE,
  "mail.schedule": 30 * MEGABYTE,
  "mail.drafts.save": MEGABYTE,
  "bills.scan": 10 * MEGABYTE,
  "brain.complete": 256 * 1024,
  "items.notes.create": MEGABYTE,
  "items.notes.update": MEGABYTE
});

function validateRequestShape(request, url, route) {
  if (url.href.length > 4096) throw httpError("INVALID_REQUEST", 414);
  const limit = BODY_LIMITS[route?.id] ?? DEFAULT_BODY_LIMIT;
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > limit) throw httpError("INVALID_REQUEST", 413);
}

async function handleRequest(request, env, executionCtx) {
  const startedAt = performance.now();
  const requestId = requestIdFor(request);
  const url = new URL(request.url);
  const cors = evaluateCors(request, env);
  const context = { request, env, executionCtx, requestId, url, cors, route: null, auth: null, result: null };
  let response;
  try {
    assertCors(cors);
    if (request.method === "OPTIONS") {
      const requestedMethod = String(request.headers.get("access-control-request-method") || "").toUpperCase();
      context.route = findRoute(requestedMethod, url.pathname);
      if (!context.route) {
        if (routesForPath(url.pathname).length) throw httpError("METHOD_NOT_ALLOWED", 405);
        throw httpError("ROUTE_NOT_FOUND", 404);
      }
      response = preflightResponse(request, cors);
    } else {
      context.route = findRoute(request.method, url.pathname);
      if (!context.route) {
        if (routesForPath(url.pathname).length) throw httpError("METHOD_NOT_ALLOWED", 405);
        throw httpError("ROUTE_NOT_FOUND", 404);
      }
      validateRequestShape(request, url, context.route);
      const edgeRate = await applyEdgeRateLimit(context);
      if (!context.route.public) {
        context.auth = await authenticateRequest(request, env, context.route);
      } else if (request.headers.has("authorization")) {
        try {
          context.auth = await authenticateRequest(request, env, context.route);
        } catch {}
      }
      const userRate = await applyUserRateLimit(context);
      const routeResponse = await context.route.handler(context);
      if (routeResponse?.raw === true) {
        response = routeResponse.response;
      } else {
        context.result = routeResult(routeResponse?.data, {
          ...(routeResponse?.meta || {}),
          rateLimit: Object.freeze({
            policy: userRate.policy === "none" ? edgeRate.policy : userRate.policy,
            remaining: userRate.remaining ?? edgeRate.remaining ?? null
          })
        }, { status: routeResponse?.status, headers: routeResponse?.headers });
        response = successResponse(context.result, { requestId, source: context.route.service, method: request.method, public: context.route?.public === true && context.route?.service !== "cloud" && !request.headers.has("authorization") });
      }
    }
  } catch (error) {
    response = errorResponse(normalizeError(error), { requestId });
  }
  if (request.method === "HEAD") {
    response = new Response(null, { status: response.status, statusText: response.statusText, headers: response.headers });
  }
  response = securityHeaders(applyCors(response, cors), context.route);
  writeRequestLog(context, response, startedAt);
  return response;
}

async function handleEmail(message, env, executionCtx) {
  try {
    await mailReceiveHandler(message, env, executionCtx);
  } catch (error) {
    if (env.ENVIRONMENT !== "production") {
      console.error("Mail receive error:", error);
    }
  }
  return null;
}

async function handleScheduled(event, env, executionCtx) {
  try {
    await processOutbox(env);
    await sendScheduledMessages(env);
  } catch (error) {
    if (env.ENVIRONMENT !== "production") {
      console.error("Scheduled mail error:", error);
    }
  }
  // Surveillance du bot toutes les 5 minutes (le cron tourne chaque minute pour la boîte d'envoi).
  if (new Date(event?.scheduledTime ?? Date.now()).getUTCMinutes() % 5 === 0) {
    await checkBotHealth(env).catch(() => null);
  }
}

export { AiQuotaManager } from "./services/ai-quota-durable-object.js";

export default Object.freeze({
  fetch: handleRequest,
  email: handleEmail,
  scheduled: handleScheduled,
  AiQuotaManager
});
