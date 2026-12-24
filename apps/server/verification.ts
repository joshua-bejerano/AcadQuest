import { createHash, randomBytes } from "node:crypto";
import { blues } from "../../packages/shared/design.ts";

export const lifetimeMinutes = 30;
export const cooldown = 60;

export function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function issueVerification() {
  const token = randomBytes(32).toString("hex");
  const now = Date.now();
  return {
    token,
    verification: {
      hash: digest(token),
      expires: new Date(now + lifetimeMinutes * 60_000),
      resendAt: new Date(now + cooldown * 1000),
    },
  };
}

// The fragment stays out of HTTP request paths, referrers and access logs.
export function verificationMailer(origin: string) {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!key || !from) {
    console.warn(
      "[verification] Missing " +
        [!key && "RESEND_API_KEY", !from && "EMAIL_FROM"]
          .filter(Boolean)
          .join(", "),
    );
    return;
  }
  let link: URL;
  try {
    link = new URL(
      process.env.EMAIL_VERIFICATION_URL?.trim() || origin + "/verify-email",
    );
    if (
      link.origin !== origin ||
      link.pathname !== "/verify-email" ||
      link.username ||
      link.password ||
      (link.protocol !== "https:" &&
        !["localhost", "127.0.0.1"].includes(link.hostname))
    )
      throw Error();
  } catch {
    console.warn(
      "[verification] Check EMAIL_VERIFICATION_URL and the public HTTPS web origin.",
    );
    return;
  }
  return async function deliver(to: string, token: string) {
    try {
      link.search = "";
      link.hash = token;
      const text = `Verify your AcadQuest email address\n\nUse this link within ${lifetimeMinutes} minutes to finish registration.\n${link.href}\n\nIf you didn't create this account, ignore this email.`;
      const html = `<!doctype html><html lang="en"><body style="margin:0;background:${blues.mist};color:${blues.midnight};font:16px/1.55 Arial,sans-serif">
      <div style="padding:36px 16px"><div style="max-width:480px;margin:auto;background:white;border-radius:20px;padding:32px">
      <div style="color:${blues.prussian};font-size:22px;font-weight:bold;letter-spacing:-1px">AcadQuest</div>
      <h1 style="font-size:26px;line-height:1.25;margin:28px 0 12px">Verify your email address</h1>
      <p>Welcome to AcadQuest. Confirm your email to finish setting up your account, then sign in on your device.</p>
      <p style="margin:28px 0"><a href="${link.href}" style="display:inline-block;background:${blues.prussian};color:white;padding:14px 24px;border-radius:12px;font-weight:bold;text-decoration:none">Verify Email Address</a></p>
      <p style="font-size:14px;color:#475669">This link expires in ${lifetimeMinutes} minutes and works once. If you didn't create an account, you can ignore this email.</p>
      <p style="border-top:1px solid #dbe5ee;padding-top:16px;font-size:13px;color:#475669">If the button doesn't work, copy this link into your browser.<br><a style="color:${blues.ocean};word-break:break-all" href="${link.href}">${link.href}</a></p>
      </div></div></body></html>`;
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(10000),
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [to],
          subject: "Verify your AcadQuest email address",
          text,
          html,
        }),
      });
      if (!response.ok) {
        console.warn(
          "[verification] Resend rejected delivery",
          response.status,
        );
        return false;
      }
      const id = (await response.json())?.id;
      if (typeof id !== "string" || !id.trim()) {
        console.warn("[verification] Missing provider message ID");
        return false;
      }
      return true;
    } catch {
      // Neither the provider body nor the exception is safe to log.
      console.warn(
        "[verification] Provider connection, timeout or response error",
      );
      return false;
    }
  };
}
