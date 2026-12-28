import {Select} from "./../../components/Fields";
import { useEffect, useRef, useState } from "react";
import type { Room } from "../../../../../packages/shared";
import { useLessonFile } from "../../../../../packages/shared/useLessonFile";
import { api } from "../../services/api";
import { FileText, FileType2 } from "lucide-react";
import {Media,Tile,Collection} from "../../components/Discovery";
import {href} from "../../routes/routes";
import { currentAppearance } from "../../theme";
export function LessonViewer({ room, id }: { room: Room; id: string }) {
  const lesson = room.lessons.find((l) => l.id === id);
  const video=lesson?.format==="Video";
  const [more,setMore]=useState(false);
  const [selected, select] = useState("");
  const extra = lesson?.supplements?.find((x) => x.file === selected);
  const name = extra?.fileName || lesson?.fileName;
  const appearance = currentAppearance();
  const { url, error, reload, download } = useLessonFile(
    api.call,
    room.id,
    id,
    video?undefined:lesson?.file,
    appearance,
    extra?.file,
  );
  const [expanded, expand] = useState(false);
  const [notice, report] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (
        !url ||
        e.origin !== new URL(url).origin ||
        e.source !== frame.current?.contentWindow
      )
        return;
      if (e.data === "fullscreen") expand((v) => !v);
      if (e.data === "retry") reload();
      if (e.data === "download")
        void download()
          .then((link) => location.assign(link))
          .catch((e) => report(e.message));
    }
    const exit = (e: KeyboardEvent) => {
      if (e.key === "Escape") expand(false);
    };
    window.addEventListener("message", onMessage);
    window.addEventListener("keydown", exit);
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("keydown", exit);
    };
  }, [download, reload, url]);
  if (!lesson)
    return (
      <p role="alert">Return to Lessons and choose an available lesson.</p>
    );
  return (
    <section className="lessonViewer">
      {video&&<Player path={"files/"+room.id+"/"+id} file={lesson.file} url={lesson.videoUrl}/>}
      {!video&&!lesson.file&&<Media name={lesson.title} kind="Lessons"/>}
      <small>{[room.name, lesson.term].filter(Boolean).join(" · ")}</small>
      {lesson.body && <div><p className="lessonDescriptionFull">{!more&&lesson.body.length>450?lesson.body.slice(0,450)+"…":lesson.body}</p>{lesson.body.length>450&&<button aria-expanded={more} onClick={()=>setMore(!more)}>{more?"Show less":"Show more"}</button>}</div>}
      {!!lesson.supplements?.length && (
        <Select
          aria-label="Learning material"
          value={extra?.file || ""}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">{lesson.fileName || "Lesson document"}</option>
          {lesson.supplements.map((f) => (
            <option key={f.file} value={f.file}>
              {f.fileName}
            </option>
          ))}
        </Select>
      )}
      {!video&&lesson.file && (
        <div className="materialHeading">
          {name?.toLowerCase().endsWith(".docx") ? <FileType2 /> : <FileText />}
          <div>
            <strong>{name || "Lesson document"}</strong>
            <small>
              {name?.toLowerCase().endsWith(".docx")
                ? "Word document"
                : "PDF document"}
            </small>
          </div>
        </div>
      )}
      {notice && <small role="alert">{notice}</small>}
      {video||!lesson.file ? null : error ? (
        <div className="documentState" role="alert">
          {error}
          <button onClick={reload}>Retry document</button>
        </div>
      ) : url ? (
        <iframe
          ref={frame}
          className={"lessonReader" + (expanded ? " expanded" : "")}
          title={lesson.title}
          src={url}
          referrerPolicy="no-referrer"
        />
      ) : (
        <div className="documentState" role="status">
          Loading lesson…
        </div>
      )}
      {room.lessons.length>1&&<Collection title="More lessons" url={href("Lessons",room.id)}>{room.lessons.filter(l=>l.id!==id).map(l=><Tile key={l.id} kind="Lessons" name={l.title} detail={l.term||room.name} url={href("Lesson viewer",room.id,l.id)}/>)}</Collection>}
    </section>
  );
}
function Player({url,file,path}:{url?:string;file?:string;path:string}){
 const [src,set]=useState(""),[error,warn]=useState("");
 if(url?.startsWith("https://www.youtube.com/"))return <a className="primary" target="_blank" rel="noopener noreferrer" href={url}>Watch on YouTube</a>;
 if(!file&&!url)return <p>Video unavailable</p>;
 return <>{(src||url)?<video controls autoPlay={!!src} playsInline style={{width:"100%",maxHeight:"65vh",borderRadius:18}} src={url||src} onError={()=>{set("");warn("Video unavailable. Try again.")}}/>:<button onClick={async()=>{try{warn("");set((await api.call(path,{})).url+"?inline=1")}catch(e){warn((e as Error).message)}}}>Play video</button>}{error&&<p role="alert">{error}</p>}</>
}
