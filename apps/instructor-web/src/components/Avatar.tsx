import { useEffect, useState } from "react";
import { api } from "../services/api";
export function Avatar({ name, photo }: { name: string; photo?: string }) {
  const [image, set] = useState<{ photo: string; uri: string }>();
  useEffect(() => {
    if (!photo) return;
    const controller = new AbortController();
    void api
      .call("photos/" + photo, undefined, true, controller.signal)
      .then(({ uri }) => set({ photo, uri }))
      .catch(() => {});
    return () => controller.abort();
  }, [photo]);
  return (
    <span className="avatar" aria-hidden>
      {photo && image?.photo === photo ? (
        <img
          src={image.uri}
          alt=""
          style={{
            width: "100%",
            height: "100%",
            borderRadius: "50%",
            objectFit: "cover",
          }}
        />
      ) : (
        name.slice(0, 1).toUpperCase()
      )}
    </span>
  );
}
