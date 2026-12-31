import { RoleBadge } from "../components/RoleBadge";
import { useEffect, useState, useRef, useMemo } from "react";
import { Search, X, Clock3, SlidersHorizontal } from "lucide-react";
import type { Room } from "../../../../packages/shared";
import {
  workspaceSearch,
  type Destination,
} from "../../../../packages/shared/search";
import {
  roleOf,
  type DirectoryUser,
} from "../../../../packages/shared/community";
import { api } from "../services/api";
import { Dialog, Segments } from "./Controls";
import { Clay } from "./Discovery";
import { Avatar } from "./Avatar";
import { recordHref } from "../routes/routes";
import { destination } from "../student/learning";

export function resultLink(value: Destination, student: boolean) {
  return student
    ? destination(value.section, value.room, value.id)
    : recordHref(value);
}
const query = new URLSearchParams(
  location.pathname === "/search" ? location.search : "",
);
export const filters = {
  q: query.get("q") || "",
  scope: query.get("scope") === "users" ? "users" : "content",
  category: query.get("category") || "",
  room: query.get("room") || "",
  role: query.get("role") || "All",
};
const roles = ["All", "Students", "Instructors", "Administrators"];
export function searchURL(data: typeof filters, page = 1) {
  const p = new URLSearchParams();
  if (data.q.trim()) p.set("q", data.q.trim());
  if (data.scope === "users") p.set("scope", "users");
  if (data.role !== "All") p.set("role", data.role);
  if (data.category) p.set("category", data.category);
  if (data.room) p.set("room", data.room);
  if (page > 1) p.set("page", String(page));
  return "/search" + (p.size ? "?" + p : "");
}
function recentKey(scope: string) {
  return "aq.recent." + api.profile()?.id + "." + scope;
}
function recent(scope: string): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(recentKey(scope)) || "[]");
  } catch {
    return [];
  }
}
export function Explore({
  rooms,
  student,
  search,
  open,
  close,
}: {
  rooms: Room[];
  student: boolean;
  search: boolean;
  open: () => void;
  close: () => void;
}) {
  const [draft, set] = useState(filters),
    [part, show] = useState("query"),
    [modal, display] = useState(false),
    [people, update] = useState<DirectoryUser[]>([]),
    [error, fail] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const source = useMemo(
    () => workspaceSearch(rooms, !student),
    [rooms, student],
  );
  const users = draft.scope === "users";
  const original = useRef(draft);
  function openFilters() {
    original.current = draft;
    display(true);
  }
  function cancelFilters() {
    set(original.current);
    display(false);
  }
  const categories = source.shortcuts!.map((x) => x.label);
  const roomName = rooms.find((x) => x.id === draft.room)?.name;
  const hits =
    search && !users
      ? source.all!(draft.q)
          .filter(
            (x) =>
              (!draft.category || x.value.section === draft.category) &&
              (!draft.room || draft.room === x.value.room),
          )
          .slice(0, 5)
      : [];
  const list = search ? recent(draft.scope) : [];
  function change(values: Partial<typeof filters>) {
    set({ ...draft, ...values });
  }
  function submit(data = draft) {
    const q = data.q.trim();
    if (q)
      try {
        sessionStorage.setItem(
          recentKey(data.scope),
          JSON.stringify(
            [q, ...recent(data.scope).filter((x) => x !== q)].slice(0, 5),
          ),
        );
      } catch {}
    location.assign(searchURL(data));
  }
  useEffect(() => {
    if (search && part === "query") input.current?.focus();
    if (!search) show("query");
  }, [search, part]);
  useEffect(() => {
    if (!users || !search || part !== "query" || modal) return;
    const ctrl = new AbortController();
    update([]);
    fail("");
    const id = setTimeout(
      () =>
        api
          .call(
            "users?" + new URLSearchParams({ q: draft.q, role: draft.role }),
            undefined,
            true,
            ctrl.signal,
          )
          .then((x) => {
            if (!ctrl.signal.aborted) update(x.items.slice(0, 5));
          })
          .catch((e) => {
            if (!ctrl.signal.aborted) fail(e.message);
          }),
      220,
    );
    return () => {
      clearTimeout(id);
      ctrl.abort();
    };
  }, [search, users, draft.q, draft.role, part, modal]);
  function segment(name: string, label: string, value: string) {
    return (
      <button
        type="button"
        aria-expanded={search && part === name}
        className="segment"
        onClick={() => {
          open();
          show(name);
        }}
      >
        <b>{label}</b>
        <span>{value}</span>
      </button>
    );
  }
  const modes = (
    <Segments
      options={["Academic content", "Users"]}
      current={users ? "Users" : "Academic content"}
      set={(value) => {
        change({ scope: value === "Users" ? "users" : "content" });
        show("query");
      }}
    />
  );
  const options = (
    <div className="stack">
      {users ? (
        <>
          <h3>Role</h3>
          <Segments
            options={roles}
            current={draft.role}
            set={(role) => change({ role })}
          />
        </>
      ) : (
        <>
          {(modal || part === "category") && (
            <>
              <h3>Content type</h3>
              <div className="categoryTiles">{["All",...categories].map(category=><button type="button" key={category} aria-pressed={(draft.category||"All")===category} onClick={()=>change({category:category==="All"?"":category})}><Clay name={category}/>{category}</button>)}</div>
            </>
          )}
          {(modal || part === "room") && (
            <>
              <h3>Class</h3>
              <div className="segments">
                {[{ id: "", name: "All classes" }, ...rooms].map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    aria-pressed={r.id === draft.room}
                    onClick={() => change({ room: r.id })}
                  >
                    {r.name}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
  return (
    <div className={"explore" + (search ? " expanded" : "")}>
      <button className="miniSearch" aria-label="Open search" onClick={open}>
        <Search />
        <span>{draft.q || (users ? "Find people" : "Search Cogni")}</span>
      </button>
      {search && <div className="shade" onClick={close} />}
      <div className="searchBox">
        {search&&!users&&<div className="mobileCategories">{categories.map(category=><button type="button" key={category} aria-pressed={draft.category===category} onClick={()=>{change({category:draft.category===category?"":category});show("query")}}><Clay name={category}/>{category}</button>)}</div>}
        {search&&<div className="findHeading">{users?"Who?":"What?"}</div>}
        <div className="track">
          <div
            className="segment"
            aria-expanded={search && part === "query"}
            onClick={() => {
              open();
              show("query");
              input.current?.focus();
            }}
          >
            {search&&<Search className="findGlyph" aria-hidden/>}
            <b>{users ? "Who" : "What"}</b>
            <input
              autoComplete="off"
              role="combobox"
              aria-haspopup="dialog"
              aria-controls={search ? "suggestions" : undefined}
              aria-expanded={search && part === "query"}
              aria-label={
                users
                  ? "Find people"
                  : student
                    ? "Search classes, lessons or tasks"
                    : "Search"
              }
              maxLength={100}
              placeholder={users ? "Search by name" : "Search Cogni"}
              value={draft.q}
              ref={input}
              onFocus={() => {
                open();
                show("query");
              }}
              onChange={(e) => change({ q: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) submit();
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  document
                    .querySelector<HTMLElement>("#suggestions :is(a,button)")
                    ?.focus();
                }
              }}
            />
            {draft.q && (
              <button
                className="plain"
                aria-label="Clear search"
                onClick={() => change({ q: "" })}
              >
                <X />
              </button>
            )}
          </div>
          {users ? (
            segment("role", "Role", draft.role)
          ) : (
            <>
              {segment("category", "Type", draft.category || "All content")}
              {segment("room", "Class", roomName || "All classes")}
            </>
          )}
          <button
            className="primary goSearch"
            aria-label="Search"
            onClick={() => submit()}
          >
            <Search />
            <span>Search</span>
          </button>
          {search && (
            <button
              className="round cancelSearch"
              aria-label="Close search"
              onClick={close}
            >
              <X />
            </button>
          )}
        </div>
        {search && (
          <div
            className={"suggestPanel " + part}
            id="suggestions"
            role="dialog"
            aria-label="Search suggestions"
            onKeyDown={(e) => {
              if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
              e.preventDefault();
              const items = Array.from(
                e.currentTarget.querySelectorAll<HTMLElement>("button,a"),
              );
              const next =
                items.indexOf(e.target as HTMLElement) +
                (e.key === "ArrowDown" ? 1 : -1);
              (items[next] || input.current)?.focus();
            }}
          >
            {part === "query" ? (
              <>
                {modes}
                {!draft.q && list.length > 0 && (
                  <>
                    <small>Recent searches</small>
                    {list.map((q) => (
                      <button key={q} onClick={() => submit({ ...draft, q })}>
                        <Clock3 />
                        {q}
                      </button>
                    ))}
                  </>
                )}
                {users ? (
                  <>
                    {error && <p role="alert">{error}</p>}
                    {people.map((p) => (
                      <a href={"/users/" + p.id} key={p.id}>
                        <Avatar {...p} />
                        <span>
                          {p.name}
                          <RoleBadge role={roleOf(p)}/>
                        </span>
                      </a>
                    ))}
                  </>
                ) : draft.q ? (
                  <>
                    {hits.map((x) => (
                      <a
                        key={resultLink(x.value, student)}
                        href={resultLink(x.value, student)}
                      >
                        <Clay name={x.value.section} />
                        <span>
                          {x.title}
                          <small>{x.detail}</small>
                        </span>
                      </a>
                    ))}
                    {!hits.length && <p>No matching content</p>}
                  </>
                ) : (
                  categories.map((category) => (
                    <button
                      className="searchShortcut"
                      key={category}
                      onClick={() => submit({ ...draft, category })}
                    >
                      <Clay name={category} />
                      {category}
                    </button>
                  ))
                )}
              </>
            ) : (
              options
            )}
            <div className="spread searchEnd">
              <button className="chip" onClick={openFilters}>
                <SlidersHorizontal />
                Filters
              </button>
            </div>
          </div>
        )}
        {search&&<div className="mobileSubmit"><button className="link" onClick={()=>{change({role:"All",q:"",room:"",category:""});show("query")}}>Clear all</button><button className="solid" onClick={()=>submit()}><Search/>Search</button></div>}
      </div>
      {modal && (
        <Dialog title="Filters" close={cancelFilters}>
          {options}
          <div className="formActions">
            <button
              className="link"
              onClick={() =>
                set({
                  ...filters,
                  category: "",
                  role: "All",
                  room: "",
                  scope: draft.scope,
                  q: draft.q,
                })
              }
            >
              Clear all
            </button>
            <button className="solid" onClick={() => submit()}>
              Apply filters
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
