import { SvgXml } from "react-native-svg";
import { laurel } from "../../../packages/shared/laurel";
import { useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import {
  criteria,
  symbols,
  useReviews,
  useStaff,
  type Review,
  type SummaryListener,
} from "../../../packages/shared/ratings";
import { api } from "./session";
import { Avatar } from "./Headers";
import { Sheet, useDialog } from "./Sheet";
import { Text } from "../Type";
import { s, palette as c } from "../ui";
import { Clay } from "./Category";
import { Input } from "./controls";
import { Action, Section } from "./CommunityControls";
import { elevation } from "./design";

export function Faculty() {
  const [open, show] = useState(false);
  return (
    <>
      <Action label="Manage instructors" secondary onPress={() => show(true)} />
      {open && (
        <Sheet title="Instructors" close={() => show(false)}>
          <Roster />
        </Sheet>
      )}
    </>
  );
}
function Roster() {
  const { data, error, busy, save } = useStaff(api);
  const [name, set] = useState(""),
    [email, address] = useState(""),
    [room, select] = useState("");
  const ask = useDialog();
  function confirm(label: string, details: string, body: object) {
    ask(label, details, [
      { text: "Cancel", style: "cancel" },
      { text: "Confirm", onPress: () => void save(body) },
    ]);
  }
  return (
    <View style={{ gap: 18 }}>
      <Input maxLength={100} label="Full name" value={name} set={set} />
      <Input
        kind="email"
        maxLength={254}
        placeholder="Instructor email address"
        label="Email"
        value={email}
        set={address}
      />
      <Action
        label="Invite instructor"
        disabled={busy || !name.trim() || !email.trim()}
        onPress={async () => {
          if (await save({ name, email, action: "invite" })) {
            set("");
            address("");
          }
        }}
      />
      {error && <Text style={{ color: c.danger }}>{error}</Text>}
      {data?.teachers.map((t) => (
        <View key={t.id} style={{ gap: 8 }}>
          <Text style={s.label}>{t.name}</Text>
          <Text>
            {t.email} ·{" "}
            {t.suspended
              ? "Suspended"
              : t.emailVerified === false
                ? "Invited"
                : "Active"}
          </Text>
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
        </View>
      ))}
      <Section label="Class instructors">
        {data?.classes.map((r) => (
          <View key={r.id} style={{ gap: 8 }}>
            <Text style={s.label}>{r.name}</Text>
            <Action
              secondary
              label={
                data.teachers.find((t) => t.id === r.owner)?.name ||
                "Assign instructor"
              }
              onPress={() => select(room === r.id ? "" : r.id)}
            />
            {room === r.id &&
              data.teachers
                .filter(
                  (t) =>
                    !t.suspended &&
                    t.id !== r.owner &&
                    t.emailVerified !== false,
                )
                .map((t) => (
                  <Action
                    key={t.id}
                    disabled={busy}
                    label={t.name + " · " + t.email}
                    onPress={() =>
                      confirm(
                        "Transfer " + r.name + "?",
                        t.name + " will replace the current instructor.",
                        {
                          action: "assign",
                          room: r.id,
                          id: t.id,
                          owner: r.owner,
                        },
                      )
                    }
                  />
                ))}
          </View>
        ))}
      </Section>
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
                    borderRadius: 20,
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
        <Sheet title="Your review" close={() => r.edit(false)}>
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
          <Action
            label="Save review"
            disabled={r.busy || !r.text.trim() || r.scores.includes(0)}
            onPress={() => void r.submit()}
          />
        </Sheet>
      )}
    </Section>
  );
}
