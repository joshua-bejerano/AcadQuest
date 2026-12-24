import assert from "node:assert/strict";
import { setEmailSenderForTests } from "../apps/server/email.ts";

// Capture only at the SMTP boundary. No test messages leave the machine.
export function captureMail() {
  process.env.GMAIL_USER = "test@example.org";
  process.env.GMAIL_APP_PASSWORD = "abcdefghijklmnop";
  process.env.EMAIL_FROM_ADDRESS = "test@example.org";
  process.env.EMAIL_FROM_NAME = "AcadQuest";
  process.env.CLIENT_URL = "http://localhost:5173";
  delete process.env.EMAIL_VERIFICATION_URL;
  const links = new Map<string, URL>();
  const messages: { to: string; subject: string; text: string; html: string }[] = [];
  let fail = false;
  setEmailSenderForTests(async (message) => {
    if (fail) return false;
    messages.push(message);
    const href = message.html.match(/href="([^\"]+)"/)?.[1];
    if (!href) return true;
    assert(href && message.text.includes(href));
    const link = new URL(href);
    assert.match(link.hash, /^#[a-f0-9]{64}$/);
    if (message.subject.startsWith("Verify"))
      assert.equal(link.pathname, "/verify-email");
    if (message.subject.includes("deletion"))
      assert.equal(link.pathname, "/delete-account");
    links.set(message.to, link);
    return true;
  });
  return {
    link: (email: string) => links.get(email)!,
    messages,
    fail: (value: boolean) => {
      fail = value;
    },
  };
}
