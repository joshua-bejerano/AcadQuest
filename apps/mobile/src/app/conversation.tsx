import { useContext, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, router, useIsFocused } from "expo-router";
import { randomUUID } from "expo-crypto";
import { ArrowLeft, ArrowUp } from "lucide-react-native";
import {
  roleOf,
  type HistoryPage,
  type Person,
} from "../../../../packages/shared/community";
import { useInbox } from "../Inbox";
import { Avatar, HeaderButton } from "../Headers";
import { MessageBubble, type LocalMessage } from "../MessageBubble";
import { useBack } from "../CommunityScreen";
import { communityColors, contentInset, typography as t } from "../design";
import { api, SessionContext } from "../session";
import { Text } from "../../Type";
import { s, Button, palette as c, pageFrame } from "../../ui";

const key = (item: LocalMessage) => item.sender + ":" + item.id;
function merge(previous: LocalMessage[], incoming: LocalMessage[]) {
  const byId = new Map(previous.map((item) => [key(item), item]));
  for (const item of incoming) {
    if (item.failure && byId.get(key(item))?.sequence) continue;
    byId.set(key(item), item);
  }
  return [...byId.values()].sort(
    (a, b) =>
      (b.sequence || Infinity) - (a.sequence || Infinity) || b.time - a.time,
  );
}
export default function ConversationRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Conversation key={id} id={id} />;
}
function Conversation({ id }: { id: string }) {
  const { account } = useContext(SessionContext)!;
  const {
    items,
    active,
    error: offline,
    watch,
    send: transmit,
    typing,
    composing,
  } = useInbox();
  const current = items?.find((row) => row.peer.id === id);
  const focused = useIsFocused();
  const back = useBack();
  const safe = useSafeAreaInsets();
  const colors = communityColors[c.mode];
  const [peer, setPeer] = useState<Person>();
  const [history, set] = useState<LocalMessage[]>([]);
  const [opened, setOpened] = useState(false);
  const [draft, edit] = useState("");
  const [error, fail] = useState("");
  const [attempt, retry] = useState(0);
  const [more, setMore] = useState(false);
  const [loading, wait] = useState(false);
  const [bottom, atBottom] = useState(true);
  const list = useRef<FlatList<LocalMessage>>(null);
  const path = "messages/" + encodeURIComponent(id);
  const latest = current?.latest.sequence;
  const live = focused && active;
  useEffect(() => {
    if (!live || opened) return;
    const controller = new AbortController();
    fail("");
    void api
      .call(
        "conversations/" + encodeURIComponent(id),
        {},
        true,
        controller.signal,
      )
      .then(() => {
        if (!controller.signal.aborted) setOpened(true);
      })
      .catch((e) => {
        if (!controller.signal.aborted) fail(e.message);
      });
    return () => controller.abort();
  }, [live, opened, id, attempt]);
  useEffect(() => {
    if (live && opened) return watch(id);
  }, [live, opened, id, watch]);
  useEffect(() => {
    if (!live || !opened) return;
    const controller = new AbortController();
    const { signal } = controller;
    fail("");
    void api
      .call(path, undefined, true, signal)
      .then(async (page: HistoryPage) => {
        if (signal.aborted) return;
        setPeer(page.peer);

        set((previous) => {
          // A long offline interval can leave a gap. Reload from the newest contiguous page.
          const oldest = page.items.at(-1)?.sequence ?? 0;
          const last = previous.find((item) => item.sequence)?.sequence ?? 0;
          return merge(
            oldest > last + 1 ? previous.filter((x) => !x.sequence) : previous,
            page.items,
          );
        });
        setMore(page.more);
      })
      .catch((e) => {
        if (!signal.aborted) {
          fail(e.message);
          setPeer(undefined);
        }
      });
    return () => controller.abort();
  }, [
    live,
    opened,
    path,
    latest,
    attempt,
    current?.peer.photo,
    current?.peer.name,
  ]);
  const newest = history.find((item) => !!item.sequence)?.sequence;
  const through = current?.readThrough ?? 0;
  const outgoing = history.find((x) => x.sender === account && x.sequence > 0);
  const receipt = history.find(
    (x) => x.sender === account && x.sequence > 0 && x.sequence <= through,
  );
  useEffect(() => {
    if (!live || !peer || !bottom || !newest || !current?.unread) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    function mark() {
      void api.call(path + "/read", { sequence: newest }).catch(() => {
        if (!cancelled) timer = setTimeout(mark, 4000);
      });
    }
    mark();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [newest, live, bottom, peer, current?.unread, path]);
  async function older() {
    const before = history.at(-1)?.sequence;
    if (!before || loading) return;
    wait(true);
    try {
      const page: HistoryPage = await api.call(path + "?before=" + before);
      set((previous) => merge(previous, page.items));
      setMore(page.more);
      fail("");
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function send(retryItem?: LocalMessage) {
    if (!peer || (!retryItem && !draft.trim())) return;
    const item: LocalMessage = retryItem ?? {
      id: randomUUID(),
      time: Date.now(),
      sender: account,
      sequence: 0,
      text: draft.trim(),
    };
    if (!retryItem) edit("");
    set((previous) =>
      merge(previous, [{ ...item, pending: true, failure: undefined }]),
    );
    list.current?.scrollToOffset({ offset: 0 });
    try {
      const sent = await transmit(id, { id: item.id, text: item.text });
      set((previous) => merge(previous, [sent]));
    } catch (e) {
      set((previous) =>
        merge(previous, [
          { ...item, pending: false, failure: (e as Error).message },
        ]),
      );
    }
  }
  const enabled = !!peer && !!draft.trim();
  const details = () =>
    router.push({ pathname: "/user", params: { id, from: "conversation" } });
  return (
    <View style={[s.fill, { backgroundColor: c.canvas, paddingTop: safe.top }]}>
      <View style={{ borderBottomWidth: 0.5, borderColor: colors.divider }}>
        <View
          style={[
            pageFrame,
            s.row,
            {
              paddingTop: 6,
              paddingBottom: 14,
              alignItems: "flex-start",
              gap: 0,
            },
          ]}
        >
          <View style={{ width: 78, marginLeft: -8 }}>
            <HeaderButton icon={ArrowLeft} label="Back" action={back} />
          </View>
          <Pressable
            disabled={!peer}
            accessibilityRole="button"
            onPress={details}
            style={[s.fill, { alignItems: "center", gap: 6 }]}
          >
            {peer && (
              <>
                <Avatar name={peer.name} photo={peer.photo} size={46} />
                <Text
                  style={[s.label, { textAlign: "center" }]}
                  numberOfLines={2}
                >
                  {peer.name}
                </Text>
                <Text style={[t.caption, { color: colors.muted }]}>
                  {typing === id
                    ? "Typing…"
                    : roleOf(peer) +
                      ((current?.peer ?? peer).online ? " · Online" : "")}
                </Text>
              </>
            )}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={details}
            disabled={!peer}
            style={{
              minHeight: 44,
              justifyContent: "center",
              backgroundColor: colors.surface,
              borderRadius: 24,
              paddingHorizontal: 12,
              marginRight: -8,
              width: 78,
            }}
          >
            <Text style={[t.card, { textAlign: "center" }]}>Details</Text>
          </Pressable>
        </View>
      </View>
      {!!offline && (
        <Text style={[s.note, { textAlign: "center" }]}>Reconnecting…</Text>
      )}
      {!!error && (
        <View style={[pageFrame, { gap: 8, paddingVertical: 16 }]}>
          <Text style={s.note}>{error}</Text>
          <Button label="Retry" onPress={() => retry((n) => n + 1)} />
        </View>
      )}
      {peer ? (
        <FlatList
          ref={list}
          inverted
          data={history}
          keyExtractor={key}
          style={s.fill}
          onScroll={(e) => atBottom(e.nativeEvent.contentOffset.y < 60)}
          scrollEventThrottle={120}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            pageFrame,
            { paddingHorizontal: contentInset, paddingVertical: 16 },
          ]}
          ListFooterComponent={
            more && history.at(-1)?.sequence !== 1 ? (
              <Button
                label="Earlier messages"
                loading={loading}
                onPress={older}
              />
            ) : undefined
          }
          ListEmptyComponent={
            <Text style={[s.note, { textAlign: "center", marginBottom: 16 }]}>
              Send a private message to {peer.name}.
            </Text>
          }
          renderItem={({ item, index }) => (
            <MessageBubble
              item={item}
              peer={peer}
              retry={() => void send(item)}
              read={receipt === item}
              status={
                outgoing === item
                  ? (current?.deliveredThrough ?? 0) >= item.sequence
                    ? "Delivered"
                    : "Sent"
                  : undefined
              }
              separator={
                !history[index + 1] ||
                new Date(history[index + 1].time).toDateString() !==
                  new Date(item.time).toDateString()
              }
            />
          )}
        />
      ) : (
        <View style={[s.fill, { justifyContent: "center" }]}>
          {!error && <ActivityIndicator color={c.accent} />}
        </View>
      )}
      <View
        style={{
          borderTopLeftRadius: 30,
          borderTopRightRadius: 30,
          borderWidth: 1,
          borderBottomWidth: 0,
          borderColor: colors.divider,
          paddingBottom: Math.max(12, safe.bottom),
          paddingTop: 10,
        }}
      >
        <View style={[pageFrame, s.row, { alignItems: "flex-end", gap: 10 }]}>
          <TextInput
            multiline
            editable={!!peer}
            accessibilityLabel="Write a message"
            maxLength={4000}
            placeholder="Write a message…"
            placeholderTextColor={colors.muted}
            keyboardAppearance={c.mode}
            value={draft}
            onChangeText={(text) => {
              edit(text);
              if (text.trim()) composing(id);
            }}
            style={[
              s.input,
              s.fill,
              {
                fontSize: 17,
                borderWidth: 0,
                paddingHorizontal: 4,
                paddingTop: 12,
                minHeight: 46,
                maxHeight: 138,
              },
            ]}
          />
          <Pressable
            disabled={!enabled}
            accessibilityRole="button"
            accessibilityLabel="Send"
            onPress={() => void send()}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: enabled ? c.ink : colors.secondary,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ArrowUp size={22} color={enabled ? c.canvas : colors.muted} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
