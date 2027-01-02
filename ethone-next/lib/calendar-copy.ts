const fr = {
  title: "Calendrier", agenda: "Agenda", bills: "Factures", today: "Aujourd'hui", previous: "Mois précédent", next: "Mois suivant", add: "Ajouter",
  free: "Rien de prévu", freeHint: "Ajoute un rendez-vous ou une facture pour ce jour.", allDay: "Toute la journée", more: "{n} de plus", due: "À payer", paid: "Payée", markPaid: "Marquer payée", markDue: "Marquer à payer",
  event: "Événement", bill: "Facture", newEvent: "Nouvel événement", newBill: "Nouvelle facture", editEvent: "Modifier l'événement", editBill: "Modifier la facture",
  name: "Nom", day: "Jour", until: "Jusqu'au", from: "De", to: "À", place: "Lieu", notes: "Notes", repeat: "Répéter", never: "Jamais", week: "Chaque semaine", month: "Chaque mois", year: "Chaque année",
  amount: "Montant", currency: "Monnaie", save: "Enregistrer", remove: "Supprimer", close: "Fermer", saved: "Enregistré", removed: "Supprimé", undo: "Annuler", failed: "Ça n'a pas marché. Réessaie.",
  left: "Reste à payer en {month}", settled: "Tout est payé en {month}", noBills: "Aucune facture", noBillsHint: "Ajoute ton loyer, un abonnement : tu verras ce qu'il reste à payer.", offline: "Hors ligne : voici ton agenda déjà chargé.",
};
type CalendarCopy = typeof fr;
const en: CalendarCopy = {
  title: "Calendar", agenda: "Schedule", bills: "Bills", today: "Today", previous: "Previous month", next: "Next month", add: "Add",
  free: "Nothing planned", freeHint: "Add an appointment or a bill for this day.", allDay: "All day", more: "{n} more", due: "To pay", paid: "Paid", markPaid: "Mark as paid", markDue: "Mark as unpaid",
  event: "Event", bill: "Bill", newEvent: "New event", newBill: "New bill", editEvent: "Edit event", editBill: "Edit bill",
  name: "Name", day: "Day", until: "Until", from: "From", to: "To", place: "Place", notes: "Notes", repeat: "Repeat", never: "Never", week: "Every week", month: "Every month", year: "Every year",
  amount: "Amount", currency: "Currency", save: "Save", remove: "Delete", close: "Close", saved: "Saved", removed: "Deleted", undo: "Undo", failed: "That didn't work. Try again.",
  left: "Left to pay in {month}", settled: "Everything is paid in {month}", noBills: "No bills", noBillsHint: "Add your rent or a subscription to see what's left to pay.", offline: "Offline: this is the schedule already loaded.",
};
const es: CalendarCopy = {
  title: "Calendario", agenda: "Agenda", bills: "Facturas", today: "Hoy", previous: "Mes anterior", next: "Mes siguiente", add: "Añadir",
  free: "Nada previsto", freeHint: "Añade una cita o una factura para este día.", allDay: "Todo el día", more: "{n} más", due: "Por pagar", paid: "Pagada", markPaid: "Marcar como pagada", markDue: "Marcar por pagar",
  event: "Evento", bill: "Factura", newEvent: "Evento nuevo", newBill: "Factura nueva", editEvent: "Editar evento", editBill: "Editar factura",
  name: "Nombre", day: "Día", until: "Hasta el", from: "De", to: "A", place: "Lugar", notes: "Notas", repeat: "Repetir", never: "Nunca", week: "Cada semana", month: "Cada mes", year: "Cada año",
  amount: "Importe", currency: "Moneda", save: "Guardar", remove: "Eliminar", close: "Cerrar", saved: "Guardado", removed: "Eliminado", undo: "Deshacer", failed: "No ha funcionado. Inténtalo de nuevo.",
  left: "Queda por pagar en {month}", settled: "Todo pagado en {month}", noBills: "Sin facturas", noBillsHint: "Añade el alquiler o una suscripción para ver lo que queda por pagar.", offline: "Sin conexión: esta es la agenda ya cargada.",
};
const de: CalendarCopy = {
  title: "Kalender", agenda: "Termine", bills: "Rechnungen", today: "Heute", previous: "Vorheriger Monat", next: "Nächster Monat", add: "Hinzufügen",
  free: "Nichts geplant", freeHint: "Füge einen Termin oder eine Rechnung für diesen Tag hinzu.", allDay: "Ganztägig", more: "{n} weitere", due: "Offen", paid: "Bezahlt", markPaid: "Als bezahlt markieren", markDue: "Als offen markieren",
  event: "Termin", bill: "Rechnung", newEvent: "Neuer Termin", newBill: "Neue Rechnung", editEvent: "Termin bearbeiten", editBill: "Rechnung bearbeiten",
  name: "Name", day: "Tag", until: "Bis", from: "Von", to: "Bis", place: "Ort", notes: "Notizen", repeat: "Wiederholen", never: "Nie", week: "Jede Woche", month: "Jeden Monat", year: "Jedes Jahr",
  amount: "Betrag", currency: "Währung", save: "Speichern", remove: "Löschen", close: "Schließen", saved: "Gespeichert", removed: "Gelöscht", undo: "Rückgängig", failed: "Das hat nicht geklappt. Versuch es erneut.",
  left: "Noch offen im {month}", settled: "Im {month} ist alles bezahlt", noBills: "Keine Rechnungen", noBillsHint: "Füge Miete oder ein Abo hinzu und sieh, was noch offen ist.", offline: "Offline: Das sind die bereits geladenen Termine.",
};

const ALL: Record<string, CalendarCopy> = { fr, en, es, de };
export type CalendarKey = keyof CalendarCopy;

export function calendarCopy(language: string | undefined) {
  const copy = ALL[language ?? "fr"] ?? en;
  return (key: CalendarKey, values: Record<string, string | number> = {}) =>
    Object.entries(values).reduce((text, [name, value]) => text.replace(`{${name}}`, () => String(value)), copy[key]);
}
export type CalendarText = ReturnType<typeof calendarCopy>;
