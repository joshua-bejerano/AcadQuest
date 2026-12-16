import * as picker from "expo-document-picker";
import { Linking } from "react-native";
import React, { useEffect, useState } from "react";
import {
  Text,
  View,
  ScrollView,
  Pressable,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as secure from "expo-secure-store";
import { client } from "../../../packages/shared/client";
import { wallet, type Room } from "../../../packages/shared/index";
const api = client(process.env.EXPO_PUBLIC_API_URL || "http://10.0.2.2:4000", {
  get: () => secure.getItemAsync("refresh"),
  set: (s) => secure.setItemAsync("refresh", s),
});
export default function Home() {
  const [user, setUser] = useState(""),
    [rooms, setRooms] = useState<Room[]>([]),
    [selected, select] = useState(""),
    [tab, show] = useState("Home"),
    [fields, set] = useState<Record<string, string>>({}),
    [busy, wait] = useState(false),
    [message, say] = useState(""),
    [signup, toggle] = useState(false),
    [now, tick] = useState(Date.now());
  const r =
    rooms.find((x) => x.id === selected) ||
    rooms.find((x) => x.members[0].active);
  async function run(fn: () => Promise<unknown>) {
    wait(true);
    say("");
    try {
      await fn();
      setRooms(await api.rooms());
      say("Synced");
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void run(async () => {
      setUser((await api.login()).name);
    });
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  function button(label: string, onPress: () => void, active = false) {
    return (
      <Pressable
        key={label}
        accessibilityRole="button"
        disabled={busy}
        style={[s.button, active && s.active]}
        onPress={onPress}
      >
        <Text style={{ color: active ? "white" : "#222", fontWeight: "600" }}>
          {label}
        </Text>
      </Pressable>
    );
  }
  function field(k: string, label = k) {
    return (
      <TextInput
        accessibilityLabel={label}
        style={s.input}
        placeholder={label}
        secureTextEntry={k === "Password"}
        autoCapitalize="none"
        value={fields[k] || ""}
        onChangeText={(v) => set({ ...fields, [k]: v })}
      />
    );
  }
  const act = (op: string, id: string, data = {}) =>
    run(() => api.call("rooms/" + r!.id + "/" + op, { id, ...data }));
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "white" }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 22, gap: 12 }}
        >
          <Text style={s.brand}>AcadQuest</Text>
          <Text accessibilityLiveRegion="polite">
            {busy
              ? "Updating…"
              : message === "Check your details or existing account" &&
                  !user &&
                  !fields.Email
                ? ""
                : message}
          </Text>
          {!user ? (
            <>
              <Text style={s.title}>
                {signup ? "Join AcadQuest" : "Welcome back"}
              </Text>
              {signup && field("Name")}
              {field("Email")}
              {field("Password")}
              {button(
                signup ? "Register" : "Sign in",
                () =>
                  run(async () => {
                    const d = {
                      email: fields.Email,
                      password: fields.Password,
                    };
                    if (signup)
                      await api.call("register", { ...d, name: fields.Name });
                    setUser((await api.login(d)).name);
                    set({});
                  }),
                true,
              )}
              {button(
                signup ? "Already registered?" : "Create student account",
                () => toggle(!signup),
              )}
            </>
          ) : (
            <>
              <Text style={s.title}>
                {tab === "Home" ? "Hello, " + user : tab}
              </Text>
              {button("Refresh", () => run(async () => {}))}
              {tab === "Profile" ? (
                button("Sign out", async () => {
                  try {
                    await api.logout();
                    setUser("");
                    setRooms([]);
                    set({});
                    show("Home");
                  } catch {
                    say("Unable to sign out");
                  }
                })
              ) : tab === "Classes" ? (
                <>
                  {field("Invite code")}
                  {button(
                    "Join classroom",
                    () =>
                      run(() =>
                        api.call(
                          "rooms/" +
                            encodeURIComponent(fields["Invite code"]) +
                            "/join",
                          {},
                        ),
                      ),
                    true,
                  )}
                  {rooms.map((x) =>
                    x.members[0].active ? (
                      <View key={x.id}>
                        {button(
                          x.name,
                          () => {
                            select(x.id);
                            show("Home");
                          },
                          x === r,
                        )}
                      </View>
                    ) : (
                      <Text key={x.id}>{x.name} · Pending approval</Text>
                    ),
                  )}
                </>
              ) : !r ? (
                <Text>Join a classroom under Classes to begin.</Text>
              ) : (
                <>
                  <Text style={s.heading}>{r.name}</Text>
                  {tab === "Home" && (
                    <>
                      {r.lessons.length === 0 && <Text>No lessons yet.</Text>}
                      {r.lessons.map((l) => (
                        <View key={l.id} style={s.card}>
                          <Text style={s.heading}>{l.title}</Text>
                          <Text>{l.body}</Text>
                          {l.file &&
                            button("Open PDF", () =>
                              run(async () =>
                                Linking.openURL(
                                  (
                                    await api.call(
                                      "files/" + r.id + "/" + l.id,
                                      {},
                                    )
                                  ).url,
                                ),
                              ),
                            )}
                          {l.done.length ? (
                            <Text>Completed</Text>
                          ) : (
                            button(
                              "Mark complete",
                              () => act("complete", l.id),
                              true,
                            )
                          )}
                        </View>
                      ))}
                    </>
                  )}
                  {tab === "Tasks" && (
                    <>
                      {!r.tasks.length && !r.quizzes.length && (
                        <Text>No tasks yet.</Text>
                      )}
                      {r.quizzes.map((q) => {
                        const a = r.attempts.find((x) => x.quiz === q.id);
                        return (
                          <View key={q.id} style={s.card}>
                            <Text style={s.heading}>{q.title}</Text>
                            {!a ? (
                              q.end > now ? (
                                button(
                                  "Start · " + q.seconds + " seconds",
                                  () => act("start", q.id),
                                  true,
                                )
                              ) : (
                                <Text>Closed</Text>
                              )
                            ) : a.score !== undefined ? (
                              <Text>
                                Score {a.score} / {a.order.length}
                              </Text>
                            ) : a.until <= now ? (
                              <Text>Time is up. Refresh for results.</Text>
                            ) : (
                              <>
                                <Text>
                                  {Math.ceil((a.until - now) / 1000)} seconds
                                  remaining
                                </Text>
                                {a.order.map((i) => (
                                  <View key={i} style={{ gap: 6 }}>
                                    <Text>{q.questions[i].prompt}</Text>
                                    {a.choices[i].map((j) => (
                                      <View key={j}>
                                        {button(
                                          q.questions[i].choices[j],
                                          () =>
                                            act("answer", q.id, {
                                              version: a.version,
                                              question: i,
                                              choice: j,
                                            }),
                                          a.answers[i] === j,
                                        )}
                                      </View>
                                    ))}
                                  </View>
                                ))}
                                {button(
                                  "Submit answers",
                                  () =>
                                    act("submit", q.id, { version: a.version }),
                                  true,
                                )}
                              </>
                            )}
                          </View>
                        );
                      })}
                      {r.tasks.map((x) => (
                        <View key={x.id} style={s.card}>
                          <Text style={s.heading}>{x.title}</Text>{" "}
                          {x.work.length ? (
                            <>
                              {!x.work[0].file &&
                                x.work[0].grade === undefined &&
                                button("Attach PDF", () =>
                                  run(async () => {
                                    const result =
                                      await picker.getDocumentAsync({
                                        type: "application/pdf",
                                        copyToCacheDirectory: true,
                                      });
                                    if (result.canceled) return;
                                    const data = new FormData();
                                    data.append("file", {
                                      name: "submission.pdf",
                                      type: "application/pdf",
                                      uri: result.assets[0].uri,
                                    } as unknown as Blob);
                                    await api.call(
                                      "files/" + r.id + "/" + x.id,
                                      data,
                                    );
                                  }),
                                )}
                              <Text>
                                {x.work[0].grade ?? "Submitted"}{" "}
                                {x.work[0].feedback}
                              </Text>
                            </>
                          ) : (
                            <>
                              {field(x.id, "Your answer")}
                              {button("Turn in", () =>
                                act("turnIn", x.id, { text: fields[x.id] }),
                              )}
                            </>
                          )}
                        </View>
                      ))}
                    </>
                  )}
                  {tab === "Rewards" && (
                    <>
                      <View style={s.card}>
                        {Object.entries(wallet(r, r.members[0].id)).map(
                          ([k, v]) => (
                            <Text key={k}>
                              {k} · {v}
                            </Text>
                          ),
                        )}
                      </View>
                      {r.rewards.map((x) => (
                        <View key={x.id}>
                          {button(
                            "Request " + x.title + " · " + x.cost,
                            () => act("request", x.id),
                            true,
                          )}
                        </View>
                      ))}
                      {r.claims.map((c) => (
                        <View key={c.id} style={s.card}>
                          <Text>
                            {c.title} · {c.status}
                          </Text>
                          <Text selectable>
                            {c.voucher} {c.record}
                          </Text>
                          {c.status === "pending" &&
                            button("Cancel", () => act("cancel", c.id))}
                        </View>
                      ))}
                      {r.ledger.map((e, i) => (
                        <Text key={i}>
                          {new Date(e.time).toLocaleDateString()} · Points{" "}
                          {e.amount} · Held {e.reserved}
                        </Text>
                      ))}
                    </>
                  )}
                </>
              )}
            </>
          )}
        </ScrollView>
        {!!user && (
          <View style={{ flexDirection: "row", padding: 4 }}>
            {["Home", "Classes", "Tasks", "Rewards", "Profile"].map((x) => (
              <Pressable
                key={x}
                style={{ flex: 1, alignItems: "center", paddingVertical: 16 }}
                onPress={() => show(x)}
              >
                <Text
                  style={{
                    fontSize: 13,
                    color: tab === x ? "#C11245" : "#555",
                  }}
                >
                  {x}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  brand: { fontWeight: "800", color: "#cf1248", fontSize: 20 },
  title: { fontSize: 28, fontWeight: "700" },
  heading: { fontSize: 19, fontWeight: "600" },
  input: { borderWidth: 1, borderColor: "#ddd", padding: 14, borderRadius: 12 },
  button: {
    backgroundColor: "#f7f7f7",
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
  },
  active: { backgroundColor: "#cf1248" },
  card: {
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#ebebeb",
    gap: 12,
  },
});
