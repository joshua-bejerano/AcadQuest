// Operator-only maintenance. No public endpoint accepts a successor or target ID.
import mongoose from "mongoose";
import { z } from "zod";
import { deleteAccount } from "./accountDeletion.ts";

try {
  await mongoose.connect(z.string().min(1).parse(process.env.MONGO_URI));
  const [, , command, pendingId, successorId] = process.argv;
  if (command === "list") {
    const requests = await mongoose.connection
      .db!.collection("users")
      .find(
        {
          teacher: true,
          admin: { $ne: true },
          deletionRequestedAt: { $exists: true },
        },
        { projection: { _id: 0, id: 1, name: 1, deletionRequestedAt: 1 } },
      )
      .sort({ deletionRequestedAt: 1 })
      .toArray();
    console.table(requests);
  } else if (command === "transfer") {
    await deleteAccount({
      pendingId: z.uuid().parse(pendingId),
      successorId: z.uuid().parse(successorId),
    });
    console.log("Classes transferred and account deleted.");
  } else throw Error();
} catch {
  console.error(
    "Check the database, pending request and active successor. Use list or transfer <pending-id> <successor-id>.",
  );
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
