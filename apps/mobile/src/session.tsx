import { withFile, type Attachment } from "../../../packages/shared/uploads";
import React, { useEffect, useState } from "react";
import Constants from "expo-constants";
import {
  Appearance as NativeAppearance,
  AppState,
  Platform,
  useColorScheme,
} from "react-native";
import * as secure from "expo-secure-store";
import { usePushRegistration } from "./notifications";
import * as Notifications from "expo-notifications";
import { client } from "../../../packages/shared/client";
import type { Source } from "../../../packages/shared/search";
import type { StoredQuestion } from "../../../packages/shared/banks";
import type { Room } from "../../../packages/shared/index";
import type { Appearance } from "../../../packages/shared/design";
import {backendOrigin,publicOrigin} from "../../../packages/shared/deployment";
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
export const portalOrigin =
  (portal.protocol==="https:" && process.env.EXPO_PUBLIC_APP_URL) || portal.origin;
// A local development server must never receive the hosted refresh token.
const refreshKey =
  __DEV__ && ![backendOrigin,publicOrigin].includes(serverUrl)
    ? "refresh.dev." + serverUrl.replace(/[^a-zA-Z0-9.-]/g, "_")
    : "refresh";
export const api = client(serverUrl, {
  get: () => secure.getItemAsync(refreshKey),
  set: (s) =>
    s ? secure.setItemAsync(refreshKey, s, {
      keychainAccessible: secure.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }) : secure.deleteItemAsync(refreshKey),
});
function useSession() {
  const scheme = useColorScheme();
  // During an activity/controller handoff there may be no current scheme.
  const lastScheme = React.useRef(scheme);
  if (scheme === "dark" || scheme === "light") lastScheme.current = scheme;
  const systemColor = scheme==="light"||scheme==="dark"?scheme:lastScheme.current;
  const [appearanceReady, markReady] = useState(false);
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
    void secure
      .setItemAsync("appearance", value)
      .catch(() => say("Could not save your appearance on this device."));
  }
  // Keep the selected picture only in memory during a warm email handoff.
  const pendingPhoto = React.useRef<
    { email: string; image: Attachment; expires: number } | undefined
  >(undefined);
  function stagePhoto(email: string, image?: Attachment) {
    pendingPhoto.current = image
      ? { email, image, expires: Date.now() + 30 * 60_000 }
      : undefined;
  }
  async function restoreAccount(
    credentials?: object,
    confirmedAddress?: string,
  ) {
    const session = await api.login(credentials);
    selectRoom(
      (await secure.getItemAsync("class." + session.id).catch(() => null)) ||
        "",
    );
    setAdmin(!!session.admin);
    setTeacher(session.teacher);
    setUser(session.name);
    const pending = pendingPhoto.current;
    pendingPhoto.current = undefined;
    setPhoto(session.photo);
    if (
      pending &&
      !session.photo &&
      pending.expires > Date.now() &&
      pending.email === confirmedAddress?.toLowerCase()
    ) {
      try {
        const result = await api.call(
          "settings/photo",
          withFile({}, pending.image, () => {}),
        );
        if (api.profile()?.id === session.id) setPhoto(result.photo);
      } catch {
        say("Photo upload failed. Add it again from your profile.");
      }
    }
    setAccount(session.id);
    if (!session.admin) setAppearance(session.appearance ?? "system");
  }
  React.useMemo(() => applyAppearance(appearance), [appearance, systemColor]);
  React.useLayoutEffect(() => {
    if (appearanceReady && Platform.OS === "ios")
      NativeAppearance.setColorScheme(
        appearance === "system" ? "unspecified" : appearance,
      );
  }, [appearance, appearanceReady]);
  function select(id: string) {
    selectRoom(id);
    if (account)
      void (
        id
          ? secure.setItemAsync("class." + account, id)
          : secure.deleteItemAsync("class." + account)
      ).catch(() => say("Could not remember this class on this device."));
  }
  const pending = React.useRef(false);
  const version = React.useRef(0);
  const photos = React.useMemo(
    () => new Map<string, Promise<string>>(),
    [account],
  );
  const [directoryVersion, refreshDirectory] = React.useReducer(
    (value: number) => value + 1,
    0,
  );
  // Bank selection belongs to the mounted editor. Keep questions out of route URLs.
  const bankSearch = React.useRef<{source: Source<StoredQuestion>; select: (item: StoredQuestion) => void} | null>(null);
  const recentSearches = React.useRef<string[]>([]);
  const teachingRevision = React.useRef(0);
  async function run(
    fn: () => Promise<unknown>,
    after?: () => void,
    refreshRooms = true,
  ) {
    if (pending.current) return;
    pending.current = true;
    const request = ++version.current;
    wait(true);
    say("");
    try {
      await fn();
      after?.();
      if (refreshRooms && api.isAuthenticated() && !api.isTeacher()) {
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
              ". Check your internet connection and the configured API address."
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
        const stored = await secure
          .getItemAsync("appearance")
          .catch(() => null);
        if (stored === "system" || stored === "light" || stored === "dark") {
          setAppearanceState(stored);
        }
        markReady(true);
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

  usePushRegistration(account, api);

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
    const received = Notifications.addNotificationReceivedListener((n) => {
      const data = n.request.content.data;
      if (
        data?.userId === account &&
        typeof data.url === "string" &&
        !data.url.startsWith("/conversation")
      )
        void sync();
    });
    const timer = setInterval(sync, 15000);
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void sync();
    });
    return () => {
      live = false;
      listener.remove();
      received.remove();
      clearInterval(timer);
    };
  }, [account, teacher]);
  async function signOut() {
    version.current++;
    await api.logout();
    clearAccount();
  }
  async function deleteAccount(password: string) {
    return api.deleteAccount(password);
  }
  function clearAccount() {
    pendingPhoto.current = undefined;
    void Notifications.dismissAllNotificationsAsync().catch(() => {});
    void Notifications.setBadgeCountAsync(0).catch(() => {});
    recentSearches.current = [];
    bankSearch.current = null;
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
    photos,
    directoryVersion,
    refreshDirectory,
    recentSearches,
    bankSearch,
    teachingRevision,
    teacher,
    admin,
    appearanceReady,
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
    stagePhoto,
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
