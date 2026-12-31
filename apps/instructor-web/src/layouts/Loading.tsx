import { Clay } from "../components/Discovery";
import "./loading.css";

export function Loading({
  label = "Loading your workspace",
}: {
  label?: string;
}) {
  return (
    <main className="loadingScreen" role="status" aria-live="polite">
      <div className="loadingContent">
        <div className="loadingArt">
          <Clay name="books" />
        </div>
        <p>{label}</p>
      </div>
    </main>
  );
}

export function Skeleton({ label = "Loading content" }: { label?: string }) {
  return <div className="skeleton" role="status" aria-label={label} />;
}
