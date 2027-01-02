const fr = {
  title: "Notes", fresh: "Nouvelle note", search: "Chercher dans les notes", recent: "Plus récentes", byTitle: "Par titre", byLength: "Plus longues", sort: "Trier",
  select: "Choisir", done: "Terminé", selected: "{n} choisies", duplicate: "Dupliquer", remove: "Supprimer", copyOf: "{title} (copie)",
  pinned: "Épinglées", today: "Aujourd'hui", yesterday: "Hier", week: "Cette semaine", older: "Plus anciennes",
  untitled: "Sans titre", blank: "Note vide", titleHint: "Titre", bodyHint: "Écris ici.", back: "Notes",
  saving: "Enregistrement", saved: "Enregistré", unsaved: "Pas enregistré. Nouvel essai automatique.", words: "{n} mots", word: "1 mot",
  pin: "Épingler", unpin: "Détacher", share: "Partager", copied: "Note copiée", download: "Télécharger", failed: "Ça n'a pas marché. Réessaie.",
  removed: "Note supprimée", removedMany: "{n} notes supprimées", undo: "Annuler", offline: "Hors ligne : voici tes notes déjà chargées.",
  emptyTitle: "Ta première note", emptyText: "Une idée, une liste, un numéro : elle s'enregistre toute seule.", nothing: "Aucune note ne contient « {query} ».",
  tools: "Mise en forme", text: "Texte", heading: "Titre", subheading: "Sous-titre", quote: "Citation", code: "Code", bold: "Gras", italic: "Italique", underline: "Souligné", strike: "Barré", list: "Liste", numbers: "Liste numérotée", link: "Lien", unlink: "Retirer le lien", image: "Image", clear: "Effacer la mise en forme", add: "Ajouter", address: "https://", badAddress: "L'adresse doit commencer par https://",
};
type NotesCopy = typeof fr;
const en: NotesCopy = {
  title: "Notes", fresh: "New note", search: "Search your notes", recent: "Newest", byTitle: "By title", byLength: "Longest", sort: "Sort",
  select: "Select", done: "Done", selected: "{n} selected", duplicate: "Duplicate", remove: "Delete", copyOf: "{title} (copy)",
  pinned: "Pinned", today: "Today", yesterday: "Yesterday", week: "This week", older: "Older",
  untitled: "Untitled", blank: "Empty note", titleHint: "Title", bodyHint: "Write here.", back: "Notes",
  saving: "Saving", saved: "Saved", unsaved: "Not saved. Trying again automatically.", words: "{n} words", word: "1 word",
  pin: "Pin", unpin: "Unpin", share: "Share", copied: "Note copied", download: "Download", failed: "That didn't work. Try again.",
  removed: "Note deleted", removedMany: "{n} notes deleted", undo: "Undo", offline: "Offline: these are the notes already loaded.",
  emptyTitle: "Your first note", emptyText: "An idea, a list, a number: it saves by itself.", nothing: "No note contains “{query}”.",
  tools: "Formatting", text: "Text", heading: "Heading", subheading: "Subheading", quote: "Quote", code: "Code", bold: "Bold", italic: "Italic", underline: "Underline", strike: "Strikethrough", list: "List", numbers: "Numbered list", link: "Link", unlink: "Remove link", image: "Image", clear: "Clear formatting", add: "Add", address: "https://", badAddress: "The address must start with https://",
};
const es: NotesCopy = {
  title: "Notas", fresh: "Nota nueva", search: "Buscar en tus notas", recent: "Más recientes", byTitle: "Por título", byLength: "Más largas", sort: "Ordenar",
  select: "Elegir", done: "Listo", selected: "{n} elegidas", duplicate: "Duplicar", remove: "Eliminar", copyOf: "{title} (copia)",
  pinned: "Fijadas", today: "Hoy", yesterday: "Ayer", week: "Esta semana", older: "Más antiguas",
  untitled: "Sin título", blank: "Nota vacía", titleHint: "Título", bodyHint: "Escribe aquí.", back: "Notas",
  saving: "Guardando", saved: "Guardado", unsaved: "Sin guardar. Se reintentará solo.", words: "{n} palabras", word: "1 palabra",
  pin: "Fijar", unpin: "Soltar", share: "Compartir", copied: "Nota copiada", download: "Descargar", failed: "No ha funcionado. Inténtalo de nuevo.",
  removed: "Nota eliminada", removedMany: "{n} notas eliminadas", undo: "Deshacer", offline: "Sin conexión: estas son las notas ya cargadas.",
  emptyTitle: "Tu primera nota", emptyText: "Una idea, una lista, un número: se guarda sola.", nothing: "Ninguna nota contiene «{query}».",
  tools: "Formato", text: "Texto", heading: "Título", subheading: "Subtítulo", quote: "Cita", code: "Código", bold: "Negrita", italic: "Cursiva", underline: "Subrayado", strike: "Tachado", list: "Lista", numbers: "Lista numerada", link: "Enlace", unlink: "Quitar enlace", image: "Imagen", clear: "Borrar formato", add: "Añadir", address: "https://", badAddress: "La dirección debe empezar por https://",
};
const de: NotesCopy = {
  title: "Notizen", fresh: "Neue Notiz", search: "Notizen durchsuchen", recent: "Neueste", byTitle: "Nach Titel", byLength: "Längste", sort: "Sortieren",
  select: "Auswählen", done: "Fertig", selected: "{n} ausgewählt", duplicate: "Duplizieren", remove: "Löschen", copyOf: "{title} (Kopie)",
  pinned: "Angeheftet", today: "Heute", yesterday: "Gestern", week: "Diese Woche", older: "Älter",
  untitled: "Ohne Titel", blank: "Leere Notiz", titleHint: "Titel", bodyHint: "Hier schreiben.", back: "Notizen",
  saving: "Wird gespeichert", saved: "Gespeichert", unsaved: "Nicht gespeichert. Neuer Versuch folgt automatisch.", words: "{n} Wörter", word: "1 Wort",
  pin: "Anheften", unpin: "Lösen", share: "Teilen", copied: "Notiz kopiert", download: "Herunterladen", failed: "Das hat nicht geklappt. Versuch es erneut.",
  removed: "Notiz gelöscht", removedMany: "{n} Notizen gelöscht", undo: "Rückgängig", offline: "Offline: Das sind die bereits geladenen Notizen.",
  emptyTitle: "Deine erste Notiz", emptyText: "Eine Idee, eine Liste, eine Nummer: Sie speichert sich selbst.", nothing: "Keine Notiz enthält „{query}“.",
  tools: "Formatierung", text: "Text", heading: "Überschrift", subheading: "Zwischentitel", quote: "Zitat", code: "Code", bold: "Fett", italic: "Kursiv", underline: "Unterstrichen", strike: "Durchgestrichen", list: "Liste", numbers: "Nummerierte Liste", link: "Link", unlink: "Link entfernen", image: "Bild", clear: "Formatierung löschen", add: "Hinzufügen", address: "https://", badAddress: "Die Adresse muss mit https:// beginnen",
};

const ALL: Record<string, NotesCopy> = { fr, en, es, de };
export type NotesKey = keyof NotesCopy;

export function notesCopy(language: string | undefined) {
  const copy = ALL[language ?? "fr"] ?? en;
  return (key: NotesKey, values: Record<string, string | number> = {}) =>
    Object.entries(values).reduce((text, [name, value]) => text.replace(`{${name}}`, () => String(value)), copy[key]);
}
export type NotesText = ReturnType<typeof notesCopy>;
