import {
  activityRows,
  type Section,
} from "../../../../packages/shared/activity";
import type { Room } from "../../../../packages/shared";
import { Link2, ImagePlus, ChartColumn } from "lucide-react";
import { academicZone } from "../../../../packages/shared/access";
import { useRef, useState } from "react";
import {
  usePosts,
  useDraft,
  useThread,
  useAttachment,
  resultModes,
  type Discussion,
} from "../../../../packages/shared/usePosts";
import type { Post, Reply } from "../../../../packages/shared/postTypes";
import { fileIssue } from "../../../../packages/shared/uploads";
import { api } from "../services/api";
import { Avatar } from "./Avatar";
import { RoleBadge } from "./RoleBadge";
import { Skeleton } from "../layouts/Loading";
import { Dialog, RecordActions, confirmAction } from "./Controls";
import { DateField } from "./Fields";
import "./posts.css";

export function ClassFeed({
  room,
  link,
  creating,
  closeCreate,
}: {
  creating?: boolean;
  closeCreate?: () => void;
  room: Room;
  link: (section: Section, id: string) => string;
}) {
  const d = usePosts(api, room.id);
  const [editing, edit] = useState<Post>();
  return (
    <section className="discussion">
      <h2>Class activity</h2>
      {d.error && (
        <div role="alert">
          {d.error} <button onClick={d.read}>Refresh</button>
        </div>
      )}
      {!d.feed && !d.error && <Skeleton label="Loading class activity" />}
      {d.feed?.entries.length === 0 && <p>No published activity yet.</p>}
      {d.feed &&
        activityRows(room, d.feed).map(
          ({ id, heading, post, type, title, detail, section }) => (
            <div className="activityEntry" key={id}>
              {heading && <h3>{heading}</h3>}
              {post ? (
                <Entry p={post} d={d} edit={() => edit(post)} />
              ) : title && section ? (
                <a className="postCard materialEntry" href={link(section, id)}>
                  <small>{type}</small>
                  <strong>{title}</strong>
                  <small>{detail}</small>
                </a>
              ) : (
                <p>Class content changed. Refresh the class to update.</p>
              )}
            </div>
          ),
        )}
      {(d.page > 0 || d.feed?.more) && (
        <div className="spread">
          <button disabled={!d.page} onClick={() => d.move(d.page - 1)}>
            Newer
          </button>
          Page {d.page + 1}
          <button disabled={!d.feed?.more} onClick={() => d.move(d.page + 1)}>
            Older
          </button>
        </div>
      )}
      {d.feed?.manage && (creating || editing) && (
        <Composer
          d={d}
          p={editing}
          close={() => { edit(undefined); closeCreate?.(); }}
        />
      )}
    </section>
  );
}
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
  const picker = useRef<HTMLInputElement>(null);
  const preview = f.file === undefined ? old : f.file?.uri;
  return (
    <Dialog
      title={p ? "Edit post" : "New post"}
      close={() => {
        if (!d.busy) close();
      }}
    >
      <div className="postForm">
        <label>
          Title
          <input
            required
            value={f.title}
            maxLength={180}
            placeholder="Post title"
            onChange={(e) => f.setTitle(e.target.value)}
          />
        </label>
        <label>
          Description
          <textarea
            required
            placeholder="Share details with your class"
            rows={4}
            value={f.text}
            maxLength={5000}
            onChange={(e) => f.write(e.target.value)}
          />
        </label>
        <label>
          Access date · {academicZone}
          <DateField
            required
            type="datetime-local"
            value={f.access}
            onChange={(e) => f.setAccess(e.target.value)}
          />
        </label>
        <div
          className="postLine attachments"
          role="group"
          aria-label="Attachments"
        >
          <button aria-pressed={f.showLink} onClick={f.toggleLink}>
            <Link2 />
            {f.showLink ? "Remove link" : "Link"}
          </button>
          <button onClick={() => picker.current?.click()}>
            <ImagePlus />
            {preview ? "Replace image" : "Image"}
          </button>
          {!q?.locked && (
            <button aria-pressed={!!q} onClick={f.toggle}>
              <ChartColumn />
              {q ? "Remove poll" : "Poll"}
            </button>
          )}
        </div>
        {f.showLink && (
          <label>
            Link
            <input
              type="url"
              maxLength={2048}
              placeholder="https://"
              value={f.link}
              onChange={(e) => f.attach(e.target.value)}
            />
          </label>
        )}
        {f.url && (
          <a href={f.url.href} target="_blank" rel="noreferrer">
            {f.url.host} · {f.url.pathname}
          </a>
        )}
        <input
          hidden
          ref={picker}
          aria-label="Choose image"
          type="file"
          accept=".png,.jpg,.jpeg"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const issue = fileIssue(file.name, file.size, ".png,.jpg,.jpeg");
            f.warn(issue);
            if (issue) return;
            const reader = new FileReader();
            reader.onload = () =>
              f.upload({
                name: file.name,
                size: file.size,
                type: file.type,
                data: file,
                uri: String(reader.result),
              });
            reader.readAsDataURL(file);
          }}
        />
        {preview && (
          <>
            {preview !== "error" && (
              <img src={preview} alt="Attachment preview" />
            )}
            <button onClick={() => f.upload(null)}>Remove image</button>
          </>
        )}
        {q?.locked ? (
          <p>Poll settings are locked after voting begins.</p>
        ) : (
          <>
            {q && (
              <div className="postPoll">
                <strong>Poll options</strong>
                {q.options.map((o, i) => (
                  <div key={i} className="postLine">
                    <input
                      value={o}
                      placeholder={"Option " + (i + 1)}
                      aria-label={"Option " + (i + 1)}
                      maxLength={100}
                      onChange={(e) =>
                        f.update({
                          options: q.options.map((v, j) =>
                            j === i ? e.target.value : v,
                          ),
                        })
                      }
                    />
                    {q.options.length > 2 && (
                      <button
                        onClick={() =>
                          f.update({
                            options: q.options.filter((_, j) => i !== j),
                          })
                        }
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
                {q.options.length < 10 && (
                  <button
                    onClick={() => f.update({ options: [...q.options, ""] })}
                  >
                    Add option
                  </button>
                )}
                <label>
                  <input
                    type="checkbox"
                    checked={q.multiple}
                    onChange={() => f.update({ multiple: !q.multiple })}
                  />{" "}
                  Allow multiple choices
                </label>
                <strong>Show results</strong>
                <div className="postLine">
                  {resultModes.map((v) => (
                    <button
                      key={v}
                      aria-pressed={q.visibility === v}
                      onClick={() => f.update({ visibility: v })}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                <label>
                  Close voting at
                  <DateField
                    type="datetime-local"
                    value={f.date}
                    onChange={(e) => f.schedule(e.target.value)}
                  />
                </label>
                {f.date && (
                  <button onClick={() => f.schedule("")}>Clear date</button>
                )}
              </div>
            )}
          </>
        )}
        {(f.issue || d.error) && <p role="alert">{f.issue || d.error}</p>}
        <button
          className="primary"
          disabled={d.busy}
          onClick={async () => {
            if (await f.save()) close();
          }}
        >
          {d.busy
            ? "Saving…"
            : p
              ? "Save changes"
              : f.scheduled
                ? "Schedule post"
                : "Publish"}
        </button>
      </div>
    </Dialog>
  );
}
function Author({ item }: { item: Reply }) {
  return (
    item.person && (
      <div className="postLine">
        <Avatar {...item.person} />
        <div>
          <strong>{item.person.name}</strong>{" "}
          <RoleBadge role={item.person.role} />
          <small>{new Date(item.time).toLocaleString()}</small>
        </div>
      </div>
    )
  );
}
function Entry({ d, p, edit }: { d: Discussion; p: Post; edit: () => void }) {
  const t = useThread(d, p),
    src = useAttachment(d, p),
    q = p.poll;
  const [zoom, open] = useState(false);
  const start = (reply?: Reply, comment?: Reply) => {
    t.start(reply, comment);
    document.getElementById(p.id)?.focus();
  };
  return (
    <article className="postCard">
      <small>
        {p.announcement ? "Announcement" : p.poll ? "Poll" : "Post"}
        {p.time > Date.now() && " · Scheduled"}
        {p.pinned && " · Pinned"}
      </small>
      <div className="spread">
        <Author item={p} />
        {d.feed?.manage && (
          <RecordActions title="post">
            <button onClick={edit}>Edit post</button>
            <button
              onClick={() =>
                d.send({ action: "pin", id: p.id, pinned: !p.pinned })
              }
            >
              {p.pinned ? "Unpin" : "Pin"}
            </button>
            <button
              onClick={async () => {
                if (
                  await confirmAction(
                    "Delete post?",
                    "Delete",
                    "All comments and votes will also be deleted.",
                    true,
                  )
                )
                  await d.send({ action: "delete", id: p.id });
              }}
            >
              Delete post
            </button>
          </RecordActions>
        )}
      </div>
      {p.title && <h3>{p.title}</h3>}
      {p.text && <p>{p.text}</p>}
      {p.link && (
        <a href={p.link} target="_blank" rel="noreferrer">
          {p.link}
        </a>
      )}
      {src === "error" ? (
        <small>Image unavailable</small>
      ) : (
        src && (
          <button className="postImage" onClick={() => open(true)}>
            <img src={src} alt="Open class attachment" />
          </button>
        )
      )}
      {zoom && (
        <Dialog title="Class attachment" close={() => open(false)}>
          <img src={src} style={{ width: "100%" }} alt="Class attachment" />
        </Dialog>
      )}
      {q && (
        <div className="postPoll" aria-live="polite">
          <strong>
            {q.closed
              ? "Poll closed"
              : q.choices
                ? "Vote recorded"
                : d.feed?.manage
                  ? "Poll results"
                  : q.multiple
                    ? "Select one or more"
                    : "Select one"}
          </strong>
          {q.closes && (
            <small>Closing time · {new Date(q.closes).toLocaleString()}</small>
          )}
          {q.options.map((o, i) => (
            <button
              key={i}
              aria-pressed={t.selected.includes(i)}
              disabled={!t.canVote || d.busy}
              onClick={() => t.pick(i)}
            >
              {t.selected.includes(i) ? "✓ " : ""}
              {o}
              {q.counts && " · " + q.counts[i]}
            </button>
          ))}
          {!q.counts && <small>Results · {q.visibility}</small>}
          {t.canVote && (
            <button
              className="primary"
              disabled={!t.selected.length || d.busy}
              onClick={t.vote}
            >
              Vote
            </button>
          )}
        </div>
      )}
      <button
        className="link"
        aria-expanded={t.expanded}
        disabled={t.count <= 2}
        onClick={() => t.expand(!t.expanded)}
      >
        {t.count > 2 ? (t.expanded ? "Show fewer · " : "View all · ") : ""}
        {t.count} {t.count === 1 ? "comment" : "comments"}
      </button>
      {t.visible.map((c) => (
        <div key={c.id} className="postComment">
          <Author item={c} />
          <p>
            {c.parent && <strong>↳ {t.parent(c)} · </strong>}
            {c.text}
          </p>
          <div className="postLine">
            <button onClick={() => start(c)}>Reply</button>
            {c.mine && (
              <button onClick={() => start(undefined, c)}>Edit</button>
            )}
            {(c.mine || d.feed?.manage) && (
              <button
                onClick={async () => {
                  if (
                    await confirmAction("Delete comment?", "Delete", "", true)
                  )
                    await d.send({
                      action: "deleteComment",
                      id: p.id,
                      comment: c.id,
                    });
                }}
              >
                Delete
              </button>
            )}
          </div>
        </div>
      ))}
      {(t.target.edit || t.target.reply) && (
        <div className="spread">
          {t.target.edit
            ? "Editing comment"
            : "Replying to " + t.target.reply?.person?.name}
          <button onClick={() => t.start()}>Cancel</button>
        </div>
      )}
      <form
        className="postLine"
        onSubmit={(e) => {
          e.preventDefault();
          void t.send();
        }}
      >
        <input
          id={p.id}
          aria-label="Comment"
          placeholder="Write a comment…"
          value={t.text}
          maxLength={1500}
          onChange={(e) => t.write(e.target.value)}
        />
        <button disabled={d.busy || !t.text.trim()}>
          {t.target.edit ? "Save" : "Send"}
        </button>
      </form>
    </article>
  );
}
