"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import AuthCardShell from "@/components/auth/AuthCardShell";
import AuthInputField from "@/components/auth/AuthInputField";
import AuthScreen from "@/components/auth/AuthScreen";
import { useSettings } from "@/components/SettingsProvider";
import { fetchWorker, WorkerError } from "@/lib/api";
import { publicCopy, publicProblem, type PublicKey } from "@/lib/public-copy";

export type PublicText = ReturnType<typeof publicCopy>;

export default function PublicLink<T>({ kind, title, children }: { kind: "shares" | "drops"; title: (data: T) => string | undefined; children: (data: T, query: string, t: PublicText, refresh: () => void) => ReactNode }) {
  const params = useSearchParams();
  const { settings } = useSettings();
  const t = publicCopy(settings.language);
  const slug = params.get("slug") || "";
  const [query, setQuery] = useState(() => new URLSearchParams({ slug, ...(params.get("password") ? { password: params.get("password") as string } : {}) }).toString());
  const [data, setData] = useState<T | null>(null);
  const [locked, setLocked] = useState(false);
  const [problem, setProblem] = useState<PublicKey | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(Boolean(slug));

  const load = useCallback(
    (next: string) => {
      setBusy(true);
      fetchWorker(`/api/cloud/${kind}/resolve?${next}`)
        .then((result) => {
          const value = kind === "drops" ? result?.data?.drop : result?.data;
          if (!value) return setProblem("notFound");
          setQuery(next);
          setData(value);
          setLocked(false);
          setProblem(null);
        })
        .catch((failure) => {
          const code = failure instanceof WorkerError ? failure.code : undefined;
          const needsPassword = Boolean(code?.endsWith("_PASSWORD_REQUIRED"));
          setLocked((was) => was || needsPassword);
          setProblem(needsPassword && !new URLSearchParams(next).get("password") ? null : publicProblem(code, failure instanceof WorkerError ? failure.status : undefined));
        })
        .finally(() => setBusy(false));
    },
    [kind]
  );

  useEffect(() => {
    if (slug) load(query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, load]);

  const fallback = t(kind === "shares" ? "shareTitle" : "dropTitle");
  const heading = data ? title(data) || fallback : locked ? t("lockedTitle") : fallback;
  const note = !slug ? t(kind === "shares" ? "shareMissing" : "dropMissing") : locked ? t("lockedText") : undefined;

  return (
    <AuthScreen step={data ? 1 : 0}>
      <AuthCardShell title={heading} subtitle={note} shakeKey={locked ? problem : null}>
        {problem && (
          <p role="alert" className="auth-error">
            {t(problem)}
          </p>
        )}
        {busy && !data && !locked && <span className="public-wait" role="status" aria-label={fallback} />}
        {locked && (
          <form
            className="auth-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (draft) load(new URLSearchParams({ slug, password: draft }).toString());
            }}
          >
            <AuthInputField id="public-password" label={t("password")} type="password" autoComplete="off" value={draft} onChange={(event) => setDraft(event.target.value)} />
            <button type="submit" className="auth-submit" disabled={busy || !draft}>
              {t("unlock")}
            </button>
          </form>
        )}
        {data && children(data, query, t, () => load(query))}
        {(!slug || (problem && !data && !locked)) && (
          <Link href="/" className="auth-submit">
            {t("home")}
          </Link>
        )}
      </AuthCardShell>
    </AuthScreen>
  );
}

export function CopyLink({ t }: { t: PublicText }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="auth-link auth-alt"
      onClick={() => {
        const url = new URL(window.location.href);
        url.searchParams.delete("password");
        navigator.clipboard
          .writeText(url.toString())
          .then(() => setCopied(true))
          .catch(() => undefined);
      }}
    >
      {t(copied ? "copied" : "copy")}
    </button>
  );
}
