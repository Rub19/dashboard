"use client";

import { supabase } from "@/lib/supabase";

const TABLE = "ethone_user_state";

// getUserState(key) is called once per key by many components on mount, but it
// always fetches the SAME single row (payload is one JSON blob keyed by many
// keys). Share one fetch of that row across all concurrent/near-concurrent
// callers instead of N identical SELECTs.
type Payload = Record<string, unknown>;
let _rowInFlight: { userId: string; run: Promise<Payload> } | null = null;
let _rowCache: { at: number; userId: string; payload: Payload } | null = null;
const ROW_TTL = 3000;

async function loadPayload(userId: string): Promise<Payload> {
  if (_rowCache && _rowCache.userId === userId && Date.now() - _rowCache.at < ROW_TTL) {
    return _rowCache.payload;
  }
  if (_rowInFlight?.userId === userId) return _rowInFlight.run;
  const run: Promise<Payload> = (async () => {
    try {
      const { data: row, error } = await supabase
        .from(TABLE)
        .select("payload")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      const payload = (row?.payload || {}) as Payload;
      _rowCache = { at: Date.now(), userId, payload };
      return payload;
    } finally {
      if (_rowInFlight?.userId === userId) _rowInFlight = null;
    }
  })();
  _rowInFlight = { userId, run };
  return run;
}

/** Drop the shared row cache (call after setUserState or on sign-out). */
export function invalidateUserStateCache() {
  _rowCache = null;
}

export async function getUserState<T>(key: string, fallback: T): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const userId = data?.session?.user?.id;
  if (!userId) return fallback;
  const payload = await loadPayload(userId);
  return (payload[key] as T | undefined) ?? fallback;
}

/** JSON à clés triées : deux objets égaux donnent le même texte, quel que soit l'ordre des clés. */
export function stableJson(value: unknown): string {
  const sort = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(sort)
      : v && typeof v === "object"
        ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, sort((v as Record<string, unknown>)[k])]))
        : v;
  return JSON.stringify(sort(value)) ?? "undefined";
}

// Écritures enchaînées : chaque écriture repart de l'état laissé par la précédente. En parallèle, deux clés modifiées
// ensemble partaient de la même copie et la seconde effaçait la première (perte silencieuse de préférences).
let _writeChain: Promise<unknown> = Promise.resolve();

export function setUserState<T>(key: string, value: T): Promise<void> {
  const run = _writeChain.then(() => writeUserState(key, value));
  _writeChain = run.catch(() => {});
  return run;
}

async function writeUserState<T>(key: string, value: T): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const userId = data?.session?.user?.id;
  if (!userId) return;

  const existing = await loadPayload(userId);
  // Valeur déjà enregistrée à l'identique : rien à envoyer (garde commune à tous les appelants ; plusieurs
  // réécrivaient la même valeur au chargement).
  if (key in existing && stableJson(existing[key]) === stableJson(value)) return;
  const payload = { ...existing, [key]: value };

  const { error } = await supabase
    .from(TABLE)
    .upsert(
      { user_id: userId, payload, updated_at: new Date().toISOString() },
      { onConflict: "user_id" }
    );
  if (error) throw error;
  // Keep the shared cache coherent so a following getUserState sees the write.
  _rowCache = { at: Date.now(), userId, payload };
}
