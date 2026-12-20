import type { DesktopProps } from "../../../packages/shared/DashboardMotion";
import { View } from "react-native";
import { SvgXml } from "react-native-svg";
import {
  Bell,
  ChevronDown,
  ClipboardList,
  FileText,
  Gift,
  GraduationCap,
  Layers,
  PanelLeft,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  TicketCheck,
  Users,
} from "lucide-react-native";
import { displayTime, academicZone } from "../../../packages/shared/access";
import { greeting, sizes } from "../../../packages/shared/design";
import { illustration } from "../../../packages/shared/illustrations";
import {
  categoryIcons,
  dashboardTotals,
  exampleClass,
  exampleDashboard,
  quickActions,
} from "../../../packages/shared/instructor";
import {
  desktopHeight,
  desktopPadding,
  desktopScale,
  desktopWidth,
} from "../../../packages/shared/imac";
import { Text } from "../Type";
import { palette as c, s } from "../ui";

const icons = { ClipboardList, TicketCheck, Users, FileText, Layers, Gift };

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
          <GraduationCap size={34} color={c.pressed} />
          {label("AcadQuest", 23, c.pressed, true)}
        </View>
        <View style={[s.row, { gap: 26 }]}>
          {Object.entries(categoryIcons).map(([name, category], i) => (
            <View
              key={name}
              style={{
                height: 81,
                minWidth: 44,
                paddingTop: 5,
                justifyContent: "center",
                alignItems: "center",
                gap: 3,
                borderBottomWidth: 3,
                borderColor: i ? "transparent" : c.accent,
              }}
            >
              <SvgXml xml={illustration(category)} width={34} height={34} />
              {label(name, 14, i ? c.muted : c.ink, !i)}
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
            {label(exampleClass.name, 15, c.ink, true)}
            <ChevronDown color={c.ink} size={16} />
            <View style={s.fill} />
            <View
              style={[
                s.row,
                outline,
                {
                  backgroundColor: c.paper,
                  width: 460,
                  paddingLeft: 22,
                  padding: 6,
                  justifyContent: "space-between",
                },
              ]}
            >
              {label("Search classes, students, or content")}
              <View
                style={{
                  padding: 9,
                  backgroundColor: c.primary,
                  borderRadius: 18,
                }}
              >
                <Search color={c.onPrimary} size={18} />
              </View>
            </View>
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
            <View
              style={[
                s.row,
                { marginBottom: 8, justifyContent: "space-between" },
              ]}
            >
              <View style={{ gap: 6 }}>
                {label(
                  greeting(new Date().getHours()) + ", Alex",
                  32,
                  c.ink,
                  true,
                  1.2,
                )}
                {label("Track progress and plan your next class.")}
              </View>
              <View
                style={[
                  s.row,
                  {
                    paddingHorizontal: 16,
                    height: sizes.control,
                    borderRadius: sizes.controlRadius,
                    backgroundColor: c.primary,
                  },
                ]}
              >
                <Plus color={c.onPrimary} size={21} />
                {label("Create Class", 15, c.onPrimary, true)}
              </View>
            </View>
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
            <View style={{ gap: 16 }}>
              <View style={[s.row, { justifyContent: "space-between" }]}>
                {label("Quick Actions", sizes.section, c.ink, true, 1.3)}
                {label(exampleClass.name)}
              </View>
              <View style={s.row}>
                {quickActions.map(([key, title]) => {
                  const Icon = icons[key];
                  return (
                    <View
                      key={key}
                      style={[
                        s.fill,
                        outline,
                        {
                          borderRadius: sizes.controlRadius,
                          height: 88,
                          alignItems: "center",
                          justifyContent: "center",
                          gap: 8,
                        },
                      ]}
                    >
                      <Icon color={c.pressed} size={sizes.icon} />
                      {label(title, 14, c.ink, true)}
                    </View>
                  );
                })}
              </View>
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
