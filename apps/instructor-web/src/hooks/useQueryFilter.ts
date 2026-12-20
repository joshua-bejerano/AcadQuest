import { useState } from "react";
import { param } from "../routes/routes";
export function useQueryFilter(name: string, fallback: string) {
  const [value, set] = useState(
    () => new URLSearchParams(location.search).get(name) || fallback,
  );
  return [
    value,
    (next: string) => {
      param(name, next);
      set(next);
    },
  ] as const;
}
