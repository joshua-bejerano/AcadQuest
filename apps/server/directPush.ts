import { z } from "zod";
import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import * as webPush from "web-push";

export const webKeys = () => {
  const {
    VAPID_PUBLIC_KEY: publicKey,
    VAPID_PRIVATE_KEY: privateKey,
    VAPID_SUBJECT: subject,
  } = process.env;
  return publicKey && privateKey && subject
    ? { publicKey, privateKey, subject }
    : undefined;
};
export const webSchema = z.object({
  endpoint: z
    .string()
    .max(4096)
    .url()
    .refine((value) => {
      const url = new URL(value);
      return (
        url.protocol === "https:" &&
        !url.port &&
        !url.username &&
        !url.password &&
        !url.hash &&
        /^(?:fcm\.googleapis\.com|(?:[a-z0-9-]+\.)*push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)*push\.apple\.com|(?:[a-z0-9-]+\.)*notify\.windows\.com)$/.test(
          url.hostname,
        )
      );
    }),
  keys: z.object({
    auth: z.string().regex(/^[\w-]{22}={0,2}$/),
    p256dh: z.string().regex(/^[\w-]{87}=?$/),
  }),
});
export async function sendDirect(
  token: string,
  subscription: z.infer<typeof webSchema> | undefined,
  data: Record<string, string>,
  ttl: number,
) {
  try {
    if (token.startsWith("web:")) {
      const vapidDetails = webKeys();
      if (!subscription || !vapidDetails) return "disabled";
      await webPush.sendNotification(subscription, JSON.stringify(data), {
        vapidDetails,
        TTL: ttl,
        timeout: 10000,
      });
    } else {
      if (!process.env.FCM_PROJECT_ID) return "disabled";
      const app =
        getApps().find((a) => a.name === "cogni") ??
        initializeApp(
          {
            credential: applicationDefault(),
            projectId: process.env.FCM_PROJECT_ID,
          },
          "cogni",
        );
      await getMessaging(app).send({
        token: token.slice(4),
        notification: { title: data.title, body: data.body },
        data: { ...data, body: JSON.stringify(data) },
        android: {
          priority: "high",
          ttl: ttl * 1000,
          notification: {
            channelId: "default",
            sound: "default",
            tag: data.eventId,
          },
        },
      });
    }
    return "sent";
  } catch (e) {
    const { code, statusCode } = e as { code?: string; statusCode?: number };
    if (
      statusCode === 410 ||
      statusCode === 404 ||
      code === "messaging/registration-token-not-registered" ||
      code === "messaging/invalid-registration-token"
    )
      return "invalid";
    console.warn(
      "Notification provider failure",
      statusCode ?? code ?? "network",
    );
    return "retry";
  }
}
