import { activityRows, type Section } from "../../../packages/shared/activity";
import type { Room } from "../../../packages/shared";
import { academicZone } from "../../../packages/shared/access";
import { Link2, ImagePlus, ChartColumn } from "lucide-react-native";
import { useState } from "react";
import {
  View,
  Image,
  Linking,
  Pressable,
  useWindowDimensions,
} from "react-native";
import {
  usePosts,
  useDraft,
  useAttachment,
  useThread,
  resultModes,
  type Discussion,
} from "../../../packages/shared/usePosts";
import type { Post, Reply } from "../../../packages/shared/postTypes";
import { Text } from "../Type";
import { Row, s, palette as c, Button, Skeleton } from "../ui";
import { api } from "./session";
import { layout, radius } from "./design";
import { chooseFile } from "./upload";
import { Input, Options } from "./controls";
import { ScheduleField } from "./instructor/ScheduleField";
import { Avatar } from "./Headers";
import { MemberName } from "./RoleBadge";
import { FormSheet, Sheet } from "./Sheet";
import { useActionSheet } from "./QuickActions";
import { Reveal } from "./Motion";

export function ClassFeed({
  room,
  open,
  creating,
  closeCreate,
}: {
  creating?: boolean;
  closeCreate?: () => void;
  room: Room;
  open: (section: Section, id: string) => void;
}) {
  const d = usePosts(api, room.id);
  const [editing, edit] = useState<Post>();
  return (
    <View style={{ gap: layout.gap }}>
      <Text accessibilityRole="header" style={s.heading}>
        Class activity
      </Text>
      {!!d.error && (
        <>
          <Text accessibilityRole="alert" style={{ color: c.danger }}>
            {d.error}
          </Text>
          <Button label="Refresh" onPress={d.read} />
        </>
      )}
      {!d.feed && !d.error && (
        <Skeleton inline label="Loading class activity" />
      )}
      {d.feed?.entries.length === 0 && (
        <Text style={s.note}>No published activity yet.</Text>
      )}
      {d.feed &&
        activityRows(room, d.feed).map(
          ({ id, heading, post, type, title, detail, section }) => (
            <View key={id} style={{ gap: layout.gap }}>
              {!!heading && (
                <Text accessibilityRole="header" style={s.note}>
                  {heading}
                </Text>
              )}
              {post ? (
                <Entry p={post} d={d} edit={() => edit(post)} />
              ) : title && section ? (
                <View style={[s.group, { paddingHorizontal: 16 }]}>
                  <Row
                    eyebrow={type}
                    title={title}
                    detail={detail}
                    open={() => open(section, id)}
                  />
                </View>
              ) : (
                <Text style={s.note}>
                  Class content changed. Refresh the class to update.
                </Text>
              )}
            </View>
          ),
        )}
      {d.page > 0 && (
        <Button label="Newer activity" onPress={() => d.move(d.page - 1)} />
      )}
      {d.feed?.more && (
        <Button label="Older activity" onPress={() => d.move(d.page + 1)} />
      )}
      {d.feed?.manage && (creating || editing) && (
        <Composer
          d={d}
          p={editing}
          close={() => { edit(undefined); closeCreate?.(); }}
        />
      )}
    </View>
  );
}
const picture = {
  width: "100%",
  aspectRatio: 1.5,
  borderRadius: radius.media,
} as const;
function Composer({
  d,
  p,
  close,
}: {
  d: Discussion;
  p?: Post;
  close: () => void;
}) {
  const f = useDraft(d, p),
    old = useAttachment(d, p),
    q = f.poll;
  const preview = f.file === undefined ? old : f.file?.uri;
  return (
    <FormSheet
      title={p ? "Edit post" : "New post"}
      busy={d.busy}
      close={close}
      dirty={f.dirty}
      footer={
        <Button
          primary
          disabled={d.busy}
          label={
            d.busy
              ? "Saving…"
              : p
                ? "Save changes"
                : f.scheduled
                  ? "Schedule post"
                  : "Publish"
          }
          onPress={async () => {
            if (await f.save()) close();
          }}
        />
      }
    >
      <Input
        label="Title *"
        value={f.title}
        set={f.setTitle}
        maxLength={180}
        placeholder="Post title"
      />
      <Input
        label="Description *"
        placeholder="Share details with your class"
        multi
        value={f.text}
        set={f.write}
        maxLength={5000}
      />
      <ScheduleField
        label={"Access date · " + academicZone}
        required
        value={f.access}
        set={f.setAccess}
      />
      <View style={[s.row, { flexWrap: "wrap", gap: 8 }]}>
        <Button
          icon={Link2}
          label={f.showLink ? "Remove link" : "Link"}
          onPress={f.toggleLink}
        />
        <Button
          icon={ImagePlus}
          label={preview ? "Replace image" : "Image"}
          onPress={async () => {
            try {
              const file = await chooseFile(true, ".jpg,.jpeg,.png");
              if (file) f.upload(file);
            } catch (e) {
              f.warn((e as Error).message);
            }
          }}
        />
        {!q?.locked && (
          <Button
            icon={ChartColumn}
            label={q ? "Remove poll" : "Poll"}
            onPress={f.toggle}
          />
        )}
      </View>
      {f.showLink && (
        <Input
          label="Link"
          maxLength={2048}
          kind="url"
          placeholder="https://"
          value={f.link}
          set={f.attach}
        />
      )}
      {f.url && (
        <Text style={s.note}>
          {f.url.host} · {f.url.pathname}
        </Text>
      )}
      {!!preview && (
        <>
          {preview !== "error" && (
            <Image
              source={{ uri: preview }}
              style={picture}
              resizeMode="contain"
            />
          )}
          <Button label="Remove image" onPress={() => f.upload(null)} />
        </>
      )}
      {q?.locked ? (
        <Text style={s.note}>
          Poll settings are locked after voting begins.
        </Text>
      ) : (
        <>
          {q && (
            <View
              style={[s.group, { gap: layout.gap, padding: layout.cardInset }]}
            >
              <Text style={s.label}>Poll options</Text>
              {q.options.map((o, i) => (
                <View key={i} style={{ gap: 6 }}>
                  <Input
                    label={"Option " + (i + 1)}
                    value={o}
                    maxLength={100}
                    set={(v) =>
                      f.update({
                        options: q.options.map((x, j) => (i === j ? v : x)),
                      })
                    }
                  />
                  {q.options.length > 2 && (
                    <Action
                      label={"Remove option " + (i + 1)}
                      run={() =>
                        f.update({
                          options: q.options.filter((_, j) => j !== i),
                        })
                      }
                    />
                  )}
                </View>
              ))}
              {q.options.length < 10 && (
                <Button
                  label="Add option"
                  onPress={() => f.update({ options: [...q.options, ""] })}
                />
              )}
              <Options
                items={["Single choice", "Multiple choices"]}
                value={q.multiple ? "Multiple choices" : "Single choice"}
                set={(v) => f.update({ multiple: v === "Multiple choices" })}
              />
              <Text style={s.label}>Show results</Text>
              <Options
                items={[...resultModes]}
                value={q.visibility}
                set={(v) => f.update({ visibility: v as typeof q.visibility })}
              />
              <ScheduleField
                label="Close voting at"
                value={f.date}
                set={f.schedule}
              />
            </View>
          )}
        </>
      )}
      {!!(f.issue || d.error) && (
        <Text accessibilityRole="alert" style={{ color: c.danger }}>
          {f.issue || d.error}
        </Text>
      )}
    </FormSheet>
  );
}
function Author({ item }: { item: Reply }) {
  return (
    item.person && (
      <View style={s.row}>
        <Avatar size={42} name={item.person.name} photo={item.person.photo} />
        <View style={s.fill}>
          <MemberName {...item.person} />
          <Text style={s.note}>{new Date(item.time).toLocaleString()}</Text>
        </View>
      </View>
    )
  );
}
function Action({ label, run }: { label: string; run: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={run}
      style={({ pressed }) => ({
        minHeight: 44,
        justifyContent: "center",
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text style={[s.label, { color: c.brand }]}>{label}</Text>
    </Pressable>
  );
}
function Entry({ d, p, edit }: { d: Discussion; p: Post; edit: () => void }) {
  const t = useThread(d, p),
    src = useAttachment(d, p),
    q = p.poll;
  const [zoom, open] = useState(false),
    [writing, compose] = useState(false);
  const { show, sheet } = useActionSheet();
  const height = useWindowDimensions().height;
  function start(reply?: Reply, comment?: Reply) {
    t.start(reply, comment);
    compose(true);
  }
  return (
    <Reveal
      style={[
        s.group,
        {
          padding: layout.cardInset,
          gap: layout.gap,
          borderWidth: 1,
          borderColor: c.line,
        },
      ]}
    >
      <Text style={s.note}>
        {p.announcement ? "Announcement" : p.poll ? "Poll" : "Post"}
        {p.time > Date.now() && " · Scheduled"}
        {p.pinned && " · Pinned"}
      </Text>
      <Author item={p} />
      {d.feed?.manage && (
        <Action
          label="Post options"
          run={() =>
            show([
              { label: "Edit post", run: edit },
              {
                label: p.pinned ? "Unpin" : "Pin",
                run: () =>
                  void d.send({ action: "pin", id: p.id, pinned: !p.pinned }),
              },
              {
                label: "Delete post",
                confirmation: "All comments and votes will also be deleted.",
                run: () => void d.send({ action: "delete", id: p.id }),
              },
            ])
          }
        />
      )}
      {!!p.title && <Text style={s.heading}>{p.title}</Text>}
      {!!p.text && (
        <Text style={s.body} selectable>
          {p.text}
        </Text>
      )}
      {!!p.link && (
        <Action
          label={p.link}
          run={() =>
            void Linking.openURL(p.link).catch(() =>
              d.warn("Could not open this link."),
            )
          }
        />
      )}
      {src === "error" ? (
        <Text style={s.note}>Image unavailable</Text>
      ) : (
        !!src && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="View attachment"
            onPress={() => open(true)}
          >
            <Image source={{ uri: src }} style={picture} resizeMode="contain" />
          </Pressable>
        )
      )}
      {zoom && (
        <Sheet title="Class attachment" close={() => open(false)}>
          <Image
            source={{ uri: src }}
            style={{ width: "100%", height: height * 0.65 }}
            resizeMode="contain"
          />
        </Sheet>
      )}
      {q && (
        <Reveal
          key={q.closed ? "closed" : q.choices ? "voted" : "open"}
          style={{ gap: 10 }}
        >
          <Text style={s.label}>
            {q.closed
              ? "Poll closed"
              : q.choices
                ? "Vote recorded"
                : d.feed?.manage
                  ? "Poll results"
                  : q.multiple
                    ? "Select one or more"
                    : "Select one"}
          </Text>
          {!!q.closes && (
            <Text style={s.note}>
              Closing time · {new Date(q.closes).toLocaleString()}
            </Text>
          )}
          {q.options.map((o, i) => (
            <Pressable
              accessibilityRole={q.multiple ? "checkbox" : "radio"}
              accessibilityState={{
                checked: t.selected.includes(i),
                disabled: !t.canVote,
              }}
              disabled={!t.canVote || d.busy}
              key={i}
              onPress={() => t.pick(i)}
              style={{
                borderRadius: radius.field,
                padding: 14,
                backgroundColor: t.selected.includes(i)
                  ? c.selected
                  : c.surface,
              }}
            >
              <Text style={s.body}>
                {t.selected.includes(i) ? "✓ " : ""}
                {o}
                {q.counts && " · " + q.counts[i]}
              </Text>
            </Pressable>
          ))}
          {!q.counts && <Text style={s.note}>Results · {q.visibility}</Text>}
          {t.canVote && (
            <Button
              primary
              label="Vote"
              disabled={!t.selected.length || d.busy}
              onPress={t.vote}
            />
          )}
        </Reveal>
      )}
      <Text style={s.note}>
        {t.count} {t.count === 1 ? "comment" : "comments"}
      </Text>
      {t.count > 2 && (
        <Action
          label={t.expanded ? "Show fewer" : "View all comments"}
          run={() => t.expand(!t.expanded)}
        />
      )}
      {t.visible.map((x) => (
        <Reveal
          key={x.id}
          style={{
            gap: 8,
            borderTopWidth: 1,
            borderColor: c.line,
            paddingTop: 12,
          }}
        >
          <Author item={x} />
          {!!x.parent && <Text style={s.note}>↳ {t.parent(x)}</Text>}
          <Text style={s.body}>{x.text}</Text>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            <Action label="Reply" run={() => start(x)} />
            {x.mine && <Action label="Edit" run={() => start(undefined, x)} />}
            {(x.mine || d.feed?.manage) && (
              <Action
                label="Delete"
                run={() =>
                  show([
                    {
                      label: "Delete comment",
                      confirmation: "This cannot be undone.",
                      run: () =>
                        void d.send({
                          action: "deleteComment",
                          comment: x.id,
                          id: p.id,
                        }),
                    },
                  ])
                }
              />
            )}
          </View>
        </Reveal>
      ))}
      <Button label="Write a comment" onPress={() => start()} />
      {writing && (
        <FormSheet
          title={
            t.target.edit
              ? "Edit comment"
              : t.target.reply
                ? "Reply"
                : "New comment"
          }
          close={() => compose(false)}
          dirty={t.text !== (t.target.edit?.text || "")}
          busy={d.busy}
          footer={
            <Button
              primary
              label={t.target.edit ? "Save" : "Send"}
              disabled={!t.text.trim() || d.busy}
              onPress={async () => {
                if (await t.send()) compose(false);
              }}
            />
          }
        >
          {t.target.reply && (
            <Text style={s.note}>
              Replying to {t.target.reply.person?.name}
            </Text>
          )}
          <Input
            multi
            label="Comment"
            value={t.text}
            set={t.write}
            maxLength={1500}
          />
          {!!d.error && <Text style={{ color: c.danger }}>{d.error}</Text>}
        </FormSheet>
      )}
      {sheet}
    </Reveal>
  );
}
