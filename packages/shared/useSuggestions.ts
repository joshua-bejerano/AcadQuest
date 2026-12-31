import { useEffect, useMemo, useState } from "react";
import { normalize } from "./banks";
import {
  resultLimit,
  searchDelay,
  type Suggestion,
  type Source,
} from "./search";

export function useSuggestions<T>(source: Source<T>, controlledQuery?: string) {
  const [text, change] = useState("");
  const [focused, focus] = useState(false);
  const [retryVersion, retry] = useState(0);
  const query = controlledQuery !== undefined ? normalize(controlledQuery) : focused ? normalize(text) : "";
  const ready = query.length >= 2;
  // A new source means a new room snapshot, set of permissions or bank filter.
  const cache = useMemo(
    () => new Map<string, { items: Suggestion<T>[]; expires: number }>(),
    [source],
  );
  const [result, set] = useState<{
    source: Source<T>;
    query: string;
    items: Suggestion<T>[];
    error?: boolean;
  }>();
  useEffect(() => {
    if (!ready) {
      set(undefined);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
      try {
        const cached = cache.get(query);
        const items =
          cached && cached.expires > Date.now()
            ? cached.items
            : (await source(query, signal)).slice(0, resultLimit);
        if (signal.aborted) return;
        if (items !== cached?.items) {
          if (cache.size >= 20) cache.delete(cache.keys().next().value!);
          cache.set(query, { items, expires: Date.now() + 30000 });
        }
        set({ source, query, items });
      } catch {
        if (!signal.aborted) set({ source, query, items: [], error: true });
      }
    }, searchDelay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, ready, cache, source, retryVersion]);
  const current =
    result?.source === source && result.query === query ? result : undefined;
  const allCount = ready ? source.all?.(query).length : undefined;
  const items = ready ? current?.items || [] : [];
  const message = !query
    ? ""
    : !ready
      ? "Type at least 2 characters"
      : !current
        ? "Searching…"
        : current.error
          ? "Search unavailable. Try again."
          : !items.length
            ? "No matches. Try another search."
            : "";
  return {
    text,
    change,
    focus,
    open: focused,
    items,
    shortcuts: source.shortcuts || [],
    count: allCount,
    hasMore: ready && allCount !== undefined && allCount > items.length,
    message,
    loading: ready && !current,
    failed: !!current?.error,
    retry: () => retry((version) => version + 1),
  };
}
