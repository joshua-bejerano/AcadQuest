import { Skeleton } from "../layouts/Loading";
import { localSearch } from "../../../../packages/shared/search";
import { SearchField } from "./SearchField";
import React, { useState } from "react";
import { ChevronLeft, ChevronRight, ArrowUpDown } from "lucide-react";
export function TableFrame({
  children,
  className = "",
  label = "Records",
}: {
  children: React.ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    <div
      className={"table " + className}
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      <table>{children}</table>
    </div>
  );
}
export function Pagination({
  page,
  pages,
  move,
  label = "records",
}: {
  page: number;
  pages: number;
  move: (index: number) => void;
  label?: string;
}) {
  if (pages <= 1) return null;
  return (
    <nav className="inline" aria-label={label + " pages"}>
      <button
        disabled={page === 0}
        aria-label={"Previous " + label}
        onClick={() => move(page - 1)}
      >
        <ChevronLeft />
      </button>
      <span aria-live="polite">
        Page {page + 1} of {pages}
      </span>
      <button
        disabled={page + 1 >= pages}
        aria-label={"Next " + label}
        onClick={() => move(page + 1)}
      >
        <ChevronRight />
      </button>
    </nav>
  );
}
function showRow(row: HTMLTableRowElement | null) {
  if (row) {
    row.focus({ preventScroll: true });
    row.scrollIntoView({ block: "center" });
  }
}
type Value = string | number | undefined;
export function DataTable<T>({
  headers,
  rows,
  values,
  renderRow,
  empty,
  search,
  target,
  toolbar,
  loading = false,
}: {
  headers: string[];
  rows: T[];
  values: (row: T) => Value[];
  renderRow: (
    row: T,
    i: number,
  ) => React.ReactElement<{
    children: React.ReactNode;
    "data-target"?: boolean;
    tabIndex?: number;
    ref?: React.Ref<HTMLTableRowElement>;
  }>;
  empty?: React.ReactNode;
  search?: {
    label: string;
    describe: (row: T) => { title: string; detail: string };
  };
  target?: (row: T) => boolean;
  toolbar?: React.ReactNode;
  loading?: boolean;
}) {
  const [sort, order] = useState(-1),
    [dir, reverse] = useState(1),
    [current, move] = useState(() =>
      Math.floor(Math.max(0, target ? rows.findIndex(target) : 0) / 10),
    ),
    [selected, select] = useState(-1);
  if (loading)
    return (
      <Skeleton label="Loading records" />
    );
  const list = rows.map((row, i) => ({ row, i, cells: values(row) }));
  if (sort >= 0)
    list.sort((a, b) => {
      const x = a.cells[sort],
        y = b.cells[sort];
      if (x === undefined || y === undefined)
        return Number(x === undefined) - Number(y === undefined);
      return (
        dir *
        (typeof x === "number" && typeof y === "number"
          ? x - y
          : String(x).localeCompare(String(y), undefined, { numeric: true }))
      );
    });
  const pages = Math.max(1, Math.ceil(list.length / 10)),
    page = Math.min(current, pages - 1);
  return (
    <section className="records">
      <div className="spread">
        {search && (
          <SearchField<{ index: number; i: number }>
            label={search.label}
            source={localSearch(
              list.map(({ row, i }, index) => ({
                ...search.describe(row),
                value: { index, i },
              })),
            )}
            select={({ index, i }) => {
              move(Math.floor(index / 10));
              select(i);
            }}
          />
        )}
        {toolbar}
        <small aria-live="polite">
          {list.length} {list.length === 1 ? "record" : "records"}
        </small>
      </div>
      {!!list.length ? (
        <TableFrame
          label={search?.label || headers.join(", ")}
          className="recordsTable"
        >
          <thead>
            <tr>
              {headers.map((h, i) => (
                <th
                  scope="col"
                  key={i}
                  aria-sort={
                    sort === i
                      ? dir === 1
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                >
                  {i >= list[0].cells.length ? (
                    h
                  ) : (
                    <button
                      onClick={() => {
                        move(0);
                        order(i);
                        reverse(sort === i ? -dir : 1);
                      }}
                    >
                      {h} {sort === i ? dir === 1 ? "↑" : "↓" : <ArrowUpDown />}
                    </button>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.slice(page * 10, page * 10 + 10).map((x) => {
              const row = renderRow(x.row, x.i);
              const highlighted =
                selected >= 0 ? selected === x.i : target?.(x.row);
              return React.cloneElement(
                row,
                {
                  "data-target": highlighted || undefined,
                  tabIndex: highlighted ? -1 : undefined,
                  ref: highlighted ? showRow : undefined,
                },
                React.Children.map(row.props.children, (cell, i) =>
                  React.isValidElement<Record<string, unknown>>(cell)
                    ? React.cloneElement(cell, {
                        "data-label": headers[i],
                        title:
                          cell.props.title ??
                          (typeof cell.props.children === "string"
                            ? cell.props.children
                            : undefined),
                      })
                    : cell,
                ),
              );
            })}
          </tbody>
        </TableFrame>
      ) : (
        empty || <p>No matching records</p>
      )}
      <Pagination page={page} pages={pages} move={move} />
    </section>
  );
}
