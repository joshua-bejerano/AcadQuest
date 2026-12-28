import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { Check, X } from "lucide-react";
import {
  snapshot,
  subscribe,
  statusText,
} from "../../../../packages/shared/processing";
import { Clay } from "./Discovery";
import "./processing.css";

export function Processing() {
  const state = useSyncExternalStore(subscribe, snapshot);
  const modal = useRef<HTMLDialogElement>(null);
  const visible = !!state;
  useLayoutEffect(() => {
    const el = modal.current;
    if (!visible || !el) return;
    el.showModal();
    return () => el.close();
  }, [visible]);
  if (!state) return null;
  const q = state.question;
  return (
    <dialog
      ref={modal}
      className="processingStage"
      aria-label={q?.title || statusText(state)}
      aria-describedby={q ? "processDetail" : undefined}
      data-phase={state.phase}
      onCancel={(event) => {
        event.preventDefault();
        q?.answer(false);
      }}
      onClick={(event) => {
        if (event.currentTarget === event.target) q?.answer(false);
      }}
    >
      <div className="processingSurface" key={state.art[2]} aria-hidden={!!q}>
        <div className="processingArt" aria-hidden="true">
          <div className="processMain">
            <Clay name={state.art[0]} />
          </div>
          <div className="processPiece">
            <Clay name={state.art[1]} />
          </div>
          {state.phase === "success" && <Check />}
          {state.phase === "failure" && <X />}
        </div>
        <strong role="status" key={state.phase}>
          {statusText(state)}
        </strong>
      </div>
      {q && (
        <div
          className="processShade"
          onClick={(e) => {
            if (e.target === e.currentTarget) q.answer(false);
          }}
        >
          <section className="processPrompt">
            <header>
              <button aria-label="Close" onClick={() => q.answer(false)}>
                <X size={18} />
              </button>
              <h2>{q.title}</h2>
            </header>
            <p id="processDetail">{q.detail}</p>
            <footer>
              <button onClick={() => q.answer(true)}>{q.action}</button>
            </footer>
          </section>
        </div>
      )}
    </dialog>
  );
}
