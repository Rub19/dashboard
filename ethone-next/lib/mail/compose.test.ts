import { draftFor, fullText, groupThreads, htmlToText, mergeThread, messageText, periodOf, readAddress, textToHtml, withPrefix } from "./compose";
import { mailCopy } from "./copy";
import type { MailMessage } from "@/lib/hooks/useMail";

const mail = (over: Partial<MailMessage> = {}): MailMessage => ({
  id: "1", thread_id: "t", user_id: "u", folder: "inbox", direction: "inbound", from_address: "karim@exemple.fr", from_name: "Karim",
  to_addresses: ["moi@ethone.dev", "lea@exemple.fr"], cc_addresses: ["paul@exemple.fr", "moi@ethone.dev"], subject: "Devis",
  body_text: "Salut", is_read: false, is_starred: false, is_important: false, labels: [], attachments: [], received_at: "2026-10-09T18:00:00Z", ...over,
});
const t = mailCopy("fr");
const draft = (mode: Parameters<typeof draftFor>[0], over: Partial<MailMessage> = {}) => draftFor(mode, [mail(over)], ["moi@ethone.dev"], t, () => "9 oct.");

describe("réponses", () => {
  it("répond à l'expéditeur, ou à son adresse de réponse", () => {
    expect(draft("reply").to).toEqual(["karim@exemple.fr"]);
    expect(draft("reply", { reply_to: "bureau@exemple.fr" }).to).toEqual(["bureau@exemple.fr"]);
  });
  it("répond au destinataire quand le dernier message vient de moi", () => {
    expect(draft("reply", { direction: "outbound", from_address: "moi@ethone.dev", to_addresses: ["karim@exemple.fr"] }).to).toEqual(["karim@exemple.fr"]);
  });
  it("répond à tous sans se mettre soi-même", () => {
    const all = draft("replyAll");
    expect(all.to).toEqual(["karim@exemple.fr", "lea@exemple.fr"]);
    expect(all.cc).toEqual(["paul@exemple.fr"]);
  });
  it("garde le fil de la conversation quelle que soit la casse des en-têtes", () => {
    const reply = draft("reply", { headers: { "message-id": "<a@b>", References: "<z@b>" } });
    expect(reply.inReplyTo).toBe("<a@b>");
    expect(reply.references).toEqual(["<z@b>", "<a@b>"]);
  });
  it("cite le message et ne double pas les préfixes", () => {
    expect(fullText({ ...draft("reply"), body: "Ok" })).toBe("Ok\n\nLe 9 oct., Karim a écrit :\n> Salut");
    expect(withPrefix("Re", "RE: Devis")).toBe("RE: Devis");
    expect(withPrefix("Fwd", "Devis")).toBe("Fwd: Devis");
  });
});

describe("texte", () => {
  it("n'envoie jamais le texte tapé comme du HTML", () => {
    expect(textToHtml('<img src=x onerror="a">\nligne')).toBe("&lt;img src=x onerror=&quot;a&quot;&gt;<br>ligne");
    expect(htmlToText(textToHtml("a < b\nc"))).toBe("a < b\nc");
  });
  it("lit le HTML avant le texte brut", () => {
    expect(messageText(mail({ body_html: "<style>p{}</style><p>Un</p><p>Deux</p>" }))).toBe("Un\nDeux");
  });
  it("reconnaît les adresses", () => {
    expect(readAddress("Karim <Karim@Exemple.fr>,")).toBe("karim@exemple.fr");
    expect(readAddress("karim")).toBeNull();
  });
});

describe("liste", () => {
  it("regroupe par conversation, du plus ancien au plus récent", () => {
    const threads = groupThreads([mail({ id: "2", received_at: "2026-10-10T08:00:00Z" }), mail(), mail({ id: "3", thread_id: "autre" })]);
    expect(threads.map((thread) => thread.map((message) => message.id))).toEqual([["1", "2"], ["3"]]);
  });
  it("garde un message que le serveur ne renvoie pas", () => {
    expect(mergeThread([mail()], [mail({ id: "0", received_at: "2026-10-01T08:00:00Z" })]).map((message) => message.id)).toEqual(["0", "1"]);
  });
  it("range par période", () => {
    const now = new Date(2027, 0, 2, 10);
    expect(periodOf(new Date(2027, 0, 2, 1).toISOString(), now)).toBe("today");
    expect(periodOf(new Date(2027, 0, 1, 23).toISOString(), now)).toBe("yesterday");
    expect(periodOf(new Date(2026, 11, 28).toISOString(), now)).toBe("week");
    expect(periodOf(new Date(2026, 11, 1).toISOString(), now)).toBe("older");
  });
});
