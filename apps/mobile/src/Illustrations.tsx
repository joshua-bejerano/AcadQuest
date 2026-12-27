import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StyleSheet, View } from "react-native";
import { Clay, type Illustration } from "./Category";
import { pastels, radius, ratio as ratios } from "./design";
import { palette as c } from "../palette";

type Tone = keyof typeof pastels;
export function tint(tone: Tone) {
  return pastels[tone][c.mode];
}

const defaults = {
  class: "school",
  lesson: "lesson",
  quiz: "quiz",
  activity: "notebook",
  reward: "gift",
} as const;
export type CoverKind = keyof typeof defaults;
const subjects: [RegExp, Illustration][] = [
  [
    /python|javascript|coding|programming|computer|algorithm|software|web dev|information tech|database|digital|system|network|robot/i,
    "laptop",
  ],
  [
    /biolog|physics|chemist|science|cells?|genetic|atom|laboratory|ecolog/i,
    "microscope",
  ],
  [/\barts?\b|colou?r|perspective|design|typography|drawing|paint/i, "palette"],
  [
    /math|calculus|algebra|geometry|number|arithmetic|fraction|equation/i,
    "calculator",
  ],
  [/econom|statistic|finance|data analy|business|accounting/i, "chart"],
  [/geograph|history|world|social studies|culture|earth/i, "globe"],
  [/writing|essay|composition|grammar/i, "pencil"],
  [/reading|english|literature|language|filipino/i, "books"],
];
export function subject(name: string, kind: CoverKind = "class"): Illustration {
  if (kind !== "lesson" && kind !== "class") return defaults[kind];
  return (
    subjects.find(([pattern]) => pattern.test(name))?.[1] ?? defaults[kind]
  );
}
const tones: Partial<Record<Illustration, Tone>> = {
  laptop: "mint",
  microscope: "lavender",
  palette: "peach",
  chart: "cream",
  calculator: "cream",
  globe: "mint",
  books: "lavender",
  notebook: "peach",
  gift: "peach",
  quiz: "lavender",
  lesson: "mint",
  pencil: "sky",
  cap: "lavender",
  students: "mint",
  calendar: "peach",
};
export function illustrationTint(icon: Illustration) {
  return tint(tones[icon] ?? "sky");
}

export function IllustrationCover({
  name,
  kind = "class",
  ratio = ratios.wide,
  edge = false,
  badge = false,
  small = false,
}: {
  name: string;
  kind?: CoverKind;
  ratio?: number;
  edge?: boolean;
  badge?: boolean;
  small?: boolean;
}) {
  const safe = useSafeAreaInsets();
  const icon = subject(name, kind);
  return (
    <View
      style={{
        aspectRatio: ratio,
        width: "100%",
        borderRadius: edge ? 0 : small ? radius.field : radius.media,
        backgroundColor: illustrationTint(icon),
        overflow: "hidden",
      }}
    >
      <View
        style={[
          styles.orb,
          { backgroundColor: c.orb, width: "92%", top: "-50%", right: "-24%" },
        ]}
      />
      <View
        style={[
          styles.orb,
          {
            backgroundColor: c.orb,
            width: "75%",
            bottom: "-41%",
            left: "-24%",
          },
        ]}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            alignItems: "center",
            justifyContent: "center",
            paddingTop: edge ? safe.top : badge ? 30 : 0,
            paddingBottom: edge ? radius.sheet : 0,
          },
        ]}
      >
        <View
          style={{
            height: small ? "78%" : "72%",
            aspectRatio: 1,
            transform: [{ rotate: kind === "lesson" ? "-6deg" : "4deg" }],
          }}
        >
          <Clay size="100%" name={icon} />
        </View>
        {!small && (
          <>
            <View
              style={{
                width: "10%",
                aspectRatio: 1,
                position: "absolute",
                left: "10%",
                bottom: "21%",
                transform: [{ rotate: "-16deg" }],
              }}
            >
              <Clay size="100%" name="star" />
            </View>
            <View
              style={{
                width: "7%",
                aspectRatio: 1,
                position: "absolute",
                right: "12%",
                top: edge ? "38%" : badge ? "28%" : "15%",
                transform: [{ rotate: "16deg" }],
              }}
            >
              <Clay size="100%" name="star" />
            </View>
          </>
        )}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  orb: { position: "absolute", aspectRatio: 1, borderRadius: radius.pill },
});
