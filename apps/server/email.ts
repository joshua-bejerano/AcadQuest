import { z } from "zod";
type Message = { to: string; subject: string; text: string; html: string };
type Sender = (message: Message) => Promise<boolean>;
let testSender: Sender | undefined;
export function setEmailSenderForTests(sender?: Sender) {
  if (process.env.NODE_ENV === "production")
    throw Error("Test delivery is disabled");
  testSender = sender;
}
function configuration() {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim();
  const reply = process.env.RESEND_REPLY_TO?.trim() || undefined;
  if (
    !key ||
    !from ||
    !z.email().safeParse(from).success ||
    /@(?:gmail\.com|resend\.dev)$/i.test(from) ||
    (reply && !z.email().safeParse(reply).success)
  )
    return;
  return { key, from, reply };
}
export function emailConfigured() {
  return !!configuration();
}
type DnsRecord = {name:string;type:string;value:string};
export async function verifyEmailTransport(checkDns?:(domain:string,records:DnsRecord[])=>Promise<boolean>) {
  const config = configuration();
  if (!config) {
    console.error(
      "Check RESEND_FROM_EMAIL, RESEND_API_KEY and optional RESEND_REPLY_TO.",
    );
    return false;
  }
  try {
    const r = await fetch("https://api.resend.com/domains", {
      headers: { Authorization: "Bearer " + config.key },
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) throw Error();
    const domains = (await r.json()) as {
      data: { id:string;name: string; status: string }[];
    };
    const domain = domains.data.find(
      (d) =>
        d.status === "verified" &&
        d.name === config.from.split("@")[1].toLowerCase(),
    );
    if(!domain)return false;
    const details=await fetch("https://api.resend.com/domains/"+encodeURIComponent(domain.id),{headers:{Authorization:"Bearer "+config.key},signal:AbortSignal.timeout(10000)});
    if(!details.ok)throw Error();
    const tracking=await details.json() as {click_tracking?:boolean;open_tracking?:boolean;records:DnsRecord[]};
    const verified=tracking.click_tracking===false&&tracking.open_tracking===false;
    console.info(
      verified
        ? "Sender domain verified. Click and open tracking disabled."
        : "Check domain tracking settings. Disable click and open tracking.",
    );
    return checkDns ? (await checkDns(domain.name,tracking.records)) && verified : verified;
  } catch {
    console.error(
      "Unable to list Resend domains. Check key permissions and verify in the Resend dashboard.",
    );
    return false;
  }
}
async function sendEmail(message: Message) {
  if (testSender) return testSender(message);
  const c = configuration();
  if (!c) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(12000),
      headers: {
        Authorization: "Bearer " + c.key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ...message,
        from: "Cogni <" + c.from + ">",
        reply_to: c.reply,
      }),
    });
    const result = await r.json().catch(()=>null) as {id?:string;name?:string}|null;
    if (!r.ok || !result?.id) {
      console.warn("[email] Resend rejected request",r.status, result?.name?.match(/^[a-z_]+$/i)?.[0] || "invalid_response");
      return false;
    }
    console.info("[email] Resend accepted",result.id);
    return true;
  } catch {
    console.warn("[email] Delivery interrupted");
    return false;
  }
}
const templates = {
  verify: [
    "Verify your Cogni email address",
    "Welcome to Cogni. Verify your email to activate your account.",
    "Verify email",
  ],
  login: [
    "Sign in to Cogni",
    "Continue to your Cogni workspace. Only sign in if you requested this link.",
    "Sign in",
  ],
  reset: [
    "Reset your Cogni password",
    "Choose a new password to recover access. This will end your active sessions.",
    "Reset password",
  ],
  email: [
    "Confirm your Cogni email address",
    "Verify this address to use it for future sign-ins. Your current sessions will end.",
    "Verify new email",
  ],
  delete: [
    "Confirm your Cogni account deletion",
    "Opening this link does not delete your account. You must select Confirm deletion on the next screen.",
    "Review deletion request",
  ],
  password: [
    "Confirm your Cogni password change",
    "Approve the password you just chose in settings. Your sessions will end.",
    "Confirm password change",
  ],
};
export type Purpose = keyof typeof templates;
function message(
  to: string,
  origin: string,
  url: string,
  [subject, copy, action]: string[],
  notice = false,
) {
  const note = notice
    ? "This security notice has no expiration. If this wasn’t you, contact your school administrator immediately."
    : "This link works once and expires in 30 minutes. If you didn’t request this, ignore the email and contact your school administrator.";
  const text = [subject, copy, action, url, note].join("\n\n");
  const html = `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:28px 12px;background:#f7f8fc;color:#0b1f44;font:16px/1.55 Arial,sans-serif"><div style="margin:auto;max-width:480px;background:white;padding:28px;border-radius:22px"><img width="124" alt="Cogni" src="${origin}/brand/logo-light.png"><h1 style="font-size:24px">${subject}</h1><p>${copy}</p><p><a style="display:inline-block;padding:14px 24px;background:#3959e5;color:white;border-radius:14px;text-decoration:none" href="${url}">${action}</a></p><p>${note}</p><p style="font-size:13px;word-break:break-all">If the button doesn’t work, open <a href="${url}">${url}</a></p></div></body></html>`;
  return sendEmail({ to, subject, text, html });
}
export function sendOtp(to:string,origin:string,code:string) {
  const subject="Your Cogni sign-in code";
  const note="This code works once and expires in 5 minutes. Never share it. If you didn’t request it, ignore this email.";
  return sendEmail({
    to,subject,text:[subject,code,note].join("\n\n"),
    html:`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;background:#f7f8fc;padding:28px 12px;font:16px/1.55 Arial;color:#0b1f44"><div style="margin:auto;max-width:440px;background:white;border-radius:22px;padding:26px"><img width="120" alt="Cogni" src="${origin}/brand/logo-light.png"><h1 style="font-size:24px">${subject}</h1><p>Enter this code in the Cogni app.</p><strong style="font-size:34px;letter-spacing:6px;color:#3959e5">${code}</strong><p>${note}</p></div></body></html>`,
  });
}
export function sendLink(
  to: string,
  origin: string,
  purpose: Purpose,
  token: string,
) {
  const url = new URL(
    purpose === "delete" ? "/delete-account" : "/verify-email",
    origin,
  );
  url.hash =
    (purpose === "verify" || purpose === "delete" ? "" : purpose + ".") + token;
  return message(to, origin, url.href, templates[purpose]);
}
export function verificationMailer(origin: string) {
  if (
    !emailConfigured() ||
    (!process.env.APP_URL &&
      process.env.CLIENT_URL &&
      process.env.CLIENT_URL !== origin)
  )
    return;
  return (to: string, token: string) => sendLink(to, origin, "verify", token);
}
export function securityNotice(
  to: string,
  origin: string,
  kind: "password" | "email" | "requested",
) {
  const date = new Date().toUTCString();
  const [title, copy] =
    kind === "password"
      ? [
          "Your Cogni password has been changed",
          "Your password was changed on " + date + ".",
        ]
      : kind === "requested"
        ? [
            "Cogni email change requested",
            "Someone requested a change to your sign-in address. Your current address remains active until confirmation.",
          ]
        : [
            "Your Cogni email has changed",
            "Your sign-in address changed on " + date + ".",
          ];
  return message(
    to,
    origin,
    origin + "/support",
    [title, copy, "Get support"],
    true,
  );
}
