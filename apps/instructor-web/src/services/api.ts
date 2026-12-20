import { client } from "../../../../packages/shared/client";
export const api = client(
  import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, "") ||
    (import.meta.env.DEV
      ? location.protocol + "//" + location.hostname + ":4000"
      : location.origin),
);
