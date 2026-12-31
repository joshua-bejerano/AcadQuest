import { MemberName } from "./RoleBadge";
import {Loader} from "./Loader";
import { useContext, useEffect, useState } from "react";
import {  View } from "react-native";
import { router } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { StatusFilter } from "./Selection";
import { Action } from "./CommunityControls";
import { roleOf, type DirectoryUser } from "../../../packages/shared/community";
import { ThemeMode } from "../palette";
import { Text } from "../Type";
import { s, palette as c } from "../ui";
import { api, SessionContext } from "./session";
import { QuickPress } from "./QuickActions";
import { Avatar } from "./Headers";
import { communityColors } from "./design";

export function openProfile(id: string) {
  router.push({ pathname: "/user", params: { id } });
}
export function openConversation(id: string) {
  router.push({ pathname: "/conversation", params: { id } });
}
export function UserResult({
  person,
  close,
  contacts,
}: {
  person: DirectoryUser;
  close: (navigate: () => void) => void;
  contacts: boolean;
}) {
  contacts = contacts && person.canMessage;
  const colors = communityColors[useContext(ThemeMode)];
  const profile = () => close(() => openProfile(person.id));
  const message = () => close(() => openConversation(person.id));
  return (
    <QuickPress
      accessibilityRole="button"
      onPress={contacts ? message : profile}
      viewLabel={contacts ? "Message" : "View profile"}
      actions={
        contacts
          ? [{ label: "View profile", icon: "person", run: profile }]
          : person.canMessage
            ? [{ label: "Message", icon: "message", run: message }]
            : []
      }
      style={({ pressed }) => [
        s.row,
        {
          paddingVertical: 14,
          gap: 14,
          borderBottomWidth: 0.5,
          borderColor: colors.divider,
          opacity: pressed ? 0.65 : 1,
        },
      ]}
    >
      <Avatar name={person.name} photo={person.photo} size={54} />
      <View style={[s.fill, { gap: 4 }]}>
        <MemberName name={person.name} role={roleOf(person)}/>
        <Text style={[s.note, { color: colors.muted }]}>
          {person.institution}
          {person.shared
            ? (person.institution?" · ":"") +
              person.shared +
              (person.shared === 1 ? " shared class" : " shared classes")
            : ""}
        </Text>
      </View>
      <ChevronRight color={colors.muted} size={18} />
    </QuickPress>
  );
}
export function Directory({
  query,
  close,
  contacts = false,
  initialRole,
  selectedRole,
  onRole,
}: {
  query: string;
  close: (navigate: () => void) => void;
  contacts?: boolean;
  initialRole?: string;
  selectedRole?: string;
  onRole?: (role: string) => void;
}) {
  const { directoryVersion } = useContext(SessionContext)!;

  const [localRole, filter] = useState("All");
  const role = initialRole ?? selectedRole ?? localRole;
  return (
    <View style={{ gap: 12 }}>
      {!initialRole && (
        <StatusFilter title="Role"
          items={["All", "Students", "Instructors", "Administrators"]}
          value={role}
          onChange={onRole ?? filter}
        />
      )}
      <DirectoryResults
        key={directoryVersion + ":" + role + ":" + query}
        query={query}
        role={role}
        close={close}
        contacts={contacts}
      />
    </View>
  );
}
function DirectoryResults({
  query,
  role,
  close,
  contacts,
}: {
  query: string;
  role: string;
  close: (navigate: () => void) => void;
  contacts: boolean;
}) {
  const [items, setItems] = useState<DirectoryUser[]>([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [error, fail] = useState("");
  const [loading, wait] = useState(true);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    fail("");
    wait(true);

    const timer = setTimeout(
      () => {
        void api
          .call(
            "users?q=" +
              encodeURIComponent(query) +
              "&role=" +
              role +
              "&page=" +
              page,
            undefined,
            true,
            signal,
          )
          .then((result) => {
            if (signal.aborted) return;
            setItems((previous) =>
              Array.from(
                new Map<string, DirectoryUser>(
                  [...previous, ...result.items].map((person) => [
                    person.id,
                    person,
                  ]),
                ).values(),
              ),
            );
            setMore(result.more);
          })
          .catch((e) => {
            if (!signal.aborted) fail(e.message);
          })
          .finally(() => {
            if (!signal.aborted) wait(false);
          });
      },
      page === 1 && query ? 250 : 0,
    );
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query, role, page, attempt]);

  return (
    <View style={{ gap: 12 }}>
      <View>
        {items.map((person) => (
          <UserResult
            contacts={contacts}
            key={person.id}
            person={person}
            close={close}
          />
        ))}
      </View>
      {loading ? (
        <Loader color={c.accent} />
      ) : error ? (
        <>
          <Text style={s.note}>{error}</Text>
          <Action label="Retry" onPress={() => retry((n) => n + 1)} />
        </>
      ) : !items.length ? (
        <Text style={s.note}>
          {contacts
            ? "No matching people. Try another name or role."
            : "No matching users. Try another name or role."}
        </Text>
      ) : more ? (
        <Action
          secondary
          label="Show more users"
          onPress={() => setPage(page + 1)}
        />
      ) : null}
    </View>
  );
}
