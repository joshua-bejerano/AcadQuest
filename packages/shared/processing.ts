// Only describe explicit user actions. Reads, autosaves, session refresh and
// background sync must never take focus or publish credentials to the UI.
const tasks = {
  login: ["laptop", "profile", "Signing you in", "Signed in"],
  verify: ["profile", "diploma", "Verifying your email", "Email verified"],
  mail: ["laptop", "bell", "Requesting an email", "Request received"],
  register: [
    "school",
    "profile",
    "Creating your account",
    "Registration received",
  ],
  join: ["school", "books", "Requesting enrollment", "Request submitted"],
  request: ["gift", "coin", "Requesting your reward", "Reward requested"],
  cancel: ["gift", "coin", "Cancelling your request", "Cancellation saved"],
  turnIn: ["notebook", "pencil", "Submitting your work", "Work submitted"],
  submit: ["quiz", "pencil", "Submitting your answers", "Answers submitted"],
  editor: ["books", "pencil", "Saving your work", "Changes saved"],
  settings: ["profile", "pencil", "Updating your account", "Account updated"],
  confirm: [
    "profile",
    "diploma",
    "Confirming your changes",
    "Changes confirmed",
  ],
  remove: [
    "profile",
    "bell",
    "Confirming account deletion",
    "Request confirmed",
  ],
  reviews: ["lesson", "star", "Updating your review", "Review updated"],
  instructors: [
    "school",
    "profile",
    "Updating instructors",
    "Instructors updated",
  ],
  rooms: ["school", "books", "Creating your class", "Class created"],
} as const;
type Task = keyof typeof tasks;
type Question = {
  title: string;
  detail: string;
  action: string;
  answer: (yes: boolean) => void;
};
type Phase = "pending" | "success" | "failure" | "confirm";
type State = {
  id: number;
  phase: Phase;
  art: (typeof tasks)[Task];
  question?: Question;
};
let accepted: number | undefined;
let current: State | undefined,
  serial = 0;
const listeners = new Set<() => void>();
export const snapshot = () => current;
export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function publish(value?: State) {
  current = value;
  listeners.forEach((fn) => fn());
}
export function confirmTask(
  task: Task,
  title: string,
  action: string,
  detail: string,
) {
  if (current?.question || !listeners.size) return Promise.resolve(false);
  return new Promise<boolean>((resolve) => {
    const id = ++serial;
    const answer = (yes: boolean) => {
      if (current?.id !== id || accepted === id) return;
      // Keep the same surface mounted as the caller starts its request.
      if (yes) {
        accepted = id;
        requestAnimationFrame(() => {
          if (accepted === id) {
            accepted = undefined;
            if (current?.id === id) publish();
          }
        });
      } else publish();
      resolve(yes);
    };
    publish({
      id,
      phase: "confirm",
      art: tasks[task],
      question: { title, detail, action, answer },
    });
  });
}
function taskFor(path: string, data: object): Task | undefined {
  if (path === "login")
    return "purpose" in data && data.purpose === "verify" ? "verify" : "login";
  if (
    [
      "auth/otp",
      "auth/request",
      "verification/resend",
      "password",
      "account/change-email",
      "account/delete",
      "account/delete-by-email",
    ].includes(path)
  )
    return "mail";
  if (path === "account/confirm-deletion") return "remove";
  if (path === "auth/confirm") return "confirm";
  if (
    path === "register" ||
    (path === "instructor-setup" && !("checkOnly" in data))
  )
    return "register";
  if (path === "rooms" || path === "editor" || path === "instructors")
    return path;
  if (path.startsWith("reviews/")) return "reviews";
  if (/^settings(\/|$)/.test(path)) return "settings";
  const op =
    /^rooms\/[^/]+\/(turnIn|submit|join|request|cancel|updateWork|saveAttendance|approveStudents?|reward|activity|grade)$/.exec(
      path,
    )?.[1];
  if (op)
    return op === "turnIn" ||
      op === "submit" ||
      op === "join" ||
      op === "request" ||
      op === "cancel"
      ? op
      : "editor";
}
export async function processRequest<T>(
  path: string,
  data: object | undefined,
  run: () => Promise<T>,
) {
  const task = data && listeners.size && taskFor(path, data);
  if (!task) return run();
  const art = tasks[task];
  const continuing =
    current?.question && accepted === current.id && current.art === art;
  if (current?.question && !continuing) return run();
  const id = continuing ? current!.id : ++serial;
  if (continuing) {
    accepted = undefined;
    publish({ id, art, phase: "pending" });
  }
  // Coalesce operations completed before the next paint, without delaying I/O.
  const frame = continuing
    ? undefined
    : requestAnimationFrame(() => {
        if (id === serial) publish({ id, art, phase: "pending" });
      });
  let phase: Phase = "failure";
  try {
    const result = await run();
    phase = "success";
    return result;
  } finally {
    if (frame !== undefined) cancelAnimationFrame(frame);
    if (current?.id === id) {
      publish({ id, art, phase });
      setTimeout(() => {
        if (current?.id === id) publish();
      }, 530);
    }
  }
}
export function statusText(state: State) {
  return state.phase === "failure"
    ? "Couldn’t finish this step"
    : state.phase === "confirm"
      ? state.question!.title
      : state.art[state.phase === "pending" ? 2 : 3];
}
