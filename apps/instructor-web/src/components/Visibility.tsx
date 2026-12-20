import { createContext, useContext } from "react";
import { Eye, EyeOff } from "lucide-react";
import {
  visibilityActions,
  visibilityLabel,
  type Resource,
} from "../../../../packages/shared/visibility";

export const VisibilityContext = createContext<{
  busy: boolean;
  save: (payload: object, draft: boolean) => void;
} | null>(null);

export function VisibilityStatus({ item }: { item: Resource }) {
  const label = visibilityLabel(item);
  return label ? (
    <small className="hiddenStatus">
      <EyeOff aria-hidden />
      {label}
    </small>
  ) : null;
}

export function VisibilityControls({
  item,
  noun,
}: {
  item: Resource;
  noun: string;
}) {
  const { busy, save } = useContext(VisibilityContext)!;
  return (
    <div className="visibilityActions">
      {visibilityActions(item, noun).map(({ label, payload }) => {
        const Icon = payload.hidden ? EyeOff : Eye;
        return (
          <button
            type="button"
            className="link"
            disabled={busy}
            key={payload.scope}
            onClick={() => save(payload, item.version !== undefined)}
          >
            <Icon aria-hidden />
            {label}
          </button>
        );
      })}
    </div>
  );
}
