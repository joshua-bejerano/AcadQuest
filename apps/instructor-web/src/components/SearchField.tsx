import { useId, useState, useRef } from "react";
import { Search } from "lucide-react";
import type { Source } from "../../../../packages/shared/search";
import { useSuggestions } from "../../../../packages/shared/useSuggestions";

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
  const s = useSuggestions(source);
  const [active, highlight] = useState(-1);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const chosen = s.items[active] ? active : -1;
  function close() {
    s.focus(false);
    highlight(-1);
    input.current?.blur();
  }
  function choose(index: number) {
    const item = s.items[index];
    if (!item) return;
    close();
    s.change("");
    select(item.value);
  }
  return (
    <div className={toolbar ? "searchWrap" : "searchWrap localSearch"}>
      <label className={toolbar ? "search" : undefined}>
        {toolbar && (
          <span className="lens">
            <Search />
          </span>
        )}
        <input
          ref={input}
          type="search"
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
            highlight(-1);
          }}
          onFocus={() => s.focus(true)}
          onBlur={() => {
            s.focus(false);
            highlight(-1);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Escape" && s.open) {
              e.preventDefault();
              e.stopPropagation();
              s.focus(false);
              highlight(-1);
              return;
            }
            if (e.key === "Enter") {
              e.preventDefault();
              if (s.open) choose(Math.max(0, chosen));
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
            highlight(i);
            document
              .getElementById(id + i)
              ?.scrollIntoView({ block: "nearest" });
          }}
        />
      </label>
      {s.open && (
        <div
          className="searchSuggestions"
          onMouseDown={(e) => e.preventDefault()}
        >
          {s.message && <p role="status">{s.message}</p>}
          <div
            id={id}
            role="listbox"
            aria-label={label + " suggestions"}
            aria-busy={s.loading}
          >
            {s.items.map((item, i) => (
              <div
                role="option"
                key={i}
                id={id + i}
                aria-selected={i === chosen}
                className="suggestion"
                onClick={() => choose(i)}
              >
                <b>{item.title}</b>
                <small>{item.detail}</small>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
