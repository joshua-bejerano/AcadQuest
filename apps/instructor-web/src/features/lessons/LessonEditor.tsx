import {formats,videoLink,type Format} from "../../../../../packages/shared/lessonContent";
import {Segments} from "../../components/Controls";
import {Select} from "./../../components/Fields";
import { useAccessFields } from "../../components/AccessFields";
import { EditorField } from "../../components/EditorField";
import { useState } from "react";
import type { EditorProps } from "../../components/EditorProps";
import { terms } from "../../../../../packages/shared/teaching";
export function LessonEditor({
  initial,
  locked,
  busy,
  roomName,
  save,
  cancel,
  dirty,
}: EditorProps) {
  const [format,mode]=useState<Format>(initial?.format||(initial&&!initial.file?"Text":"File")),[url,link]=useState(initial?.videoUrl||"");
 const access=useAccessFields(initial,dirty,busy,true,format==="Video");
 const ready=format==="Text"||(format==="Video"&&url?!!videoLink(url):access.hasFile);
 const media={format,videoUrl:format==="Video"?url:undefined};
  const [term, choose] = useState(initial?.term || "");
  const [hidden, toggleHidden] = useState(!!initial?.hidden);
  const [title, name] = useState(initial?.title || ""),
    [body, write] = useState(initial?.body || ""),
    [preview, show] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!access.error && title.trim() && body.trim() && ready)
          save(
            {
              title,
              body,...media,
              term: term || undefined,
              hidden,
              ...access.values,
            },
            true,
            access.wrap,
          );
      }}
    >
      {preview ? (
        <section>
          <h2>{title}</h2>
          <p>{body}</p>
        </section>
      ) : (
        <>
          <label>
            Classroom
            <input value={roomName || ""} readOnly />
          </label>
          <EditorField
            field="title"
            label="Title"
            value={title}
            change={(v) => {
              name(v);
              dirty.current = true;
            }}
          />
          <label>
            Academic term
            <Select
              value={term}
              onChange={(e) => {
                choose(e.target.value);
                dirty.current = true;
              }}
            >
              <option value="">Unspecified</option>
              {terms.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          </label>
          <label>Content type</label>
          <Segments options={[...formats]} current={format} set={v=>{if(v===format)return;mode(v as Format);access.clear();link("")}}/>
          {format==="Video"&&<label>HTTPS MP4 or YouTube URL, or upload below<input type="url" value={url} onChange={e=>{link(e.target.value);access.clear()}}/></label>}
          <EditorField
            field="body"
            label={format==="Text"?"Lesson text":"Lesson description"}
            value={body}
            multiline
            change={(v) => {
              write(v);
              dirty.current = true;
            }}
          />
          <label className="visibilityChoice">
            <input
              type="checkbox"
              checked={!hidden}
              onChange={(e) => {
                toggleHidden(!e.target.checked);
                dirty.current = true;
              }}
            />
            Visible to enrolled students when published
          </label>
        </>
      )}
      {access.fields}
      {(format==="File"||format==="Video"&&!url)&&access.upload}
      {!ready && (
        <small role="alert">{format==="Video"?"Choose a valid MP4 upload or link.":"Attach a PDF or DOCX lesson document to publish."}</small>
      )}
      <div className="editorActions">
        <button type="button" className="link" disabled={busy} onClick={cancel}>
          Cancel
        </button>
        <button type="button" onClick={() => show(!preview)}>
          {preview ? "Edit" : "Preview"}
        </button>
        {!locked && (
          <button
            type="button"
            disabled={busy || !!access.error || !ready}
            onClick={() =>
              save(
                {
                  title,
                  body,...media,
                  term: term || undefined,
                  hidden,
                  ...access.values,
                },
                false,
                access.wrap,
              )
            }
          >
            Save draft
          </button>
        )}
        <button
          className="primary"
          disabled={
            busy ||
            !!access.error ||
            !ready ||
            !title.trim() ||
            !body.trim()
          }
        >
          {busy ? "Saving…" : locked ? "Save changes" : "Publish lesson"}
        </button>
      </div>
    </form>
  );
}
