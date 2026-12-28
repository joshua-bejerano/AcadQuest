import assert from "node:assert/strict";
import { setEmailSenderForTests } from "../apps/server/email.ts";

// Capture only at the Resend boundary. No test messages leave the machine.
export function captureMail() {
  process.env.RESEND_API_KEY = "test-only";
  process.env.RESEND_FROM_EMAIL = "test@example.org";
  const links = new Map<string, URL>();
  const messages: {
    to: string;
    subject: string;
    text: string;
    html: string;
  }[] = [];
  let fail = false;
  setEmailSenderForTests(async (message) => {
    if (fail) return false;
    messages.push(message);
    const href = message.html.match(/href="([^\"]+)"/)?.[1];
    if (!href) return true;
    assert(href && message.text.includes(href));
    const link = new URL(href);
    if (link.pathname === "/support") return true;
    assert.match(
      link.hash,
      /^#(?:(login|reset|email|password)\.)?[a-f0-9]{64}$/,
    );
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
