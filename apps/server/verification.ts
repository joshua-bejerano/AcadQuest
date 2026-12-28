import { createHash, randomBytes } from "node:crypto";
export { verificationMailer } from "./email.ts";

export const lifetimeMinutes = 30;
export const cooldown = 60;

export function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function issueVerification(site:string) {
  const token = randomBytes(32).toString("hex");
  const now = Date.now();
  return {
    token,
    verification: {
      site,hash: digest(token),
      expires: new Date(now + lifetimeMinutes * 60_000),
      resendAt: new Date(now + cooldown * 1000),
    },
  };
}

