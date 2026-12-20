import { useEffect, useState } from "react";
import type { Appearance } from "./design";

type Call = (path: string, data: object) => Promise<{ url: string }>;
export function useLessonFile(
  call: Call,
  room: string,
  id: string,
  file?: string,
  appearance: Appearance = "system",
  supplement?: string,
) {
  const path = "files/" + room + "/" + id;
  const [attempt, retry] = useState(0);
  const [source, set] = useState({ url: "", error: "" });
  useEffect(() => {
    let live = true;
    set({ url: "", error: "" });
    if (file)
      void call(path, { supplement })
        .then(({ url }) => {
          const query = new URLSearchParams({
            viewer: "pdfjs",
            appearance,
          }).toString();
          if (live)
            set({
              url: url + (url.includes("?") ? "&" : "?") + query,
              error: "",
            });
        })
        .catch((e) => {
          if (live) set({ url: "", error: e.message });
        });
    return () => {
      live = false;
    };
  }, [path, call, file, appearance, attempt, supplement]);
  // A lesson may remain open longer than the lifetime of the initial ticket.
  return {
    ...source,
    reload: () => retry((n) => n + 1),
    download: async () => (await call(path, { supplement })).url,
  };
}
