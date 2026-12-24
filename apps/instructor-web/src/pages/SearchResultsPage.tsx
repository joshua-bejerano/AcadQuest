import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Gift,
  GraduationCap,
  Layers3,
  Search,
  Users,
  type LucideIcon,
} from "lucide-react";
import {
  searchCategory,
  searchTone,
  type SearchPage,
  type Suggestion,
} from "../../../../packages/shared/search";

const pageSize = 10;
function resultIcon(category: string): LucideIcon {
  const key = category.toLowerCase();
  if (key.includes("class")) return BookOpen;
  if (key.includes("lesson")) return BookOpen;
  if (key.includes("student")) return Users;
  if (key.includes("grade")) return GraduationCap;
  if (key.includes("reward") || key.includes("redemption")) return Gift;
  if (key.includes("attendance")) return CalendarDays;
  if (
    key.includes("activity") ||
    key.includes("assessment") ||
    key.includes("quiz") ||
    key.includes("exam")
  )
    return ClipboardList;
  return Layers3;
}
function highlight(value: string, query: string) {
  const index = value.toLowerCase().indexOf(query.trim().toLowerCase());
  if (index < 0 || !query.trim()) return value;
  const end = index + query.trim().length;
  return (
    <>
      {value.slice(0, index)}
      <mark className="searchMatch">{value.slice(index, end)}</mark>
      {value.slice(end)}
    </>
  );
}
function currentUrl() {
  const url = new URL(location.href);
  return {
    query: url.searchParams.get("q") || "",
    page: Math.max(1, Number(url.searchParams.get("page")) || 1),
  };
}
function setUrl(query: string, page: number) {
  const url = new URL(location.href);
  if (query) url.searchParams.set("q", query);
  else url.searchParams.delete("q");
  if (page > 1) url.searchParams.set("page", String(page));
  else url.searchParams.delete("page");
  history.pushState(null, "", url);
}

export function SearchResultsPage<T>({
  fetchPage,
  select,
}: {
  fetchPage: (
    query: string,
    page: number,
    signal: AbortSignal,
  ) => Promise<SearchPage<T>>;
  select: (value: T) => void;
}) {
  const initial = currentUrl();
  const [query, setQuery] = useState(initial.query);
  const [page, setPage] = useState(initial.page);
  const [draft, setDraft] = useState(initial.query);
  const [results, setResults] = useState<Suggestion<T>[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [retryVersion, retry] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const resultGroups = useMemo(() => {
    const groups = new Map<string, Suggestion<T>[]>();
    for (const result of results) {
      const category = searchCategory(result.detail);
      groups.set(category, [...(groups.get(category) || []), result]);
    }
    return [...groups.entries()];
  }, [results]);
  useEffect(() => {
    const sync = () => {
      const next = currentUrl();
      setQuery(next.query);
      setDraft(next.query);
      setPage(next.page);
    };
    addEventListener("popstate", sync);
    return () => removeEventListener("popstate", sync);
  }, []);
  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      setCount(0);
      setLoading(false);
      setError(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    void fetchPage(query, page, controller.signal)
      .then((response) => {
        setResults(response.results);
        setCount(response.count);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [query, page, fetchPage, retryVersion]);
  const pageCount = Math.max(1, Math.ceil(count / pageSize));
  const safePage = Math.min(page, pageCount);
  function submit(event: FormEvent) {
    event.preventDefault();
    const next = draft;
    setUrl(next, 1);
    setQuery(next);
    setPage(1);
  }
  function go(next: number) {
    const value = Math.max(1, Math.min(pageCount, next));
    setUrl(query, value);
    setPage(value);
  }
  function clear() {
    setUrl("", 1);
    setQuery("");
    setDraft("");
    setPage(1);
    input.current?.focus();
  }
  const pageNumbers = Array.from(
    new Set([1, safePage - 1, safePage, safePage + 1, pageCount]),
  )
    .filter((n) => n >= 1 && n <= pageCount)
    .sort((a, b) => a - b);

  return (
    <section className="searchResultsPage">
      <button className="searchBack" onClick={() => history.back()}>
        <ChevronLeft size={16} /> Back
      </button>
      <div className="searchResultsHeading">
        <div>
          <p className="eyebrow">Workspace search</p>
          <h1>Search results</h1>
          {query && (
            <p className="searchTerm">
              Results for <strong>“{query}”</strong>
            </p>
          )}
        </div>
        {query && !error && (
          <span className="searchCount">
            {count} {count === 1 ? "result" : "results"}
          </span>
        )}
      </div>
      <form className="searchResultsForm" onSubmit={submit} role="search">
        <Search size={19} aria-hidden="true" />
        <input
          ref={input}
          type="text"
          inputMode="search"
          aria-label="Search your workspace"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Search classes, lessons, or activities"
          minLength={2}
          maxLength={100}
        />
        {!!draft && (
          <button
            className="searchClearButton"
            type="button"
            aria-label="Clear search"
            onClick={clear}
          >
            Clear
          </button>
        )}
        <button
          className="primary"
          type="submit"
          disabled={draft.trim().length < 2}
        >
          Search
        </button>
      </form>
      {error ? (
        <button className="searchResultsState" role="alert" onClick={() => retry((value) => value + 1)}>
          Search is unavailable. Try again.
        </button>
      ) : loading ? (
        <div className="searchResultsState isLoading" role="status">
          <i aria-hidden="true" /> Searching your workspace…
        </div>
      ) : query.trim().length < 2 ? (
        <div className="searchResultsState">
          Enter at least 2 characters to search your available workspace.
        </div>
      ) : !count ? (
        <div className="searchResultsState">
          <h2>No matches</h2>
          <p>Try a different search term.</p>
        </div>
      ) : (
        <>
          <div className="searchResultsList">
            {resultGroups.map(([category, group]) => {
              const Icon = resultIcon(category);
              return (
                <section
                  className="searchResultGroup"
                  data-tone={searchTone(category)}
                  key={category}
                >
                  <h2 className="searchResultGroupTitle">
                    <Icon size={17} aria-hidden="true" />
                    {category}<span>{group.length}</span>
                  </h2>
                  <div className="searchResultGroupItems">
                    {group.map(({ title, detail, value }, index) => {
                      const context = detail.includes(" · ")
                        ? detail.slice(detail.indexOf(" · ") + 3)
                        : "";
                      return (
                        <button
                          className="searchResultCard"
                          key={index}
                          onClick={() => select(value)}
                        >
                          <span className="searchResultGlyph" aria-hidden="true">
                            <Icon size={19} />
                          </span>
                          <strong>{highlight(title, query)}</strong>
                          {context && <small>{context}</small>}
                          <ChevronRight size={18} aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
          {pageCount > 1 && (
            <nav className="searchPagination" aria-label="Search result pages">
              <button
                aria-label="Previous page"
                disabled={safePage <= 1}
                onClick={() => go(safePage - 1)}
              >
                <ChevronLeft size={18} />
              </button>
              {pageNumbers.map((number, index) => (
                <span className="pageNumberSlot" key={number}>
                  {index > 0 && number > pageNumbers[index - 1] + 1 && (
                    <span aria-hidden="true">…</span>
                  )}
                  <button
                    aria-current={number === safePage ? "page" : undefined}
                    onClick={() => go(number)}
                  >
                    {number}
                  </button>
                </span>
              ))}
              <button
                aria-label="Next page"
                disabled={safePage >= pageCount}
                onClick={() => go(safePage + 1)}
              >
                <ChevronRight size={18} />
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
