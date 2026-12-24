import { Brand } from "./Navigation";

export function Loading({ label = "Loading your workspace" }: { label?: string }) {
  return (
    <main className="loadingScreen" role="status" aria-live="polite">
      <div className="loadingPanel">
        <Brand />
        <div className="loadingSignal" aria-hidden="true">
          <span />
        </div>
        <p>{label}</p>
        <div className="loadingPreview" aria-hidden="true">
          <div className="loadingPreviewHead">
            <i />
            <i />
          </div>
          <div className="loadingPreviewCards">
            <i />
            <i />
            <i />
          </div>
          <div className="loadingPreviewRows">
            <i />
            <i />
            <i />
          </div>
        </div>
      </div>
    </main>
  );
}
