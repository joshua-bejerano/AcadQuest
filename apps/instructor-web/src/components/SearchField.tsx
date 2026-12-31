import { Loader } from "./Loader";
import { useId, useMemo, useState, useRef } from "react";
import {
  Search,
  BookOpen,
  ClipboardList,
  GraduationCap,
  Users,
  Gift,
  CalendarDays,
  Layers3,
  type LucideIcon,
} from "lucide-react";
import {
  searchCategory,
  searchTone,
  type Source,
} from "../../../../packages/shared/search";
import { useSuggestions } from "../../../../packages/shared/useSuggestions";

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

export function SearchField<T>({
  source,
  select,
  label,
  placeholder = label,
  toolbar = false,
}: {
  source: Source<T>;
  select: (item: T) => void;
  label: string;
  placeholder?: string;
  toolbar?: boolean;
}) {
  const categoryIcon = (
    detail: string,
  ): { label: string; Icon: LucideIcon } => {
    const label = detail.split(" · ", 1)[0] || "Result";
    const key = label.toLowerCase();
    const Icon =
      key.includes("class") || key.includes("classroom")
        ? BookOpen
        : key.includes("lesson")
          ? BookOpen
          : key.includes("student")
            ? Users
            : key.includes("grade")
              ? GraduationCap
              : key.includes("reward") || key.includes("redemption")
                ? Gift
                : key.includes("attendance")
                  ? CalendarDays
                  : key.includes("activity") ||
                      key.includes("assessment") ||
                      key.includes("quiz") ||
                      key.includes("exam")
                    ? ClipboardList
                    : Layers3;
    return { label, Icon };
  };
  const s = useSuggestions(source);
  const shortcuts = toolbar ? s.shortcuts : [];
  const [active, setHighlight] = useState(-1);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const shortcutList = useRef<HTMLDivElement>(null);
  const chosen = s.items[active] ? active : -1;
  const resultGroups = useMemo(() => {
    const groups = new Map<string, { index: number; item: (typeof s.items)[number] }[]>();
    s.items.forEach((item, index) => {
      const category = toolbar ? searchCategory(item.detail) : "Results";
      const group = groups.get(category) || [];
      group.push({ index, item });
      groups.set(category, group);
    });
    return [...groups.entries()];
  }, [s.items, toolbar]);
  function close() {
    s.focus(false);
    setHighlight(-1);
    input.current?.blur();
  }
  function choose(index: number) {
    const item = s.items[index];
    if (!item) return;
    close();
    s.change("");
    select(item.value);
  }
  function runShortcut(query: string) {
    s.change(query);
    s.focus(true);
    setHighlight(-1);
    input.current?.focus();
  }
  return (
    <div
      ref={root}
      className={toolbar ? "searchWrap" : "searchWrap localSearch"}
      onBlur={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          root.current?.contains(event.relatedTarget)
        )
          return;
        s.focus(false);
        setHighlight(-1);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !s.open) return;
        event.preventDefault();
        event.stopPropagation();
        s.focus(false);
        setHighlight(-1);
        input.current?.blur();
      }}
    >
      <div className={toolbar ? "searchField search" : "searchField"}>
        {toolbar ? (
          <span className="lens">
            <Search />
          </span>
        ) : <Search size={20} aria-hidden="true" />}
        <input
          ref={input}
          type="text"
          inputMode="search"
          role="combobox"
          aria-autocomplete="list"
          autoComplete="off"
          aria-label={label}
          aria-expanded={s.open}
          aria-controls={s.open ? id : undefined}
          aria-activedescendant={
            s.open && chosen >= 0 ? id + chosen : undefined
          }
          placeholder={placeholder}
          value={s.text}
          maxLength={100}
          onChange={(e) => {
            s.change(e.target.value);
            s.focus(true);
            setHighlight(-1);
          }}
          onFocus={() => s.focus(true)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter") {
              e.preventDefault();
              if (s.open && s.items.length)
                choose(chosen >= 0 ? chosen : 0);
              else if (s.open && !s.text && shortcuts.length)
                runShortcut(shortcuts[0].query);
              return;
            }
            if (e.key === "ArrowDown" && !s.text && shortcuts.length) {
              e.preventDefault();
              shortcutList.current?.querySelector("button")?.focus();
              return;
            }
            if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
            e.preventDefault();
            s.focus(true);
            const n = s.items.length;
            if (!n) return;
            const i =
              e.key === "ArrowDown"
                ? (chosen + 1) % n
                : chosen <= 0
                  ? n - 1
                  : chosen - 1;
            setHighlight(i);
            document
              .getElementById(id + i)
              ?.scrollIntoView({ block: "nearest" });
          }}
        />
        {!!s.text && (
          <button
            type="button"
            className="searchClearButton"
            aria-label="Clear search"
            onClick={() => {
              s.change("");
              s.focus(true);
              setHighlight(-1);
              input.current?.focus();
            }}
          >
            Clear
          </button>
        )}
      </div>
      {s.open && (
        <div
          className="searchSuggestions"
          onMouseDown={(e) => e.preventDefault()}
        >
          {s.message &&
            (s.failed ? (
              <button
                className="searchMessage"
                aria-live="polite"
                onClick={s.retry}
              >
                {s.message} <span>Retry</span>
              </button>
            ) : (
              <p
                className={
                  s.loading ? "searchMessage isLoading" : "searchMessage"
                }
                role="status"
              >
                {s.loading && <Loader />}
                {s.message}
              </p>
            ))}
          {!s.text && shortcuts.length > 0 && (
            <>
              <p className="searchSectionLabel">Explore your workspace</p>
              <div className="searchShortcutList" ref={shortcutList}>
                {shortcuts.map((shortcut) => {
                  const { Icon } = categoryIcon(shortcut.label);
                  return (
                    <button
                      type="button"
                      className="searchShortcut"
                      data-tone={searchTone(shortcut.label)}
                      key={shortcut.label}
                      onClick={() => runShortcut(shortcut.query)}
                    >
                      <Icon size={16} aria-hidden="true" />
                      {shortcut.label}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <div
            id={id}
            role="listbox"
            aria-label={label + " suggestions"}
            aria-busy={s.loading}
          >
            {resultGroups.map(([category, entries]) => (
              <div
                className="searchResultGroup"
                role="group"
                aria-label={category}
                data-tone={searchTone(category)}
                key={category}
              >
                <p className="searchResultGroupTitle">
                  {category}
                </p>
                {entries.map(({ item, index }) => {
                  const { Icon } = categoryIcon(category);
                  const context = !toolbar ? item.detail : item.detail.includes(" · ")
                    ? item.detail.slice(item.detail.indexOf(" · ") + 3)
                    : "";
                  return (
                    <button
                      type="button"
                      role="option"
                      key={index}
                      id={id + index}
                      aria-selected={index === chosen}
                      className="suggestion"
                      onClick={() => choose(index)}
                    >
                      <span className="suggestionIcon" aria-hidden="true">
                        <Icon size={18} />
                      </span>
                      <span className="suggestionCopy">
                        <b>{highlight(item.title, s.text)}</b>
                        {context && <small>{highlight(context, s.text)}</small>}
                      </span>
                      <span className="searchResultArrow" aria-hidden="true">›</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          {!s.text && !s.items.length && (
            <p className="searchEmptyHint">
              Type at least 2 characters to search.
            </p>
          )}
          {s.text && s.count !== undefined && s.count > 0 && (
            <p className="searchResultCount">
              {s.count} {s.count === 1 ? "result" : "results"}
            </p>
          )}
          {toolbar && source.scope === "workspace" && s.hasMore && (
            <a
              className="searchShowAll"
              href={"/search?q=" + encodeURIComponent(s.text)}
            >
              Show all {s.count ?? s.items.length} results{" "}
              <span aria-hidden="true">→</span>
            </a>
          )}
        </div>
      )}
    </div>
  );
}
