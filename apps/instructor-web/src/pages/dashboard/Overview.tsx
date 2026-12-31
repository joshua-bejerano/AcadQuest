import { lessonDate } from "../../../../../packages/shared/access";
import {quickActions,dashboardLinks} from "../../../../../packages/shared/instructor";
import {reviewItems} from "../../../../../packages/shared/search";
import type {Room} from "../../../../../packages/shared";
import {Collection,Tile,Clay,quantity} from "../../components/Discovery";
import {href,recordHref} from "../../routes/routes";

export function Overview({rooms,room,create,visit}:{rooms:Room[];room?:string;create:(name:string)=>void;visit:(name:string)=>void}){
 const reviews=reviewItems(rooms);
 const lessons=rooms.flatMap(r=>r.lessons.map(l=>({r,l}))).reverse();
 return <div className="discovery">
 {rooms.length?<Collection title="Your classes" url="/classes">{rooms.map(r=><Tile key={r.id} kind="Classes" name={r.name} url={href("Classroom",r.id)} detail={[r.section,quantity(r.members.filter(m=>m.active).length,"student"),quantity(r.lessons.length,"lesson")].filter(Boolean).join(" · ")} badge={r.members.some(m=>!m.active)?"Requests":undefined}/>)}</Collection>:<div className="empty"><Clay name="school"/><h1>Create your first class</h1><button className="primary" onClick={()=>create("New classroom")}>Create Class</button></div>}
 {!!rooms.length&&<Collection title="Quick actions" pills>{quickActions.map(([,label,name])=><button key={name} onClick={()=>["Students","Rewards"].includes(name)?visit(name):create(name)}><Clay name={name==="New classroom"?"school":name==="New lesson"?"lesson":name==="New activity"?"notebook":name==="Create assessment"?"quiz":name}/>{label}</button>)}</Collection>}
 {!!reviews.length&&<Collection title="Needs review">{reviews.map(({value,title,detail})=><Tile key={recordHref(value)} name={title} kind={value.section} url={recordHref(value)} detail={detail}/>)}</Collection>}
 {!!lessons.length&&<Collection title="Recent lessons" url={href("Lessons",room)}>{lessons.slice(0,20).map(({r,l})=><Tile key={l.id} name={l.title} kind="Lessons" detail={lessonDate(l)+" · "+r.name} url={href("Lesson viewer",r.id,l.id)}/>)}</Collection>}
 <Collection title="Teaching tools" pills>{dashboardLinks(!!room).map(name=><a href={href(name,room)} key={name}><Clay name={name}/>{name}</a>)}</Collection>
 </div>
}
