import { verifyEmailTransport } from "../apps/server/email.ts";

if (!(await verifyEmailTransport())) process.exitCode = 1;
