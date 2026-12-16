import { app, register, sweep } from "./api.ts";
if (process.argv.includes("--teacher")) {
  await register(
    {
      name: process.env.NAME,
      email: process.env.EMAIL,
      password: process.env.PASSWORD,
    },
    true,
  );
  process.exit();
}
await sweep();
setInterval(() => sweep().catch(console.error), 5000);
app.listen(Number(process.env.PORT || 4000));
