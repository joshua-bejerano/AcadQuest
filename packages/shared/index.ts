export type Question = {
  kind?: "identification";
  accepted?: string[];
  caseSensitive?: boolean;
  points?: number;
  feedback?: string;
  answerFeedback?: string[];
  fractions?: number[];
  prompt: string;
  choices: string[];
  key: number;
  tie: boolean;
};
export type Quiz = import("./access").Material &
  import("./access").WindowDates & {
    questionCount?: number;
    term?: string;
    type?: string;
    start?: number;
    id: string;
    title: string;
    end: number;
    seconds: number;
    pass: number;
    questions: Question[];
    final: boolean;
  };
export type Attempt = {
  student: string;
  quiz: string;
  until: number;
  order: number[];
  choices: number[][];
  answers: Record<number, number|string>;
  overrides?: Record<number,boolean>;
  review?: {prompt:string;response:string;correct:boolean;expected:string;earned:number;points:number;feedback?:string}[];
  version: number;
  possible?: number;
  score?: number;
  tie?: number;
  submitted?: number;
};
export type Claim = {
  id: string;
  student: string;
  title: string;
  cost: number;
  status: "pending" | "approved" | "rejected" | "cancelled" | "used";
  voucher?: string;
  expires: number;
  record?: string;
};
export type ClassSlot = {
  id: string;
  day: number;
  start: string;
  end: string;
};
export type AttendanceStatus = "Present" | "Absent" | "Late" | "Excused";
export type AttendanceRecord = {
  id: string;
  date: string;
  slot: ClassSlot;
  marks: { student: string; status: AttendanceStatus }[];
  updatedAt: number;
};
export type Room = {
  instructor?: string;
  instructorPhoto?: string;
  leaderboard?: { name: string; earned: number; self: boolean }[];
  id: string;
  name: string;
  code: string;
  year?: string;
  section?: string;
  semester?: string;
  schedule?: ClassSlot[];
  attendance?: AttendanceRecord[];
  owner: string;
  members: { id: string; name: string; active: boolean; photo?: string }[];
  lessons: (import("./access").WindowDates &
    import("./access").Material & {
      id: string;
      title: string;
      file?: string;
      supplements?: { file: string; fileName: string }[];
      format?:"Video"|"File"|"Text";videoUrl?:string;body: string;
      term?: string;
      done: string[];
    })[];
  quizzes: Quiz[];
  attempts: Attempt[];
  tasks: (import("./access").WindowDates &
    import("./access").Material & {
      id: string;
      title: string;
      instructions?: string;
      criteria?: string;
      due?: number;
      term?: string;
      work: (import("./access").Material & {
        submitted?: number;
        student: string;
        file?: string;
        text: string;
        grade?: number;
        feedback?: string;
      })[];
    })[];
  rewards: { id: string; title: string; cost: number; file?:string; fileName?:string; fileHidden?:boolean }[];
  claims: Claim[];
  ledger: {
    student: string;
    amount: number;
    reserved: number;
    ref: string;
    time: number;
  }[];
};
export function wallet(r: Room, id: string) {
  let earned = 0,
    spent = 0,
    reserved = 0;
  for (const e of r.ledger)
    if (e.student === id) {
      earned += Math.max(e.amount, 0);
      spent -= Math.min(e.amount, 0);
      reserved += e.reserved;
    }
  return {
    earned,
    spent,
    reserved,
    balance: earned - spent,
    available: earned - spent - reserved,
  };
}
