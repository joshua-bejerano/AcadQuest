import Constants from "expo-constants";
import { downloads } from "../../packages/shared/downloads";
import {
  Animated,
  AppState,
  Easing,
  Image,
  Linking,
  View,
  Pressable,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";
import { ArrowRight, Sun, Moon, Pause, Play, Check } from "lucide-react-native";
import { Text } from "./Type";
import { s, pageFrame, Button, palette as c } from "./ui";
import { HeaderButton } from "./src/Headers";

import { useDialog } from "./src/Sheet";
import { Wordmark } from "./src/Brand";
import { tools } from "../../packages/shared/learningTools";
import { blues } from "../../packages/shared/design";
import { motion, radius, layout, elevation } from "./src/design";
import { Reveal } from "./src/Motion";
import { ReduceMotion } from "./src/Overlay";
import { Pills } from "./src/Selection";
import { Clay } from "./src/Category";
import { useContext, useEffect, useRef, useState } from "react";
import { SessionContext } from "./src/session";
const platforms = downloads(
  Constants.expoConfig?.extra?.iosDownload,
  Constants.expoConfig?.extra?.androidDownload,
);
function DownloadButtons() {
  const notify = useDialog();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
      {platforms
        .filter((x) => x.url)
        .map(({ url, label, path, viewBox }) => {
          const color = url ? c.onPrimary : c.ink;
          return (
            <Pressable
              key={label}
              accessibilityRole={url ? "link" : "button"}
              accessibilityState={{ disabled: !url }}
              disabled={!url}
              onPress={() =>
                url &&
                Linking.openURL(url).catch(() =>
                  notify("Unable to open download", "Please try again later."),
                )
              }
              style={({ pressed }) => ({
                flexGrow: 1,
                flexBasis: 205,
                flexDirection: "row",
                gap: 8,
                justifyContent: "center",
                alignItems: "center",
                minHeight: 54,
                padding: 10,
                borderWidth: 1,
                borderRadius: radius.field,
                borderColor: url ? c.primary : c.border,
                backgroundColor: url
                  ? pressed
                    ? c.pressed
                    : c.primary
                  : c.paper,
              })}
            >
              <SvgXml
                width={21}
                height={22}
                xml={`<svg viewBox="${viewBox}"><path d="${path}" fill="${color}" fill-rule="evenodd"/></svg>`}
              />
              <View style={{ flexShrink: 1 }}>
                <Text style={[s.label, { color, fontSize: 14 }]}>{label}</Text>
                {!url && (
                  <Text style={[s.note, { fontSize: 12 }]}>Coming Soon</Text>
                )}
              </View>
            </Pressable>
          );
        })}
    </View>
  );
}
// The original CSS characters rendered from Landing's Buddy with the same props.
const parade = [
  require("./assets/parade/berry.png"),
  require("./assets/parade/petal.png"),
  require("./assets/parade/square.png"),
  require("./assets/parade/spark.png"),
  require("./assets/parade/drop.png"),
  require("./assets/parade/orange.png"),
];
const previews = [
  require("../instructor-web/src/assets/showcase/classes.webp"),
  require("../instructor-web/src/assets/showcase/reading.webp"),
  require("../instructor-web/src/assets/showcase/attempt.webp"),
  require("../instructor-web/src/assets/showcase/grades.webp"),
  require("../instructor-web/src/assets/showcase/students.webp"),
  require("../instructor-web/src/assets/showcase/rewardready.webp"),
];
const labels = tools.map(([label]) => label);
function Parade({ paused }: { paused: boolean }) {
  const [beat] = useState(() => new Animated.Value(0));
  const [active, setActive] = useState(AppState.currentState === "active");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (value) =>
      setActive(value === "active"),
    );
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (paused || !active) {
      beat.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(beat, {
        toValue: 1,
        duration: motion.paradeMs,
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [beat, active, paused]);
  return (
    <View
      pointerEvents="none"
      style={{ aspectRatio: 2.8, width: "100%", marginTop: 16 }}
    >
      {[5, 2, 4, 1, 0, 3].map((id, i) => {
        const t = i * 0.12;
        const inputRange = [t, t + 0.1, t + 0.21, t + 0.32];
        const front = i >= 3;
        return (
          <Animated.Image
            key={id}
            accessible={false}
            source={parade[id]}
            style={{
              position: "absolute",
              width: front ? "32%" : "24%",
              aspectRatio: 1,
              height: undefined,
              bottom: front ? 0 : "28%",
              left: (["6%", "36%", "66%", "5%", "35%", "65%"] as const)[i],
              transform: [
                {
                  translateY: beat.interpolate({
                    inputRange,
                    outputRange: [0, -7, 1, 0],
                    extrapolate: "clamp",
                  }),
                },
                {
                  rotate: beat.interpolate({
                    inputRange,
                    outputRange: ["0deg", "-4deg", "2deg", "0deg"],
                    extrapolate: "clamp",
                  }),
                },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

export function Welcome({
  start,
  paused,
}: {
  start: (step: "entry" | "signup") => void;
  paused: boolean;
}) {
  const safe = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const { setAppearance } = useContext(SessionContext)!;
  const reduced = useContext(ReduceMotion);
  const dark = c.mode === "dark";
  const [still, pause] = useState(false);
  const [feature, choose] = useState(0);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const toolkit = useRef(0);
  const title = Math.min(74, (width - 2 * layout.inset) / 5.45);
  const intro = {
    fontSize: 17,
    lineHeight: 24,
    color: c.muted,
    textAlign: "center" as const,
  };
  const heading = {
    fontSize: 32,
    lineHeight: 35,
    fontWeight: "700" as const,
    letterSpacing: -1.25,
  };
  const actions = [s.row, { flexWrap: "wrap" as const }];
  const part = { flexGrow: 1, flexBasis: 120 };
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: dark ? c.canvas : c.surface,
        paddingTop: safe.top,
      }}
    >
      <ScrollView
        ref={scroll}
        contentContainerStyle={[
          pageFrame,
          { maxWidth: 580, gap: 32, paddingTop: 6, paddingBottom: 32 },
        ]}
      >
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <Wordmark size={30} />
          <View style={[s.row, { gap: 4 }]}>
            {!reduced && (
              <HeaderButton
                subtle
                action={() => pause(!still)}
                label={still ? "Resume animation" : "Pause animation"}
                icon={still ? Play : Pause}
              />
            )}
            <HeaderButton
              subtle
              action={() => setAppearance(dark ? "light" : "dark")}
              label={dark ? "Switch to light mode" : "Switch to dark mode"}
              icon={dark ? Sun : Moon}
            />
          </View>
        </View>
        <View style={{ alignItems: "center", gap: 18 }}>
          <View
            style={[
              s.row,
              {
                paddingVertical: 8,
                paddingHorizontal: 14,
                borderRadius: radius.pill,
                backgroundColor: c.paper,
                gap: 6,
              },
            ]}
          >
            <View style={[s.row, { gap: 0 }]}>
              {[blues.azure, blues.sky, c.brand, blues.ocean].map(
                (color, i) => (
                  <View
                    key={i}
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: 6,
                      backgroundColor: color,
                      marginLeft: -2,
                    }}
                  />
                ),
              )}
            </View>
            <Text style={[s.note, { fontWeight: "600" }]}>
              6 learning tools in one app
            </Text>
          </View>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={1.22}
            style={{
              fontSize: title,
              lineHeight: title * 1.08,
              letterSpacing: -title * 0.055,
              textAlign: "center",
              fontWeight: "700",
            }}
          >
            Every class.{"\n"}One{" "}
            <Text style={{ fontWeight: "700", color: c.brand }}>place.</Text>
          </Text>
          <Text style={[intro, { maxWidth: 380 }]}>
            Pick up a lesson, test what you know and turn your progress into
            rewards. All in Cogni.
          </Text>
          <Button
            label="Meet the tools"
            icon={ArrowRight}
            pill
            onPress={() =>
              scroll.current?.scrollTo({
                y: toolkit.current,
                animated: !reduced,
              })
            }
          />
          <Parade paused={paused || still || reduced} />
        </View>
        <View
          onLayout={(e) => (toolkit.current = e.nativeEvent.layout.y)}
          style={{ gap: 16, paddingTop: 8 }}
        >
          <Text style={[s.note, { color: c.brand, fontWeight: "700" }]}>
            INSIDE THE APP
          </Text>
          <Text accessibilityRole="header" style={heading}>
            Six tools.{"\n"}One study routine.
          </Text>
          <Pills
            items={labels}
            value={labels[feature]}
            onChange={(name) =>
              choose(labels.indexOf(name as (typeof labels)[number]))
            }
          />
          <View
            style={[
              elevation(c),
              {
                borderRadius: radius.feature,
                backgroundColor: c.paper,
                padding: 20,
                gap: 12,
              },
            ]}
          >
            <View style={[s.row, { gap: 10 }]}>
              <Clay name={tools[feature][1]} size={44} />
              <Text
                accessibilityLiveRegion="polite"
                style={[s.heading, s.fill]}
              >
                {tools[feature][3]}
              </Text>
            </View>
            <Text style={[s.body, { color: c.muted }]}>
              {tools[feature][4]}
            </Text>
            <Reveal key={feature}>
              <View
                style={{
                  backgroundColor: c.selected,
                  borderRadius: radius.media,
                  alignItems: "center",
                  padding: 16,
                }}
              >
                <Image
                  accessibilityLabel={labels[feature] + " in Cogni"}
                  source={previews[feature]}
                  resizeMode="contain"
                  style={{
                    width: "72%",
                    maxWidth: 220,
                    aspectRatio: 780 / 1688,
                    height: undefined,
                    borderRadius: radius.media,
                  }}
                />
                <Image
                  source={parade[feature]}
                  accessible={false}
                  style={{
                    position: "absolute",
                    width: "38%",
                    aspectRatio: 1,
                    height: undefined,
                    bottom: 4,
                    left: 0,
                  }}
                />
              </View>
            </Reveal>
          </View>
        </View>
        <View style={{ gap: 16 }}>
          <Text accessibilityRole="header" style={heading}>
            Your classroom.{"\n"}Your point of view.
          </Text>
          {[
            ["Students", "Join classes, take quizzes and redeem points."],
            [
              "Instructors",
              "Publish lessons, review submissions and manage grades.",
            ],
            [
              "Administrators",
              "Invite instructors and manage access.",
            ],
          ].map(([role, detail]) => (
            <View
              key={role}
              style={[
                s.row,
                {
                  alignItems: "flex-start",
                  paddingBottom: 16,
                  borderBottomWidth: 1,
                  borderColor: c.line,
                },
              ]}
            >
              <Check color={c.brand} size={20} />
              <View style={[s.fill, { gap: 4 }]}>
                <Text style={s.label}>{role}</Text>
                <Text style={s.note}>{detail}</Text>
              </View>
            </View>
          ))}
          <Text style={s.note}>
            Instructors receive an invitation from their administrator.
          </Text>
        </View>
        {platforms.some((x) => x.url) && <DownloadButtons />}
      </ScrollView>
      <View
        style={{
          backgroundColor: c.paper,
          borderTopWidth: 1,
          borderColor: c.line,
          paddingTop: 12,
          paddingBottom: Math.max(12, safe.bottom),
        }}
      >
        <View
          style={[
            pageFrame,
            ...actions,
            { maxWidth: 580, gap: fontScale > 1.5 ? 6 : 12 },
          ]}
        >
          <View style={part}>
            <Button pill label="Log in" onPress={() => start("entry")} />
          </View>
          <View style={part}>
            <Button
              pill
              primary
              label="Get started"
              onPress={() => start("signup")}
            />
          </View>
        </View>
      </View>
    </View>
  );
}
