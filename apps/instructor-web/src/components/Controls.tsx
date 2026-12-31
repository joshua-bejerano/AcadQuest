import { Clay } from "./Discovery";
import React, { useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Ellipsis, TriangleAlert, X } from "lucide-react";
export const DismissDialog = React.createContext<(() => void) | null>(null);
export function Dialog({
  title,
  close,
  children,
  describedBy,
  anchor,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  describedBy?: string;
  anchor?: React.RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useRef<number | null>(null);
  useEffect(() => {
    const el = ref.current!;
    const trigger = document.activeElement;
    el.showModal();
    function place() {
      if (!anchor?.current) return;
      const rect = anchor.current.getBoundingClientRect();
      const width = Math.min(innerWidth - 32, Math.max(260, rect.width));
      const below = innerHeight - rect.bottom - 20;
      const above = rect.top - 20;
      const up = below < 260 && above > below;
      Object.assign(el.style, {
        margin: "0",
        width: width + "px",
        left: Math.max(16, Math.min(rect.left, innerWidth - width - 16)) + "px",
        top: up ? "auto" : rect.bottom + 6 + "px",
        bottom: up ? innerHeight - rect.top + 6 + "px" : "auto",
        maxHeight: Math.min(420, Math.max(160, up ? above : below)) + "px",
      });
    }
    place();
    window.addEventListener("resize", place);
    // React autofocus runs while the dialog is still hidden.
    el.querySelector<HTMLButtonElement>("[data-safe-focus]")?.focus();
    const warn = (e: BeforeUnloadEvent) => {
      if (el.querySelector("form[data-dirty]")) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("resize", place);
      el.close();
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
    };
  }, [anchor]);
  async function dismiss() {
    if (ref.current?.querySelector('[aria-busy="true"]')) return;
    if (
      !ref.current?.querySelector("form[data-dirty]") ||
      (await confirmDiscard())
    )
      close();
  }
  return (
    <dialog
      ref={ref}
      className={anchor ? "anchored" : undefined}
      aria-label={title}
      aria-describedby={describedBy}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const { left, right, top, bottom } =
          event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < left ||
          event.clientX > right ||
          event.clientY < top ||
          event.clientY > bottom
        )
          void dismiss();
      }}
      onKeyDown={(e) => {
        if (e.key !== "Tab" || e.altKey || e.ctrlKey || e.metaKey) return;
        // Native modal dialogs make the page inert, but keyboard focus can
        // still leave the document at either end of the tab order.
        const controls = Array.from(
          e.currentTarget.querySelectorAll<HTMLElement>(
            "button, input, select, textarea, a[href], [tabindex]",
          ),
        ).filter(
          (el) =>
            el.tabIndex >= 0 &&
            !el.matches(":disabled") &&
            el.getClientRects().length &&
            getComputedStyle(el).visibility !== "hidden",
        );
        const first = controls[0],
          last = controls.at(-1);
        if (document.activeElement === (e.shiftKey ? first : last)) {
          e.preventDefault();
          (e.shiftKey ? last : first)?.focus();
        }
      }}
      onChange={(e) => {
        const form = (e.target as HTMLElement).closest("form");
        if (form) form.dataset.dirty = "true";
      }}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
    >
      <div
        className="spread"
        onPointerDown={(e) => {
          if (
            e.pointerType === "touch" &&
            !(e.target as Element).closest("button") &&
            !ref.current?.scrollTop
          ) {
            drag.current = e.clientY;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
        }}
        onPointerUp={(e) => {
          if (drag.current !== null && e.clientY - drag.current > 64)
            void dismiss();
          drag.current = null;
        }}
        onPointerCancel={() => (drag.current = null)}
      >
        <h2>{title}</h2>
        <button type="button" aria-label="Close" onClick={dismiss}>
          <X />
        </button>
      </div>
      <DismissDialog.Provider value={dismiss}>
        {children}
      </DismissDialog.Provider>
    </dialog>
  );
}
// A separate host keeps the underlying form mounted and its focus trap
// inactive while the confirmation is on the browser's top layer.
export function confirmAction(
  title: string,
  action: string,
  detail?: string,
  destructive = false,
) {
  return new Promise<boolean>((resolve) => {
    const host = document.body.appendChild(document.createElement("div"));
    const root = createRoot(host);
    function finish(accepted: boolean) {
      root.unmount();
      host.remove();
      resolve(accepted);
    }
    root.render(
      <Dialog
        title={title}
        close={() => finish(false)}
        describedBy={detail ? "confirm-detail" : undefined}
      >
        <div className="confirmContent">
          <Clay name={destructive ? "bell" : "target"} />
          {detail && (
            <div
              className={`confirmNote${destructive ? " danger" : ""}`}
              id="confirm-detail"
              role="alert"
            >
              {destructive && <TriangleAlert size={20} strokeWidth={2} />}
              <div>
                <p>{detail}</p>
                {destructive && (
                  <p className="confirmPermanent">This can't be undone.</p>
                )}
              </div>
            </div>
          )}
          <div className="confirmActions">
            <button
              type="button"
              data-safe-focus={destructive || undefined}
              onClick={() => finish(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className={destructive ? "primary danger" : "primary"}
              onClick={() => finish(true)}
            >
              {action}
            </button>
          </div>
        </div>
      </Dialog>,
    );
  });
}
export const confirmDiscard = () =>
  confirmAction(
    "Discard unsaved changes?",
    "Discard",
    "Your edits will be lost.",
  );

// A dialog keeps row actions above sticky headers and out of scrolling table clips.
export function RecordActions({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const [open, show] = React.useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        type="button"
        className="round recordOptions"
        ref={trigger}
        aria-label={"More actions for " + title}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => show(true)}
      >
        <Ellipsis aria-hidden />
      </button>
      {open && (
        <Dialog
          title={title}
          close={() => show(false)}
          anchor={
            window.matchMedia("(min-width: 761px)").matches
              ? trigger
              : undefined
          }
        >
          <div
            className="recordActions"
            onClick={(event) => {
              if ((event.target as Element).closest("button:enabled,a[href]"))
                show(false);
            }}
          >
            {children}
          </div>
        </Dialog>
      )}
    </>
  );
}

export function Segments({
  options,
  current,
  set,
}: {
  options: string[];
  current: string;
  set: (x: string) => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = rail.current;
    const active = el?.querySelector("button[aria-pressed=true]");
    if (!el || !active || el.scrollWidth <= el.clientWidth) return;
    const { left, right } = active.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    if (left < box.left || right > box.right)
      el.scrollLeft += (left + right - box.left - box.right) / 2;
  }, [current]);
  return (
    <div
      ref={rail}
      className={"segments" + (options.length > 3 ? " filterRail" : "")}
    >
      {options.map((x) => (
        <button
          type="button"
          key={x}
          aria-pressed={x === current}
          onClick={() => set(x)}
        >
          {x}
        </button>
      ))}
    </div>
  );
}
