type PushMessage = {
  to: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  sound: "default";
};

const endpoint = "https://exp.host/--/api/v2/push/send";

export async function sendPush(messages: PushMessage[]) {
  for (let offset = 0; offset < messages.length; offset += 100) {
    const batch = messages.slice(offset, offset + 100);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-Encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(batch),
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok)
        console.warn("Expo push delivery request failed:", response.status);
    } catch {
      console.warn("Expo push delivery request failed.");
    }
  }
}
