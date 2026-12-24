import { memo, useEffect, useId, useRef, useState } from "react";
import { CircleCheck, Circle, ChevronLeft, Clock } from "lucide-react";
import {
  Backdrop,
  createShowcase,
  duration,
  assessmentDuration,
  showcaseEnd,
  easing,
  type Frame,
  type LayerProps,
} from "../../../../packages/shared/Showcase";
import { colors, darkColors } from "../../../../packages/shared/design";
import { phonePitch, perspective } from "../../../../packages/shared/phone";
import { DesktopPreview } from "./DesktopPreview";
import { useDarkMode } from "../theme";
const icons = {
  CircleCheck,
  Circle,
  ChevronLeft,
  Clock,
};
function pose(
  [, y, opacity = 1, scale = 1, x = 0, angle = 0, yaw = 0]: Frame,
  device = false,
  hinge = false,
) {
  if (hinge)
    return { opacity, transform: `perspective(4400px) rotateX(${angle}deg)` };
  return {
    opacity,
    transform:
      `translate(${x}px,${y}px) ` +
      (device || yaw ? `perspective(${device ? perspective : 3000}px) ` : "") +
      `scale(${scale}) rotate(${angle}deg) rotateY(${yaw}deg) rotateX(${device ? phonePitch : 0}deg)`,
  };
}
function Box({
  x = 0,
  y = 0,
  w,
  h,
  r,
  fill,
  edge,
  lift,
  overflow,
  device,
  hinge,
  stepped,
  linear,
  frames,
  children,
}: LayerProps) {
  // Stable keyframe names keep the current playhead through resizes.
  const id = useId();
  const name = frames ? "aq" + id.replace(/[^a-z0-9_-]/gi, "") : undefined;
  const stops =
    frames &&
    ([
      [0, ...frames[0].slice(1)],
      ...frames,
      [duration, ...frames[frames.length - 1].slice(1)],
    ] as Frame[]);
  return (
    <div
      data-layer={device ? "phone" : hinge ? "display" : undefined}
      className={frames ? "previewFrame" : undefined}
      style={
        {
          position: "absolute",
          left: x,
          top: y,
          width: w,
          height: h,
          borderRadius: r,
          overflow: overflow ?? (lift ? "visible" : "hidden"),
          background: fill,
          boxShadow: lift
            ? "0 16px 46px #15121b24"
            : edge
              ? "inset 0 0 0 1px " + edge
              : undefined,
          ...(frames ? pose(frames[0], device, hinge) : {}),
          transformOrigin: hinge ? "50% 73%" : undefined,
          "--motion": name,
          ...(stepped
            ? { "--timing": "steps(1,end)" }
            : linear
              ? { "--timing": "linear" }
              : {}),
        } as React.CSSProperties
      }
    >
      {stops && (
        <style>
          {"@keyframes " +
            name +
            "{" +
            stops
              .map((f) => {
                const p = pose(f, device, hinge);
                return (
                  (f[0] * 100) / duration +
                  "%{opacity:" +
                  p.opacity +
                  ";transform:" +
                  p.transform +
                  "}"
                );
              })
              .join("") +
            "}"}
        </style>
      )}
      {children}
    </div>
  );
}
const Vector = ({ xml, w, h }: { xml: string; w: number; h: number }) => (
  <div
    style={{
      width: w,
      height: h,
      background: `url("data:image/svg+xml,${encodeURIComponent(xml)}") center/100% 100% no-repeat`,
    }}
  />
);
const Showcase = createShowcase({
  Box,
  DesktopPreview,
  Vector,
  Label: ({ x, y, size, bold, color, children }) => (
    <span
      style={{
        position: "absolute",
        left: x,
        top: y,
        fontSize: size,
        lineHeight: 1.2,
        color,
        fontWeight: bold ? 700 : 400,
        letterSpacing: size > 25 ? -0.035 * size : 0,
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </span>
  ),
  Icon: ({ name, x, y, size, color }) => {
    const Symbol = icons[name];
    return (
      <Symbol
        color={color}
        size={size}
        style={{
          position: "absolute",
          left: x,
          top: y,
          width: size,
          height: size,
        }}
      />
    );
  },
});
const Scene = memo(Showcase);
export function ProductShowcase({
  mode,
}: {
  mode: "hero" | "login" | "assessment";
}) {
  const fullScreen = mode !== "assessment";
  const ref = useRef<HTMLDivElement>(null);
  const [size, resize] = useState(() =>
    fullScreen
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 0, height: 0 },
  );
  const [bounds, setBounds] = useState({ left: 0, top: 0 });
  const dark = useDarkMode();
  useEffect(() => {
    const node = ref.current!;
    const track = node.closest<HTMLElement>(".showcaseTrack")!;
    const pinned = track.firstElementChild as HTMLElement;
    const container = node.closest<HTMLElement>(".welcome")!;
    let distance = 1,
      pinTop = 0,
      last = -1;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let visible = false;
    let timelines: Animation[] | undefined;
    const draw = () => {
      frame = 0;
      if (document.hidden) return;
      if (fullScreen)
        container.toggleAttribute("data-scrolled", window.scrollY > 8);
      if (!visible || reduce.matches) return;
      const progress = Math.min(
        1,
        Math.max(0, (pinTop - track.getBoundingClientRect().top) / distance),
      );
      if (last === progress) return;
      last = progress;
      const end = fullScreen ? showcaseEnd.desktop : showcaseEnd.phone;
      const time =
        Math.min(1, progress / 0.94) *
        end *
        1000 *
        (fullScreen ? 1 : assessmentDuration / duration);
      timelines ??= node.getAnimations({ subtree: true });
      for (const animation of timelines) animation.currentTime = time;
      node.style.setProperty("--depth", String(progress));
    };
    const scroll = () => {
      if (!frame && (visible || fullScreen))
        frame = requestAnimationFrame(draw);
    };
    const reset = () => {
      timelines = undefined;
      last = -1;
      distance = Math.max(1, track.offsetHeight - pinned.offsetHeight);
      pinTop = parseFloat(getComputedStyle(pinned).top) || 0;
      if (reduce.matches) {
        node.style.removeProperty("--depth");
      }
      scroll();
    };
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", reset);
    document.addEventListener("visibilitychange", reset);
    reduce.addEventListener("change", reset);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      node.dataset.visible = String(visible);
      reset();
    });
    const form = node.closest(".authViewport")?.querySelector(".entry");
    const observerSize = new ResizeObserver(() => {
      reset();
      const stage = node.getBoundingClientRect();
      resize({ width: stage.width, height: stage.height });
      if (form) {
        const card = form.getBoundingClientRect();
        setBounds({ left: card.left - stage.left, top: card.top - stage.top });
      }
    });
    if (form) observerSize.observe(form);
    observerSize.observe(track);
    observerSize.observe(node);
    observer.observe(node);

    return () => {
      window.removeEventListener("scroll", scroll);
      reduce.removeEventListener("change", reset);
      window.removeEventListener("resize", reset);
      cancelAnimationFrame(frame);
      observer.disconnect();
      observerSize.disconnect();
      document.removeEventListener("visibilitychange", reset);
    };
  }, [dark, fullScreen]);
  const c = dark ? darkColors : colors;
  const portrait = size.width <= (fullScreen ? 960 : 435);
  const zoom = fullScreen && !portrait ? Math.min(1.5, size.width / 1340) : 1;
  const width = size.width / zoom;
  const height = fullScreen
    ? Math.max(0, portrait ? bounds.top - 68 : size.height - 82) / zoom
    : size.height;
  return (
    <div
      ref={ref}
      className={"previewStage" + (fullScreen ? " previewStageFull" : "")}
      aria-hidden="true"
      style={
        {
          "--timing": "cubic-bezier(" + easing.join(",") + ")",
          "--duration": (fullScreen ? duration : assessmentDuration) + "s",
        } as React.CSSProperties
      }
    >
      {fullScreen && (
        <div className="previewField">
          <Backdrop Box={Box} Vector={Vector} {...size} c={c} />
        </div>
      )}
      <div
        className="previewContent"
        style={fullScreen && portrait ? { height } : undefined}
      >
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width,
            height,
            zoom,
            transform: "translate(-50%, -50%)",
          }}
        >
          <Scene
            {...{ portrait, c, width, height, mode }}
            formLeft={bounds.left / zoom}
          />
        </div>
      </div>
    </div>
  );
}
