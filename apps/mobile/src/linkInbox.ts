// Keep email secrets out of Expo Router parameters, history and analytics.
type Incoming = { path: string; hash: string };
let revision = 0;
let current: (Incoming & { revision: number }) | undefined;
const listeners = new Set<() => void>();
export function receiveLink(link?: Incoming) {
  current = link && { ...link, revision: ++revision };
  listeners.forEach((notify) => notify());
}
export const snapshot = () => current;
export function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}
