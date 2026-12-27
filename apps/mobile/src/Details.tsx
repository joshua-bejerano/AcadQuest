import { QuickPress } from "./QuickActions";
import { useState } from "react";
import { roleOf, type PublicProfile } from "../../../packages/shared/community";
import { Action, title } from "./CommunityControls";
import { View, useWindowDimensions, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { s, palette as c, pageFrame, Button } from "../ui";
import { Text } from "../Type";
import { useIsFocused, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { statusContent, communityColors } from "./design";
import {
  illustrationTint,
  subject,
  IllustrationCover,
  type CoverKind,
} from "./Illustrations";
import { layout, radius, ratio, elevation, typography as t } from "./design";
import { Avatar } from "./Headers";
export function DetailCover({
  title,
  kind = "lesson",
  subtitle,
}: {
  title: string;
  kind?: CoverKind;
  subtitle?: string;
}) {
  const focused = useIsFocused();
  const background = illustrationTint(subject(title, kind));
  return (
    <View style={{ marginHorizontal: -layout.gutter }}>
      {focused && <StatusBar style={statusContent(background)} />}
      <IllustrationCover name={title} kind={kind} edge ratio={ratio.hero} />
      <View
        style={{
          alignItems: "center",
          backgroundColor: c.canvas,
          marginTop: -radius.sheet,
          borderTopLeftRadius: radius.sheet,
          borderTopRightRadius: radius.sheet,
          paddingHorizontal: layout.gutter,
          paddingTop: layout.sectionGap,
          gap: 10,
        }}
      >
        <Text
          accessibilityRole="header"
          selectable
          style={[s.title, { textAlign: "center" }]}
        >
          {title}
        </Text>
        {!!subtitle && (
          <Text style={[s.note, { textAlign: "center" }]}>{subtitle}</Text>
        )}
      </View>
    </View>
  );
}
export function DetailAction({
  summary,
  detail,
  label,
  onPress,
  disabled,
}: {
  summary: string;
  detail?: string;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < 330;
  return (
    <View
      style={{
        borderTopWidth: StyleSheet.hairlineWidth,
        borderColor: c.border,
        backgroundColor: c.paper,
      }}
    >
      <View
        style={[
          pageFrame,
          {
            flexDirection: stacked ? "column" : "row",
            alignItems: stacked ? "stretch" : "center",
            gap: 12,
            paddingTop: 14,
            paddingBottom: Math.max(insets.bottom, 14),
          },
        ]}
      >
        <View style={!stacked && s.fill}>
          <Text style={s.label}>{summary}</Text>
          {!!detail && (
            <Text style={[t.caption, { color: c.muted }]}>{detail}</Text>
          )}
        </View>
        <View style={!stacked && { flex: 1.15 }}>
          <Button primary pill {...{ label, onPress, disabled }} />
        </View>
      </View>
    </View>
  );
}
export function ProfileIdentity({
  person,
  own,
  summary = false,
}: {
  person: PublicProfile;
  own: boolean;
  summary?: boolean;
}) {
  const { width, fontScale } = useWindowDimensions();
  const [expanded, expand] = useState(false);
  const colors = communityColors[c.mode];
  const side = summary && width / fontScale >= 355;
  const size = side ? 112 : Math.min(156, Math.max(112, width * 0.39));
  const photo = (
    <View
      style={[
        elevation(c),
        {
          shadowRadius: 19,
          shadowOffset: { width: 0, height: 9 },
          borderRadius: size / 2,
          backgroundColor: c.paper,
        },
      ]}
    >
      <Avatar name={person.name} photo={person.photo} size={size} />
    </View>
  );
  const stack = width / fontScale < 330;
  return (
    <View
      style={[
        summary && [
          elevation(c),
          { backgroundColor: c.paper, padding: 20, borderRadius: 26 },
        ],
        {
          flexDirection: side ? "row" : "column",
          alignItems: "center",
          gap: 16,
        },
      ]}
    >
      <View
        style={[
          side ? { flex: 1.55 } : { width: "100%" },
          { alignItems: "center", gap: 16 },
        ]}
      >
        {own ? (
          <QuickPress
            accessibilityRole="button"
            accessibilityLabel="Profile photo"
            viewLabel="Profile photo"
            onPress={() => router.push("/profile-photo")}
            actions={[
              {
                label: "Edit profile",
                icon: "pencil",
                run: () => router.push("/edit-profile"),
              },
            ]}
          >
            {photo}
          </QuickPress>
        ) : (
          photo
        )}
        <View style={{ gap: 10, alignItems: "center" }}>
          <Text
            accessibilityRole="header"
            style={[
              title,
              {
                textAlign: "center",
                fontSize: side ? 25 : 32,
                lineHeight: side ? 30 : 38,
              },
            ]}
          >
            {person.name}
          </Text>
          <Text style={[t.body, { textAlign: "center", fontWeight: "500" }]}>
            {[roleOf(person), person.institution].filter(Boolean).join(" · ")}
          </Text>
        </View>
        {!summary && !!person.bio && (
          <View style={{ gap: 10, alignSelf: "stretch" }}>
            <Text
              style={[t.body, { textAlign: "center", color: colors.muted }]}
            >
              {!expanded && person.bio.length > 240
                ? person.bio.slice(0, 240) + "…"
                : person.bio}
            </Text>
            {person.bio.length > 240 && (
              <Action
                secondary
                label={expanded ? "Show less" : "Read more"}
                onPress={() => expand(!expanded)}
              />
            )}
          </View>
        )}
      </View>
      <View
        style={[
          side ? s.fill : { alignSelf: "stretch" },
          {
            flexDirection: stack || side ? "column" : "row",
            gap: 10,
            marginTop: side ? 0 : 8,
          },
        ]}
      >
        {person.stats.map(({ label, value }, i) => (
          <View
            key={label}
            style={[
              !stack && !side && s.fill,
              { alignItems: side ? "flex-start" : "center", gap: 4 },
              side &&
                i > 0 && {
                  borderTopWidth: 1,
                  paddingTop: 10,
                  borderColor: colors.divider,
                },
            ]}
          >
            <Text style={[t.heading, { fontSize: 23, lineHeight: 28 }]}>
              {value}
            </Text>
            <Text
              style={{
                fontSize: 14,
                lineHeight: 18,
                fontWeight: "500",
                textAlign: side ? "left" : "center",
              }}
            >
              {label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
