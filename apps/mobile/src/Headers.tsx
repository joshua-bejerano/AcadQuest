import { useContext, useEffect, useState } from "react";
import { Image } from "react-native";
import { router } from "expo-router";
import { MessageCircle } from "lucide-react-native";
import { SessionContext, api } from "./session";
import { useInbox } from "./Inbox";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { groups } from "../../../packages/shared/navigation";
import { View, Pressable } from "react-native";
import { ArrowLeft, Bell, X, type LucideIcon } from "lucide-react-native";
import { symbols, radius } from "./design";
import { sizes } from "../../../packages/shared/design";
import { Text } from "../Type";
import { BrandMark, s, palette as c } from "../ui";

export function HeaderButton({
  label,
  icon: Icon,
  action,
  pending = false,
  selected = false,
  subtle = false,
}: {
  label: string;
  icon: LucideIcon;
  action: () => void;
  pending?: boolean;
  subtle?: boolean;
  selected?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={action}
      style={({ pressed }) => ({
        width: sizes.control,
        height: sizes.control,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: sizes.control / 2,
        backgroundColor:
          selected || pressed ? c.selected : subtle ? "transparent" : c.paper,
      })}
    >
      <Icon
        size={symbols.control}
        strokeWidth={symbols.stroke}
        color={selected ? c.accent : c.ink}
        fill="none"
      />
      {pending && (
        <View
          style={{
            position: "absolute",
            right: 8,
            top: 8,
            width: 9,
            height: 9,
            borderRadius: 5,
            backgroundColor: c.accent,
          }}
        />
      )}
    </Pressable>
  );
}

function loadPhoto(photos: Map<string, Promise<string>>, id: string) {
  const existing = photos.get(id);
  if (existing) return existing;
  if (photos.size >= 64) photos.delete(photos.keys().next().value!);
  const request = api
    .call("photos/" + encodeURIComponent(id))
    .then((result) => result.uri as string)
    .catch((error) => {
      photos.delete(id);
      throw error;
    });
  photos.set(id, request);
  return request;
}
export function Avatar({
  name,
  photo,
  size = 44,
}: {
  name: string;
  photo?: string;
  size?: number;
}) {
  const { photos } = useContext(SessionContext)!;
  const [loaded, set] = useState<{ id: string; uri: string }>();
  useEffect(() => {
    let live = true;
    if (photo)
      void loadPhoto(photos, photo)
        .then((uri) => {
          if (live) set({ id: photo, uri });
        })
        .catch(() => {});
    return () => {
      live = false;
    };
  }, [photo, photos]);
  const large = size >= 100;
  return (
    <View
      style={{
        alignItems: "center",
        justifyContent: "center",
        flexShrink:0,
        width: size,
        height: size,
        borderRadius: radius.pill,
        overflow: "hidden",
        backgroundColor: c.selected,
      }}
    >
      {photo && loaded?.id === photo ? (
        <Image
          source={{ uri: loaded.uri }}
          style={{ width: size, height: size }}
          resizeMode="cover"
          onError={() => set(undefined)}
        />
      ) : (
        <Text
          ellipsizeMode="tail" adjustsFontSizeToFit
          numberOfLines={1}
          style={{
            fontSize: size * (large ? 0.5 : 0.36),
            fontWeight: "600",
            color: c.accent,
          }}
        >
          {name
            .trim()
            .split(/\s+/)
            .slice(0, large ? 1 : 2)
            .map((x) => Array.from(x)[0])
            .join("")
            .toUpperCase()}
        </Text>
      )}
    </View>
  );
}
export function DashboardHeader({
  user,
  alerts,
  profile,
  pending,
  selected,
}: {
  user: string;
  alerts: () => void;
  profile: () => void;
  pending: boolean;
  selected?: boolean;
}) {
  const { photo } = useContext(SessionContext)!;
  const unread = useInbox().items?.reduce((n, x) => n + x.unread, 0) ?? 0;
  return (
    <View style={[s.row, { gap: 8 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={"Profile, " + user}
        onPress={profile}
        style={[s.row, s.fill, { minHeight: 44, gap: 10 }]}
      >
        <Avatar name={user} photo={photo} size={38} />
        <Text numberOfLines={1} style={[s.label, s.fill]}>
          {user}
        </Text>
      </Pressable>
      <HeaderButton
        label={unread ? "Messages, " + unread + " unread" : "Messages"}
        icon={MessageCircle}
        action={() => router.push("/messages")}
        pending={!!unread}
      />
      <HeaderButton
        label={selected ? "Close alerts" : "Alerts"}
        icon={selected ? X : Bell}
        pending={pending}
        action={alerts}
        selected={selected}
      />
    </View>
  );
}

export function PageHeader({
  title,
  category,
  back,
  children,
}: {
  title: string;
  category?: string;
  back?: () => void;
  children?: React.ReactNode;
}) {
  const parent =
    category &&
    Object.entries(groups).find(
      ([name, items]) =>
        name === category || items.some((item) => item === category),
    )?.[0];
  return (
    <View style={[s.row, { minHeight: 48, gap: 8 }]}>
      {back ? (
        <BackButton action={back}/>
      ) : (
        <BrandMark />
      )}
      <View style={s.fill}>
        {parent && parent !== title && !!title && (
          <Text style={s.note}>{parent}</Text>
        )}
        <Text
          accessibilityRole="header"
          numberOfLines={2}
          style={[
            s.title,
            back && { fontSize: 18, lineHeight: 24, letterSpacing: -0.3 },
          ]}
        >
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}

/** A sibling of the scrolling list. Safe area belongs to the page shell. */
export function StickyHeader({
  children,
  overlay = false,
  raised = false,
}: {
  children: React.ReactNode;
  overlay?: boolean;
  raised?: boolean;
}) {
  const safe = useSafeAreaInsets();
  return (
    <View
      style={{
        ...(overlay && {
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 2,
        }),
        backgroundColor: overlay && !raised ? "transparent" : c.canvas,
        borderBottomWidth: overlay && !raised ? 0 : 0.5,
        borderColor: c.line,
      }}
    >
      <View
        style={[
          s.page,
          {
            paddingTop: (overlay ? safe.top : 0) + 8,
            paddingBottom: 8,
            gap: 8,
          },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

export function BackButton({action}:{action:()=>void}){return <HeaderButton label="Back" icon={ArrowLeft} action={action}/> }
