import {BrowserPush} from "../NoticeStack";
import {useInbox} from "../Inbox";
import { Skeleton } from "../../layouts/Loading";
import {Select,DateField} from "./../../components/Fields";
import { detailIssue } from "../../components/ProfileFields";
import {genders,dateString,type Person,type Preferences,type PersonalDetails} from "../../../../../packages/shared/community";
import React from "react";
import { credentialIssue } from "../../../../../packages/shared/recordFields";
import { api } from "../../services/api";
import {Avatar} from "../../components/Avatar";
import {Back} from "../../components/Back";
import {UserRound,LockKeyhole,Shield,Settings,ContactRound,Monitor,Camera,ChevronRight} from "lucide-react";
import {withFile} from "../../../../../packages/shared/uploads";
import {confirmAction,confirmDiscard, Segments } from "../../components/Controls";
export function SettingsPage({
  student = false,
  onSaved,
  account,
  profile,
  setAppearance,
  run,
  collapsed,
  collapse,
  savingNav,
  busy,
  dirty,
}: {
  student?: boolean;
  onSaved?: (name: string) => void;
  account: React.ReactNode;
  setAppearance: (value: "system" | "light" | "dark") => void;
  profile: {
    admin?: boolean;
    appearance: "system" | "light" | "dark";
    version?: number;
    name: string;
    email?: string;
  };
  run: (fn: () => Promise<unknown>) => Promise<void>;
  collapsed?: boolean;
  savingNav?: boolean;
  collapse?: (v: boolean) => void;
  busy: boolean;
  dirty: React.MutableRefObject<boolean>;
}) {
  type Details=PersonalDetails&{name:string;version:number;photo?:string};
 const {center}=useInbox();
 const sections={"Personal information":UserRound,Profile:ContactRound,"Login and security":LockKeyhole,Privacy:Shield,Appearance:Monitor,Account:Settings};
 const [section,choose]=React.useState(()=>{const value=new URLSearchParams(location.search).get("section");return value&&(value==="Notifications"||Object.hasOwn(sections,value))?value:"Personal information"});
 const [editing,edit]=React.useState<keyof typeof labels>();
 const [details,update]=React.useState<Details>(),[prefs,set]=React.useState<Preferences>(),[blocked,blocks]=React.useState<Person[]>([]),[issue,warn]=React.useState(""),[retry,refresh]=React.useState(0);
 const [passwordIssue,setPasswordIssue]=React.useState(""),[passwordStatus,setPasswordStatus]=React.useState("");
 const passwordDirty=React.useRef(false);
 const [menu,show]=React.useState(!location.search);
 React.useEffect(()=>{
 const c=new AbortController();warn("");
 const get=(key:string)=>api.call(key,undefined,true,c.signal)
 Promise.all([get("settings"),get("preferences"),get("blocks")]).then(([data,options,list])=>{if(!c.signal.aborted){update(data);set(options);blocks(list)}}).catch(e=>{if(!c.signal.aborted)warn(e.message)})
 return ()=>c.abort()
 },[retry])
 const labels={name:"Full name",birthday:"Birthday",gender:"Gender",address:"Address",contactNumber:"Contact number",institution:"Institution",department:"Department",program:"Program",yearLevel:"Year level",bio:"Public biography"};
 const limits={name:100,birthday:10,gender:32,address:300,contactNumber:32,institution:150,department:120,program:120,yearLevel:40,bio:1000};
 const privacy={discoverable:"Appear in user search",online:"Show online status",readReceipts:"Send read receipts",birthday:"Show birthday",gender:"Show gender",email:"Show email address",contactNumber:"Show contact number",address:"Show address"};
 const notifications={notificationSound:"Sound",messageNotifications:"Message notifications",classNotifications:"Class notifications",previews:"Message previews"};
 async function discard(){
 if(dirty.current&&!(await confirmDiscard()))return false;
 dirty.current=false;passwordDirty.current=false;edit(undefined);setPasswordIssue("");setPasswordStatus("");return true;
 }
 function row(key:keyof typeof labels){
 if(!details)return null;
 const value=details[key]||"";
 const label=labels[key];
 const props={defaultValue:value,name:key,maxLength:limits[key],autoFocus:true,"aria-label":label};
 return <div className="setting" key={key}><div className="spread"><div>{label}<small>{value||"Not provided"}</small></div>
 {!(profile.admin&&key==="name")&&editing!==key&&<button disabled={busy} className="link" onClick={async()=>{if(await discard()){edit(key);warn("")}}}>{value?"Edit":"Add"}</button>}</div>
 {editing===key&&<form onChange={()=>dirty.current=true} onSubmit={e=>{
 e.preventDefault();const entry=String(new FormData(e.currentTarget).get(key)||"").trim();
 const error=key==="name"?credentialIssue(key,entry):detailIssue(key,entry);
 warn(error);if(error)return;
 const name=key==="name"?entry:details.name;
 void run(async()=>{await api.call(profile.admin?"settings/details":"settings",{name,version:details.version,[key]:entry});
 update({...details,[key]:entry,version:details.version+1});onSaved?.(name);dirty.current=false;edit(undefined)})
 }}>
 {key==="bio"?<textarea {...props}/>:key==="gender"?<Select name={key} defaultValue={value} aria-label={label}><option value="">Prefer not to specify</option>{genders.map(g=><option key={g}>{g}</option>)}</Select>:<DateField {...props} type={key==="birthday"?"date":key==="contactNumber"?"tel":"text"} min={key==="birthday"?"1900-01-01":undefined} max={key==="birthday"?dateString(new Date()):undefined}/>}
 {issue&&<p role="alert">{issue}</p>}
 <div className="spread"><button disabled={busy} type="button" className="link" onClick={()=>void discard()}>Cancel</button><button disabled={busy} className="solid">Save changes</button></div>
 </form>}</div>
 }
 function choices(options:Partial<Record<keyof Preferences,string>>){
 return prefs&&Object.entries(options).map(([k,label])=>{
 const key=k as keyof Preferences;
 return <div key={key} className="spread setting">{label}<button className="switch" role="switch" aria-checked={prefs[key]} aria-label={label} disabled={busy} onClick={()=>void run(async()=>{set(await api.call("preferences",{[key]:!prefs[key]}));center.refresh.current()})}/></div>})
 }
 function photo(file?:File){
 if(file&&file.size>8*1024*1024)return warn("Choose a photo up to 8 MB.");
 warn("");void run(async()=>{const result=await api.call("settings/photo",withFile({},file?{name:file.name,size:file.size,type:file.type,data:file}:null,()=>{}));update(d=>d&&({...d,photo:result.photo}));location.reload()})
 }
 if(section==="Notifications")return <section className="settingsContent">
 <Back fallback="/profile"/><h2>Notification settings</h2>
 {issue?<p role="alert">{issue} <button onClick={()=>refresh(retry+1)}>Retry</button></p>:!prefs?<Skeleton/>:choices(notifications)}
 <BrowserPush center={center}/></section>;
 return <div className="settingsLayout" data-menu={menu}>
 <nav aria-label="Account settings"><h1>Account settings</h1>
 {Object.entries(sections).map(([name,Icon])=><button key={name} disabled={busy} aria-current={section===name?"page":undefined} onClick={async()=>{
 if(name!==section&&!await discard())return;
 choose(name);show(false);if(details)warn("");history.replaceState(null,"","/settings?section="+encodeURIComponent(name))
 }}><Icon/>{name}<ChevronRight/></button>)}</nav>
 <section className="settingsContent"><Back fallback="/settings" className="returnSettings" label="Back to settings" action={async()=>{if(await discard()){show(true);history.replaceState(null,"","/settings")}}}/>
 <h2>{section}</h2>
 {issue&&!editing&&<p role="alert">{issue} <button onClick={()=>refresh(retry+1)}>Retry</button></p>}
 {!details&&!issue&&<Skeleton />}
 {section==="Personal information"&&<>
 {row("name")}{profile.email&&<div className="setting">Email<small>{profile.email}</small></div>}{row("birthday")}{row("gender")}{row("address")}{row("contactNumber")}
 </>}
 {section==="Profile"&&<>
 {details&&<div className="setting spread"><Avatar name={profile.name} photo={details.photo}/><div className="inline wrap"><label className="chip photoPick"><Camera/>Change photo<input type="file" accept="image/jpeg,image/png,image/webp,image/heic" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)photo(f)}}/></label>
 {details.photo&&<button className="link" disabled={busy} onClick={async()=>{if(await confirmAction("Remove profile photo?","Remove"))photo()}}>Remove</button>}</div></div>}
 {row("bio")}{row("institution")}{row("department")}{row("program")}{row("yearLevel")}<a href="/profile">View profile</a></>}
 {section==="Privacy"&&<>{choices(privacy)}<h3>Blocked users</h3>{!blocked.length&&<small>No blocked users</small>}{blocked.map(p=><div key={p.id} className="spread setting">{p.name}<button className="link" disabled={busy} onClick={()=>void run(async()=>{await api.call("users/"+p.id+"/block",{block:false});blocks(blocked.filter(x=>x.id!==p.id))})}>Unblock</button></div>)}</>}
 {section==="Account"&&<>{account}{!profile.admin&&<a className="destructive" href="/delete-account">Delete account</a>}</>}
 {section==="Login and security"&&(profile.admin?<p>This account is managed by the server.</p>:<div className="stack">
          <h2>Change email address</h2>
          <form onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const data=Object.fromEntries(new FormData(form));void run(async()=>{await api.call("account/change-email",data);form.reset();setPasswordStatus("Check your new email address for a confirmation link.")})}}>
           <label>New email address<input type="email" autoComplete="email" name="email" required/></label>
           <label>Confirm current password<input name="password" type="password" required autoComplete="current-password"/></label>
           <button disabled={busy} className="solid">Verify new address</button>
          </form>
          <h2>Change password</h2>
          <p>Verify your current password before choosing a new one.</p>
          <form
            noValidate
            onChange={() => {
              passwordDirty.current = true;
              dirty.current = true;
              setPasswordStatus("");
            }}
            onReset={() => {
              setPasswordIssue("");
              setPasswordStatus("");
              passwordDirty.current = false;
              dirty.current = false;
            }}
            onSubmit={(e) => {
              e.preventDefault();
              if (busy) return;
              const form = e.currentTarget;
              const currentPassword = (
                form.elements.namedItem("currentPassword") as HTMLInputElement
              ).value;
              const newPassword = (
                form.elements.namedItem("newPassword") as HTMLInputElement
              ).value;
              const confirmation = (
                form.elements.namedItem("confirmPassword") as HTMLInputElement
              ).value;
              const problem = !currentPassword
                ? "Enter your current password."
                : credentialIssue("password", newPassword) ||
                  (newPassword === currentPassword
                    ? "Choose a new password different from your current password."
                    : confirmation !== newPassword
                      ? "Passwords do not match."
                      : "");
              setPasswordIssue(problem);
              if (problem) return;
              void run(() =>
                api
                  .call("password", { currentPassword, newPassword })
                  .then(() => {
                    form.reset();
                    setPasswordStatus("Check your email to confirm the password change.");
                  }),
              );
            }}
          >
            <label>
              Current password
              <input
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                aria-label="Current password"
                maxLength={72}
                required
                aria-invalid={!!passwordIssue}
                aria-describedby={passwordIssue ? "password-error" : undefined}
              />
            </label>
            <label>
              New password
              <input
                name="newPassword"
                type="password"
                autoComplete="new-password"
                aria-label="New password"
                minLength={10}
                maxLength={72}
                required
                aria-invalid={!!passwordIssue}
                aria-describedby={passwordIssue ? "password-error" : undefined}
              />
            </label>
            <label>
              Confirm new password
              <input
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                aria-label="Confirm new password"
                minLength={10}
                maxLength={72}
                aria-invalid={!!passwordIssue}
                aria-describedby={passwordIssue ? "password-error" : undefined}
                required
              />
            </label>
            <small>Use at least 10 characters and no more than 72 bytes.</small>
            {passwordIssue && (
              <small role="alert" id="password-error">
                {passwordIssue}
              </small>
            )}
            {passwordStatus && <small role="status">{passwordStatus}</small>}
            <div className="formActions">
              <button type="reset" className="link" disabled={busy}>
                Clear
              </button>
              <button className="primary" disabled={busy}>
                {busy ? "Updating…" : "Update password"}
              </button>
            </div>
          </form>
 </div>)}
 {section==="Appearance"&&<><h3>Color theme</h3>
        <Segments
          options={["System", "Light", "Dark"]}
          current={
            profile.appearance === "dark"
              ? "Dark"
              : profile.appearance === "light"
                ? "Light"
                : "System"
          }
          set={(value) => {
            const appearance = value.toLowerCase() as typeof profile.appearance;
            if (busy || profile.appearance === appearance) return;
            if (profile.admin) return setAppearance(appearance);
            void run(async () => {
              await api.call("appearance", { appearance });
              if (student) setAppearance(appearance);
            });
          }}
        />
        {collapse && (
          <button
            className="line"
            disabled={savingNav}
            aria-pressed={collapsed}
            onClick={() => {
              collapse(!collapsed);
            }}
          >
            Compact navigation <b>{collapsed ? "On" : "Off"}</b>
          </button>
        )}
</>}</section></div>
}
