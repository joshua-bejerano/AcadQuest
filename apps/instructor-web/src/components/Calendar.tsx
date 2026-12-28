import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { dateString } from "../../../../packages/shared/community";
import { useViewport } from "../hooks/useViewport";
import { Dialog } from "./Controls";

type Value = { from: string; to?: string };
export function Calendar({
  value,
  apply,
  label = "Choose dates",
  required = false,
  min = "",
  max = "",
  disabled = false,
}: {
  value: Value;
  apply: (value: Value) => void;
  label?: string;
  required?: boolean;
  min?: string;
  max?: string;
  disabled?: boolean;
}) {
  const [open, toggle] = useState(false);
  const [draft, set] = useState(value);
  const [month, move] = useState(new Date());
  const mobile = useViewport("mobile");
  const range = value.to !== undefined;
  const shift = (offset: number) =>
    new Date(month.getFullYear(), month.getMonth() + offset, 1);
  function select(day: string) {
    if (!range) return set({ from: day });
    if (draft.to || !draft.from || day < draft.from) set({ from: day, to: "" });
    else set({ ...draft, to: day });
  }
  function grid(date: Date) {
    const first = date.getDay();
    const days = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    return (
      <section key={date.toISOString()}>
        <h3>
          {date.toLocaleString(undefined, { month: "long", year: "numeric" })}
        </h3>
        <div className="month">
          {Array.from("SMTWTFS", (d, i) => (
            <small key={i}>{d}</small>
          ))}
          {Array.from({ length: days }, (_, i) => {
            const day = dateString(
              new Date(date.getFullYear(), date.getMonth(), i + 1),
            );
            return (
              <button
                type="button"
                key={day}
                disabled={(!!min && day < min) || (!!max && day > max)}
                style={{ gridColumnStart: i === 0 ? first + 1 : undefined }}
                aria-label={day}
                aria-pressed={day === draft.from || day === draft.to}
                data-between={day > draft.from && !!draft.to && day < draft.to}
                onClick={() => select(day)}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </section>
    );
  }
  return (
    <>
      <button
        className="calendarTrigger"
        disabled={disabled}
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          set(value);
          toggle(true);
          move(value.from ? new Date(value.from + "T12:00") : new Date());
        }}
      >
        <CalendarDays />
        {value.from || value.to
          ? [value.from || "From", range && (value.to || "To")]
              .filter(Boolean)
              .join(" – ")
          : label}
      </button>
      {open && (
        <Dialog title={label} close={() => toggle(false)}>
          <div className="calendar">
            <button
              type="button"
              className="round prev"
              aria-label="Previous month"
              onClick={() => move(shift(-1))}
            >
              <ChevronLeft />
            </button>
            {grid(shift(0))}
            {!mobile && range && grid(shift(1))}
            <button
              type="button"
              className="round next"
              aria-label="Next month"
              onClick={() => move(shift(1))}
            >
              <ChevronRight />
            </button>
          </div>
          <label>
            Year
            <input
              type="number"
              min={Number(min.slice(0, 4)) || 1900}
              max={Number(max.slice(0, 4)) || 9999}
              key={month.getFullYear()}
              defaultValue={month.getFullYear()}
              onChange={(e) => {
                const year = e.target.valueAsNumber;
                if (year >= 1900 && year <= 9999)
                  move(new Date(year, month.getMonth(), 1));
              }}
            />
          </label>
          <p aria-live="polite">
            {[draft.from, draft.to].filter(Boolean).join(" – ")}
          </p>
          <div className="formActions">
            {!required && (
              <button
                type="button"
                className="link"
                onClick={() => set(range ? { from: "", to: "" } : { from: "" })}
              >
                Clear dates
              </button>
            )}
            <button
              type="button"
              className="solid"
              disabled={
                (required && !draft.from) ||
                (!!draft.to && draft.from > draft.to)
              }
              onClick={() => {
                apply(draft);
                toggle(false);
              }}
            >
              Apply
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
