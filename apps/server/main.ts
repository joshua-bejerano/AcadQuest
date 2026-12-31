import { closeHttp, handleShutdown } from "./shutdown.ts";
import mongoose from "mongoose";
import { emailConfigured } from "./email.ts";
import { startPushWorker } from "./push.ts";
import { createServer } from "node:http";
import { worker, gateway, domains } from "./services.ts";
if (worker === "gateway") await gateway();
else {
  const { attachMessaging, app, register, sweep } = await import("./api.ts");
  if (process.argv.includes("--review")) {
    const { provisionReviewAccounts } = await import("./review.ts");
    try {
      await provisionReviewAccounts();
      console.log("Review accounts and sample class created.");
    } catch {
      console.error(
        "Check reviewer settings, unique unused emails and database access. An instructor must already exist.",
      );
      process.exit(1);
    }
    process.exit();
  }
  if (process.argv.includes("--teacher")) {
    await register(
      {
        name: process.env.NAME,
        email: process.env.EMAIL,
        password: process.env.PASSWORD,
      },
      true,
    ).catch(() => {
      throw Error(
        "Cannot provision instructor. Check account details and email availability.",
      );
    });
    process.exit();
  }
  if (!worker && process.env.WEB_DIST) {
    const { documents } = await import("../instructor-web/serve.ts");
    app.use(documents(process.env.WEB_DIST));
  }
  if (!emailConfigured())
    console.warn(
      "[email] Configure RESEND_API_KEY and RESEND_FROM_EMAIL to enable email delivery.",
    );
  const learning = !worker || worker === "learning";
  const messaging = !worker || worker === "messaging";
  if (learning) await sweep();
  const server = createServer(app);
  const sockets = messaging ? attachMessaging(server) : undefined;
  const stopPush = messaging ? startPushWorker() : undefined;
  let maintenance: Promise<void> | undefined;
  const timer = learning
    ? setInterval(() => {
        if (!maintenance)
          maintenance = sweep()
            .then(() => {})
            .catch(() => console.warn("Maintenance will retry."))
            .finally(() => {
              maintenance = undefined;
            });
      }, 5000)
    : undefined;
  handleShutdown(server, async () => {
    clearInterval(timer);
    // Socket.IO also closes the underlying HTTP listener.
    await Promise.all([
      sockets ? sockets.close() : closeHttp(server),
      stopPush?.(),
      maintenance,
    ]);
    await mongoose.disconnect();
  });
  server.listen(
    Number(
      process.env.PORT ||
        (worker ? 4101 + domains.findIndex((d) => d === worker) : 4000),
    ),
    worker && !process.env.RENDER
      ? process.env.SERVICE_BIND || "127.0.0.1"
      : "0.0.0.0",
  );
}
