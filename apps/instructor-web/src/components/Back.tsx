import { ArrowLeft } from "lucide-react";
export function Back({
  fallback,
  action,
  label = "Go back",
  className = "",
}: {
  fallback: string;
  label?: string;
  className?: string;
  action?: () => void;
}) {
  return (
    <a
      className={"round routeBack " + className}
      aria-label={label}
      href={fallback}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
          return;
        if (action) {
          event.preventDefault();
          action();
        } else if (
          history.length > 1 &&
          document.referrer.startsWith(location.origin + "/")
        ) {
          event.preventDefault();
          history.back();
        }
      }}
    >
      <ArrowLeft size={21} strokeWidth={2} />
    </a>
  );
}
