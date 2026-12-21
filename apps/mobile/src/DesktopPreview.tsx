import {
  icons as navIcons,
  instructorNav,
} from "../../../packages/shared/navigation";
import type { DesktopProps } from "../../../packages/shared/DashboardMotion";
import { View } from "react-native";
import { SvgXml } from "react-native-svg";
import {
  Bell,
  ChevronDown,
  PanelLeft,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react-native";
import { displayTime, academicZone } from "../../../packages/shared/access";
import { sizes } from "../../../packages/shared/design";
import { illustration } from "../../../packages/shared/illustrations";
import {
  dashboardTotals,
  exampleDashboard,
} from "../../../packages/shared/instructor";
import {
  desktopHeight,
  desktopPadding,
  desktopScale,
  desktopWidth,
} from "../../../packages/shared/imac";
import { Text } from "../Type";
import { BrandMark, palette as c, s } from "../ui";

// Native counterpart to the inert web preview. Lay out at desktop size before
// scaling, so the device's font scale and width don't reflow the dashboard.
export function DesktopPreview({ scroll }: DesktopProps) {
  const label = (
    value: string | number,
    size = sizes.detail,
    color = c.muted,
    bold = false,
    lineHeight = 1.45,
  ) => (
    <Text
      numberOfLines={1}
      allowFontScaling={false}
      style={{
        fontSize: size,
        color,
        fontWeight: bold ? "600" : "400",
        lineHeight: size * lineHeight,
      }}
    >
      {value}
    </Text>
  );
  const row = [
    s.row,
    {
      paddingHorizontal: desktopPadding,
      justifyContent: "space-between" as const,
    },
  ];
  const outline = { borderWidth: 1, borderColor: c.border, borderRadius: 32 };
  return (
    <View
      style={{
        width: desktopWidth,
        height: desktopHeight,
        backgroundColor: c.canvas,
        overflow: "hidden",
        transformOrigin: "top left",
        transform: [{ scale: desktopScale }],
      }}
    >
      <View
        style={[
          ...row,
          {
            height: 82,
            backgroundColor: c.paper,
            borderBottomColor: c.line,
            borderBottomWidth: 1,
          },
        ]}
      >
        <View style={[s.row, { gap: 6 }]}>
          <BrandMark size={34} />
          {label("AcadQuest", 23, c.pressed, true)}
        </View>
        <View style={[s.row, { gap: 26 }]}>
          {instructorNav.map((name) => (
            <View
              key={name}
              style={{
                height: 81,
                minWidth: 44,
                paddingTop: 5,
                justifyContent: "center",
                alignItems: "center",
                gap: sizes.navGap,
                borderBottomWidth: 3,
                borderColor: name === "Records" ? c.accent : "transparent",
              }}
            >
              <SvgXml
                xml={illustration(navIcons[name])}
                width={sizes.navIcon}
                height={sizes.navIcon}
              />
              {label(
                name,
                14,
                name === "Records" ? c.ink : c.muted,
                name === "Records",
              )}
            </View>
          ))}
        </View>
        <View style={[s.row, outline, { padding: 6, paddingRight: 14 }]}>
          <View
            style={{
              backgroundColor: c.ink,
              height: 34,
              justifyContent: "center",
              borderRadius: 18,
              width: 34,
              alignItems: "center",
            }}
          >
            {label("A", 14, c.canvas, true)}
          </View>
          {label("Alex", 14, c.ink, true)}
        </View>
      </View>
      {scroll(
        <>
          <View
            style={[
              ...row,
              {
                height: 83,
                gap: 8,
                backgroundColor: c.surface,
                borderBottomWidth: 1,
                borderBottomColor: c.line,
              },
            ]}
          >
            <View style={{ paddingHorizontal: 12 }}>
              <PanelLeft size={21} color={c.ink} />
            </View>
            <View style={s.fill} />
            <View style={{ paddingHorizontal: 12 }}>
              <RefreshCw size={21} color={c.ink} />
            </View>
            <View style={{ padding: 12 }}>
              <Bell size={21} color={c.ink} />
              <View
                style={{
                  position: "absolute",
                  top: 8,
                  right: 9,
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: c.accent,
                }}
              />
            </View>
          </View>
          <View
            style={{
              paddingHorizontal: desktopPadding,
              paddingTop: 32,
              gap: 24,
            }}
          >
            {label("Analytics", 32, c.ink, true, 1.2)}
            <View style={[s.row, { gap: 8 }]}>
              {["Analytics classroom", "Term", "Filters"].map((name, i) => (
                <View
                  key={name}
                  style={[
                    s.row,
                    outline,
                    {
                      paddingHorizontal: 16,
                      gap: 8,
                      height: i === 2 ? 44 : 50,
                    },
                  ]}
                >
                  {i === 2 ? (
                    <SlidersHorizontal color={c.ink} size={21} />
                  ) : (
                    label(name, 13)
                  )}
                  {label(i === 2 ? name : "All", 14, c.ink, true)}
                  {i !== 2 && <ChevronDown color={c.ink} size={16} />}
                </View>
              ))}
            </View>
            <View
              style={[
                s.row,
                {
                  gap: 0,
                  paddingVertical: 24,
                  borderColor: c.line,
                  borderTopWidth: 1,
                  borderBottomWidth: 1,
                },
              ]}
            >
              {Object.entries(dashboardTotals(exampleDashboard)).map(
                ([name, value], i) => (
                  <View
                    key={name}
                    style={{
                      width: "25%",
                      borderColor: c.line,
                      borderLeftWidth: i ? 1 : 0,
                      paddingLeft: i ? 24 : 0,
                    }}
                  >
                    {label(value, 24, c.ink, true)}
                    {label(name)}
                  </View>
                ),
              )}
            </View>
            <View
              style={[
                s.row,
                {
                  backgroundColor: c.surface,
                  gap: 20,
                  borderRadius: sizes.radius,
                  padding: 20,
                },
              ]}
            >
              <SvgXml xml={illustration("Calendar")} width={56} height={56} />
              <View>
                {label("On your schedule", sizes.body, c.ink, true, 1.4)}
                {exampleDashboard.upcoming.map(({ title, time }) => (
                  <View key={title}>
                    {label(title + " · " + displayTime(time))}
                  </View>
                ))}
              </View>
            </View>
            {label(
              "Scores and awards use dates in " +
                academicZone +
                ". The default range covers the last 366 days. Work queues and balances are current.",
            )}
          </View>
        </>,
      )}
    </View>
  );
}
