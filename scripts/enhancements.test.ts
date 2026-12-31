import { captureMail } from "./mail.ts";
import { mixedPdf, mixedWord } from "./pageFixtures.ts";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import assert from "node:assert/strict";
import request from "supertest";
import ExcelJS from "exceljs";
import JSZip from "jszip";
import {
  fromLocal,
  localTime,
  setAcademicZone,
  statusOf,
  lessonLabel,
  displayTime,
} from "../packages/shared/access.ts";

assert.equal(fromLocal("2027-01-01T08:00"), Date.UTC(2027, 0, 1));
assert.equal(localTime(Date.UTC(2027, 0, 1)), "2027-01-01T08:00");
setAcademicZone("America/New_York");
assert(Number.isNaN(fromLocal("2027-03-14T02:30")));
setAcademicZone("Asia/Manila");
assert.equal(statusOf({ start: 123, end: 124 }, 124), "Closed");
assert.equal(lessonLabel({start:5000,publishedAt:1000},2000), "Scheduled for " + displayTime(5000));
assert.equal(lessonLabel({start:5000,publishedAt:1000},5000), "Published " + displayTime(1000));
assert.equal(lessonLabel({}, 1000), "Publication date unavailable");
const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
try {
  process.env.JWT_SECRET = randomUUID();
  process.env.MONGO_URI = mongo.getUri();
  process.env.WEB_ORIGIN = "http://127.0.0.1:5201";
  const { app, register } = await import("../apps/server/api.ts");
  const api = request(app);
  const password = process.env.AQ_SIM_PASSWORD || randomUUID();
  const mail = captureMail();
  process.env.CLIENT_URL = process.env.WEB_ORIGIN;
  const signup = { name: "Student", email: "signup@example.org", password };
  const signUp = () => api.post("/api/v1/register");
  const browser = (path: string) =>
    api.post("/api/v1/" + path).set("Origin", process.env.WEB_ORIGIN!);
  const discover = await browser("refresh/session").send({}).expect(200);
  assert.equal(discover.body.instructorSetup, true);
  const denied = await browser("instructor-setup")
    .set("X-Forwarded-Host", "localhost")
    .send({ checkOnly: true })
    .expect(403);
  assert.equal(denied.body.code, "SETUP_FORBIDDEN");
  const forbidden = await signUp()
    .set("Origin", "https://example.org")
    .send(signup)
    .expect(403);
  assert.equal(forbidden.body.code, "ORIGIN_FORBIDDEN");
  await signUp().type("form").send(signup).expect(415);
  const badJSON = await signUp().type("json").send("{").expect(400);
  assert.equal(badJSON.body.code, "INVALID_JSON");
  const invalid = await signUp()
    .send({ name: " ", email: "invalid", password: "short" })
    .expect(400);
  assert.deepEqual(invalid.body.fields.sort(), ["email", "name", "password"]);
  const key = process.env.RESEND_API_KEY!;
  delete process.env.RESEND_API_KEY;
  const missing = await signUp().send(signup).expect(503);
  assert.equal(missing.body.code, "EMAIL_NOT_CONFIGURED");
  process.env.RESEND_API_KEY = key;
  process.env.CLIENT_URL = "https://other.example.org";
  const wrongOrigin = await signUp().send(signup).expect(503);
  assert.equal(wrongOrigin.body.code, "EMAIL_NOT_CONFIGURED");
  process.env.CLIENT_URL = process.env.WEB_ORIGIN;
  mail.fail(true);
  const failed = await signUp().send(signup).expect(503);
  assert(failed.body.error && !failed.body.pending);
  assert.equal(
    await mongoose.connection
      .db!.collection("users")
      .countDocuments({ email: signup.email }),
    0,
  );
  mail.fail(false);
  console.log(
    "Setup discovery, denied origins, malformed fields, configuration errors and delivery rollback passed",
  );
  async function login(name: string, teacher: boolean) {
    const input = {
      email: name + "@example.org",
      name: name === "teacher" ? "Sam Perez" : "Alex Rivera",
      password,
    };
    await register(input, teacher);
    const { body } = await api.post("/api/v1/login").send(input).expect(200);
    const auth = "Bearer " + body.token;
    const post = (path: string, data: object = {}, status = 200) =>
      api
        .post("/api/v1/" + path)
        .set("Authorization", auth)
        .send(data)
        .expect(status);
    const get = (path: string, status = 200) =>
      api
        .get("/api/v1/" + path)
        .set("Authorization", auth)
        .expect(status);
    const file = (
      path: string,
      bytes: Buffer,
      filename: string,
      data?: object,
      status = 200,
    ) => {
      const req = api.post("/api/v1/" + path).set("Authorization", auth);
      if (data) req.field("payload", JSON.stringify(data));
      return req.attach("file", bytes, filename).expect(status);
    };
    return { post, get, file, id: body.id };
  }
  const t = await login("teacher", true),
    s = await login("student", false),
    other = await login("other", true);
  let room = (
    await t.post("rooms", {
      name: "Applied Mathematics",
      section: "Section A",
    })
  ).body;
  const path = "rooms/" + room.id + "/";
  const originalCode = room.code;
  const invitation = await s.get("rooms/invitation/" + originalCode);
  assert.equal(invitation.body.section, "Section A");
  assert.equal(invitation.body.enrollment, "available");
  await other.post(path + "regenerateCode", {}, 400);
  await t.post(path + "regenerateCode");
  room = (await t.get("rooms")).body[0];
  assert.notEqual(room.code, originalCode);
  await s.get("rooms/invitation/" + originalCode, 400);
  assert.equal(
    (await s.get("rooms/invitation/" + room.code)).body.name,
    "Applied Mathematics",
  );
  const visibility = (
    id: string,
    hidden: boolean,
    scope = "content",
    student?: string,
  ) => t.post(path + "visibility", { id, hidden, scope, student });
  const read = async (actor = t) => (await actor.get("rooms")).body[0];
  await s.post("rooms/" + room.code + "/join");
  await t.post(path + "approveStudent", { id: s.id });
  await t.post("navigation", { compact: true });
  assert.equal((await t.get("workspace")).body.profile.compact, true);
  await t.post("navigation", { compact: false });
  await s.get("banks", 400);
  await s.get("banks/template/xml", 400);
  const a = (await t.post("banks", { name: "Foundations" })).body.id,
    b = (await t.post("banks", { name: "Practice" })).body.id;
  await t.post("banks", { name: " FOUNDATIONS " }, 400);
  const bank = "banks/" + a + "/";
  const inspect = async (id = a) =>
    (await t.get("banks/questions?banks=" + id)).body;
  const shortBank=(await t.post("banks",{name:"Short answers"})).body.id;
  const shortPath="banks/"+shortBank+"/";
  const xml=Buffer.from(`<quiz><question type="shortanswer"><questiontext format="html"><text><![CDATA[<p>Language &amp; runtime?</p>]]></text></questiontext><defaultgrade>4</defaultgrade><usecase>1</usecase><generalfeedback><text>Check spelling.</text></generalfeedback><answer fraction="100"><text>JavaScript</text><feedback><text>Right!</text></feedback></answer><answer fraction="50"><text>JS</text><feedback><text>Expand this</text></feedback></answer></question></quiz>`);
  const shortPreview=(await t.file(shortPath+"preview",xml,"test.xml")).body;
  assert.equal(shortPreview.identification,1);
  assert.equal(shortPreview.points,4);
  await t.post(shortPath+"confirm",{token:shortPreview.token});
  const stored=(await inspect(shortBank)).rows[0];
  assert.equal(stored.type,"SHORTANSWER");
  assert.equal(stored.prompt,"Language & runtime?");
  assert.deepEqual(stored.accepted,["JavaScript","JS"]);
  assert.deepEqual(stored.fractions,[100,50]);
  assert.equal(stored.caseSensitive,true);
  await other.get(shortPath+"export",400);
  const exported=await t.get(shortPath+"export");
  const roundTrip=(await t.file(bank+"preview",Buffer.from(exported.text??exported.body),"export.xml")).body;
  assert.deepEqual(roundTrip.rows[0].question,shortPreview.rows[0].question);
  const picked=(await t.post("banks/select",{banks:[shortBank],ids:[],MCQ:0,TRUE_FALSE:0,SHORTANSWER:1})).body[0];
  assert.deepEqual(picked.answerFeedback,["Right!","Expand this"]);
  assert.equal(picked.feedback,"Check spelling.");
  const types = ["txt", "xml", "xlsx"];
  for (const ext of types) {
    const template = await t.get("banks/template/" + ext);
    let bytes = Buffer.from(template.text ?? template.body);
    if (ext === "xlsx") {
      const book = new ExcelJS.Workbook();
      await book.xlsx.load(Uint8Array.from(bytes).buffer);
      book.getWorksheet("Questions")!.getRow(2).values = [
        "MCQ",
        "What is 2 + 5?",
        7,
        9,
        "",
        "",
        "A",
        1,
        "",
        "",
        "Addition",
      ];
      bytes = Buffer.from(await book.xlsx.writeBuffer());
    }
    const name = "Review." + ext;
    const target = ext === "xml" ? "banks/" + b + "/" : bank;
    const preview = (await t.file(target + "preview", bytes, name)).body;
    assert(preview.token, JSON.stringify(preview));
    await other.post(target + "confirm", { token: preview.token }, 400);
    await t.post(target + "confirm", { token: preview.token });
    await t.post(target + "confirm", { token: preview.token }, 400);
    const dup = (await t.file(target + "preview", bytes, name)).body;
    assert(!dup.token && dup.rows[0].errors.join().includes("Duplicate"));
  }
  await t.file(
    bank + "preview",
    Buffer.from("<!DOCTYPE quiz><quiz/>"),
    "d.xml",
    undefined,
    400,
  );
  const bad = (
    await t.file(
      bank + "preview",
      Buffer.from("Prompt?\nA. One\nA. One\nANSWER: C"),
      "bad.txt",
    )
  ).body;
  assert(!bad.token && bad.rows[0].errors.length);
  const q = (await inspect()).rows.find((q: any) => q.topic === "Addition");
  assert(q);
  await other.post(bank + "question", q, 400);
  assert.equal((await other.get("banks/questions?banks=" + a)).body.total, 0);
  const select = { banks: [a, b], ids: [q.id], MCQ: 1, TRUE_FALSE: 1 };
  const questions = (await t.post("banks/select", select)).body;
  assert.equal(questions.length, 3);
  assert.equal(new Set(questions.map((x: any) => x.prompt)).size, 3);
  await t.post("banks/select", { ...select, MCQ: 6 }, 400);
  await s.post("banks/select", select, 400);
  await other.post("banks/select", select, 400);
  const now = Date.now(),
    future = { start: now + 86400000, end: now + 172800000 };
  const quiz = {
    id: randomUUID(),
    room: room.id,
    kind: "quiz",
    title: "Practice quiz",
    questions,
    version: 0,
    publish: true,
    seconds: "300",
    pass: "60",
    ...future,
  };
  await t.post("editor", quiz);
  await t.post(bank + "question", { ...q, prompt: "How much is 3 + 4?" });
  assert.equal((await read()).quizzes[0].questions[0].prompt, "What is 2 + 5?");
  await s.post(path + "start", { id: quiz.id }, 400);
  const access = { start: now - 60000, end: now + 3600000 };
  await t.post(path + "scheduleQuiz", { id: quiz.id, ...access });
  await s.post(
    path + "visibility",
    { id: quiz.id, hidden: true, scope: "content" },
    400,
  );
  await other.post(
    path + "visibility",
    { id: quiz.id, hidden: true, scope: "content" },
    400,
  );
  await t.post(
    path + "visibility",
    { id: quiz.id, hidden: "false", scope: "content" },
    400,
  );
  await visibility(quiz.id, true);
  await s.post(path + "start", { id: quiz.id }, 400);
  await visibility(quiz.id, false);
  await s.post(path + "start", { id: quiz.id });
  const before = (await read()).attempts[0];
  await visibility(quiz.id, true);
  assert.equal((await read(s)).quizzes.length, 0);
  assert.equal((await read(s)).attempts.length, 0);
  await s.post(
    path + "answer",
    { id: quiz.id, version: 0, question: 0, choice: 0 },
    400,
  );
  await s.post(path + "submit", { id: quiz.id, version: 0 }, 400);
  await visibility(quiz.id, false);
  assert.deepEqual((await read(s)).attempts[0], before);
  await t.post(path + "scheduleQuiz", {
    id: quiz.id,
    ...access,
    end: now + 7200000,
  });
  assert.deepEqual((await read()).attempts[0], before);
  assert.equal((await read(s)).quizzes[0].questions[0].key, undefined);
  await s.post(path + "answer", {
    id: quiz.id,
    choice: questions[0].key,
    question: 0,
    version: 0,
  });
  await s.post(path + "submit", { id: quiz.id, version: 1 });
  await t.post(path + "scheduleQuiz", { id: quiz.id, ...future });
  assert.equal((await read()).attempts[0].score, 1);
  const lesson = {
    id: randomUUID(),
    room: room.id,
    kind: "lesson",
    title: "Number patterns",
    body: "Explore sequences and growth.",
    version: 0,
    ...future,
  };
  const pdf = Buffer.from("%PDF-1.7\n%%EOF");
  await t.post("editor", { ...lesson, publish: true }, 400);
  await t.file(
    "editor",
    Buffer.from("not a ZIP archive"),
    "broken.docx",
    lesson,
    400,
  );
  await t.file("editor", pdf, "notes.pdf", lesson);
  const toggleDraft = {
    id: lesson.id,
    version: 1,
    scope: "content",
    hidden: true,
  };
  await other.post("editor/visibility", toggleDraft, 400);
  await t.post("editor/visibility", toggleDraft);
  await t.post("editor/visibility", toggleDraft, 400);
  await t.post("editor", { ...lesson, version: 2, publish: true });
  assert.equal((await read(s)).lessons.length, 0);
  await visibility(lesson.id, false);
  assert.equal((await read(s)).lessons[0].body, "");
  await s.post(path + "complete", { id: lesson.id }, 400);
  const filePath = "files/" + room.id + "/" + lesson.id;
  await s.post(filePath, {}, 400);
  const update = async () => ({
    ...lesson,
    ...access,
    publish: true,
    original: JSON.stringify((await read()).lessons[0]),
  });
  await t.post("editor", await update());
  await visibility(lesson.id, true);
  await s.post(path + "complete", { id: lesson.id }, 400);
  await s.post(filePath, {}, 400);
  await t.post(filePath);
  await visibility(lesson.id, false);
  await s.post(path + "complete", { id: lesson.id });
  const addDocument = { addDocument: true };
  await s.file(filePath, pdf, "denied.pdf", addDocument, 400);
  await t.file(filePath, pdf, "practice.pdf", addDocument);
  const supplement = (await read(s)).lessons[0].supplements![0].file;
  const extraURL = (await s.post(filePath, { supplement })).body.url;
  await api.get(extraURL).expect(200);
  await s.post(filePath, { removeDocument: supplement, removeFile: true }, 400);
  const url = (await s.post(filePath)).body.url;
  // Recheck verification for sessions and tickets issued before a status change.
  const accounts = mongoose.connection.db!.collection("users");
  const credentials = { email: "student@example.org", password };
  const web = request.agent(app);
  await web.post("/api/v1/login").send(credentials).expect(200);
  const mobile = await api
    .post("/api/v1/login")
    .send({ ...credentials, mobile: true })
    .expect(200);
  await accounts.updateOne({ id: s.id }, { $unset: { emailVerified: "" } });
  await s.get("rooms", 401);
  await api.get(url).expect(401);
  await api.post("/api/v1/login").send(credentials).expect(403);
  await web
    .post("/api/v1/refresh/session")
    .set("Origin", process.env.WEB_ORIGIN)
    .send({})
    .expect(200, { authenticated: false });
  await api
    .post("/api/v1/refresh")
    .send({ mobile: true, refresh: mobile.body.refresh })
    .expect(401);
  await api
    .post("/api/v1/verification/resend")
    .send({ email: credentials.email })
    .expect(200);
  const verified = await api
    .post("/api/v1/verify-email")
    .send({ token: mail.link(credentials.email).hash.slice(1) })
    .expect(200);
  assert.equal(verified.body.status, "verified");
  const pdfViewer = await api.get(url + "?viewer=pdfjs").expect(200);
  assert.match(
    pdfViewer.headers["content-security-policy"],
    /script-src 'self' 'nonce-/,
  );
  assert.match(pdfViewer.text, /pdfjs\/viewer\.mjs/);
  const renderer = await api.get("/api/v1/pdfjs/viewer.mjs").expect(200);
  assert.match(renderer.text, /inline=1/);
  await api
    .get("/api/v1/pdfjs/pdf.mjs")
    .set("Origin", "http://localhost:4000")
    .expect(200)
    .expect("Access-Control-Allow-Origin", "*")
    .expect("Content-Type", /javascript/);
  await api
    .get("/api/v1/pdfjs/pdf.worker.mjs")
    .set("Origin", "null")
    .expect(200)
    .expect("Access-Control-Allow-Origin", "*")
    .expect("Content-Type", /javascript/);
  await api
    .get(url + "?inline=1")
    .set("Origin", "http://localhost:4000")
    .expect(200)
    .expect("Access-Control-Allow-Origin", "*");
  const download = await api
    .get(url)
    .buffer(true)
    .parse((res, done) => {
      const chunks: Buffer[] = [];
      res.on("data", (b) => chunks.push(Buffer.from(b)));
      res.on("end", () => done(null, Buffer.concat(chunks)));
    })
    .expect(200);
  assert.equal(Buffer.from(download.body).toString(), pdf.toString());
  await visibility(lesson.id, true, "file");
  await api.get(url).expect(400);
  await api.get(url + "?viewer=pdfjs").expect(400);
  await s.post(filePath, {}, 400);
  const noFile = (await read(s)).lessons[0];
  assert.equal(noFile.body, lesson.body);
  assert.equal(noFile.supplements, undefined);
  await api.get(extraURL).expect(400);
  assert(!noFile.file && !noFile.fileName);
  await visibility(lesson.id, true);
  await visibility(lesson.id, false);
  await s.post(filePath, {}, 400);
  await visibility(lesson.id, false, "file");
  await s.post(filePath);
  await t.post(filePath, { removeDocument: supplement, removeFile: true });
  await api.get(extraURL).expect(400);
  assert.deepEqual((await read(s)).lessons[0].done, [s.id]);
  const count = () =>
    mongoose.connection.db!.collection("materials").countDocuments();
  await other.post(filePath, {}, 400);
  await t.file("editor", Buffer.from("fake"), "wrong.pdf", await update(), 400);
  await t.file("editor", pdf, "same.pdf", await update());
  assert.equal(await count(), 1);
  await t.file(
    "editor",
    Buffer.from("%PDF-1.7\nNew\n%%EOF"),
    "new.pdf",
    await update(),
  );
  await api.get(url).expect(400);
  assert.equal(await count(), 1);
  await t.post("editor", { ...(await update()), removeFile: true }, 400);
  assert.equal(await count(), 1);
  assert((await read()).lessons[0].file);
  assert.equal((await read()).lessons[0].done.length, 1);
  await t.post(path + "activity", { title: "Bad", start: now, end: now }, 400);
  await t.file(path + "activity", pdf, "guide.pdf", {
    title: "Weekly reflection",
    instructions: "Describe how you solved the problem. Include one example.",
    criteria: "Explain your reasoning and check your answer.",
    ...future,
  });
  const task = (await read()).tasks[0];
  assert(task.instructions && task.criteria);
  assert.equal((await read(s)).tasks[0].instructions, undefined);
  assert.equal((await read(s)).tasks[0].criteria, undefined);
  await t.post(
    path + "updateActivity",
    { id: task.id, title: task.title, instructions: "a".repeat(5001) },
    400,
  );

  await s.file(
    path + "turnIn",
    pdf,
    "answer.pdf",
    { id: task.id, text: "Answer" },
    400,
  );
  await t.post(path + "updateActivity", {
    id: task.id,
    title: task.title,
    ...access,
  });
  await visibility(task.id, true);
  await s.post(path + "turnIn", { id: task.id, text: "Blocked" }, 400);
  assert.equal((await read(s)).tasks.length, 0);
  await visibility(task.id, false);
  assert.equal((await read(s)).tasks[0].instructions, task.instructions);
  assert.equal((await read(s)).tasks[0].criteria, task.criteria);
  await s.file(path + "turnIn", pdf, "answer.pdf", {
    id: task.id,
    text: "Answer",
  });
  await s.post(path + "updateWork", {
    id: task.id,
    text: "Edited answer",
    removeFile: true,
  });
  assert.equal((await read()).tasks[0].work[0].file, undefined);
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l6kAAAAASUVORK5CYII=",
    "base64",
  );
  await s.file(path + "updateWork", png, "work.png", {
    id: task.id,
    text: "Edited answer",
  });
  const downloadWork = "files/" + room.id + "/" + task.id;
  await visibility(task.id, true, "file", s.id);
  assert(!(await read(s)).tasks[0].work[0].file);
  await s.post(downloadWork, { student: s.id }, 400);
  await s.post(
    path + "updateWork",
    { id: task.id, text: "Cannot delete", removeFile: true },
    400,
  );
  await s.post(downloadWork);
  await visibility(task.id, false, "file", s.id);
  await s.post(downloadWork, { student: t.id }, 400);
  const workUrl = (await t.post(downloadWork, { student: s.id })).body.url;
  await api
    .get(workUrl)
    .expect("Content-Type", /image\/png/)
    .expect(200);
  await t.post(path + "grade", {
    id: task.id,
    student: s.id,
    grade: 82,
    feedback: "Good work",
  });
  await s.post(path + "updateWork", { id: task.id, text: "Changed" }, 400);
  await t.post(path + "updateActivity", {
    id: task.id,
    title: task.title,
    ...future,
  });
  await visibility(task.id, true);
  assert.equal((await read()).tasks[0].work[0].grade, 82);
  await visibility(task.id, false);
  assert.equal((await read(s)).tasks[0].work[0].grade, 82);
  await s.post(downloadWork, {}, 400);
  await t.post(
    path + "activity",
    { title: "Invalid deadline", ...future, due: now },
    400,
  );
  console.log(
    "Content, draft, submission, ticket and file visibility checks passed",
  );

  const temp = (await t.post("banks", { name: "Temporary" })).body.id;
  const version = async (id: string) =>
    (await t.get("banks")).body.find((x: any) => x.id === id).version;
  const tempPath = "banks/" + temp + "/";
  await t.post("banks", {
    id: temp,
    name: "Renamed",
    version: await version(temp),
  });
  await t.post(bank + "move", {
    ids: [q.id],
    version: await version(a),
    to: temp,
  });
  assert.equal((await inspect(temp)).total, 1);
  await t.post(tempPath + "remove", { version: 1, ids: [q.id] }, 400);
  await t.post(tempPath + "remove", {
    version: await version(temp),
    ids: [q.id],
  });
  await t.post(tempPath + "delete", { version: await version(temp) });
  assert.equal(
    (await read()).quizzes[0].questions[0].prompt,
    questions[0].prompt,
  );
  assert.equal((await read()).attempts[0].score, 1);
  await t.post(bank + "question", {
    prompt: "How much is 3 + 4?",
    type: "MCQ",
    key: 0,
    choices: ["7", "9"],
    topic: "Addition",
  });
  await t.post(path + "activity", { title: "Private draft", draft: true });
  const hidden = (await read()).tasks[1];
  assert(!(await read(s)).tasks.some((x: any) => x.id === hidden.id));
  await s.post(path + "turnIn", { id: hidden.id, text: "Hidden" }, 400);
  await t.post(path + "updateActivity", {
    id: hidden.id,
    title: hidden.title,
    draft: false,
    end: now - 1,
  });
  await s.post(path + "turnIn", { id: hidden.id, text: "Too late" }, 400);
  await t.post(
    path + "updateActivity",
    { id: task.id, title: task.title, draft: true },
    400,
  );
  await s.post(path + "scheduleQuiz", { id: quiz.id, ...access }, 400);
  await t.file(
    path + "activity",
    Buffer.alloc(8 * 1024 * 1024 + 1),
    "large.pdf",
    { title: "Oversized" },
    413,
  );
  assert.equal((await read()).tasks.length, 2);
  const newcomer = await login("newcomer", false);
  await newcomer.post("rooms/" + room.code + "/join");
  await t.post(path + "approveStudents", { ids: [newcomer.id, s.id] }, 400);
  await t.post(path + "approveStudents", { ids: [newcomer.id] });
  assert.equal((await read(newcomer)).members[0].active, true);
  console.log(
    "Bank formats, duplicates, ownership, immutable questions, access windows, files and records passed",
  );
  if (process.env.AQ_SIM_PASSWORD) {
    await t.post(path + "updateActivity", {
      id: task.id,
      title: task.title,
      ...access,
    });
    await t.post(path + "scheduleQuiz", { id: quiz.id, ...access });
    await t.file("editor", mixedPdf(), "notes.pdf", await update());
    await t.file(path + "lesson", pdf, "linear.pdf", {
      title: "Linear algebra",
      body: "Review change of basis.",
    });
    await visibility((await read()).lessons[1].id, true);
    await t.file(path + "lesson", await mixedWord(), "pages.docx", {
      title: "Mixed pages",
      body: "A4, landscape, legal and custom paper.",
    });
    await t.file(
      filePath,
      await mixedWord(),
      "Practice exercises and reference tables.docx",
      addDocument,
    );
    const server = app.listen(4201, "127.0.0.1", () =>
      console.log("Simulator ready", process.pid),
    );
    await new Promise<void>((resolve) =>
      process.once("SIGTERM", () => {
        server.close();
        resolve();
      }),
    );
  }
  const word = new JSZip();
  word.file(
    "[Content_Types].xml",
    '<Types><Override ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  word.file(
    "word/document.xml",
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>A Word page</w:t></w:r></w:p></w:body></w:document>',
  );
  const docx = Buffer.from(await word.generateAsync({ type: "nodebuffer" }));
  const wordLesson = {
    id: randomUUID(),
    room: room.id,
    kind: "lesson",
    title: "Word lesson",
    body: "Protected Word document",
    version: 0,
    start: now - 60_000,
    end: now + 3_600_000,
  };
  await t.file("editor", docx, "word-lesson.docx", wordLesson);
  await t.post("editor", { ...wordLesson, version: 1, publish: true });
  const wordUrl = (await s.post("files/" + room.id + "/" + wordLesson.id)).body
    .url;
  await api
    .get(wordUrl + "?view=html")
    .expect(200)
    .expect("Content-Type", /text\/html/)
    .expect(/A Word page/);
  await api.get(wordUrl + "?viewer=pdfjs").expect(200);
  await other.post("files/" + room.id + "/" + wordLesson.id, {}, 400);
} finally {
  await mongoose.disconnect();
  await mongo.stop();
}
