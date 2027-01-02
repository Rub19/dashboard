const fr = {
  shareTitle: "Un fichier pour toi", shareMissing: "Ouvre le lien de partage que tu as reçu.", dropTitle: "Envoie tes fichiers", dropMissing: "Ouvre le lien de dépôt que tu as reçu pour envoyer des fichiers.",
  lockedTitle: "Lien protégé", lockedText: "Demande le mot de passe à la personne qui t'a envoyé ce lien.", password: "Mot de passe", unlock: "Ouvrir", wrong: "Ce mot de passe ne marche pas.",
  download: "Télécharger", copy: "Copier le lien", copied: "Lien copié", until: "Disponible jusqu'au {date}", left: "{n} téléchargements restants", leftOne: "Un seul téléchargement restant",
  choose: "Choisir des fichiers", dropHere: "ou dépose-les ici", sending: "Envoi de {name}", sent: "Envoyé", sendFailed: "Pas envoyé", retry: "Réessayer", room: "{n} fichiers maximum", maxSize: "{size} par fichier",
  notFound: "Ce lien n'existe pas ou a été supprimé.", expired: "Ce lien a expiré.", limit: "Ce lien a atteint sa limite.", tooLarge: "Ce fichier est trop lourd.", notReady: "La personne qui a créé ce lien doit reconnecter son Google Drive.", failed: "Ça n'a pas marché. Vérifie ta connexion et réessaie.", home: "Aller sur Ethone",
};
type PublicCopy = typeof fr;
const en: PublicCopy = {
  shareTitle: "A file for you", shareMissing: "Open the share link you were sent.", dropTitle: "Send your files", dropMissing: "Open the drop link you were sent to upload files.",
  lockedTitle: "Protected link", lockedText: "Ask the person who sent you this link for the password.", password: "Password", unlock: "Open", wrong: "That password doesn't work.",
  download: "Download", copy: "Copy link", copied: "Link copied", until: "Available until {date}", left: "{n} downloads left", leftOne: "One download left",
  choose: "Choose files", dropHere: "or drop them here", sending: "Sending {name}", sent: "Sent", sendFailed: "Not sent", retry: "Try again", room: "{n} files maximum", maxSize: "{size} per file",
  notFound: "This link doesn't exist or was deleted.", expired: "This link has expired.", limit: "This link has reached its limit.", tooLarge: "This file is too large.", notReady: "The person who made this link needs to reconnect their Google Drive.", failed: "That didn't work. Check your connection and try again.", home: "Go to Ethone",
};
const es: PublicCopy = {
  shareTitle: "Un archivo para ti", shareMissing: "Abre el enlace que recibiste.", dropTitle: "Envía tus archivos", dropMissing: "Abre el enlace de envío que recibiste para subir archivos.",
  lockedTitle: "Enlace protegido", lockedText: "Pide la contraseña a quien te envió este enlace.", password: "Contraseña", unlock: "Abrir", wrong: "Esa contraseña no funciona.",
  download: "Descargar", copy: "Copiar enlace", copied: "Enlace copiado", until: "Disponible hasta el {date}", left: "Quedan {n} descargas", leftOne: "Queda una descarga",
  choose: "Elegir archivos", dropHere: "o suéltalos aquí", sending: "Enviando {name}", sent: "Enviado", sendFailed: "No enviado", retry: "Reintentar", room: "{n} archivos como máximo", maxSize: "{size} por archivo",
  notFound: "Este enlace no existe o fue eliminado.", expired: "Este enlace ha caducado.", limit: "Este enlace llegó a su límite.", tooLarge: "Este archivo pesa demasiado.", notReady: "Quien creó este enlace debe volver a conectar su Google Drive.", failed: "No ha funcionado. Revisa tu conexión y reintenta.", home: "Ir a Ethone",
};
const de: PublicCopy = {
  shareTitle: "Eine Datei für dich", shareMissing: "Öffne den Link, den du bekommen hast.", dropTitle: "Sende deine Dateien", dropMissing: "Öffne den Link, den du bekommen hast, um Dateien zu senden.",
  lockedTitle: "Geschützter Link", lockedText: "Frag die Person, die dir den Link geschickt hat, nach dem Passwort.", password: "Passwort", unlock: "Öffnen", wrong: "Dieses Passwort stimmt nicht.",
  download: "Herunterladen", copy: "Link kopieren", copied: "Link kopiert", until: "Verfügbar bis {date}", left: "Noch {n} Downloads", leftOne: "Noch ein Download",
  choose: "Dateien wählen", dropHere: "oder hier ablegen", sending: "{name} wird gesendet", sent: "Gesendet", sendFailed: "Nicht gesendet", retry: "Erneut versuchen", room: "Höchstens {n} Dateien", maxSize: "{size} pro Datei",
  notFound: "Diesen Link gibt es nicht oder er wurde gelöscht.", expired: "Dieser Link ist abgelaufen.", limit: "Dieser Link hat sein Limit erreicht.", tooLarge: "Diese Datei ist zu groß.", notReady: "Die Person, die den Link erstellt hat, muss ihr Google Drive neu verbinden.", failed: "Das hat nicht geklappt. Prüfe deine Verbindung und versuch es erneut.", home: "Zu Ethone",
};

const ALL: Record<string, PublicCopy> = { fr, en, es, de };
export type PublicKey = keyof PublicCopy;

export function publicCopy(language: string | undefined) {
  const copy = ALL[language ?? "fr"] ?? en;
  return (key: PublicKey, values: Record<string, string | number> = {}) =>
    Object.entries(values).reduce((text, [name, value]) => text.replace(`{${name}}`, () => String(value)), copy[key]);
}

export function publicProblem(code: string | undefined, status: number | undefined): PublicKey {
  if (code?.endsWith("_PASSWORD_REQUIRED")) return "wrong";
  if (code?.endsWith("_EXPIRED")) return "expired";
  if (code?.endsWith("_LIMIT_REACHED")) return "limit";
  if (code === "FILE_TOO_LARGE" || status === 413) return "tooLarge";
  if (code === "DROP_NOT_READY") return "notReady";
  return status === 404 || code?.endsWith("_FORBIDDEN") ? "notFound" : "failed";
}
