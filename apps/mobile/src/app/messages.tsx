import { RoleBadge } from "../RoleBadge";
import { useCallback, useContext, useState } from "react";
import { FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SquarePen } from "lucide-react-native";
import { Avatar, HeaderButton, PageHeader } from "../Headers";
import { useBack } from "../CommunityScreen";
import { QuickPress } from "../QuickActions";
import { Directory, openConversation, openProfile } from "../Directory";
import { useInbox } from "../Inbox";
import { communityColors, contentInset, typography as t } from "../design";
import { sizes } from "../../../../packages/shared/design";
import { roleOf } from "../../../../packages/shared/community";
import { SessionContext } from "../session";
import { Text } from "../../Type";
import { MainHeader } from "../Search";
import { Action } from "../CommunityControls";
import { Button, Skeleton, s, pageFrame, palette as c } from "../../ui";

export default function Messages() {
  const { account, teacher } = useContext(SessionContext)!;
  const { items, error, refresh } = useInbox();
  const [compose, start] = useState(false);
  const dismissComposer = useCallback(() => {
    start(false);
  }, []);
  const back = useBack(
    teacher ? "/instructor" : "/",
    compose ? dismissComposer : undefined,
  );
  const safe = useSafeAreaInsets();
  const colors = communityColors[c.mode];
  function toggle() {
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
      <MainHeader
        detail={
          <PageHeader back={back} title={compose ? "New message" : "Messages"}>
            {!compose && (
              <HeaderButton
                label="New message"
                icon={SquarePen}
                action={toggle}
              />
            )}
          </PageHeader>
        }
        search={{
          placeholder: compose ? "Search users by name" : "Search messages",
          category: compose ? "Users" : "Messages",
        }}
      />
      <FlatList
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        data={compose ? [] : items}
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
                query=""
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
                No messages yet
              </Text>
              <Text style={s.note}>
                Find someone on Cogni to start a private conversation.
              </Text>
              <Action label="Find someone" onPress={toggle} />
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
                <View style={s.row}>
                  <RoleBadge role={roleOf(peer)} />
                  {peer.online && (
                    <Text style={[t.caption, { color: colors.muted }]}>
                      Online
                    </Text>
                  )}
                </View>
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
                        borderRadius: sizes.controlRadius,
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
