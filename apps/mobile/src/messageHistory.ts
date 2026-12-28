import type { LocalMessage } from "./MessageBubble";
export const messageKey = (item: LocalMessage) => item.sender + ":" + item.id;
export function merge(previous: LocalMessage[], incoming: LocalMessage[]) {
  const byId = new Map(previous.map((item) => [messageKey(item), item]));
  for (const item of incoming) {
    if (!item.sequence && byId.get(messageKey(item))?.sequence) continue;
    byId.set(messageKey(item), item);
  }
  return [...byId.values()].sort(
    (a, b) =>
      (b.sequence || Infinity) - (a.sequence || Infinity) || b.time - a.time,
  );
}
