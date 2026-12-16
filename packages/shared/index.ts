export type Question = {
  prompt: string;
  choices: string[];
  key: number;
  tie: boolean;
};
export type Quiz = {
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
  answers: Record<number, number>;
  version: number;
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
export type Room = {
  id: string;
  name: string;
  code: string;
  owner: string;
  members: { id: string; name: string; active: boolean }[];
  lessons: {
    id: string;
    title: string;
    file?: string;
    body: string;
    done: string[];
  }[];
  quizzes: Quiz[];
  attempts: Attempt[];
  tasks: {
    id: string;
    title: string;
    work: {
      student: string;
      file?: string;
      text: string;
      grade?: number;
      feedback?: string;
    }[];
  }[];
  rewards: { id: string; title: string; cost: number }[];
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
