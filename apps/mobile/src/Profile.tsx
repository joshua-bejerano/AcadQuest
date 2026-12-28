import { useContext, useState, useEffect } from "react";
import { View, Share } from "react-native";
import { useDialog } from "./Sheet";
import { useIsFocused } from "expo-router";
import { createURL } from "expo-linking";
import {
  BookOpen,
  Building2,
  CalendarDays,
  Cake,
  GraduationCap,
  House,
  Mail,
  Phone,
  School,
  Share2,
  UserRound,
  Users,
  Layers,
} from "lucide-react-native";
import type { PublicProfile } from "../../../packages/shared/community";
import { api, SessionContext } from "./session";
import { Skeleton } from "../ui";
import { Text } from "../Type";
import {Reviews} from "./Faculty";
import { ProfileIdentity } from "./Details";
import { CommunityScreen } from "./CommunityScreen";
import { Action, Section, SettingsRow, title } from "./CommunityControls";
import { HeaderButton } from "./Headers";

export function useProfile(path: string) {
  const focused = useIsFocused();
  const [attempt, retry] = useState(0);
  const [result, set] = useState<{ path: string; person: PublicProfile }>();
  const [error, fail] = useState("");
  useEffect(() => {
    if (!focused) return;
    const controller = new AbortController();
    fail("");
    void api
      .call(path, undefined, true, controller.signal)
      .then((person) => {
        if (!controller.signal.aborted) set({ path, person });
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          set(undefined);
          fail(e.message);
        }
      });
    return () => controller.abort();
  }, [focused, path, attempt]);
  return {
    person: result?.path === path ? result.person : undefined,
    loading: error ? (
      <View style={{ gap: 12 }}>
        <Text accessibilityRole="alert">{error}</Text>
        <Action secondary label="Retry" onPress={() => retry((x) => x + 1)} />
      </View>
    ) : (
      <Skeleton inline />
    ),
  };
}
export function ShareProfile({ person }: { person: PublicProfile }) {
  const notify = useDialog();
  return (
    <HeaderButton
      subtle
      label="Share profile"
      icon={Share2}
      action={async () => {
        try {
          const url = createURL("user", {
            queryParams: { profile: person.profileKey },
          });
          await Share.share({ message: person.name + " on Cogni\n" + url });
        } catch {
          notify("Couldn’t share profile", "Please try again.");
        }
      }}
    />
  );
}
export function ProfileContent({ person }: { person: PublicProfile }) {
  const { account } = useContext(SessionContext)!;
  const own = account === person.id;
  const [summary,update]=useState<PublicProfile["stats"]>();
  const [all, expand] = useState(false);
  const details = [
    [Mail, "Email address", person.email],
    [
      Cake,
      "Birthday",
      person.birthday
        ? new Date(person.birthday + "T12:00:00").toLocaleDateString(
            undefined,
            { dateStyle: "long" },
          )
        : "",
    ],
    [UserRound, "Gender", person.gender],
    [Phone, "Contact number", person.contactNumber],
    [House, "Address", person.address],
  ] as const;
  const academic = [
    [School, "Institution", person.institution],
    [Building2, "Department", person.department],
    [
      GraduationCap,
      person.teacher ? "Specialization" : "Course or program",
      person.program,
    ],
    [Layers, "Year level", person.yearLevel],
  ] as const;
  return (
    <View style={{ gap: 28 }}>
      {own ? (
        person.bio ? (
          <Section label="About me">
            <Text>{person.bio}</Text>
          </Section>
        ) : null
      ) : (
        <ProfileIdentity person={summary?{...person,stats:[person.stats[0],...summary,...person.stats.slice(1).filter(s=>s.label!=="Reviews"&&s.label!=="Rating ★")]}:person} />
      )}
      {(own || academic.some(([, , v]) => v) || person.joined) && (
        <Section label="Academic information">
          {academic.map(([icon, label, value]) =>
            value || (own && !(person.teacher && label === "Year level")) ? (
              <SettingsRow
                key={label}
                icon={icon}
                label={label}
                hint={value || "Not set"}
              />
            ) : null,
          )}
          {person.joined && (
            <SettingsRow
              icon={CalendarDays}
              label="Member since"
              hint={new Date(person.joined).toLocaleDateString(undefined, {
                month: "long",
                year: "numeric",
              })}
            />
          )}
        </Section>
      )}
      {(own || details.some(([, , v]) => v)) && (
        <Section
          label={own ? "Contact and personal details" : "Personal information"}
        >
          {details.map(([icon, label, value]) =>
            value || own ? (
              <SettingsRow
                key={label}
                icon={icon}
                label={label}
                hint={value || "Not set"}
              />
            ) : null,
          )}
        </Section>
      )}
      {!own&&person.teacher&&<Reviews key={person.id} id={person.id} onChange={update}/>}
      {!!person.classes.length && (
        <Section label={own ? "My classes" : "Classes in common"}>
          {person.classes.slice(0, all ? undefined : 3).map((label, i) => (
            <SettingsRow key={i} icon={own ? BookOpen : Users} label={label} />
          ))}
          {person.classes.length > 3 && (
            <Action
              secondary
              label={all ? "Show less" : "Show all"}
              onPress={() => expand(!all)}
            />
          )}
        </Section>
      )}
    </View>
  );
}
export function PersonalInformation() {
  const { account } = useContext(SessionContext)!;
  const { person, loading } = useProfile("users/" + account);
  return (
    <CommunityScreen>
      <Text style={title}>Personal information</Text>
      {person ? <ProfileContent person={person} /> : loading}
    </CommunityScreen>
  );
}
