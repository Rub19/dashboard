"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Trash2 } from "@/components/icons/ph";
import { fetchWorker, WorkerError } from "@/lib/api";
import type { MailAlias } from "@/lib/hooks/useMail";
import { useToast } from "@/components/ToastProvider";
import { SPRING_LAYOUT } from "@/lib/ease";

type Forward = { id: string; alias_id: string | null; destination: string; verified_at: string | null; is_active: boolean; last_sent_at: string | null };

const MESSAGES: Record<string, string> = {
  FORWARD_INVALID_EMAIL: "Cette adresse e-mail n'est pas valide.",
  FORWARD_SELF_DOMAIN: "Une adresse @ethone.dev ne peut pas recevoir de redirection.",
  FORWARD_LIMIT: "Tu as déjà 5 redirections. Retires-en une pour en ajouter une autre.",
  FORWARD_COOLDOWN: "Un code vient d'être envoyé. Attends une minute avant d'en redemander un.",
  FORWARD_CODE_EXPIRED: "Ce code a expiré. Demandes-en un nouveau.",
  FORWARD_TOO_MANY_ATTEMPTS: "Trop de codes faux. Demande un nouveau code.",
};

function errorText(err: unknown): string {
  if (err instanceof WorkerError) {
    if (err.code === "FORWARD_WRONG_CODE") {
      const left = (err.detail as { remaining?: number } | null)?.remaining;
      return typeof left === "number" ? `Code incorrect. Il te reste ${left} essai${left > 1 ? "s" : ""}.` : "Code incorrect.";
    }
    if (err.code && MESSAGES[err.code]) return MESSAGES[err.code];
  }
  return "Action impossible pour le moment. Réessaie.";
}

export default function MailForwardsSection({ aliases }: { aliases: MailAlias[] }) {
  const { success, error: showError } = useToast();
  const [forwards, setForwards] = useState<Forward[] | null>(null);
  const [destination, setDestination] = useState("");
  const [aliasId, setAliasId] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [codeError, setCodeError] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const res = (await fetchWorker("/api/mail/forwards")) as { data?: Forward[] } | null;
      setForwards(res?.data ?? []);
    } catch {
      setForwards([]);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const add = async () => {
    if (!destination.trim() || busy) return;
    setBusy(true);
    try {
      await fetchWorker("/api/mail/forwards", { method: "POST", body: JSON.stringify({ destination: destination.trim(), aliasId: aliasId || undefined }) });
      success("Code envoyé", `Ouvre ${destination.trim()} et saisis le code reçu.`);
      setDestination("");
      await load();
    } catch (err) {
      showError("Redirection", errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const resend = async (f: Forward) => {
    try {
      await fetchWorker("/api/mail/forwards", { method: "POST", body: JSON.stringify({ destination: f.destination, aliasId: f.alias_id || undefined }) });
      success("Nouveau code envoyé", f.destination);
      setCodeError((e) => ({ ...e, [f.id]: "" }));
      await load();
    } catch (err) {
      showError("Redirection", errorText(err));
    }
  };

  const verify = async (f: Forward) => {
    const code = (codes[f.id] || "").replace(/\D/g, "");
    if (code.length !== 6) return;
    try {
      await fetchWorker("/api/mail/forwards/verify", { method: "POST", body: JSON.stringify({ id: f.id, code }) });
      success("Redirection confirmée", `Tes mails arriveront aussi sur ${f.destination}.`);
      setCodes((c) => ({ ...c, [f.id]: "" }));
      await load();
    } catch (err) {
      setCodeError((e) => ({ ...e, [f.id]: errorText(err) }));
    }
  };

  const toggle = async (f: Forward) => {
    setForwards((list) => list?.map((x) => (x.id === f.id ? { ...x, is_active: !x.is_active } : x)) ?? null);
    try {
      await fetchWorker("/api/mail/forwards", { method: "PATCH", body: JSON.stringify({ id: f.id, active: !f.is_active }) });
    } catch (err) {
      showError("Redirection", errorText(err));
      void load();
    }
  };

  const remove = async (f: Forward) => {
    try {
      await fetchWorker("/api/mail/forwards", { method: "DELETE", body: JSON.stringify({ id: f.id }) });
      setForwards((list) => list?.filter((x) => x.id !== f.id) ?? null);
    } catch (err) {
      showError("Redirection", errorText(err));
    }
  };

  const aliasLabel = (id: string | null) => (id ? aliases.find((a) => a.id === id)?.alias ?? "Adresse supprimée" : "Toutes mes adresses");
  return (
    <div className="mail-forwards">
      <div>
        <h3>Redirections</h3>
        <p>Reçois aussi tes mails sur une autre boîte (Gmail, iCloud…). On envoie un code à cette boîte pour vérifier qu&apos;elle est à toi.</p>
      </div>

      {forwards === null ? (
        <p>Chargement…</p>
      ) : (
        forwards.length > 0 && (
          <ul>
            <AnimatePresence initial={false}>
              {forwards.map((f) => (
                <motion.li
                  key={f.id}
                  layout
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={SPRING_LAYOUT}
                >
                  <div className="mail-forward">
                    <span>
                      <strong>{f.destination}</strong>
                      <small>
                        {aliasLabel(f.alias_id)}, {f.verified_at ? (f.is_active ? "active" : "en pause") : "en attente du code"}
                      </small>
                    </span>
                    {f.verified_at && (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={f.is_active}
                        aria-label={f.is_active ? "Mettre en pause" : "Réactiver"}
                        onClick={() => toggle(f)}
                        className="mail-switch"
                      >
                        <i />
                      </button>
                    )}
                    <button type="button" onClick={() => remove(f)} aria-label={`Supprimer la redirection vers ${f.destination}`} className="task-tool">
                      <Trash2 />
                    </button>
                  </div>
                  {!f.verified_at && (
                    <div className="mail-forward__code">
                      <div className="mail-account__line">
                        <input
                          value={codes[f.id] || ""}
                          onChange={(e) => {
                            setCodes((c) => ({ ...c, [f.id]: e.target.value.replace(/\D/g, "").slice(0, 6) }));
                            setCodeError((er) => ({ ...er, [f.id]: "" }));
                          }}
                          onKeyDown={(e) => e.key === "Enter" && verify(f)}
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          placeholder="Code à 6 chiffres"
                          aria-label={`Code reçu sur ${f.destination}`}
                        />
                        <button
                          type="button"
                          onClick={() => verify(f)}
                          disabled={(codes[f.id] || "").length !== 6}
                        >
                          Confirmer
                        </button>
                      </div>
                      <div className="mail-forward__foot">
                        <p role="alert">{codeError[f.id]}</p>
                        <button type="button" onClick={() => resend(f)}>
                          Renvoyer le code
                        </button>
                      </div>
                    </div>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )
      )}

      <div className="mail-forward__code">
        {aliases.length > 1 && (
          <select value={aliasId} onChange={(e) => setAliasId(e.target.value)} aria-label="Adresse ETHONE à rediriger">
            <option value="">Toutes mes adresses ETHONE</option>
            {aliases.map((a) => (
              <option key={a.id} value={a.id}>
                {a.alias}
              </option>
            ))}
          </select>
        )}
        <div className="mail-account__line">
          <input
            type="email"
            value={destination}
            onChange={(e) => setDestination(e.target.value.slice(0, 320))}
            onKeyDown={(e) => e.key === "Enter" && add()}
            placeholder="ton.adresse@gmail.com"
            aria-label="Boîte de destination"
           
          />
          <button
            type="button"
            onClick={add}
            disabled={busy || !destination.includes("@")}
          >
            Envoyer le code
          </button>
        </div>
      </div>
    </div>
  );
}
