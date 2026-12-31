import mongoose from "mongoose";
import type { Room } from "../../packages/shared/index.ts";
import { check } from "./domain.ts";
import { retireMaterial } from "./material.ts";

type Account = {
  id: string;
  password: string;
  photo?: string;
  teacher: boolean;
  admin?: boolean;
  deletionRequestedAt?: Date;
};

// Only an operator can designate a successor, and only for a verified request.
// Shared classes and other students' submissions must survive instructor departure.
export async function deleteAccount(
  request: { managedInstructorId: string } | { account: Account; confirmationHash?:string } | { pendingId: string; successorId: string },
) {
  const db = mongoose.connection.db!;
  const users = db.collection<Account>("users");
  const rooms = db.collection<{ data: Room; rev: number }>("rooms");
  return mongoose.connection.transaction(async (session) => {
    const id = "managedInstructorId" in request ? request.managedInstructorId : "account" in request ? request.account.id : request.pendingId;
    const target = {
      id,
      admin: { $ne: true },
      ...("managedInstructorId" in request ? {teacher:true,deletionRequestedAt:{$exists:false}} : "account" in request
        ? { password: request.account.password, ...(request.confirmationHash&&{"links.delete.hash":request.confirmationHash,"links.delete.expires":{$gt:new Date()},deletionRequestedAt:{$exists:false}}) }
        : { teacher: true, deletionRequestedAt: { $exists: true } }),
    };
    const account = await users.findOne(target, { session });
    check(account, "Account unavailable or credentials changed.");
    for(const collection of ["notifications","pushJobs"])await db.collection(collection).deleteMany({$or:[{user:id},{"event.sender":id}]},{session});
    await db.collection("sessions").deleteMany({ user: id }, { session });
    await db.collection("accountDeletionTokens").deleteMany({user:id},{session});
    const owned = { "data.owner": id };
    if ("successorId" in request) {
      const successor = await users.findOne(
        {
          id: request.successorId,
          teacher: true,
          deletionRequestedAt: { $exists: false },
        },
        { session },
      );
      check(
        successor && successor.id !== id,
        "Select another active instructor.",
      );
      await rooms.updateMany(
        owned,
        {
          $set: { "data.owner": successor.id },
          $inc: { rev: 1 },
        },
        { session },
      );
    } else if (
      account.teacher &&
      (await rooms.findOne(owned, { session, projection: { _id: 1 } }))
    ) {
      check(!("managedInstructorId" in request), "An instructor who owns classes cannot be deleted.");
      if (!account.deletionRequestedAt)
        await users.updateOne(
          target,
          { $set: { deletionRequestedAt: new Date() },$unset:{verification:"",links:""} },
          { session },
        );
      return { pending: true };
    }

    // Remove both pending enrollments and all per-student records, including
    // work files that the normal classroom views no longer show.
    for await (const row of rooms.find(
      { "data.members.id": id },
      { session },
    )) {
      const room = row.data;
      const other = (item: { student: string }) => item.student !== id;
      room.members = room.members.filter((m) => m.id !== id);
      room.attempts = room.attempts.filter(other);
      room.claims = room.claims.filter(other);
      room.ledger = room.ledger.filter(other);
      for (const record of room.attendance ?? [])
        record.marks = record.marks.filter(other);
      for (const lesson of room.lessons)
        lesson.done = lesson.done.filter((user) => user !== id);
      for (const task of room.tasks) {
        for (const work of task.work)
          if (work.student === id && work.file)
            await retireMaterial(work.file, session);
        task.work = task.work.filter(other);
      }
      await rooms.updateOne(
        { _id: row._id },
        { $set: { data: room }, $inc: { rev: 1 } },
        { session },
      );
    }
    if (account.teacher) {
      for await (const draft of db
        .collection("editorDrafts")
        .find({ owner: id }, { session }))
        if (draft.file) await retireMaterial(draft.file, session);
      for (const name of [
        "editorDrafts",
        "questionBanks",
        "bankQuestions",
        "bankPreviews",
        "questionPreviews",
        "importAudit",
      ])
        await db.collection(name).deleteMany({ owner: id }, { session });
    }
    if (account.photo) await retireMaterial(account.photo, session);
    for await (const row of db
      .collection<{ _id: string; participants: string[] }>("conversations")
      .find({ participants: id }, { session })) {
      await db
        .collection("messages")
        .deleteMany({ thread: row._id }, { session });
      await db
        .collection<{ _id: string }>("conversations")
        .deleteOne({ _id: row._id }, { session });
    }
    await db
      .collection<{ blocked: string[] }>("users")
      .updateMany(
        { blocked: account.id },
        { $pull: { blocked: account.id } },
        { session },
      );
    await db.collection("instructorReviews").deleteMany({$or:[{student:id},{instructor:id}]},{session});
    const removed = await users.deleteOne(target, { session });
    check(removed.deletedCount === 1);
    return { pending: false };
  });
}
