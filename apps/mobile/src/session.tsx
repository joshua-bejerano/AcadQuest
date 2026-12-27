import React, { useEffect, useState } from "react";
import Constants from "expo-constants";
import { AppState, Platform, useColorScheme } from "react-native";
import * as secure from "expo-secure-store";
import * as Notifications from "expo-notifications";
import { client } from "../../../packages/shared/client";
import type { Room } from "../../../packages/shared/index";
import type { Appearance } from "../../../packages/shared/design";
import { apiUrl } from "../api-url";
import { ThemeMode, palette } from "../palette";
import { applyTheme } from "../ui";
export const serverUrl = apiUrl(
  process.env.EXPO_PUBLIC_API_URL,
  __DEV__ ? Constants.expoConfig?.hostUri : undefined,
  Platform.OS,
  __DEV__,
);
const portal = new URL(serverUrl);
if (__DEV__ && portal.port === "4000") portal.port = "5173";
export const portalOrigin = portal.origin;
// A local development server must never receive the hosted refresh token.
const refreshKey =
  __DEV__ && portal.protocol === "http:"
    ? "refresh.dev." + serverUrl.replace(/[^a-zA-Z0-9.-]/g, "_")
    : "refresh";
export const api = client(serverUrl, {
  get: () => secure.getItemAsync(refreshKey),
  set: (s) =>
    s ? secure.setItemAsync(refreshKey, s) : secure.deleteItemAsync(refreshKey),
});
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});
function useSession() {
  const systemColor = useColorScheme();
  const [photo, setPhoto] = useState<string>();
  const [admin, setAdmin] = useState(false);
  const [teacher, setTeacher] = useState(false);
  const [user, setUser] = useState(""),
    [appearance, setAppearanceState] = useState<Appearance>("system"),
    [rooms, setRooms] = useState<Room[]>([]),
    [selected, selectRoom] = useState(""),
    [account, setAccount] = useState(""),
    [busy, wait] = useState(false),
    [message, say] = useState(""),
    [loading, load] = useState(true),
    [status, filter] = useState("All"),
    [market, switchMarket] = useState("Available");
  function applyAppearance(value: Appearance) {
    applyTheme(
      value,
      systemColor === "dark"
        ? "dark"
        : systemColor === "light"
          ? "light"
          : "unspecified",
    );
  }
  function setAppearance(value: Appearance) {
    setAppearanceState(value);
    applyAppearance(value);
    void secure
      .setItemAsync("appearance", value)
      .catch(() => say("Could not save your appearance on this device."));
  }
  async function restoreAccount(credentials?: object) {
    const session = await api.login(credentials);
    selectRoom(
      (await secure.getItemAsync("class." + session.id).catch(() => null)) ||
        "",
    );
    setAdmin(!!session.admin);
    setTeacher(session.teacher);
    setUser(session.name);
    setPhoto(session.photo);
    setAccount(session.id);
    if (!session.admin) setAppearance(session.appearance ?? "system");
  }
  React.useMemo(() => applyAppearance(appearance), [appearance, systemColor]);
  function select(id: string) {
    selectRoom(id);
    if (account && id)
      void secure
        .setItemAsync("class." + account, id)
        .catch(() => say("Could not remember this class on this device."));
  }
  const pending = React.useRef(false);
  const version = React.useRef(0);
  const teachingRevision = React.useRef(0);
  const pushToken = React.useRef<string | null>(null);
  async function run(fn: () => Promise<unknown>, after?: () => void) {
    if (pending.current) return;
    pending.current = true;
    const request = ++version.current;
    wait(true);
    say("");
    try {
      await fn();
      after?.();
      if (api.isAuthenticated() && !api.isTeacher()) {
        try {
          const next = await api.rooms();
          if (version.current === request) setRooms(next);
        } catch (e) {
          if (!after) throw e;
          say("Saved. Reload to see the latest records.");
        }
      }
    } catch (e) {
      if (request === version.current && !api.isAuthenticated()) clearAccount();
      const message = (e as Error).message;
      say(
        __DEV__ &&
          /fetch failed|network request failed|could not connect|failed to fetch/i.test(
            message,
          )
          ? "Cannot reach " +
              serverUrl +
              ". Check that your phone and computer are on the same Wi-Fi and the API is running."
          : message,
      );
    } finally {
      pending.current = false;
      wait(false);
    }
  }
  useEffect(() => {
    void (async () => {
      try {
        const stored = await secure.getItemAsync("appearance");
        if (stored === "system" || stored === "light" || stored === "dark") {
          applyAppearance(stored);
          setAppearanceState(stored);
        }
        if (await secure.getItemAsync(refreshKey))
          await run(async () => restoreAccount());
      } catch (e) {
        say(
          (e as Error).message || "Could not restore your saved preferences.",
        );
      } finally {
        load(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!account || Platform.OS === "web") return;
    let active = true;
    void (async () => {
      try {
        if (Platform.OS === "android")
          await Notifications.setNotificationChannelAsync("default", {
            name: "AcadQuest updates",
            importance: Notifications.AndroidImportance.DEFAULT,
          });
        const current = await Notifications.getPermissionsAsync();
        const permission =
          current.status === "granted"
            ? current
            : await Notifications.requestPermissionsAsync();
        if (!active || permission.status !== "granted") return;
        const projectId =
          Constants.expoConfig?.extra?.eas?.projectId ??
          Constants.easConfig?.projectId;
        if (!projectId) return;
        const token = (await Notifications.getExpoPushTokenAsync({ projectId }))
          .data;
        if (!active) return;
        pushToken.current = token;
        await api.call("push/register", { token });
      } catch {
        // Push delivery is optional; sign-in and classroom work remain available.
      }
    })();
    return () => {
      active = false;
    };
  }, [account]);

  // Keep open student screens in sync without interrupting answers or form state.
  useEffect(() => {
    if (teacher || !account) return;
    let live = true,
      fetching = false;
    const sync = async () => {
      if (pending.current || fetching || AppState.currentState !== "active")
        return;
      const token = version.current;
      fetching = true;
      try {
        const next = await api.rooms();
        if (live && token === version.current) setRooms(next);
      } catch {
        // Preserve in-progress work on network errors, but drop a revoked session.
        if (live && token === version.current && !api.isAuthenticated()) {
          clearAccount();
          say("Sign in again");
        }
      } finally {
        fetching = false;
      }
    };
    const timer = setInterval(sync, 15000);
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void sync();
    });
    return () => {
      live = false;
      listener.remove();
      clearInterval(timer);
    };
  }, [account, teacher]);
  async function signOut() {
    version.current++;
    if (pushToken.current)
      await api
        .call("push/unregister", { token: pushToken.current })
        .catch(() => {});
    pushToken.current = null;
    await api.logout();
    clearAccount();
  }
  async function deleteAccount(password: string) {
    version.current++;
    const result = await api.deleteAccount(password);
    clearAccount();
    await secure.deleteItemAsync("class." + account).catch(() => {});
    return result;
  }
  function clearAccount() {
    setRooms([]);
    setUser("");
    setPhoto(undefined);
    setTeacher(false);
    setAdmin(false);
    selectRoom("");
    setAccount("");
    say("");
    filter("All");
    switchMarket("Available");
  }
  return {
    authenticated: !!account,
    account,
    photo,
    setPhoto,
    clearAccount,
    teachingRevision,
    teacher,
    admin,
    appearance,
    setAppearance,
    signOut,
    deleteAccount,
    user,
    rooms,

    selected,
    select,
    busy,
    message,
    say,
    loading,
    status,
    filter,
    market,
    switchMarket,
    run,
    restoreAccount,
    updateName: setUser,
  };
}
export const SessionContext = React.createContext<ReturnType<
  typeof useSession
> | null>(null);
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const value = useSession();
  return (
    <SessionContext.Provider value={value}>
      <ThemeMode.Provider value={palette.mode}>{children}</ThemeMode.Provider>
    </SessionContext.Provider>
  );
}
