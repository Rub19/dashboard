"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSettings } from "@/components/SettingsProvider";
import { createAutomationWatcher, currentActionId, sanitizeAutomationTrigger, type AutomationRule } from "@/lib/brain/automation";
import {
  BRAIN_PREFERENCES_EVENT,
  DEFAULT_BRAIN_PREFERENCES,
  loadBrainPreferences,
  loadBrainPreferencesAsync,
  patchBrainPreferences,
  saveBrainPreferencesAsync,
  type BrainPreferences,
} from "@/lib/brain/preferences";

export function useBrainPreferences() {
  const [preferences, setPreferences] = useState<BrainPreferences>(DEFAULT_BRAIN_PREFERENCES);
  const current = useRef(preferences);

  const show = useCallback((next: BrainPreferences) => {
    current.current = next;
    setPreferences(next);
  }, []);

  useEffect(() => {
    let alive = true;
    let changed = false;
    const sync = () => {
      changed = true;
      show(loadBrainPreferences());
    };
    show(loadBrainPreferences());
    window.addEventListener(BRAIN_PREFERENCES_EVENT, sync);
    loadBrainPreferencesAsync().then((remote) => {
      if (alive && !changed) show(remote);
    });
    return () => {
      alive = false;
      window.removeEventListener(BRAIN_PREFERENCES_EVENT, sync);
    };
  }, [show]);

  const change = useCallback((next: BrainPreferences) => {
    show(next);
    void saveBrainPreferencesAsync(next);
  }, [show]);

  const patch = useCallback((path: string, value: unknown) => change(patchBrainPreferences(current.current, path, value)), [change]);

  const addAutomationRule = useCallback((trigger: { type: string; value: string }, actionId: string) => {
    const rule: AutomationRule = { id: crypto.randomUUID(), enabled: true, trigger: sanitizeAutomationTrigger(trigger), actionId, createdAt: Date.now() };
    change({ ...current.current, automations: [...current.current.automations, rule] });
  }, [change]);

  const toggleAutomationRule = useCallback((id: string) => {
    change({ ...current.current, automations: current.current.automations.map((rule) => (rule.id === id ? { ...rule, enabled: !rule.enabled } : rule)) });
  }, [change]);

  const removeAutomationRule = useCallback((id: string) => {
    change({ ...current.current, automations: current.current.automations.filter((rule) => rule.id !== id) });
  }, [change]);

  return { preferences, patch, automations: preferences.automations, addAutomationRule, toggleAutomationRule, removeAutomationRule };
}

export function useAutomationRunner() {
  const { automations } = useBrainPreferences();
  const { update } = useSettings();
  const rules = useRef(automations);
  const save = useRef(update);
  const watcher = useRef<ReturnType<typeof createAutomationWatcher> | null>(null);

  useEffect(() => {
    rules.current = automations;
    save.current = update;
  });

  return useCallback((state: { route: string; space: string; localTime: string }) => {
    if (!watcher.current) {
      watcher.current = createAutomationWatcher(() => rules.current, (rule) => {
        const action = currentActionId(rule.actionId);
        if (action.startsWith("v8.density.")) save.current({ densityMode: action.slice(11) as never });
        if (action.startsWith("v8.look.")) save.current({ appearance: action.slice(8) as never });
        if (action.startsWith("v8.space.")) window.dispatchEvent(new CustomEvent("ethone:workspace", { detail: action.slice(9) }));
      });
      watcher.current.prime(state);
      return;
    }
    watcher.current.check(state);
  }, []);
}
