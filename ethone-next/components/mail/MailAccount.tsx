"use client";

import { useState } from "react";
import { Copy } from "@/components/icons/ph";
import MailForwardsSection from "@/components/mail/MailForwardsSection";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ToastProvider";
import type { MailAlias } from "@/lib/hooks/useMail";
import type { MailText } from "@/lib/mail/copy";
import { cleanLocal, randomLocal } from "@/lib/mail/compose";

export type AliasApi = {
  createAlias: (input: { alias?: string; display_name?: string }) => Promise<MailAlias | null | undefined>;
  updateAlias: (id: string, patch: { display_name?: string; is_primary?: boolean }) => Promise<MailAlias | null | undefined>;
};

export const aliasProblem = (error: unknown, t: MailText) => t(error instanceof Error && error.message === "alias_unavailable" ? "taken" : "failed");

export default function MailAccount({ open, onClose, aliases, t, createAlias, updateAlias, onCopy }: AliasApi & { open: boolean; onClose: () => void; aliases: MailAlias[]; t: MailText; onCopy: (address: string) => void }) {
  const { success, error } = useToast();
  const primary = aliases.find((alias) => alias.is_primary) ?? aliases[0];
  const [name, setName] = useState<string | null>(null);
  const [local, setLocal] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(work: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await work();
      success(message);
      return true;
    } catch (problem) {
      error(aliasProblem(problem, t));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal isOpen={open} onClose={onClose} title={t("account")} description={t("accountText")} cancelLabel={t("close")} hideFooter contentClassName="mail-account">
      {primary && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (name !== null) void run(() => updateAlias(primary.id, { display_name: name.trim() }), t("saved")).then((ok) => ok && setName(null));
          }}
        >
          <label htmlFor="mail-name">{t("shownName")}</label>
          <div className="mail-account__line">
            <input id="mail-name" value={name ?? primary.display_name ?? ""} maxLength={80} onChange={(event) => setName(event.target.value)} />
            <button type="submit" disabled={busy || name === null || name.trim() === primary.display_name}>
              {t("save")}
            </button>
          </div>
        </form>
      )}
      <ul>
        {aliases.map((alias) => (
          <li key={alias.id}>
            <span>{alias.alias}</span>
            {alias.id === primary?.id ? (
              <small>{t("main")}</small>
            ) : (
              <button type="button" disabled={busy} onClick={() => run(() => updateAlias(alias.id, { is_primary: true }), t("saved"))}>
                {t("makeMain")}
              </button>
            )}
            <button type="button" className="task-tool" onClick={() => onCopy(alias.alias)} aria-label={`${t("copyAddress")} ${alias.alias}`} title={t("copyAddress")}>
              <Copy />
            </button>
          </li>
        ))}
      </ul>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (local) void run(() => createAlias({ alias: `${local}@ethone.dev`, display_name: primary?.display_name }), t("created")).then((ok) => ok && setLocal(""));
        }}
      >
        <label htmlFor="mail-new">{t("addAddress")}</label>
        <div className="mail-account__line">
          <span className="mail-address">
            <input id="mail-new" value={local} onChange={(event) => setLocal(cleanLocal(event.target.value))} autoCapitalize="none" autoComplete="off" spellCheck={false} />
            <i>@ethone.dev</i>
          </span>
          <button type="button" onClick={() => setLocal(randomLocal())}>
            {t("random")}
          </button>
          <button type="submit" disabled={busy || !local}>
            {t("create")}
          </button>
        </div>
      </form>
      <MailForwardsSection aliases={aliases} />
    </Modal>
  );
}
