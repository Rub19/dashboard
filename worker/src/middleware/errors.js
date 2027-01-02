const LOCKED_LINK = "Mot de passe requis ou incorrect.";

const PUBLIC_MESSAGES = Object.freeze({
  AUTH_REQUIRED: "Authentification requise.",
  AUTH_INVALID: "La session est invalide.",
  AUTH_EXPIRED: "La session a expire.",
  AUTH_CONFIGURATION_ERROR: "Le service d'authentification est indisponible.",
  SESSION_REVOKED: "Cette session a ete revoquee.",
  MFA_REQUIRED: "Verification a deux facteurs requise.",
  CONFIRMATION_REQUIRED: "Confirmation requise pour cette action.",
  AUTH_RATE_LIMITED: "Trop de tentatives. Reessayez plus tard.",
  TURNSTILE_FAILED: "Verification anti-bot echouee. Reessayez.",
  FORBIDDEN: "Acces refuse.",
  SHARE_PASSWORD_REQUIRED: LOCKED_LINK,
  SHARE_EXPIRED: "Ce lien a expiré.",
  SHARE_LIMIT_REACHED: "Ce lien a atteint sa limite de téléchargements.",
  SHARE_FORBIDDEN: "Ce lien est privé.",
  DROP_PASSWORD_REQUIRED: LOCKED_LINK,
  DROP_EXPIRED: "Ce lien de dépôt a expiré.",
  DROP_LIMIT_REACHED: "Ce lien de dépôt a déjà reçu tous ses fichiers.",
  DROP_NOT_READY: "Le propriétaire doit reconnecter Google Drive pour recevoir des fichiers.",
  FILE_TOO_LARGE: "Ce fichier est trop lourd.",
  TOTP_ALREADY_ENABLED: "L'authentification a deux facteurs est deja activee.",
  TOTP_NOT_SETUP: "L'authentification a deux facteurs n'est pas configuree.",
  TOTP_INVALID: "Code invalide.",
  OTP_EXPIRED: "Ce code a expire. Demandez-en un nouveau.",
  OTP_ALREADY_USED: "Ce code a deja ete utilise. Demandez-en un nouveau.",
  OTP_NOT_FOUND: "Aucun code actif. Demandez-en un nouveau.",
  SPACE_NOT_FOUND: "Cet espace n'existe pas ou vous n'y avez pas acces.",
  SPACE_INVITE_INVALID: "Cette invitation n'est plus valide.",
  SPACE_INVITE_EXPIRED: "Cette invitation a expire. Demandez-en une nouvelle.",
  SPACE_INVITE_EMAIL_MISMATCH: "Cette invitation a ete envoyee a une autre adresse e-mail.",
  CORS_ORIGIN_DENIED: "Cette origine n'est pas autorisee.",
  METHOD_NOT_ALLOWED: "Methode non autorisee.",
  ROUTE_NOT_FOUND: "Route introuvable.",
  INVALID_PARAMETER: "Un parametre est invalide.",
  INVALID_REQUEST: "La requete est invalide.",
  RATE_LIMITED: "Trop de requetes. Reessayez plus tard.",
  RATE_LIMIT_UNAVAILABLE: "La protection de debit est indisponible.",
  SERVICE_NOT_CONFIGURED: "Cette integration n'est pas configuree.",
  PROVIDER_NOT_FOUND: "La ressource demandee n'existe pas.",
  PROVIDER_REQUEST_REJECTED: "Le fournisseur a refuse la requete.",
  UPSTREAM_TIMEOUT: "Le service externe a depasse le temps d'attente.",
  UPSTREAM_INVALID_RESPONSE: "Le service externe a renvoye une reponse invalide.",
  UPSTREAM_UNAVAILABLE: "Le service externe est temporairement indisponible.",
  FORWARD_INVALID_EMAIL: "Cette adresse e-mail n'est pas valide.",
  FORWARD_SELF_DOMAIN: "Une adresse @ethone.dev ne peut pas recevoir de redirection.",
  FORWARD_UNKNOWN_ALIAS: "Cette adresse ETHONE ne fait pas partie de ton compte.",
  FORWARD_LIMIT: "Tu as déjà 5 redirections. Retires-en une pour en ajouter une autre.",
  FORWARD_COOLDOWN: "Un code vient d'être envoyé. Attends une minute avant d'en redemander un.",
  FORWARD_NOT_FOUND: "Cette redirection n'existe pas.",
  FORWARD_CODE_EXPIRED: "Ce code a expiré. Demandes-en un nouveau.",
  FORWARD_TOO_MANY_ATTEMPTS: "Trop de codes faux. Demande un nouveau code.",
  FORWARD_WRONG_CODE: "Code incorrect.",
  INTERNAL_ERROR: "Une erreur interne est survenue.",
  DB_SCHEMA_ERROR: "Le schema de la base de donnees est incomplet."
});

export class HttpError extends Error {
  constructor(code, options = {}) {
    super(PUBLIC_MESSAGES[code] || PUBLIC_MESSAGES.INTERNAL_ERROR);
    this.name = "HttpError";
    this.code = PUBLIC_MESSAGES[code] ? code : "INTERNAL_ERROR";
    this.status = Math.max(400, Math.min(599, Number(options.status) || 500));
    this.retryable = options.retryable === true;
    this.detail = options.detail ?? null;
    this.headers = Object.freeze({ ...(options.headers || {}) });
  }
}

export function httpError(code, status, options = {}) {
  return new HttpError(code, { ...options, status });
}

export function normalizeError(error) {
  if (error instanceof HttpError) return error;
  if (error?.name === "AbortError" || error?.name === "TimeoutError") {
    return new HttpError("UPSTREAM_TIMEOUT", { status: 504, retryable: true });
  }
  const normalized = new HttpError("INTERNAL_ERROR", { status: 500, retryable: false });
  if (error?.message && !normalized.detail) normalized.detail = String(error.message);
  return normalized;
}
