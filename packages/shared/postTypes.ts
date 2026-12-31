export type Writer = { name: string; role: string; photo?: string };
export type Reply = {
  id: string;
  time: number;
  person?: Writer;
  mine?: boolean;
  text: string;
  parent?: string;
  removed?: boolean;
};
export type Poll = {
  options: string[];
  multiple: boolean;
  closes?: number;
  visibility: "Always" | "After voting" | "After closing";
  closed?: boolean;
  counts?: number[];
  choices?: number[];
  locked?: boolean;
};
export type Post = Reply & {
  title?: string;
  accessAt: number;
  person: Writer;
  pinned: boolean;
  announcement?: boolean;
  image?: string;
  link: string;
  poll?: Poll;
  comments: Reply[];
};
export function externalLink(value: string) {
  try {
    const u = new URL(value);
    return /^https:\/\//i.test(value) &&
      u.protocol === "https:" &&
      !!u.hostname &&
      !u.username &&
      !u.password &&
      !/[\s\\]/.test(value)
      ? u
      : undefined;
  } catch {
    return;
  }
}
