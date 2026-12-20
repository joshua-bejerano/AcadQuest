import { app, register, sweep } from "./api.ts";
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
if (process.env.WEB_DIST) {
  const { documents } = await import("../instructor-web/serve.ts");
  app.use(documents(process.env.WEB_DIST));
}
await sweep();
setInterval(
  () => sweep().catch(() => console.warn("Maintenance will retry.")),
  5000,
);
app.listen(Number(process.env.PORT || 4000), "0.0.0.0");
