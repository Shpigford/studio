import { useState, useCallback, useRef, useEffect } from "react";
import { shortcutActions } from "@/lib/shortcut-actions";
import {
  settingsFromBase64Url,
  settingsToBase64Url,
  settingsToDiff,
} from "@/lib/url-settings";

/**
 * Persist tool settings to localStorage with debounced writes.
 *
 * Returns [settings, update, reset]:
 * - update: shallow-merges a patch into current settings
 * - reset: reverts to defaults immediately
 */
export function useSettings<T extends Record<string, unknown>>(
  key: string,
  defaults: T,
): [T, (patch: Partial<T>) => void, () => void] {
  const storageKey = `studio:${key}`;
  const defaultsRef = useRef(defaults);

  const [settings, setSettings] = useState<T>(() => {
    // Priority: URL params > localStorage > defaults
    const urlParams = new URLSearchParams(window.location.search);
    const encoded = urlParams.get("s");
    if (encoded) {
      const decoded = settingsFromBase64Url(encoded);
      if (decoded) {
        const merged = { ...defaults, ...(decoded as Partial<T>) };
        // Recipe links open a draft. Leave the URL and existing settings intact
        // through StrictMode remounts and reloads until the first edit.
        if (urlParams.get("draft") === "1") return merged;
        localStorage.setItem(storageKey, JSON.stringify(merged));
        window.history.replaceState({}, "", window.location.pathname);
        return merged;
      }
    }

    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<T>;
        return { ...defaults, ...parsed };
      }
    } catch {
      // corrupted data — fall through to defaults
    }
    return defaults;
  });
  const latestRef = useRef(settings);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<T | null>(null);

  useEffect(() => {
    latestRef.current = settings;
  }, [settings]);

  const flushPendingWrite = useCallback(() => {
    if (!timerRef.current) return;
    clearTimeout(timerRef.current);
    timerRef.current = null;
    if (pendingRef.current !== null) {
      const next = pendingRef.current;
      localStorage.setItem(storageKey, JSON.stringify(next));
      latestRef.current = next;
      pendingRef.current = null;
    }
  }, [storageKey]);

  const clearPendingWrite = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pendingRef.current = null;
  }, []);

  // Debounced write to localStorage
  const writeToStorage = useCallback(
    (value: T) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      pendingRef.current = value;
      timerRef.current = setTimeout(() => {
        localStorage.setItem(storageKey, JSON.stringify(value));
        pendingRef.current = null;
      }, 200);
    },
    [storageKey],
  );

  // Flush pending write on unmount so settings aren't lost
  useEffect(() => {
    return flushPendingWrite;
  }, [flushPendingWrite]);

  // Register copyLink shortcut action
  useEffect(() => {
    shortcutActions.copyLink = () => {
      try {
        flushPendingWrite();
        const current = latestRef.current as Record<string, unknown>;
        const diff = settingsToDiff(current, defaultsRef.current);
        const hasChanges = Object.keys(diff).length > 0;
        const url = hasChanges
          ? `${window.location.origin}/${key}?s=${settingsToBase64Url(diff)}`
          : `${window.location.origin}/${key}`;
        navigator.clipboard.writeText(url);
        window.dispatchEvent(new CustomEvent("studio:link-copied"));
      } catch {
        // clipboard or encoding failure — silently ignore
      }
    };
    shortcutActions.getSettings = () => {
      flushPendingWrite();
      return latestRef.current;
    };
    return () => {
      shortcutActions.copyLink = null;
      shortcutActions.getSettings = null;
    };
  }, [flushPendingWrite, key]);

  // Listen for settings-loaded events (from loading saved designs)
  useEffect(() => {
    function onSettingsLoaded(e: Event) {
      const detail = (e as CustomEvent).detail
      if (detail?.key !== storageKey) return
      try {
        clearPendingWrite()
        clearDraftUrl()
        const raw = localStorage.getItem(storageKey)
        if (raw) {
          const next = { ...defaults, ...JSON.parse(raw) }
          latestRef.current = next
          setSettings(next)
        }
      } catch {
        // ignore
      }
    }
    window.addEventListener('studio:settings-loaded', onSettingsLoaded)
    return () => window.removeEventListener('studio:settings-loaded', onSettingsLoaded)
  }, [clearPendingWrite, defaults, storageKey])

  function clearDraftUrl() {
    if (new URLSearchParams(window.location.search).get("draft") === "1") {
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
  }

  const update = useCallback(
    (patch: Partial<T>) => {
      clearDraftUrl();
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        writeToStorage(next);
        return next;
      });
    },
    [writeToStorage],
  );

  const reset = useCallback(() => {
    clearDraftUrl();
    // Reset must win over any in-flight debounced write from a prior update.
    clearPendingWrite();
    latestRef.current = defaults;
    setSettings(defaults);
    localStorage.setItem(storageKey, JSON.stringify(defaults));
  }, [clearPendingWrite, defaults, storageKey]);

  return [settings, update, reset];
}
