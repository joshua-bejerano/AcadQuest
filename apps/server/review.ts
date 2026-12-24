import mongoose from "mongoose";
import { newRoom, prepareAccount } from "./api.ts";
import { act, check } from "./domain.ts";

// Operator-only, one-time setup. Ordinary accounts follow the same sign-in
// and classroom permissions as all other users. Never reuse an existing user.
export async function provisionReviewAccounts() {
  const env = process.env;
  const instructor = await prepareAccount(
    {
      name: "Alex Rivera",
      email: env.REVIEW_INSTRUCTOR_EMAIL,
      password: env.REVIEW_INSTRUCTOR_PASSWORD,
    },
    true,
  );
  const student = await prepareAccount(
    {
      name: "Sam Santos",
      email: env.REVIEW_STUDENT_EMAIL,
      password: env.REVIEW_STUDENT_PASSWORD,
    },
    false,
  );
  check(env.REVIEW_INSTRUCTOR_PASSWORD !== env.REVIEW_STUDENT_PASSWORD);
  const data = newRoom(instructor.id, {
    name: "Introduction to Computing",
    section: "Demo",
  });
  act(data, student, "join", { code: data.code });
  act(data, instructor, "approveStudent", { id: student.id });
  act(data, instructor, "activity", {
    title: "Computing in daily life",
    instructions: "Describe one way you use a computer to solve a problem.",
  });
  act(data, instructor, "quiz", {
    title: "Computer basics",
    end: Date.now() + 365 * 86400000,
    seconds: 300,
    pass: 50,
    questions: [
      {
        prompt: "Which device is used to type text?",
        choices: ["Keyboard", "Speaker", "Monitor"],
        key: 0,
      },
      {
        prompt: "How many bits make one byte?",
        choices: ["Two", "Four", "Eight"],
        key: 2,
      },
    ],
  });
  act(data, instructor, "reward", { title: "Practice challenge", cost: 1 });
  const db = mongoose.connection.db!;
  await mongoose.connection.transaction(async (session) => {
    const users = db.collection("users");
    check(
      await users.findOne(
        { teacher: true, deletionRequestedAt: { $exists: false } },
        { session },
      ),
    );
    await users.insertMany([instructor, { ...student, emailVerified: true }], {
      session,
    });
    await db.collection("rooms").insertOne({ data, rev: 0 }, { session });
  });
}
