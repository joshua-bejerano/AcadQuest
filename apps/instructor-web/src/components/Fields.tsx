import React, { useLayoutEffect, useRef, useState } from "react";
import { ChevronDown, Check, Clock } from "lucide-react";
import { Dialog } from "./Controls";
import { Calendar } from "./Calendar";
import { useViewport } from "../hooks/useViewport";

// Hidden form controls retain native form serialization and React change events.
function commit(el: HTMLInputElement | HTMLSelectElement, value: string) {
  Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(el),
    "value",
  )!.set!.call(el, value);
  el.dispatchEvent(
    new Event(el instanceof HTMLSelectElement ? "change" : "input", {
      bubbles: true,
    }),
  );
}

export function Select({
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const field = useRef<HTMLSelectElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  const [open, toggle] = useState(false),
    [selected, set] = useState(""),
    [label, name] = useState("");
  const mobile = useViewport("mobile");
  useLayoutEffect(() => {
    const el = field.current!;
    const sync = () => set(el.selectedOptions[0]?.text || "Choose");
    sync();
    name(
      props["aria-label"] ||
        el.closest("label")?.firstChild?.textContent?.trim() ||
        "Choose an option",
    );
    const form = el.form;
    function reset() {
      queueMicrotask(sync);
    }
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  });
  const options = Array.from(field.current?.options || []);
  function choose(i: number) {
    const el = field.current!;
    commit(el, options[i].value);
    set(el.selectedOptions[0]?.text || "Choose");
    toggle(false);
  }
  return (
    <span className="choice">
      <button
        type="button"
        ref={trigger}
        className="choiceTrigger"
        aria-label={label + " " + selected}
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={props.disabled}
        aria-invalid={props["aria-invalid"]}
        onClick={() => toggle(true)}
        onKeyDown={(e) => {
          if (["ArrowUp", "ArrowDown"].includes(e.key)) {
            e.preventDefault();
            toggle(true);
          }
        }}
      >
        <span>{selected}</span>
        <ChevronDown />
      </button>
      <select
        {...props}
        ref={field}
        hidden
        tabIndex={-1}
        onInvalid={(e) => {
          e.preventDefault();
          trigger.current?.focus();
          toggle(true);
        }}
      >
        {children}
      </select>
      {open && (
        <Dialog
          title={label}
          anchor={mobile ? undefined : trigger}
          close={() => toggle(false)}
        >
          <div
            className="choices"
            onKeyDown={(e) => {
              const buttons = Array.from(
                e.currentTarget.querySelectorAll("button:enabled"),
              ) as HTMLButtonElement[];
              if (!buttons.length) return;
              const i = buttons.indexOf(e.target as HTMLButtonElement);
              const offset =
                e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
              const next = offset
                ? buttons[(i + offset + buttons.length) % buttons.length]
                : e.key === "Home"
                  ? buttons[0]
                  : e.key === "End"
                    ? buttons.at(-1)
                    : e.key.length === 1 && e.key !== " "
                      ? buttons.find((b) =>
                          b.textContent
                            ?.toLowerCase()
                            .startsWith(e.key.toLowerCase()),
                        )
                      : null;
              if (next) {
                e.preventDefault();
                next.focus();
              }
            }}
          >
            {options.map((o, i) => (
              <button
                type="button"
                key={i}
                disabled={o.disabled}
                data-safe-focus={o.selected || undefined}
                aria-pressed={o.selected}
                onClick={() => choose(i)}
              >
                {o.text}
                {o.selected && <Check />}
              </button>
            ))}
          </div>
        </Dialog>
      )}
    </span>
  );
}

export function DateField({
  type,
  ...props
}: React.ComponentPropsWithRef<"input">) {
  const dateType = type === "date" || type === "datetime-local",
    timeType = type === "time" || type === "datetime-local";
  const field = useRef<HTMLInputElement | null>(null);
  const [local, set] = useState(String(props.defaultValue || ""));
  const value = String(props.value ?? local);
  const [date, time] = dateType ? value.split("T") : ["", value];
  const [open, toggle] = useState(false),
    [draft, edit] = useState("");
  useLayoutEffect(() => {
    const el = field.current;
    const form = el?.form;
    const reset = () => queueMicrotask(() => set(el?.value || ""));
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [type]);
  if (!dateType && !timeType) return <input {...props} type={type} />;
  function apply(v: string) {
    set(v);
    commit(field.current!, v);
  }
  return (
    <span className="dateField">
      <input
        {...props}
        type="text"
        hidden
        tabIndex={-1}
        ref={(el) => {
          field.current = el;
          if (typeof props.ref === "function") props.ref(el);
        }}
        onInvalid={(e) => {
          e.preventDefault();
          field.current?.parentElement?.querySelector("button")?.focus();
        }}
      />
      {dateType && (
        <Calendar
          disabled={props.disabled}
          value={{ from: date }}
          label={props["aria-label"] || "Choose date"}
          required={props.required}
          min={String(props.min || "")}
          max={String(props.max || "")}
          apply={({ from }) =>
            apply(from && timeType ? from + "T" + (time || "00:00") : from)
          }
        />
      )}
      {timeType && (
        <button
          type="button"
          disabled={props.disabled || (dateType && !date)}
          className="calendarTrigger"
          onClick={() => {
            edit(time || "09:00");
            toggle(true);
          }}
        >
          <Clock />
          {time || "Choose time"}
        </button>
      )}
      {open && (
        <Dialog title="Choose time" close={() => toggle(false)}>
          <div className="twoFields">
            {["Hour", "Minute"].map((label, i) => (
              <label key={label}>
                {label}
                <Select
                  value={draft.split(":")[i]}
                  onChange={(e) => {
                    const parts = draft.split(":");
                    parts[i] = e.target.value;
                    edit(parts.join(":"));
                  }}
                >
                  {Array.from({ length: i ? 60 : 24 }, (_, n) => (
                    <option key={n}>{String(n).padStart(2, "0")}</option>
                  ))}
                </Select>
              </label>
            ))}
          </div>
          <div className="formActions">
            <button
              className="solid"
              type="button"
              onClick={() => {
                apply((dateType ? date + "T" : "") + draft);
                toggle(false);
              }}
            >
              Apply
            </button>
          </div>
        </Dialog>
      )}
    </span>
  );
}
