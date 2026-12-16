import { MongoMemoryReplSet } from "mongodb-memory-server";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
const dbPath = resolve(".mongo");
mkdirSync(dbPath, { recursive: true });
const db = await MongoMemoryReplSet.create({
  instanceOpts: [{ dbPath, port: 27019 }],
  replSet: { count: 1, name: "aq", ip: "127.0.0.1" },
});
console.log(db.getUri("acadquest"));
process.once("SIGINT", async () => {
  await db.stop({ doCleanup: false });
  process.exit();
});
