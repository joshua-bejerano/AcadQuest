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
  if (!worker || worker === "messaging") startPushWorker();
  if (!worker || worker === "learning") {
    await sweep();
    let sweeping = false;
    setInterval(async () => {
      if (sweeping) return;
      sweeping = true;
      try {
        await sweep();
      } catch {
        console.warn("Maintenance will retry.");
      } finally {
        sweeping = false;
      }
    }, 5000).unref();
  }
  const server = createServer(app);
  if (!worker || worker === "messaging") attachMessaging(server);
  server.listen(
    Number(
      process.env.PORT ||
        (worker ? 4101 + domains.findIndex((d) => d === worker) : 4000),
    ),
    worker ? process.env.SERVICE_BIND || "127.0.0.1" : "0.0.0.0",
  );
}
