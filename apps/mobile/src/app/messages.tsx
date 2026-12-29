import { useCallback, useContext, useState } from "react";
import { FlatList, Pressable, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Search, SquarePen, X } from "lucide-react-native";
import { Avatar, HeaderButton, BackButton } from "../Headers";
import { useBack } from "../CommunityScreen";
import { QuickPress } from "../QuickActions";
import { Directory, openConversation, openProfile } from "../Directory";
import { useInbox } from "../Inbox";
import { communityColors, contentInset, typography as t } from "../design";
import { sizes } from "../../../../packages/shared/design";
import { roleOf } from "../../../../packages/shared/community";
import { SessionContext } from "../session";
import { Text } from "../../Type";
import { Action, title } from "../CommunityControls";
import { Button, Skeleton, s, pageFrame, palette as c } from "../../ui";

export default function Messages() {
  const { account, teacher } = useContext(SessionContext)!;
  const { items, error, refresh } = useInbox();
  const [query, set] = useState("");
  const [compose, start] = useState(false);
  const dismissComposer = useCallback(() => {
    set("");
    start(false);
  }, []);
  const back = useBack(
    teacher ? "/instructor" : "/",
    compose ? dismissComposer : undefined,
  );
  const safe = useSafeAreaInsets();
  const colors = communityColors[c.mode];
  const search = query.trim().toLowerCase();
  const list = items?.filter((x) =>
    (x.peer.name + " " + x.latest.text).toLowerCase().includes(search),
  );
  function toggle() {
    set("");
    start(!compose);
  }
  return (
    <View
      style={[
        s.fill,
        {
          paddingTop: safe.top,
          paddingLeft: safe.left,
          paddingRight: safe.right,
          backgroundColor: c.canvas,
        },
      ]}
    >
      <View
        style={[
          pageFrame,
          {
            paddingHorizontal: contentInset,
            paddingTop: 8,
            gap: 12,
            paddingBottom: 10,
          },
        ]}
      >
        <View
          style={[
            s.row,
            { justifyContent: "space-between", marginHorizontal: -10 },
          ]}
        >
          <BackButton action={back} />
          <Text
            numberOfLines={1}
            style={[title, s.fill, { fontSize: 22, textAlign: "center" }]}
          >
            {compose ? "New message" : "Messages"}
          </Text>
          {compose && <View style={{ width: sizes.control }} />}
          {!compose && (
            <HeaderButton
              label="New message"
              icon={SquarePen}
              action={toggle}
            />
          )}
        </View>

        <View
          style={[
            s.row,
            {
              borderRadius: 30,
              paddingHorizontal: 16,
              backgroundColor: colors.surface,
            },
          ]}
        >
          <Search size={20} color={colors.muted} />
          <TextInput
            accessibilityLabel="Search"
            placeholder={compose ? "Search users by name" : "Search messages"}
            placeholderTextColor={colors.muted}
            value={query}
            onChangeText={set}
            keyboardAppearance={c.mode}
            autoCorrect={false}
            maxLength={100}
            style={[
              s.input,
              s.fill,
              { borderWidth: 0, minHeight: 50, paddingHorizontal: 0 },
            ]}
          />
          {!!query && (
            <Pressable
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Clear"
              onPress={() => set("")}
            >
              <X size={18} color={c.ink} />
            </Pressable>
          )}
        </View>
      </View>
      <FlatList
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        data={compose ? [] : list}
        keyExtractor={(x) => x.peer.id}
        contentContainerStyle={[
          pageFrame,
          {
            paddingHorizontal: contentInset,
            paddingBottom: safe.bottom + 24,
            paddingTop: 8,
          },
        ]}
        ListHeaderComponent={
          compose ? (
            <View style={{ gap: 12 }}>
              <Text style={s.note}>Search for anyone on Cogni.</Text>
              <Directory
                contacts
                query={query.trim()}
                close={(navigate) => navigate()}
              />
            </View>
          ) : error ? (
            <View style={{ gap: 10 }}>
              <Text style={s.note}>{error}</Text>
              <Button label="Reconnect" onPress={refresh} />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          compose || error ? undefined : !items ? (
            <Skeleton inline />
          ) : (
            <View style={{ paddingTop: 40, gap: 12 }}>
              <Text style={s.heading}>
                {search ? "No matches" : "No messages yet"}
              </Text>
              <Text style={s.note}>
                {search
                  ? "Try a different name or message."
                  : "Find someone on Cogni to start a private conversation."}
              </Text>
              {!search && <Action label="Find someone" onPress={toggle} />}
            </View>
          )
        }
        renderItem={({ item: { peer, latest, unread } }) => {
          const date = new Date(latest.time);
          return (
            <QuickPress
              accessibilityRole="button"
              onPress={() => openConversation(peer.id)}
              viewLabel="Open conversation"
              actions={[
                {
                  label: "View profile",
                  icon: "person",
                  run: () => openProfile(peer.id),
                },
              ]}
              style={({ pressed }) => [
                s.row,
                { gap: 14, paddingVertical: 18, opacity: pressed ? 0.65 : 1 },
              ]}
            >
              <Avatar name={peer.name} photo={peer.photo} size={58} />
              <View style={[s.fill, { gap: 5 }]}>
                <View style={s.row}>
                  <Text numberOfLines={1} style={[s.label, s.fill]}>
                    {peer.name}
                  </Text>
                  <Text style={[t.caption, { color: colors.muted }]}>
                    {date.toDateString() === new Date().toDateString()
                      ? date.toLocaleTimeString(undefined, {
                          hour: "numeric",
                          minute: "2-digit",
                        })
                      : date.toLocaleDateString(undefined, {
                          day: "numeric",
                          month: "short",
                        })}
                  </Text>
                </View>
                <Text style={[t.caption, { color: colors.muted }]}>
                  {roleOf(peer)}
                  {peer.online ? " · Online" : ""}
                </Text>
                <View style={s.row}>
                  <Text
                    numberOfLines={2}
                    style={[
                      s.note,
                      s.fill,
                      {
                        fontSize: 15,
                        color: unread ? c.ink : colors.muted,
                        fontWeight: unread ? "600" : "400",
                      },
                    ]}
                  >
                    {latest.sender === account ? "You · " : ""}
                    {latest.text}
                  </Text>
                  {!!unread && (
                    <View
                      style={{
                        minWidth: 22,
                        paddingHorizontal: 5,
                        borderRadius: 20,
                        backgroundColor: c.primary,
                      }}
                    >
                      <Text
                        accessibilityLabel={unread + " unread"}
                        style={{
                          textAlign: "center",
                          color: c.onPrimary,
                          fontSize: 12,
                          lineHeight: 22,
                          fontWeight: "700",
                        }}
                      >
                        {unread}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </QuickPress>
          );
        }}
      />
    </View>
  );
}
