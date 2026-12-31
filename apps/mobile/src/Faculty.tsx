import { Disclosure } from "./Classroom";
import { openProfile } from "./Directory";
import { surfaceRadius } from "../../../packages/shared/design";
import { DataTable } from "./DataTable";
import { ClassSelector, StatusFilter } from "./Selection";
import { SvgXml } from "react-native-svg";
import { laurel } from "../../../packages/shared/laurel";
import { useIsFocused } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import {
  criteria,
  symbols,
  useReviews,
  useStaff,
  removalWarning,
  type Review,
  type SummaryListener,
} from "../../../packages/shared/ratings";
import { api } from "./session";
import { Avatar } from "./Headers";
import { FormSheet, Sheet, useDialog } from "./Sheet";
import { Text } from "../Type";
import { Skeleton, s, palette as c } from "../ui";
import { Clay } from "./Category";
import { Button, Input } from "./controls";
import { Action, Section } from "./CommunityControls";
import { elevation, layout } from "./design";

export function Roster({ target }: { target?: string }) {
  const [filter, chooseFilter] = useState("All");
  const [classId, chooseClass] = useState("");
  const [editing, edit] = useState("");
  const focused = useIsFocused();
  const { data, error, busy, save, reload } = useStaff(api, focused);
  const [inviting, invite] = useState(false);
  const [name, set] = useState(""),
    [email, address] = useState("");
  const status = (t: { suspended?: boolean; emailVerified: boolean }) =>
    t.suspended
      ? "Suspended"
      : t.emailVerified === false
        ? "Invited"
        : "Active";
  const owner = data?.classes.find((r) => r.id === classId)?.owner;
  const filtered =
    data?.teachers.filter(
      (t) =>
        (filter === "All" || status(t) === filter) &&
        (!owner || owner === t.id),
    ) || [];
  const ask = useDialog();
  function confirm(label: string, details: string, body: object) {
    ask(label, details, [
      { text: "Cancel", style: "cancel" },
      { text: "Confirm", onPress: () => void save(body) },
    ]);
  }
  return (
    <View style={{ gap: layout.gap }}>
      <Action
        label="Invite instructor"
        onPress={() => {
          edit("");
          invite(true);
        }}
      />
      {inviting && (
        <FormSheet
          title={editing ? "Edit instructor" : "Invite instructor"}
          busy={busy}
          dirty={
            name !==
              (data?.teachers.find((t) => t.id === editing)?.name || "") ||
            !!email
          }
          close={() => {
            set("");
            address("");
            invite(false);
          }}
          footer={
            <Button
              primary
              label={editing ? "Save changes" : "Invite instructor"}
              disabled={busy || !name.trim() || (!editing && !email.trim())}
              onPress={async () => {
                if (
                  await save(
                    editing
                      ? { name, id: editing, action: "edit" }
                      : { name, email, action: "invite" },
                  )
                ) {
                  set("");
                  address("");
                  invite(false);
                }
              }}
            />
          }
        >
          <Input maxLength={100} label="Full name" value={name} set={set} />
          {!editing && (
            <Input
              kind="email"
              maxLength={254}
              placeholder="Instructor email address"
              label="Email"
              value={email}
              set={address}
            />
          )}
          {!!error && (
            <Text accessibilityRole="alert" style={{ color: c.danger }}>
              {error}
            </Text>
          )}
        </FormSheet>
      )}
      {error && <Text style={{ color: c.danger }}>{error}</Text>}
      {!data && error && <Button label="Retry" onPress={reload} />}
      {data && data.classes.length > 0 && (
        <ClassSelector
          rooms={data.classes}
          all
          value={classId}
          onChange={chooseClass}
        />
      )}
      <StatusFilter
        title="Instructor status"
        items={["All", "Active", "Invited", "Suspended"]}
        value={filter}
        onChange={chooseFilter}
      />
      {!data && !error && <Skeleton inline />}
      {data && (
        <DataTable
          key={classId + filter + ":" + target}
          search={false}
          initial={filtered.findIndex((t) => t.id === target)}
          rows={filtered}
          label="Instructors"
          describe={(t) => t.name + " " + t.email}
          render={(t) => (
            <Disclosure
              key={t.id}
              initial={t.id === target}
              title={t.name}
              role={t.admin ? "Administrator" : "Instructor"}
              leading={<Avatar name={t.name} />}
              detail={status(t) + " · " + t.email}
              actions={[
                {
                  label: "View profile",
                  icon: "person",
                  run: () => openProfile(t.id),
                },
              ]}
            >
              <Button label="View profile" onPress={() => openProfile(t.id)} />
              {!t.admin && (
                <Button
                  label="Edit"
                  onPress={() => {
                    edit(t.id);
                    set(t.name);
                    invite(true);
                  }}
                />
              )}
              {!t.admin && (
                <Action
                  secondary
                  disabled={busy}
                  label={t.suspended ? "Restore" : "Suspend"}
                  onPress={() =>
                    confirm(
                      t.suspended ? "Restore access?" : "Suspend access?",
                      t.name,
                      { action: t.suspended ? "restore" : "suspend", id: t.id },
                    )
                  }
                />
              )}
              {!t.admin && (
                <Action
                  secondary
                  disabled={busy}
                  label="Delete"
                  onPress={() =>
                    ask("Delete " + t.name + "?", removalWarning, [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Delete",
                        style: "destructive",
                        onPress: () =>
                          void save({ action: "delete", id: t.id }),
                      },
                    ])
                  }
                />
              )}
            </Disclosure>
          )}
        />
      )}
    </View>
  );
}
function Comment({ item, full = false }: { item: Review; full?: boolean }) {
  const [more, set] = useState(false);
  const { width } = useWindowDimensions();
  return (
    <View
      style={{
        width: full ? "100%" : Math.min(350, width * 0.77),
        gap: 12,
        paddingRight: 18,
        borderRightWidth: full ? 0 : 1,
        borderColor: c.line,
      }}
    >
      <View style={s.row}>
        <Avatar {...item} />
        <View style={s.fill}>
          <Text style={s.label} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={s.note}>
            {new Date(item.date).toLocaleDateString(undefined, {
              year: "numeric",
              month: "long",
            })}
          </Text>
        </View>
      </View>
      <Text>
        {"★".repeat(Math.round(item.rating))}
        {"☆".repeat(5 - Math.round(item.rating))} · {item.rating.toFixed(1)}
      </Text>
      <Text
        style={s.body}
        numberOfLines={more || full || item.text.length <= 140 ? undefined : 4}
      >
        {item.text}
      </Text>
      {!full &&
        (item.text.length > 140 || item.text.split("\n").length > 4) && (
          <Pressable
            accessibilityRole="button"
            style={{ minHeight: 44 }}
            onPress={() => set(!more)}
          >
            <Text style={[s.label, { textDecorationLine: "underline" }]}>
              {more ? "Show less" : "Show more"}
            </Text>
          </Pressable>
        )}
    </View>
  );
}
export function Reviews({
  id,
  onChange,
}: {
  id: string;
  onChange?: SummaryListener;
}) {
  const r = useReviews(api, id, onChange),
    d = r.data;
  const [all, show] = useState(false),
    ask = useDialog();
  if (!d) return <Text>{r.error || "Loading reviews…"}</Text>;
  const n = d.items.length;
  return (
    <Section label={n ? "Instructor reviews" : "No reviews yet"}>
      {n > 0 && (
        <>
          <View style={[s.row, { justifyContent: "center" }]}>
            <SvgXml xml={laurel} width={40} height={74} />
            <Text
              style={{ fontSize: 60, fontWeight: "600", letterSpacing: -2 }}
            >
              {d.average.toFixed(2)}
            </Text>
            <SvgXml
              xml={laurel}
              width={40}
              height={74}
              style={{ transform: [{ scaleX: -1 }] }}
            />
          </View>
          {d.distribution.map((v, i) => (
            <View key={i} style={s.row}>
              <Text>{5 - i}</Text>
              <View
                style={{
                  height: 5,
                  borderRadius: 5,
                  flex: 1,
                  backgroundColor: c.line,
                }}
              >
                <View
                  style={{
                    width: ((v / n) * 100 + "%") as `${number}%`,
                    height: 5,
                    backgroundColor: c.ink,
                    borderRadius: 5,
                  }}
                />
              </View>
              <Text>{v}</Text>
            </View>
          ))}
          <Text style={s.heading}>Students mention</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{
              paddingVertical: 14,
              paddingHorizontal: 6,
              gap: 12,
            }}
          >
            {criteria.map((label, i) => (
              <Pressable
                key={label}
                onPress={() => r.choose(r.filter === i ? -1 : i)}
                accessibilityRole="button"
                accessibilityState={{ selected: r.filter === i }}
                style={[
                  s.row,
                  elevation(c),
                  {
                    borderRadius: surfaceRadius,
                    padding: 16,
                    backgroundColor: r.filter === i ? c.selected : c.paper,
                  },
                ]}
              >
                <Clay name={symbols[i]} size={34} />
                <View>
                  <Text style={s.label}>
                    {label} · {d.categories[i].mentions}
                  </Text>
                  <Text style={s.note}>
                    {d.categories[i].value.toFixed(1)} ★
                  </Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
          <Text style={s.note}>Counts include ratings of four or five.</Text>
          {!r.list.length && (
            <Text style={s.note}>No reviews match this category.</Text>
          )}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 20 }}
          >
            {r.list.slice(0, 6).map((item) => (
              <Comment key={item.student} item={item} />
            ))}
          </ScrollView>
          <Action
            secondary
            label={"Show all " + n + (n === 1 ? " review" : " reviews")}
            onPress={() => show(true)}
          />
          {all && (
            <Sheet title="All reviews" close={() => show(false)}>
              {d.items.map((item) => (
                <Comment key={item.student} item={item} full />
              ))}
            </Sheet>
          )}
        </>
      )}
      {d.eligible && (
        <Action
          label={r.mine ? "Edit review" : "Review instructor"}
          onPress={r.start}
        />
      )}
      {r.mine && (
        <Action
          secondary
          disabled={r.busy}
          label="Delete review"
          onPress={() =>
            ask("Delete review?", "This cannot be undone.", [
              { text: "Cancel", style: "cancel" },
              {
                text: "Delete",
                style: "destructive",
                onPress: () => void r.submit(true),
              },
            ])
          }
        />
      )}
      {!!r.error && <Text>{r.error}</Text>}
      {r.editing && (
        <FormSheet
          busy={r.busy}
          dirty={
            r.text !== (r.mine?.text || "") ||
            r.scores.some((v, i) => v !== (r.mine?.scores[i] || 0))
          }
          footer={
            <Button
              primary
              label="Save review"
              disabled={r.busy || !r.text.trim() || r.scores.includes(0)}
              onPress={() => void r.submit()}
            />
          }
          title="Your review"
          close={() => r.edit(false)}
        >
          {criteria.map((label, i) => (
            <View key={label}>
              <Text style={s.label}>{label}</Text>
              <View style={{ flexDirection: "row" }}>
                {[1, 2, 3, 4, 5].map((v) => (
                  <Pressable
                    key={v}
                    accessibilityRole="button"
                    accessibilityLabel={label + " " + v}
                    style={{ width: 44, minHeight: 44 }}
                    onPress={() =>
                      r.rate(r.scores.map((s, j) => (i === j ? v : s)))
                    }
                  >
                    <Text style={{ fontSize: 26 }}>
                      {v <= r.scores[i] ? "★" : "☆"}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ))}
          <Input
            label="Review"
            multi
            value={r.text}
            set={(v) => r.write(v.slice(0, 2000))}
          />
          {!!r.error && <Text>{r.error}</Text>}
        </FormSheet>
      )}
    </Section>
  );
}
