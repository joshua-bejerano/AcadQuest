import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  BatteryFull,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Plus,
  Signal,
  Wifi,
  X,
} from "lucide-react";
import { markUrl } from "../../../../packages/shared/brand";
import { exampleDashboard } from "../../../../packages/shared/instructor";
import { desktopWidth } from "../../../../packages/shared/imac";
import { DesktopPreview } from "../components/DesktopPreview";
import { Footer } from "./Footer";
import "../styles/landing.css";

const media = import.meta.glob<string>("../assets/showcase/*.webp", {
  eager: true,
  query: "?url",
  import: "default",
});
const asset = (name: string) => media["../assets/showcase/" + name + ".webp"];

const features = [
  {
    title: "Classes",
    art: "school",
    screen: "classes",
    copy: "Join a class and see each subject’s lessons and progress side by side.",
    stat: exampleDashboard.classes,
    label: "active classes",
  },
  {
    title: "Lessons",
    art: "lesson",
    screen: "reading",
    copy: "Open a reading, download the slides and pick up where you left off.",
  },
  {
    title: "Quizzes",
    art: "quiz",
    screen: "attempt",
    copy: "Answer questions, keep an eye on time and review your work before submitting.",
  },
  {
    title: "Grades",
    art: "chart",
    screen: "grades",
    copy: "Follow scores from individual assignments through to your class average.",
    stat: exampleDashboard.average,
    label: "average score",
    unit: "%",
  },
  {
    title: "Merit points",
    art: "coin",
    screen: "students",
    copy: "Earn points for completed assessments and check your place on the class leaderboard.",
  },
  {
    title: "Rewards",
    art: "gift",
    screen: "rewardready",
    copy: "Use your merit points to request a reward from your instructor.",
  },
];

function Clay({
  name,
  position,
  eager = false,
}: {
  name: string;
  position: string;
  eager?: boolean;
}) {
  return (
    <span className={"aq-object " + position} aria-hidden="true">
      <img alt="" src={asset(name)} loading={eager ? "eager" : "lazy"} />
    </span>
  );
}

function Actions() {
  return (
    <div className="aq-actions">
      <a className="aq-start" href="/login#register">
        Get Started <ArrowUpRight size={19} />
      </a>
      <a className="aq-login" href="/login">
        Sign In
      </a>
    </div>
  );
}

function Phone({ screen, children }: { screen: string; children?: ReactNode }) {
  return (
    <div className={"aq-phone" + (screen === "home-dark" ? " aq-night" : "")}>
      <div className="aq-display">
        <img
          className="aq-screen"
          alt=""
          src={asset(screen)}
          loading={children ? "eager" : "lazy"}
        />
        {children}
        <div className="aq-status" aria-hidden="true">
          <b>9:41</b>
          <i />
          <span>
            <Signal />
            <Wifi />
            <BatteryFull />
          </span>
        </div>
      </div>
    </div>
  );
}

function Desktop() {
  const viewport = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = viewport.current!;
    const observer = new ResizeObserver(([entry]) => {
      el.style.setProperty(
        "--fit",
        String(entry.contentRect.width / desktopWidth),
      );
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="aq-desktop" aria-hidden="true">
      <div ref={viewport}>
        <DesktopPreview scroll={(content) => content} />
      </div>
    </div>
  );
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));

// Keep the camera tied to the scroll position without rerendering the previews.
function useShowcase() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const page = root.current!;
    const track = page.querySelector<HTMLElement>(".aq-track")!;
    const stage = page.querySelector<HTMLElement>(".aq-stage")!;
    const phone = page.querySelector<HTMLElement>(".aq-camera")!;
    const intro = page.querySelector<HTMLElement>(".aq-intro")!;
    const cue = page.querySelector<HTMLElement>(".aq-scroll")!;
    const scenes = Array.from(
      page.querySelectorAll<HTMLElement>("[data-scene]"),
    );
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    function draw() {
      frame = 0;
      const top = track.getBoundingClientRect().top;
      const height = stage.offsetHeight;
      const progress = clamp(-top / Math.max(1, track.offsetHeight - height));
      const t = clamp(progress / 0.8);
      const pull = t * t * (3 - 2 * t);
      const zoom =
        Math.min(height * 0.354, stage.offsetWidth * 0.5) / phone.offsetWidth;
      const positions = scenes.map((el) => el.getBoundingClientRect());
      // Hidden controls must not receive taps or keyboard focus during the pullback.
      intro.inert = cue.inert = !reduced.matches && progress >= 0.22;
      if (top >= -track.offsetHeight) {
        stage.style.setProperty("--pull", String(pull));
        stage.style.setProperty("--zoom", String(1 + pull * (zoom - 1)));
        stage.style.setProperty("--fade", String(clamp(progress * 3)));
        stage.style.setProperty(
          "--appear",
          String(clamp((progress - 0.54) * 3.7)),
        );
        stage.style.setProperty(
          "--lift",
          String(clamp((progress - 0.76) * 4.2)),
        );
      }
      scenes.forEach((el, i) => {
        const rect = positions[i];
        const amount = clamp((innerHeight - rect.top) / (innerHeight * 0.8));
        el.style.setProperty("--reveal", String(amount));
      });
    }
    function schedule() {
      if (reduced.matches) {
        intro.inert = cue.inert = false;
      } else if (!frame) frame = requestAnimationFrame(draw);
    }
    const resize = new ResizeObserver(schedule);
    resize.observe(stage);
    resize.observe(phone);
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    reduced.addEventListener("change", schedule);
    return () => {
      resize.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      reduced.removeEventListener("change", schedule);
    };
  }, []);
  return root;
}

function Metric({ value, unit = "" }: { value: number; unit?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const t = reduced.matches ? 1 : clamp((now - start) / 950);
        el.textContent =
          (value * (1 - (1 - t) ** 3)).toFixed(
            Number(!Number.isInteger(value)),
          ) + unit;
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [unit, value]);
  return (
    <span ref={ref}>
      {value}
      {unit}
    </span>
  );
}

function Features() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, select] = useState(0);
  const feature = features[index];
  return (
    <section id="features" className="aq-features" data-scene="">
      <h2 className="aq-title">Achieve.</h2>
      <p className="aq-sub">Explore the app with a sample classroom.</p>
      <div className="aq-bento">
        {features.map(({ title, art, copy, stat, label, unit }, i) => (
          <button
            className="aq-cell"
            key={title}
            aria-label={"Preview " + title}
            aria-haspopup="dialog"
            onClick={() => {
              select(i);
              dialog.current?.showModal();
            }}
          >
            <strong>{title}</strong>
            <span className="aq-copy">{copy}</span>
            {stat !== undefined && (
              <span className="aq-metric">
                <Metric value={stat} unit={unit} />
                {label}
              </span>
            )}
            <Clay name={art} position="aq-icon" />
            <span className="aq-more">
              <Plus />
            </span>
          </button>
        ))}
      </div>
      <dialog
        className="aq-modal"
        ref={dialog}
        aria-labelledby="aq-feature"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div>
          <button
            className="aq-close"
            aria-label="Close preview"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
          <div aria-live="polite">
            <h3 id="aq-feature">{feature.title}</h3>
            <p>{feature.copy}</p>
          </div>
          <div className="aq-step">
            <button
              aria-label="Previous preview"
              onClick={() =>
                select((index + features.length - 1) % features.length)
              }
            >
              <ChevronLeft />
            </button>
            <Phone screen={feature.screen} />
            <button
              aria-label="Next preview"
              onClick={() => select((index + 1) % features.length)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      </dialog>
    </section>
  );
}

export default function Landing({ downloads }: { downloads: ReactNode }) {
  const root = useShowcase();
  const [paused, pause] = useState(false);
  return (
    <div className="aq-site" ref={root} data-paused={paused}>
      <div className="aq-top" id="overview">
        <a href="#overview" className="aq-logo">
          <img src={markUrl.white} alt="" />
          AcadQuest
        </a>
        <nav aria-label="Product">
          <a href="#overview">Overview</a>
          <a href="#features">Features</a>
          <a href="#download">Download</a>
        </nav>
        <div>
          <button
            className="aq-motion"
            aria-label={
              paused
                ? "Resume floating illustrations"
                : "Pause floating illustrations"
            }
            onClick={() => pause(!paused)}
          >
            {paused ? <Play /> : <Pause />}
          </button>
          <a href="/login">
            Sign In <ArrowUpRight size={17} />
          </a>
        </div>
      </div>
      <div role="main">
        <section className="aq-track">
          <div className="aq-stage">
            <div className="aq-keywords" aria-hidden="true">
              <span>Discover.</span>
              <span>Learn.</span>
            </div>
            <div className="aq-camera">
              <Phone screen="home-dark">
                <div className="aq-intro">
                  <h1>
                    Every class.
                    <br />
                    <span>One place.</span>
                  </h1>
                  <p>
                    Lessons, quizzes, grades and rewards.
                    <br />
                    Together in AcadQuest.
                  </p>
                  <Actions />
                </div>
              </Phone>
            </div>
            <div className="aq-orbit" aria-hidden="true">
              <Clay name="books" position="aq-books" eager />
              <Clay name="pencil" position="aq-pencil" eager />
              <Clay name="star" position="aq-star" eager />
              <Clay name="trophy" position="aq-trophy" eager />
            </div>
            <a className="aq-scroll" href="#learn">
              Scroll to explore <ArrowDown size={16} />
            </a>
            <div className="aq-pop" aria-hidden="true">
              <img alt="" src={asset("lesson")} />
              <div>
                <small>Continue learning</small>
                <strong>Color and Contrast</strong>
              </div>
              <ArrowUpRight />
            </div>
          </div>
        </section>
        <section id="learn" data-scene="" className="aq-learn">
          <h2 className="aq-title">Learn.</h2>
          <p className="aq-sub">
            Go from your class list to a lesson, then put it to the test.
          </p>
          <div
            className="aq-fan"
            role="img"
            aria-label="AcadQuest class list, Color and Contrast lesson, and timed midterm quiz"
          >
            <Phone screen="classes" />
            <Phone screen="reading" />
            <Phone screen="attempt" />
            <Clay name="quiz" position="aq-paper" />
            <Clay name="pencil" position="aq-pen" />
          </div>
        </section>
        <section className="aq-connect" data-scene="">
          <h2 className="aq-title">
            One classroom.
            <br />
            Two perspectives.
          </h2>
          <p className="aq-sub">
            Instructors plan lessons and review work on desktop. Students see
            what’s due and check their grades on mobile.
          </p>
          <div
            className="aq-pair"
            role="img"
            aria-label="Instructor analytics dashboard and student home screen"
          >
            <Desktop />
            <Phone screen="home" />
            <Clay name="globe" position="aq-world" />
          </div>
        </section>
        <Features />
        <section className="aq-final" id="download" data-scene="">
          <img className="aq-symbol" src={markUrl.white} alt="AcadQuest" />
          <h2 className="aq-title">Ready for class?</h2>
          <Actions />
          {downloads}
          <div className="aq-pair" aria-hidden="true">
            <Desktop />
            <Phone screen="classes" />
            <Clay name="star" position="aq-spark" />
            <Clay name="books" position="aq-stack" />
          </div>
        </section>
      </div>
      <Footer />
    </div>
  );
}
