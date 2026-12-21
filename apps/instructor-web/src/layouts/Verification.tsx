import { useEffect, useState, type ReactNode } from "react";
import { Brand } from "./Navigation";
import { api } from "../services/api";
import type { useVerification } from "../../../../packages/shared/useVerification";

function Panel({title,children}:{title:string;children:ReactNode}){
  return <main className="entry verification">
    <article>
      <div className="authLabel"><Brand /></div>
      <div className="verificationBody" aria-live="polite">
        <h1>{title}</h1>
        {children}
      </div>
    </article>
  </main>
}
export function PendingVerification({state}:{state:ReturnType<typeof useVerification>}){
  return <Panel title="Check your email">
    <p>Open the verification link sent to <strong>{state.email}</strong>, then come back to sign in.</p>
    <p>Check your spam folder if it hasn’t arrived.</p>
    {state.notice && <p role="status">{state.notice}</p>}
    <button className="primary" onClick={state.back} disabled={state.sending}>Back to sign in</button>
    <button disabled={state.disabled} aria-busy={state.sending} onClick={state.resend}>{state.label}</button>
  </Panel>
}

const titles = {
  checking:"Verifying your email…",
  verified:"Email verified",
  expired:"Verification link expired",
  invalid:"Invalid or already used link",
  error:"Couldn’t verify your email",
};
type Result = {status:keyof typeof titles;teacher?:boolean};
export function VerifyEmail() {
  const [token]=useState(()=>location.hash.slice(1));
  const [result,setResult]=useState<Result>({status:"checking"});
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    history.replaceState(null,"",location.pathname);
    if (!/^[a-f0-9]{64}$/.test(token)) return setResult({status:"invalid"});
    setResult({status:"checking"});
    api.call("verify-email",{token},false).then(setResult,()=>setResult({status:"error"}));
  },[token,attempt]);
  const {status,teacher}=result;
  return <Panel title={titles[status]}>
    {status==="verified" && <p>{teacher?"Your instructor account is ready. Sign in to continue.":"Return to the AcadQuest app and sign in to start learning."}</p>}
    {(status==="expired"||status==="invalid") && <p>Use your latest email link or sign in on your device to request a new one. If you’ve already verified, you can sign in normally.</p>}
    {status==="error" && <button onClick={()=>retry(x=>x+1)}>Try again</button>}
    {status!=="checking" && (teacher ? <a href="/login" className="primary">Sign in</a> : <a href="/">Return to AcadQuest</a>)}
  </Panel>;
}
