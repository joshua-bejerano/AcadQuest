import type { Server } from "node:http";

// Render sends SIGTERM before recycling an instance. Stop accepting work,
// close upgraded connections and drain active jobs before releasing MongoDB.
export function handleShutdown(server: Server, drain: () => Promise<void>) {
  let stopping = false;
  async function stop() {
    if (stopping) return;
    stopping = true;
    const deadline = setTimeout(() => process.exit(1), 25000);
    try {
      await drain();
      process.exitCode = 0;
    } catch {
      console.error("Service shutdown did not complete cleanly.");
      process.exitCode = 1;
    } finally {
      clearTimeout(deadline);
    }
  }
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
  server.once("close", () => {
    process.off("SIGTERM", stop);
    process.off("SIGINT", stop);
  });
}
export function closeHttp(server: Server) {
  return new Promise<void>((resolve, reject) =>
    server.close((err) => (err ? reject(err) : resolve())),
  );
}
