import nodemailer from "nodemailer";
import { blues } from "../../packages/shared/design.ts";

type Message = { to: string; subject: string; text: string; html: string };
type Sender = (message: Message) => Promise<boolean>;
let testSender: Sender | undefined;

// Tests replace delivery at this boundary; production always uses Gmail SMTP.
export function setEmailSenderForTests(sender?: Sender) {
  testSender = sender;
}

function configuration() {
  const user = process.env.GMAIL_USER?.trim();
  const password = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  const from = process.env.EMAIL_FROM_ADDRESS?.trim() || user;
  const name = process.env.EMAIL_FROM_NAME?.trim() || "AcadQuest";
  const missing = [
    !user && "GMAIL_USER",
    !password && "GMAIL_APP_PASSWORD",
    !from && "EMAIL_FROM_ADDRESS",
  ].filter(Boolean);
  if (missing.length) {
    console.warn("[email] Missing SMTP configuration: " + missing.join(", "));
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user!)) {
    console.warn("[email] GMAIL_USER must be a valid email address.");
    return;
  }
  if (!/^[a-z0-9]{16}$/i.test(password!)) {
    console.warn("[email] GMAIL_APP_PASSWORD must be a 16-character App Password.");
    return;
  }
  if (/[\r\n]/.test(name)) {
    console.warn("[email] EMAIL_FROM_NAME is invalid.");
    return;
  }
  if (from!.toLowerCase() !== user!.toLowerCase()) {
    console.warn("[email] EMAIL_FROM_ADDRESS must match GMAIL_USER for Gmail SMTP.");
    return;
  }
  return { user: user!, password: password!, from: `"${name}" <${from}>` };
}

export function emailConfigured() {
  return !!configuration();
}

export async function verifyEmailTransport() {
  const config = configuration();
  if (!config) return false;
  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: config.user, pass: config.password },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  try {
    await transport.verify();
    console.info("[email] Gmail SMTP authentication succeeded.");
    return true;
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? String(error.code)
        : "connection or authentication error";
    console.error("[email] Gmail SMTP verification failed: " + code);
    return false;
  } finally {
    transport.close();
  }
}

export async function sendEmail(message: Message) {
  if (testSender) return testSender(message);
  const config = configuration();
  if (!config) return false;
  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: config.user, pass: config.password },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  try {
    await transport.sendMail({ from: config.from, ...message });
    return true;
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? String(error.code)
        : "delivery error";
    console.warn("[email] Gmail SMTP delivery failed: " + code);
    return false;
  } finally {
    transport.close();
  }
}

export function verificationMailer(origin: string) {
  if (!emailConfigured()) return;
  let link: URL;
  try {
    const client = process.env.CLIENT_URL?.trim() || origin;
    link = new URL(
      process.env.EMAIL_VERIFICATION_URL?.trim() || client + "/verify-email",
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
    console.warn("[email] Check CLIENT_URL and EMAIL_VERIFICATION_URL.");
    return;
  }
  return async (to: string, token: string) => {
    link.hash = token;
    const url = link.href;
    const text = `Verify your AcadQuest email address\n\nUse this link within 30 minutes to finish registration.\n${url}\n\nIf you didn't create this account, ignore this email.`;
    const html = `<!doctype html><html lang="en"><body style="margin:0;background:${blues.mist};color:${blues.midnight};font:16px/1.55 Arial,sans-serif"><div style="padding:36px 16px"><div style="max-width:480px;margin:auto;background:white;border-radius:20px;padding:32px"><div style="color:${blues.prussian};font-size:22px;font-weight:bold">AcadQuest</div><h1>Verify your email address</h1><p>Welcome to AcadQuest. Confirm your email to finish setting up your account.</p><p><a href="${url}" style="display:inline-block;background:${blues.prussian};color:white;padding:14px 24px;border-radius:12px;font-weight:bold;text-decoration:none">Verify Email Address</a></p><p>This link expires in 30 minutes and works once. If you didn't create an account, ignore this email.</p><p>If the button doesn't work, copy this link into your browser:<br><a href="${url}">${url}</a></p></div></div></body></html>`;
    return sendEmail({
      to,
      subject: "Verify your AcadQuest email address",
      text,
      html,
    });
  };
}

export async function sendPasswordChangeNotification(to: string) {
  const date = new Intl.DateTimeFormat("en", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: process.env.ACADEMIC_TIME_ZONE || "UTC",
  }).format(new Date());
  const text = `Your AcadQuest password was changed on ${date}. If you did not make this change, contact your school administrator immediately.\n\nAcadQuest`;
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:${blues.mist};color:${blues.midnight};font:16px/1.55 Arial,sans-serif"><div style="padding:36px 16px"><div style="max-width:480px;margin:auto;background:white;border-radius:20px;padding:32px"><div style="color:${blues.prussian};font-size:22px;font-weight:bold">AcadQuest</div><h1>Your password was changed</h1><p>Your AcadQuest password was changed on ${date}.</p><p>If you did not make this change, contact your school administrator immediately.</p></div></div></body></html>`;
  return sendEmail({
    to,
    subject: "Your AcadQuest password has been changed",
    text,
    html,
  });
}

export async function sendAccountDeletionEmail(to: string, url: string) {
  const text = `A request was made to delete your AcadQuest account. Confirm the request using this link within 30 minutes. Opening the link does not delete the account; you must select Confirm deletion.\n${url}\n\nIf you did not request deletion, ignore this email and your account will remain active.`;
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:${blues.mist};color:${blues.midnight};font:16px/1.55 Arial,sans-serif"><div style="padding:36px 16px"><div style="max-width:480px;margin:auto;background:white;border-radius:20px;padding:32px"><div style="color:${blues.prussian};font-size:22px;font-weight:bold">AcadQuest</div><h1>Confirm account deletion</h1><p>A request was made to delete your AcadQuest account. This confirmation link expires in 30 minutes.</p><p><a href="${url}" style="display:inline-block;background:${blues.prussian};color:white;padding:14px 24px;border-radius:12px;font-weight:bold;text-decoration:none">Review deletion request</a></p><p>Opening the link does not delete your account. You must select Confirm deletion on the page.</p><p>If you did not request deletion, ignore this email and your account will remain active.</p></div></div></body></html>`;
  return sendEmail({
    to,
    subject: "Confirm your AcadQuest account deletion",
    text,
    html,
  });
}
