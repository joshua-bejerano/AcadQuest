import { captureMail } from "./mail.ts";
import {
  attendanceTarget,
  workspaceSearch,
  reviewItems,
} from "../packages/shared/search.ts";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { client } from "../packages/shared/client.ts";
import type { Draft, Preview, Dashboard } from "../packages/shared/teaching.ts";
import { once } from "node:events";
const mail = captureMail();
const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
process.env.MONGO_URI = mongo.getUri();
process.env.JWT_SECRET = randomUUID();
const { app, register } = await import("../apps/server/api.ts");
const server = app.listen(process.env.SIMULATOR ? 4295 : 0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + (server.address() as { port: number }).port;
function mobile() {
  let token = "";
  return () =>
    client(url, {
      get: async () => token,
      set: async (v) => {
        token = v;
      },
    });
}
try {
  const teacher = mobile(),
    student = mobile(),
    other = mobile()(),
    web = client(url);
  let t = teacher(),
    s = student();
  const credentials = {
    email: "alex@example.org",
    password: process.env.SIMULATOR ? process.env.SIMULATOR : randomUUID(),
  };
  await register({ ...credentials, name: "Alex Santos" }, true);
  await register(
    { ...credentials, email: "other@example.org", name: "Other Teacher" },
    true,
  );
  await other.login({ ...credentials, email: "other@example.org" });
  await web.login(credentials);
  assert.equal((await t.login(credentials)).teacher, true);
  t = teacher();
  assert.equal((await t.login()).teacher, true);
  const details = { email: "sam@example.org", password: credentials.password };
  const studentName =
    "Sam María Esperanza Isabel Concepción de los Reyes Santos Muñoz";
  mail.fail(true);
  await assert.rejects(s.call("register",{...details,name:studentName}),/send the verification email/);
  assert.equal(
    await mongoose.connection
      .db!.collection("users")
      .countDocuments({ email: details.email }),
    0,
  );
  mail.fail(false);
  await s.call("register", { ...details, name: studentName, teacher: true });
  const users = mongoose.connection.db!.collection("users");
  const firstToken = mail.link(details.email).hash.slice(1);
  const pending = await users.findOne({ email: details.email });
  assert(pending && pending.emailVerified === false && !pending.teacher);
  assert(!JSON.stringify(pending).includes(firstToken));
  const duplicate = {
    ...details,
    email: details.email.toUpperCase(),
    name: "New name",
  };
  const continued = await s.call("register", duplicate);
  assert.deepEqual(continued,{pending:true,retryAfter:60});
  assert.deepEqual(await s.call("register",{...duplicate,password:randomUUID()}),continued);
  assert.equal((await users.findOne({ id: pending.id }))?.name, studentName);
  assert.equal(mail.link(details.email).hash.slice(1), firstToken);
  await assert.rejects(s.login(details), /Verify your email/);
  assert.equal(
    await mongoose.connection
      .db!.collection("sessions")
      .countDocuments({ user: pending.id }),
    0,
  );
  const resend = () => s.call("verification/resend", { email: details.email });
  const verify = (token: string) => s.call("verify-email", { token });
  assert.equal((await resend()).retryAfter,60);
  assert.equal((await verify("invalid")).status, "invalid");
  await users.updateOne(
    { email: details.email },
    {
      $set: {
        "verification.expires": new Date(0),
        "verification.resendAt": new Date(0),
      },
    },
  );
  assert.equal((await verify(firstToken)).status, "expired");
  mail.fail(true);
  await assert.rejects(resend(),/send the verification email/);
  assert.equal(
    (await users.findOne({ email: details.email }))?.verification.hash,
    pending.verification.hash,
  );
  mail.fail(false);
  const count=mail.messages.length;
  await Promise.all([resend(),resend()]);
  assert.equal(mail.messages.length,count+1);
  const token = mail.link(details.email).hash.slice(1);
  assert.notEqual(token, firstToken);
  assert.equal((await verify(firstToken)).status, "invalid");
  const attempts = await Promise.all([verify(token), verify(token)]);
  assert.deepEqual(attempts.map((x) => x.status).sort(), [
    "invalid",
    "verified",
  ]);
  assert.equal(
    (await users.findOne({ email: details.email }))?.verification,
    undefined,
  );
  assert.deepEqual(await s.call("register",duplicate),continued);
  assert.equal((await s.login(details)).teacher, false);
  const browser = client(url);
  assert.equal((await browser.login(details)).teacher, false);
  await assert.rejects(browser.call("workspace"));
  await assert.rejects(browser.call("rooms", { name: "Forbidden" }));
  await browser.logout();
  console.log(
    "Verification delivery, cooldown, expiry, replacement and single use passed",
  );
  s = student();
  assert.equal((await s.login()).teacher, false);
  assert.equal((await t.call("analytics/dashboard")).average, null);
  const { id, code } = await web.call("rooms", {
    name: "Applied Mathematics · A",
    year: "2026",
    semester: "First",
  });
  const second = await t.call("rooms", { name: "Computer Science · B" });
  assert.notEqual(code, second.code);
  assert.equal(
    (await web.rooms()).find((r) => r.id === second.id)?.code,
    second.code,
  );
  assert.equal((await t.rooms()).find((r) => r.id === id)?.code, code);
  await s.call("rooms/" + code + "/join", {});
  const path = "rooms/" + id + "/";
  const person = (await t.rooms()).find((r) => r.id === id)!.members[0];
  assert(!person.active);
  await assert.rejects(s.call(path + "approveStudent", { id: person.id }));
  await t.call(path + "approveStudent", { id: person.id });
  assert.equal((await s.rooms())[0].code, "");
  const draft: Draft = {
    id: randomUUID(),
    kind: "quiz",
    title: "Midterm review",
    room: id,
    type: "Exam",
    term: "Midterm",
    questions: [],
    seconds: "600",
    minutes: "60",
    pass: "50",
    version: 0,
  };
  await web.call("editor", draft);
  const undecided = {
    ...draft,
    id: randomUUID(),
    questions: [
      { prompt: "Pick one", choices: ["A", "B"], key: -1, tie: false },
    ],
  };
  await t.call("editor", undecided);
  await assert.rejects(
    t.call("editor", { ...undecided, version: 1, publish: true }),
  );
  assert.equal(
    (await t.rooms()).find((room) => room.id === id)?.quizzes.length,
    0,
  );
  const getDraft = async (c = t): Promise<Draft | undefined> =>
    (await c.call("workspace")).drafts.find((x: Draft) => x.id === draft.id);
  const data = await t.call("assessments/import/template");
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(data);
  const sheet = book.getWorksheet("Questions")!;
  const endpoint = "assessments/" + draft.id + "/import/";
  async function preview(
    bytes: Uint8Array,
    version = 1,
    mode = "append",
    c = t,
    name = "Exam.xlsx",
  ): Promise<Preview> {
    const body = new FormData();
    body.append("file", new Blob([Uint8Array.from(bytes)]), name);
    body.append("mode", mode);
    body.append("version", String(version));
    return c.call(endpoint + "preview", body);
  }
  const encode = async () => new Uint8Array(await book.xlsx.writeBuffer());
  const confirm = (token?: string, replace = false, c = t) =>
    c.call(endpoint + "confirm", { token, replace });
  for (const c of [s, other]) {
    await assert.rejects(c.call("analytics/dashboard?room=" + id));
    await assert.rejects(preview(data, 1, "append", c));
  }
  await assert.rejects(s.call("assessments/import/template"));
  await assert.rejects(s.call("workspace"));
  await assert.rejects(preview(data, 1, "append", t, "test.xls"));
  await assert.rejects(preview(new Uint8Array(5242881)));
  await assert.rejects(preview(new Uint8Array([1, 2])));
  assert.equal((await preview(data)).total, 0);
  sheet.name = "Wrong";
  await assert.rejects(preview(await encode()), /Questions/);
  sheet.name = "Questions";
  sheet.getCell("A1").value = "Invalid";
  await assert.rejects(preview(await encode()), /column/);
  sheet.getCell("A1").value = "Question Type";
  const bad = [
    ["MCQ", "", "a", "b", "", "", "A", 1],
    ["MCQ", "Bad key", "a", "b", "", "", "D", 1],
    ["MCQ", "Duplicate", "a", "b", "", "", "B", 0],
    ["MCQ", "duplicate", "a", "b", "", "", "B", 1],
    ["ESSAY", "Essay", "", "", "", "", "", 1],
    ["TRUE_FALSE", "Boolean", "False", "True", "", "", "Y", 1],
    ["MCQ", { formula: "1+1" }, "x", "y", "", "", "A", 1],
    ["MCQ", "Choices", "aaa", "AAA", "", "", "A", 1],
    ["MCQ", "Weights", "A", "B", "", "", "A", 2],
  ];
  bad.forEach((row, i) => (sheet.getRow(i + 2).values = row));
  const invalid = await preview(await encode());
  assert.equal(invalid.valid, 0);
  assert.equal(invalid.total, bad.length);
  assert(!invalid.token);
  for (let i = 0; i < 101; i++)
    sheet.getRow(i + 2).values =
      i % 2
        ? ["TRUE_FALSE", "Statement " + i, "", "", "", "", "true", 1]
        : ["MCQ", "Question " + i, "One", "Two", "", "", "A", 1];
  assert(!(await preview(await encode())).token);
  for (let i = 52; i <= 102; i++) sheet.getRow(i).values = [];
  const bytes = await encode();
  const p = await preview(bytes);
  assert.equal(p.valid, 50);
  assert.equal(p.tf, 25);
  assert.equal(p.mcq, 25);
  assert.equal((await getDraft())?.questions?.length, 0);
  await assert.rejects(confirm(p.token, false, other));
  await assert.rejects(confirm(p.token, false, s));
  await web.call("editor", {
    ...draft,
    version: 1,
    questions: [
      { prompt: "Manual", key: 0, choices: ["One", "Two"], tie: false },
    ],
  });
  await assert.rejects(confirm(p.token), /changed/);
  assert.equal((await getDraft())?.questions?.length, 1);
  const append = await preview(bytes, 2);
  await confirm(append.token);
  assert.equal((await getDraft(web))?.questions?.length, 51);
  assert(!(await preview(bytes, 3)).token);
  const replace = await preview(bytes, 3, "replace", web);
  await assert.rejects(confirm(replace.token));
  assert.equal((await getDraft())?.questions?.length, 51);
  const outcomes = await Promise.allSettled([
    confirm(replace.token, true),
    confirm(replace.token, true),
  ]);
  assert.equal(outcomes.filter((x) => x.status === "fulfilled").length, 1);
  const saved = await getDraft();
  assert.equal(saved?.questions?.length, 50);
  assert.deepEqual(saved, await getDraft(web));
  console.log(
    "Classroom synchronization, roles, validation, concurrent edits and 50-question import passed",
  );
  await t.call("editor", { ...saved, publish: true });
  await assert.rejects(preview(bytes, 4));
  assert.equal(await getDraft(), undefined);
  const q = { id: draft.id };
  const studentRoom = (await s.rooms())[0];
  assert.equal(studentRoom.instructor, "Alex Santos");
  assert.equal(studentRoom.quizzes[0].questionCount, 50);
  assert.deepEqual(studentRoom.quizzes[0].questions, []);
  assert.deepEqual(studentRoom.leaderboard, [
    { name: "You", earned: 0, self: true },
  ]);
  await s.call(path + "start", q);
  assert((await s.rooms())[0].quizzes[0].questions.every((x) => !("key" in x)));
  for (let i = 0; i < 50; i++)
    await s.call(path + "answer", {
      ...q,
      version: i,
      question: i,
      choice: i < 40 ? 0 : 1,
    });
  await s.call(path + "submit", { ...q, version: 50 });
  await t.call(path + "close", q);
  await t.call(path + "finalize", q);
  const getRoom = async () => (await web.rooms()).find((x) => x.id === id)!;
  assert.equal((await getRoom()).attempts[0].score, 40);
  assert.equal((await getRoom()).ledger[0].amount, 1);
  await t.call(path + "quiz", {
    title: "Practice",
    term: "Final",
    seconds: 60,
    minutes: 10,
    pass: 80,
    questions: [saved!.questions![0]],
  });
  const quick = { id: (await getRoom()).quizzes[1].id };
  await s.call(path + "start", quick);
  await s.call(path + "submit", { ...quick, version: 0 });
  const identification={kind:"identification",prompt:"Capital of Japan",choices:[],key:-1,tie:true,accepted:["Tokyo","Tokyo City"]};
  const exam={title:"Identification",type:"Exam",seconds:60,pass:80,minutes:10,questions:[identification]};
  await assert.rejects(t.call(path+"quiz",{...exam,questions:[{...identification,accepted:["Tokyo"," tokyo "]}]}));
  await t.call(path+"quiz",exam);
  const examId=(await getRoom()).quizzes.at(-1)!.id;
  await s.call(path+"start",{id:examId});
  const active=(await s.rooms())[0].quizzes.find(x=>x.id===examId)!;
  assert(!JSON.stringify(active).includes("Tokyo"));
  await assert.rejects(s.call(path+"answer",{id:examId,question:0,choice:0,version:0}));
  await s.call(path+"answer",{id:examId,question:0,answer:"  ToKYo   CITY ",version:0});
  await s.call(path+"submit",{id:examId,version:1});
  const result=async()=>(await s.rooms())[0].attempts.find(x=>x.quiz===examId)!;
  const scored=await result();
  assert.equal(scored.score,1);assert.equal(scored.tie,1);assert(!scored.review);
  const mark={id:examId,question:0,student:scored.student,version:1,correct:false};
  await assert.rejects(s.call(path+"markAnswer",mark));
  await t.call(path+"markAnswer",mark);
  assert.equal((await result()).score,0);
  await assert.rejects(t.call(path+"markAnswer",mark));
  await t.call(path+"close",{id:examId});
  assert.equal((await result()).review?.[0].correct,false);
  await t.call(path+"finalize",{id:examId});
  await assert.rejects(t.call(path+"markAnswer",{...mark,version:2,correct:true}));
  await t.call(path+"deleteExam",{id:examId});
  const weighted={...identification,points:4,caseSensitive:true,fractions:[100,50],feedback:"Read the notes.",answerFeedback:["Correct","Partial credit"]};
  await t.call(path+"quiz",{...exam,questions:[weighted,{...weighted,prompt:"Another capital question"}]});
  const id2=(await getRoom()).quizzes.at(-1)!.id;
  await s.call(path+"start",{id:id2});
  const liveQuiz=(await s.rooms())[0].quizzes.find(x=>x.id===id2)!;
  assert(!JSON.stringify(liveQuiz).includes("Partial credit"));
  await s.call(path+"answer",{id:id2,question:0,answer:"Tokyo   City",version:0});
  await s.call(path+"answer",{id:id2,question:1,answer:"tokyo",version:1});
  await s.call(path+"submit",{id:id2,version:2});
  const weightedResult=async()=>(await s.rooms())[0].attempts.find(x=>x.quiz===id2)!;
  assert.equal((await weightedResult()).score,2);
  assert.equal((await weightedResult()).possible,8);
  await t.call(path+"markAnswer",{...mark,id:id2,version:2,correct:true});
  assert.equal((await weightedResult()).score,4);
  await t.call(path+"close",{id:id2});
  assert.equal((await weightedResult()).review!.find(x=>x.prompt===weighted.prompt)?.feedback,"Read the notes.\nPartial credit");
  await t.call(path+"finalize",{id:id2});
  await t.call(path+"deleteExam",{id:id2});
  await t.call(path + "activity", {
    title: "Probability journal",
    due: Date.now() - 1000,
  });
  const task = { id: (await getRoom()).tasks[0].id };
  await s.call(path + "turnIn", { ...task, text: "Work" });
  const summary = (await t.call("rooms?summary=1")) as Awaited<
    ReturnType<typeof getRoom>
  >[];
  const review = reviewItems(summary).find((x) => x.value.id === task.id);
  assert.deepEqual(review?.value, {
    room: id,
    section: "Activities",
    id: task.id,
    student: person.id,
  });
  const dashboard: Dashboard = await t.call("analytics/dashboard");
  assert.deepEqual(dashboard.next.pending, review?.value);
  const signal = new AbortController().signal;
  const suggestions = await workspaceSearch(summary, true)(
    "probability journal",
    signal,
  );
  assert.deepEqual(suggestions[0].value, {
    room: id,
    section: "Activities",
    id: task.id,
  });
  await t.call(path + "grade", {
    ...task,
    student: person.id,
    grade: 92,
    feedback: "Well explained",
  });
  assert.equal((await s.rooms())[0].tasks[0].work[0].grade, 92);
  const lesson = {
    title: "Introduction",
    body: "Review this lesson",
    term: "Midterm",
  };
  const lessonUpload = new FormData();
  lessonUpload.append("payload", JSON.stringify(lesson));
  lessonUpload.append(
    "file",
    new Blob([Buffer.from("%PDF-1.7\n%%EOF")]),
    "introduction.pdf",
  );
  await t.call(path + "lesson", lessonUpload);
  const date = new Date().toISOString().slice(0, 10);
  const slot = {
    id: randomUUID(),
    day: new Date(date + "T00:00:00Z").getUTCDay(),
    start: "09:00",
    end: "10:00",
  };
  await t.call(path + "scheduleSlots", { slots: [slot] });
  await assert.rejects(
    t.call(path + "scheduleSlots", {
      slots: [slot, { ...slot, id: randomUUID() }],
    }),
    /overlap/,
  );
  await assert.rejects(
    t.call(path + "scheduleSlots", { slots: [], previousIds: [] }),
    /changed/,
  );
  await assert.rejects(
    t.call(path + "scheduleSlots", {
      slots: [{ ...slot, start: "10:00", end: "09:00" }],
    }),
  );
  await assert.rejects(other.call(path + "scheduleSlots", { slots: [slot] }));
  await assert.rejects(
    s.call(path + "saveAttendance", {
      date,
      slotId: slot.id,
      marks: [{ student: person.id, status: "Present" }],
    }),
  );
  await t.call(path + "saveAttendance", {
    date,
    slotId: slot.id,
    marks: [{ student: person.id, status: "Present" }],
  });
  const firstRecord = (await t.rooms()).find((r) => r.id === id)!
    .attendance![0];
  await assert.rejects(
    t.call(path + "saveAttendance", {
      date,
      slotId: slot.id,
      expectedUpdatedAt: null,
      marks: firstRecord.marks,
    }),
    /changed/,
  );
  const expectedUpdatedAt = firstRecord.updatedAt;
  await t.call(path + "saveAttendance", {
    date,
    slotId: slot.id,
    expectedUpdatedAt,
    marks: [{ student: person.id, status: "Late" }],
  });
  await assert.rejects(
    t.call(path + "saveAttendance", {
      date,
      slotId: slot.id,
      marks: [{ student: person.id, status: "Unknown" }],
    }),
  );
  await assert.rejects(
    t.call(path + "saveAttendance", {
      date,
      slotId: slot.id,
      marks: [],
    }),
  );
  await assert.rejects(
    t.call(path + "saveAttendance", {
      date,
      slotId: slot.id,
      expectedUpdatedAt,
      marks: firstRecord.marks,
    }),
    /changed/,
  );
  const attendanceRoom = (await t.rooms()).find((room) => room.id === id)!;
  assert.equal(attendanceRoom.attendance?.length, 1);
  assert.equal(attendanceRoom.attendance?.[0].marks[0].status, "Late");
  const hit = (
    await workspaceSearch([attendanceRoom], true)("attendance", signal)
  ).find((x) => x.value.section === "Attendance");
  assert.equal(hit?.value.id, firstRecord.id);
  assert.deepEqual(attendanceTarget(attendanceRoom, hit?.value.id), {
    date,
    slot: slot.id,
  });
  assert.equal(attendanceTarget(attendanceRoom, "deleted"), undefined);
  const studentSearch = workspaceSearch([attendanceRoom], false);
  assert.deepEqual(await studentSearch("attendance", signal), []);
  assert.deepEqual(await studentSearch(studentName.toLowerCase(), signal), []);
  const hidden = {
    ...attendanceRoom,
    tasks: attendanceRoom.tasks.map((t) => ({ ...t, hidden: true })),
  };
  assert.deepEqual(
    await workspaceSearch([hidden], false)("probability journal", signal),
    [],
  );
  const excelData = (await web.call(
    "attendance/" + id + "/export.xlsx?date=" + date,
  )) as Uint8Array;
  const attendanceBook = new ExcelJS.Workbook();
  await attendanceBook.xlsx.load(Uint8Array.from(excelData).buffer);
  assert.equal(
    attendanceBook.getWorksheet("Attendance")?.getCell("C5").value,
    studentName,
  );
  assert.equal(
    attendanceBook.getWorksheet("Attendance")?.getCell("D5").value,
    "Late",
  );
  const pdfData = (await web.call(
    "attendance/" + id + "/export.pdf?student=" + person.id,
  )) as Uint8Array;
  assert.match(
    Buffer.from(pdfData).toString(),
    /Present 0    Absent 0    Late 1    Excused 0/,
  );
  assert.match(Buffer.from(pdfData).toString(), /Late +Sam Mar\\355a/);
  assert.match(Buffer.from(pdfData).toString(), / {39}.*Mu\\361oz/);
  assert.match(
    String(attendanceBook.getWorksheet("Attendance")?.getCell("A3").value),
    /Late 1/,
  );
  assert.equal(Buffer.from(pdfData).subarray(0, 8).toString(), "%PDF-1.4");
  await assert.rejects(other.call("attendance/" + id + "/export.pdf"));
  const replacement = { ...slot, id: randomUUID() };
  await t.call(path + "scheduleSlots", { slots: [replacement] });
  await assert.rejects(
    t.call(path + "saveAttendance", {
      date,
      slotId: replacement.id,
      marks: firstRecord.marks,
    }),
    /already exists/,
  );
  await t.call(path + "saveAttendance", {
    date,
    slotId: slot.id,
    expectedUpdatedAt: attendanceRoom.attendance![0].updatedAt,
    marks: [{ student: person.id, status: "Excused" }],
  });
  const edited = (await web.rooms()).find((r) => r.id === id)!.attendance!;
  assert.equal(edited.length, 1);
  assert.equal(edited[0].marks[0].status, "Excused");
  await t.call(path + "reward", { title: "Extension", cost: 1 });
  await t.call(path + "reward", { title: "Extension", cost: 1 });
  await s.call(path + "request", { id: (await getRoom()).rewards[0].id });
  const report = async (query = ""): Promise<Dashboard> =>
    web.call("analytics/dashboard?" + query);
  const all = await report();
  assert.equal(all.average, 40);
  assert.equal(all.claims, 1);
  assert.equal(all.available, 0);
  assert.deepEqual(all.distribution, [1, 0, 0, 1, 0]);
  assert.deepEqual(all.submissions, [0, 0, 1, 0]);
  assert.equal(
    (await report("term=Midterm&type=Exam&year=2026&semester=First")).average,
    80,
  );
  assert.equal((await report("term=Final")).average, 0);
  assert.equal((await report("room=" + second.id)).average, null);
  assert.equal((await report("to=2000-01-01")).average, null);
  assert.deepEqual(all, await t.call("analytics/dashboard"));
  const lessonId = (await getRoom()).lessons[0].id;
  const lessonFile = (await getRoom()).lessons[0].file!;
  await t.call(path + "deleteLesson", { id: lessonId });
  assert.equal((await getRoom()).lessons.length, 0);
  assert.equal(
    await mongoose.connection.db!.collection("materials").countDocuments({
      id: lessonFile,
    }),
    0,
  );
  await t.call(path + "deleteActivity", { id: task.id });
  assert.equal((await getRoom()).tasks.length, 0);
  await t.call(path + "deleteExam", q);
  assert.equal(
    (await getRoom()).quizzes.some((item) => item.id === q.id),
    false,
  );
  assert.equal(
    (await getRoom()).attempts.some((item) => item.quiz === q.id),
    false,
  );
  assert.equal(
    (await getRoom()).ledger.some((entry) => entry.ref === q.id),
    false,
  );
  await t.call(path + "deleteQuiz", quick);
  assert.equal(
    (await getRoom()).quizzes.some((item) => item.id === quick.id),
    false,
  );
  assert.equal(
    (await getRoom()).attempts.some((item) => item.quiz === quick.id),
    false,
  );
  await assert.rejects(s.call(path + "deleteClass", {}));
  await assert.rejects(other.call(path + "deleteClass", {}));
  await web.call(path + "deleteClass", {});
  assert.equal(
    (await web.rooms()).some((room) => room.id === id),
    false,
  );
  assert.equal(
    (await s.rooms()).some((room) => room.id === id),
    false,
  );
  console.log(
    "Publication, grading, merits, submissions, analytics and filters passed",
  );
  if (process.env.SIMULATOR) {
    console.log("Simulator API ready");
    await new Promise<void>((resolve) =>
      process.once("SIGTERM", () => resolve()),
    );
  }
  await s.logout();
  await t.logout();
  await assert.rejects(t.login());
} finally {
  server.close();
  await mongoose.disconnect();
  await mongo.stop();
}
