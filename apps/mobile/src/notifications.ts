import { useEffect, useLayoutEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import Constants from "expo-constants";
import { randomUUID } from "expo-crypto";
import * as secure from "expo-secure-store";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import type { client } from "../../../packages/shared/client";

let recipient = "";
const seen = new Set<string>();
const key = (n: Notifications.Notification) =>
  String(n.request.content.data?.eventId || n.request.identifier);
Notifications.setNotificationHandler({
  async handleNotification(n) {
    const data = n.request.content.data;
    const id = key(n);
    const show =
      AppState.currentState !== "active" &&
      !!recipient &&
      (!data?.userId || data.userId === recipient) &&
      !!n.request.content.title &&
      !seen.has(id);
    seen.add(id);
    if (seen.size > 128) seen.delete(seen.values().next().value!);
    return {
      shouldPlaySound: show,
      shouldSetBadge: false,
      shouldShowBanner: show,
      shouldShowList: show,
    };
  },
});

export function usePushRegistration(
  account: string,
  api: ReturnType<typeof client>,
) {
  useLayoutEffect(() => {
    recipient = account;
    return () => {
      recipient = "";
    };
  }, [account]);
  useEffect(() => {
    if (
      !account ||
      (Platform.OS === "ios" && Constants.expoConfig?.extra?.unsignedIOS) ||
      Platform.OS === "web" ||
      Constants.executionEnvironment === "storeClient"
    )
      return;
    let active = true,
      running = false,
      attempt = 0,
      last = "";
    let retry: ReturnType<typeof setTimeout> | undefined;
    let pending: Notifications.DevicePushToken | undefined;
    const valid = () => active && api.profile()?.id === account;
    async function register(native?: Notifications.DevicePushToken) {
      if (!valid()) return;
      if (running) {
        if (native) pending = native;
        return;
      }
      running = true;
      clearTimeout(retry);
      try {
        if (Platform.OS === "android")
          await Notifications.setNotificationChannelAsync("default", {
            name: "Cogni updates",
            importance: Notifications.AndroidImportance.HIGH,
          });
        let permission = await Notifications.getPermissionsAsync();
        if (
          valid() &&
          permission.status === "undetermined" &&
          permission.canAskAgain
        )
          permission = await Notifications.requestPermissionsAsync();
        if (!valid()) return;
        if (
          !permission.granted &&
          permission.ios?.status !==
            Notifications.IosAuthorizationStatus.PROVISIONAL
        ) {
          if (last !== "denied") await api.call("push/unregister", {});
          last = "denied";
          return;
        }
        const projectId =
          Constants.expoConfig?.extra?.eas?.projectId ??
          Constants.easConfig?.projectId;
        const direct =
          Platform.OS === "android" &&
          (await api.call("notifications/config")).fcm;
        if (!projectId && !direct) return;
        let installation = await secure.getItemAsync("push.installation");
        if (!installation) {
          installation = randomUUID();
          await secure.setItemAsync("push.installation", installation);
        }
        const token = direct
          ? "fcm:" +
            (native ?? (await Notifications.getDevicePushTokenAsync())).data
          : (
              await Notifications.getExpoPushTokenAsync({
                projectId,
                devicePushToken: native,
              })
            ).data;
        if (!valid() || token === last) return;
        await api.call("push/register", { token, installation, account });
        last = token;
        attempt = 0;
      } catch {
        if (valid())
          retry = setTimeout(
            () => void register(),
            Math.min(300000, 5000 * 2 ** attempt++),
          );
      } finally {
        running = false;
        if (pending) {
          const next = pending;
          pending = undefined;
          void register(next);
        }
      }
    }
    const tokens = Notifications.addPushTokenListener(
      (token) => void register(token),
    );
    const state = AppState.addEventListener("change", (s) => {
      if (s === "active") void register();
    });
    void register();
    return () => {
      active = false;
      clearTimeout(retry);
      tokens.remove();
      state.remove();
    };
  }, [account, api]);
}

export function useNotificationTaps(
  account: string,
  teacher: boolean,
  market: (v: string) => void,
  api: ReturnType<typeof client>,
) {
  const opened = useRef("");
  useEffect(() => {
    if (!account) return;
    function open({ notification: n }: Notifications.NotificationResponse) {
      const { url, userId, eventId } = n.request.content.data ?? {};
      Notifications.clearLastNotificationResponse();
      if (
        (userId && userId !== account) ||
        key(n) === opened.current ||
        typeof url !== "string"
      )
        return;
      const path = url.split("?")[0];
      if (
        path !== "/conversation" &&
        !(teacher
          ? path === "/teaching-class"
          : [
              "/lesson",
              "/activity",
              "/quiz",
              "/classroom",
              "/class-rewards",
              "/reward-details",
              "/activities",
              "/all-lessons",
              "/assessments",
            ].includes(path))
      )
        return;
      opened.current = key(n);
      if (typeof eventId === "string")
        void api.call("notifications/read", { ids: [eventId] }).catch(() => {});
      if (path === "/class-rewards") market("History");
      router.navigate(url as never);
    }
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    const last = Notifications.getLastNotificationResponse();
    if (last) open(last);
    return () => sub.remove();
  }, [account, teacher, market, api]);
}
