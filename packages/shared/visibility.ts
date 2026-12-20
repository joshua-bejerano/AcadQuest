import type { Material, WindowDates } from "./access";

export type Resource = Material &
  WindowDates & { id: string; version?: number; student?: string };
export function visibilityLabel(item: Resource) {
  return [item.hidden && "Hidden", item.fileHidden && "Attachment hidden"]
    .filter(Boolean)
    .join(" · ");
}
export function visibilityActions(item: Resource, noun: string) {
  const toggle = (
    scope: "content" | "file",
    hidden: boolean | undefined,
    label: string,
  ) => ({
    label: (hidden ? "Unhide " : "Hide ") + label,
    payload: {
      id: item.id,
      student: item.student,
      version: item.version,
      scope,
      hidden: !hidden,
    },
  });
  return [
    ...(!item.student ? [toggle("content", item.hidden, noun)] : []),
    ...(item.file ? [toggle("file", item.fileHidden, "attachment")] : []),
  ];
}
