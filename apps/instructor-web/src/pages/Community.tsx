import { RoleBadge } from "../components/RoleBadge";
import { Skeleton } from "../layouts/Loading";
import {Reviews} from "./Faculty";
import {Back} from "../components/Back";
import {ShieldCheck,Bell,Star} from "lucide-react";
import {useEffect,useState,type ReactNode} from "react";
import {GraduationCap,School,BookOpen,Building,Mail,Phone,Calendar,MapPin,UserRound,Camera,MessageCircle,Ban,Flag} from "lucide-react";
import {roleOf,type PublicProfile} from "../../../../packages/shared/community";
import {api} from "../services/api";
import {Avatar} from "../components/Avatar";
import {ShareLink,Toast} from "../components/Discovery";
import {confirmAction,Dialog} from "../components/Controls";
import {Messages} from "./Messages";

export function communityPage(page:string){return ["Profile","Person","Shared profile","Messages"].includes(page)}
export function Community({page,resource}:{page:string;resource?:string}){
 if(page==="Messages")return <Messages/>
 return <Profile path={page==="Shared profile"?"profiles/"+resource:"users/"+(resource||api.profile()!.id)}/>
}
export function Profile({path,preview=false,children}:{path:string;preview?:boolean;children?:ReactNode}){
 const [p,set]=useState<PublicProfile>(),[error,fail]=useState(""),[report,open]=useState(false),[busy,saving]=useState(false),[status,notify]=useState("");
 useEffect(()=>{const c=new AbortController();set(undefined);fail("");
 api.call(path,undefined,true,c.signal).then(data=>{if(!c.signal.aborted)set(data)}).catch(e=>{if(!c.signal.aborted)fail(e.message)});
 return ()=>c.abort()},[path]);
 if(!p)return error?<p role="alert">{error}</p>:<Skeleton label="Loading profile" />;
 const own=p.id===api.profile()?.id;
 if(own && p.teacher && !preview && new URLSearchParams(location.search).get("section")==="Reviews")
   return <section className="stack"><Back fallback="/profile"/><h1>Reviews</h1><Reviews id={p.id}/></section>;
 const fields=[
 ["Institution",p.institution,School],["Department",p.department,Building],["Program",p.program,GraduationCap],["Year level",p.yearLevel,BookOpen],["Member since",p.joined&&new Date(p.joined).toLocaleDateString(undefined,{month:"long",year:"numeric"}),Calendar],["Email",p.email,Mail],["Phone",p.contactNumber,Phone],["Address",p.address,MapPin],["Birthday",p.birthday,Calendar],["Gender",p.gender,UserRound]
 ] as const;
 async function moderate(action:"report"|"block",data:object){
 saving(true);fail("");try{await api.call("users/"+p!.id+"/"+action,data);if(action==="block")location.replace("/messages");else{open(false);notify("Report submitted")}}catch(e){fail((e as Error).message)}finally{saving(false)}
 }
 return <div className={preview?"person preview":"person"}>
 <section className="identity"><div className="portrait"><Avatar {...p}/>{p.verified&&<ShieldCheck aria-label="Email verified" className="verified"/>}{own&&<a className="chip" href="/settings?section=Profile"><Camera/>Edit</a>}</div>
 <h1>{p.name} <RoleBadge role={roleOf(p)}/></h1>{p.online&&<p>Online</p>}
 <div className="stats">{p.stats.map(s=><div key={s.label}><strong>{s.value}</strong><small>{s.label}</small></div>)}</div>
 <div className="inline wrap">
 {preview&&<a className="chip" href={"/users/"+p.id}>View profile</a>}
 {own?<><a className="primary" href="/settings">Account settings</a>
 {p.teacher&&<a className="chip" href="/profile?section=Reviews"><Star/>Reviews</a>}
 <a className="chip" href="/settings?section=Notifications"><Bell/>Notification settings</a></>:p.canMessage&&!children&&<a className="primary" href={"/messages?peer="+p.id}><MessageCircle/>Message</a>}
 <ShareLink url={location.origin+"/profiles/"+p.profileKey}/>
 </div></section>
 <section className="profileInfo">
 <h2>{own?"My profile":"About "+p.name.split(" ")[0]}</h2>
 {p.bio?<p className="studyText">{p.bio}</p>:own&&<a className="chip" href="/settings?section=Profile">Add a bio</a>}
 <div className="facts">{fields.map(([label,value,Icon])=>value&&<div key={label}><Icon/><span><small>{label}</small>{value}</span></div>)}</div>
 {!!p.classes.length&&<div className="stack"><h2>{own?"Classes":"Shared classes"}</h2>{p.classes.map((c,i)=><div className="inline" key={i}><BookOpen/>{c}</div>)}</div>}
 {children}
 {!own&&<div className="inline wrap"><button disabled={busy} onClick={()=>open(true)}><Flag/>Report</button><button className="destructive" disabled={busy} onClick={async()=>{if(await confirmAction("Block "+p.name+"?","Block","You can unblock them in Privacy settings."))void moderate("block",{block:true})}}><Ban/>Block</button></div>}
 {error&&!report&&<p role="alert">{error}</p>}
 {status&&<Toast message={status}/>}
 </section>
 {!own&&p.teacher&&!preview&&<Reviews key={p.id} id={p.id} onChange={summary=>set({...p,stats:[p.stats[0],...summary,...p.stats.slice(1).filter(s=>s.label!=="Reviews"&&s.label!=="Rating ★")]})}/>}
 {report&&<Dialog title="Report user" close={()=>open(false)}><form onSubmit={e=>{e.preventDefault();void moderate("report",{reason:new FormData(e.currentTarget).get("reason")})}}><label>What happened?<textarea name="reason" required maxLength={500}/></label>{error&&<p role="alert">{error}</p>}<button disabled={busy} aria-busy={busy} className="primary">Submit report</button></form></Dialog>}
 </div>
}
