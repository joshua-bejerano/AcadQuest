import { Loader } from "./Loader";
import { useContext, useEffect, useRef, useState } from "react";
import {
  Animated,
  PanResponder,
  Pressable,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { Bell, X } from "lucide-react-native";
import type { Center, Notice } from "../../../packages/shared/useNotices";
import { palette as c, s } from "../ui";
import { Text } from "../Type";
import { Sheet, ReduceMotion } from "./Sheet";
import { Segments } from "./Selection";
import { Button } from "./controls";
import { elevation, motion, radius, layout } from "./design";
import { useNotificationTaps } from "./notifications";
import { api, SessionContext } from "./session";
function Banner({
  item,
  center,
  visit,
}: {
  item: Notice;
  center: Center;
  visit: (n: Notice) => void;
}) {
  const { dismiss } = center;
  const reduce = useContext(ReduceMotion);
  const [progress] = useState(() => new Animated.Value(reduce ? 1 : 0));
  const [offset] = useState(() => new Animated.Value(0));
  const remove = () => dismiss(item.id);
  const exit = () => {
    if (reduce) return remove();
    Animated.timing(progress, {
      toValue: 0,
      duration: motion.feedbackMs,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) remove();
    });
  };
  useEffect(() => {
    if (reduce) progress.setValue(1);
    else
      Animated.spring(progress, {
        toValue: 1,
        ...motion.spring,
        useNativeDriver: true,
      }).start();
    const timer = setTimeout(exit, 6500);
    return () => {
      clearTimeout(timer);
      progress.stopAnimation();
      offset.stopAnimation();
    };
  }, [item.id, reduce, progress, offset, dismiss]);
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 || g.dy < -10,
    onPanResponderMove: (_, g) => offset.setValue(g.dx),
    onPanResponderRelease: (_, g) => {
      if (Math.abs(g.dx) > 48 || g.dy < -24) exit();
      else
        Animated.spring(offset, {
          toValue: 0,
          ...motion.spring,
          useNativeDriver: true,
        }).start();
    },
    onPanResponderTerminate: () => offset.setValue(0),
  });
  return (
    <Animated.View
      {...pan.panHandlers}
      style={[
        s.row,
        elevation(c),
        {
          gap: 12,
          padding: 14,
          borderRadius: radius.media,
          backgroundColor: c.paper,
          opacity: progress,
          transform: [
            { translateX: offset },
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [-32, 0],
              }),
            },
          ],
        },
      ]}
    >
      <Bell size={22} color={c.primary} />
      <Pressable
        accessibilityRole="button"
        style={s.fill}
        onPress={() => visit(item)}
      >
        <Text numberOfLines={1} style={s.label}>
          {item.title}
        </Text>
        <Text style={s.note} numberOfLines={2}>
          {item.body}
        </Text>
      </Pressable>
      <Pressable
        accessibilityLabel="Dismiss notification"
        hitSlop={10}
        onPress={exit}
      >
        <X size={20} color={c.ink} />
      </Pressable>
    </Animated.View>
  );
}
export function NoticeStack({ center: n }: { center: Center }) {
  const { top, bottom, left, right } = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const inset = Math.max(left, right) + layout.gap;
  const limit = Math.max(
    1,
    Math.floor((height - top - bottom) / (215 * Math.max(fontScale, 1))),
  );
  const { account, teacher, switchMarket } = useContext(SessionContext)!;
  useNotificationTaps(account, teacher, switchMarket, api);
  const player = useAudioPlayer(require("../assets/notice.wav"));
  const first = n.banners[0]?.id;
  const played = useRef(new Set<string>());
  useEffect(() => {
    if (!first || played.current.has(first)) return;
    for (const item of n.banners) played.current.add(item.id);
    if (played.current.size > 200)
      played.current = new Set(n.banners.map((x) => x.id));
    if (n.sound)
      void player
        .seekTo(0)
        .then(() => player.play())
        .catch(() => {});
    if (n.haptics)
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => {});
  }, [first, player, n.sound, n.haptics, n.banners]);
  function visit(item: Notice) {
    n.dismiss(item.id);
    void n.read([item]);
    n.show(false);
    if (item.url.startsWith("/class-rewards")) switchMarket("History");
    router.navigate(item.url as never);
  }
  return (
    <>
      <View
        pointerEvents="box-none"
        accessibilityLiveRegion="polite"
        style={{
          position: "absolute",
          top: top + 8,
          alignSelf: "center",
          width: Math.min(
            layout.nativePageWidth,
            Math.max(0, width - 2 * inset),
          ),
          zIndex: 500,
          gap: 8,
        }}
      >
        {n.banners.slice(0, limit).map((item) => (
          <Banner key={item.id} item={item} center={n} visit={visit} />
        ))}
      </View>
      {n.open && (
        <Sheet title="Notifications" close={() => n.show(false)}>
          {!!n.issue && <Text style={{ color: c.danger }}>{n.issue}</Text>}
          {!!n.unread && (
            <Button
              label={"Mark " + n.unread + " as read"}
              onPress={() => void n.markAll()}
            />
          )}
          <Segments
            items={["All", "Unread", "Read"]}
            value={n.filter}
            onChange={n.selectFilter}
          />
          {n.pending && <Loader color={c.accent} />}
          {!n.pending && !n.visible.length && !n.issue && (
            <Text style={s.note}>No matching notifications</Text>
          )}
          {n.visible.map((item) => (
            <Pressable
              accessibilityRole="button"
              key={item.id}
              onPress={() => visit(item)}
              style={({ pressed }) => ({
                padding: 14,
                gap: 5,
                borderRadius: radius.media,
                backgroundColor: pressed
                  ? c.selected
                  : item.read
                    ? c.paper
                    : c.surface,
              })}
            >
              <Text style={s.label}>
                {!item.read ? "● " : ""}
                {item.title}
              </Text>
              <Text>{item.body}</Text>
              <Text style={s.note}>{new Date(item.time).toLocaleString()}</Text>
            </Pressable>
          ))}
          {n.more && (
            <Button label="Show older notifications" onPress={n.load} />
          )}
        </Sheet>
      )}
    </>
  );
}
