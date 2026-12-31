import type { Question } from "./index";
export const terms = ["Preliminary", "Midterm", "Prefinal", "Final"];
export const templateName = "Cogni_Question_Import_Template.xlsx";
export type Draft = import("./access").Material &
  import("./access").WindowDates & {
    end?: number;
    id: string;
    room: string;
    version: number;
    kind: "lesson" | "quiz";
    title: string;
    format?:"Video"|"File"|"Text";videoUrl?:string;body?: string;
    questions?: Question[];
    seconds?: string;
    minutes?: string;
    pass?: string;
    term?: string;
    hidden?: boolean;
    type?: string;
    start?: number;
  };
export type Preview = {
  token?: string;
  mode: string;
  rows: {
    row: number;
    topic?: string;
    type: string;
    question: Question;
    errors: string[];
  }[];
  errors: string[];
  total: number;
  valid: number;
  points: number;
  mcq: number;
  tf: number;
  identification?: number;
};
export type Dashboard = {
  next: Partial<
    Record<
      "pending" | "requests" | "claims" | "finalize" | "active",
      import("./search").Destination
    >
  >;
  classes: number;
  students: number;
  active: number;
  pending: number;
  requests: number;
  claims: number;
  average: number | null;
  earned: number;
  redeemed: number;
  available: number;
  finalize: number;
  trend: { time: number; title: string; average: number }[];
  comparison: { name: string; average: number | null; earned: number }[];
  distribution: number[];
  submissions: number[];
  merits: { date: string; earned: number }[];
  engagement: { name: string; rate: number | null }[];
  recent: (import("./search").Destination & {
    title: string;
    time: number;
    tab: string;
  })[];
  upcoming: { title: string; time: number; room: string; id: string }[];
  topLessons: { title: string; count: number; room: string; id: string }[];
  outstanding: number;
};
