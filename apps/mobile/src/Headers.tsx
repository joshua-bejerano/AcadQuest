import { groups } from "../../../packages/shared/navigation";
import { View, Pressable } from "react-native";
import {
  ChevronLeft,
  Bell,
  UserRound,
  type LucideIcon,
} from "lucide-react-native";
import { greeting, sizes } from "../../../packages/shared/design";
import { Text } from "../Type";
import { BrandMark, s, palette as c } from "../ui";

export function HeaderButton({
  label,
  icon: Icon,
  action,
  pending = false,
  selected = false,
}: {
  label: string;
  icon: LucideIcon;
  action: () => void;
  pending?: boolean;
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
        backgroundColor: "transparent",
        opacity: pressed ? 0.72 : 1,
      })}
    >
      <Icon
        size={sizes.buttonIcon}
        strokeWidth={1.8}
        color={selected ? c.primary : c.ink}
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
  return (
    <View style={[s.row, { gap: 8 }]}>
      <BrandMark size={36} />
      <View style={s.fill}>
        <Text style={s.note}>{greeting(new Date().getHours())},</Text>
        <Text accessibilityRole="header" style={s.title}>
          {user.split(" ")[0]}
        </Text>
      </View>
      <HeaderButton
        label="Alerts"
        icon={Bell}
        pending={pending}
        action={alerts}
        selected={selected}
      />
      <HeaderButton label="Profile" icon={UserRound} action={profile} />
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
        <HeaderButton label="Back" icon={ChevronLeft} action={back} />
      ) : (
        <BrandMark />
      )}
      <View style={s.fill}>
        {parent && parent !== title && <Text style={s.note}>{parent}</Text>}
        <Text
          accessibilityRole="header"
          numberOfLines={2}
          style={[
            s.title,
            back && { fontSize: sizes.section, letterSpacing: -0.4 },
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
export function StickyHeader({ children }: { children: React.ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: c.canvas,
        borderBottomWidth: 0.5,
        borderColor: c.line,
      }}
    >
      <View
        style={[s.page, { paddingTop: 8, paddingBottom: sizes.rowGap, gap: 8 }]}
      >
        {children}
      </View>
    </View>
  );
}
