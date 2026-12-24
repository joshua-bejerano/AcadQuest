import { Brand } from "./Navigation";

export function Loading({ label = "Loading your workspace" }: { label?: string }) {
  return (
    <main className="loadingScreen" role="status" aria-live="polite">
      <div className="loadingContent">
        <Brand />
        <div className="loadingSignal" aria-hidden="true">
          <span />
        </div>
        <p>{label}</p>
      </div>
    </main>
  );
}
