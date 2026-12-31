import { surfaceRadius } from "../../../packages/shared/design";
import { Pressable, View } from "react-native";
import { useContext } from "react";
import type { Person, DirectMessage } from "../../../packages/shared/community";
import { Text } from "../Type";
import { ThemeMode, palette as c } from "../palette";
import { communityColors, typography as t } from "./design";
import { Avatar } from "./Headers";

export type LocalMessage = DirectMessage & {
  pending?: boolean;
  failure?: string;
};
export function MessageBubble({
  item,
  peer,
  read,
  status,
  retry,
  separator,
}: {
  item: LocalMessage;
  peer: Person;
  read: boolean;
  status?: string;
  retry: () => void;
  separator: boolean;
}) {
  const colors = communityColors[useContext(ThemeMode)];
  const mine = item.sender !== peer.id;
  const date = new Date(item.time);
  const clock = date.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
  const caption = [t.caption, { color: colors.muted }];
  return (
    <View style={{ gap: 12, paddingBottom: 20 }}>
      {separator && (
        <Text style={[t.card, { textAlign: "center", marginVertical: 12 }]}>
          {date.toDateString() === new Date().toDateString()
            ? "Today"
            : date.toLocaleDateString(undefined, {
                weekday: "short",
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
        </Text>
      )}
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: mine ? "flex-end" : "flex-start",
          gap: 10,
        }}
      >
        {!mine && <Avatar photo={peer.photo} name={peer.name} size={36} />}
        <View
          style={{
            alignItems: mine ? "flex-end" : "flex-start",
            gap: 5,
            maxWidth: "83%",
          }}
        >
          <Text style={caption}>
            {mine ? clock : peer.name + " · " + clock}
          </Text>
          <View
            style={{
              backgroundColor: mine ? colors.outgoing : colors.incoming,
              borderRadius: surfaceRadius,
              borderBottomRightRadius: mine ? 4 : 20,
              borderBottomLeftRadius: mine ? 20 : 4,
              paddingHorizontal: 17,
              paddingVertical: 13,
            }}
          >
            <Text
              selectable
              style={[
                t.body,
                { fontSize: 17, color: mine ? c.onPrimary : c.ink },
              ]}
            >
              {item.text}
            </Text>
          </View>
          {item.failure ? (
            <Pressable
              accessibilityRole="button"
              style={{ minHeight: 44, justifyContent: "center" }}
              onPress={retry}
            >
              <Text style={[t.caption, { color: c.danger }]}>
                {item.failure} · Tap to retry
              </Text>
            </Pressable>
          ) : item.pending ? (
            <Text style={caption}>Sending…</Text>
          ) : read ? (
            <Text style={caption}>Read by {peer.name}</Text>
          ) : (
            status && <Text style={caption}>{status}</Text>
          )}
        </View>
      </View>
    </View>
  );
}
