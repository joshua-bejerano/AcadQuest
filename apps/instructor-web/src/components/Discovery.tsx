import { useState, useEffect, useRef, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Share } from "lucide-react";
import { api } from "../services/api";
import { subjects } from "../../../../packages/shared/subjects";
import { Dialog } from "./Controls";
const clay = import.meta.glob<string>("../../../mobile/assets/clay/*.png", {
  eager: true,
  import: "default",
});
const icons: Record<string, string> = {
  "Add lesson": "lesson",
  "Create assessment": "quiz",
  "Assign activity": "notebook",
  Dashboard: "home",
  Home: "home",
  Learning: "lesson",
  Classes: "school",
  Lessons: "lesson",
  Assessments: "quiz",
  Quizzes: "quiz",
  Exams: "quiz",
  Activities: "notebook",
  Records: "cap",
  Grades: "cap",
  Rewards: "gift",
  Students: "students",
  Profile: "profile",
  Analytics: "chart",
  Attendance: "calendar",
  "Question Banks": "folder",
  "All tasks": "quiz",
  "All assessments": "quiz",
};
export function Clay({ name }: { name: string }) {
  const url = (key: string) =>
    clay["../../../mobile/assets/clay/" + key + ".png"];
  return (
    <img
      className="art"
      alt=""
      src={url(icons[name] || name) || url("books")}
    />
  );
}
export function Media({
  name,
  kind,
  product,
}: {
  name: string;
  kind: string;
  product?: string;
}) {
  const [image, set] = useState<{ id: string; uri: string }>();
  useEffect(() => {
    if (!product) return;
    const controller = new AbortController();
    api
      .call(
        "reward-images/" + encodeURIComponent(product),
        undefined,
        true,
        controller.signal,
      )
      .then(({ uri }) => {
        if (!controller.signal.aborted) set({ id: product, uri });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [product]);
  if (product && image?.id === product)
    return (
      <span className="media product">
        <img loading="lazy" src={image.uri} alt="" />
      </span>
    );
  const subject = ["Classes", "Lessons"].includes(kind)
    ? subjects.find(([pattern]) => pattern.test(name))?.[1]
    : undefined;
  const icon = subject || icons[kind] || "books";
  return (
    <span className="media" data-icon={icon} aria-hidden>
      <Clay name={icon} />
      <i>
        <Clay name="star" />
      </i>
      <i>
        <Clay name="star" />
      </i>
    </span>
  );
}
export function quantity(n: number, word: string) {
  return n + " " + word + (n === 1 ? "" : "s");
}
export function Tile({
  name,
  kind,
  detail,
  url,
  badge,
  image = name,
  product,
  progress,
}: {
  name: string;
  kind: string;
  detail: string;
  url: string;
  badge?: string;
  image?: string;
  product?: string;
  progress?: number;
}) {
  return (
    <a className="tile" href={url}>
      <div className="tileFrame">
        <Media name={image} kind={kind} product={product} />
        {badge && <span>{badge}</span>}
      </div>
      <strong title={name}>{name}</strong>
      <small title={detail}>{detail}</small>
      {progress !== undefined && (
        <div className="tileProgress">
          <progress max={100} value={progress} aria-label="Class progress" />
          {progress}%
        </div>
      )}
    </a>
  );
}
export function Collection({
  title,
  url,
  children,
  pills = false,
}: {
  title: string;
  url?: string;
  children: ReactNode;
  pills?: boolean;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [edges, set] = useState([true, true]);
  useEffect(() => {
    const el = rail.current!;
    const sync = () =>
      set([
        el.scrollLeft < 2,
        el.scrollLeft + el.clientWidth >= el.scrollWidth - 2,
      ]);
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    el.addEventListener("scroll", sync);
    sync();
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", sync);
    };
  }, [children]);
  return (
    <section className="collection">
      <div className="spread">
        <h2>
          {url ? (
            <a href={url}>
              {title} <ChevronRight />
            </a>
          ) : (
            title
          )}
        </h2>
        <div className="railActions">
          {[ChevronLeft, ChevronRight].map((Icon, i) => (
            <button
              key={i}
              className="round"
              disabled={edges[i]}
              aria-label={(i ? "Next " : "Previous ") + title}
              onClick={() => {
                const el = rail.current!;
                el.scrollBy({
                  left: (i ? 1 : -1) * el.clientWidth * 0.92,
                  behavior: matchMedia("(prefers-reduced-motion: reduce)")
                    .matches
                    ? "instant"
                    : "smooth",
                });
              }}
            >
              <Icon />
            </button>
          ))}
        </div>
      </div>
      <div className={pills ? "rail pills" : "rail"} ref={rail}>
        {children}
      </div>
    </section>
  );
}
export function ShareLink({ url = location.href }: { url?: string }) {
  const [status, set] = useState(""),
    [manual, show] = useState(false);
  return (
    <>
      <button
        className="link"
        onClick={async () => {
          try {
            if (navigator.share) await navigator.share({ url });
            else {
              await navigator.clipboard.writeText(url);
              set("Link copied");
            }
          } catch (e) {
            if ((e as Error).name !== "AbortError") show(true);
          }
        }}
      >
        <Share />
        {status || "Share"}
      </button>
      {manual && (
        <Dialog title="Copy link" close={() => show(false)}>
          <input
            aria-label="Link"
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
            data-safe-focus
          />
        </Dialog>
      )}
    </>
  );
}
export function Toast({ message }: { message: string }) {
  const [open, set] = useState(true);
  useEffect(() => {
    set(true);
    const timer = setTimeout(() => set(false), 4200);
    return () => clearTimeout(timer);
  }, [message]);
  return open ? (
    <div className="toast" role="status">
      {message}
    </div>
  ) : null;
}
