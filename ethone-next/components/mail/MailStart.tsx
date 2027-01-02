"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { aliasProblem, type AliasApi } from "@/components/mail/MailAccount";
import type { MailAlias } from "@/lib/hooks/useMail";
import type { MailText } from "@/lib/mail/copy";
import { cleanLocal, randomLocal } from "@/lib/mail/compose";

export default function MailStart({ aliases, t, reduced, createAlias, updateAlias, onDone }: AliasApi & { aliases: MailAlias[]; t: MailText; reduced: boolean; onDone: () => void }) {
  const existing = aliases.find((alias) => alias.is_primary) ?? aliases[0];
  const [local, setLocal] = useState("");
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    setProblem("");
    try {
      const created = await createAlias({ alias: `${local}@ethone.dev`, display_name: name.trim() || undefined });
      if (!created?.id) throw new Error("alias_unavailable");
      await updateAlias(created.id, { display_name: name.trim() || undefined, is_primary: true }).catch(() => null);
      onDone();
    } catch (error) {
      setProblem(aliasProblem(error, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mail-start">
      <motion.form
        initial={{ opacity: 0, y: reduced ? 0 : 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        onSubmit={(event) => {
          event.preventDefault();
          if (existing) onDone();
          else if (local) void create();
        }}
      >
        <h1>{t(existing ? "readyTitle" : "startTitle")}</h1>
        <p>{t(existing ? "readyText" : "startText")}</p>
        {existing ? (
          <output>{existing.alias}</output>
        ) : (
          <>
            <span className="mail-address">
              <input value={local} onChange={(event) => setLocal(cleanLocal(event.target.value))} aria-label={t("startTitle")} aria-invalid={Boolean(problem)} autoCapitalize="none" autoComplete="off" spellCheck={false} />
              <i>@ethone.dev</i>
            </span>
            <button type="button" className="mail-start__random" onClick={() => setLocal(randomLocal())}>
              {t("random")}
            </button>
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder={t("shownName")} aria-label={t("shownName")} maxLength={80} autoComplete="name" />
            <p role="alert">{problem}</p>
          </>
        )}
        <button type="submit" className="mail-write" disabled={busy || (!existing && !local)}>
          {t(existing ? "open" : "create")}
        </button>
      </motion.form>
    </div>
  );
}
