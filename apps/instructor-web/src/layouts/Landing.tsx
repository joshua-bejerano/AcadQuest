import {tools} from "../../../../packages/shared/learningTools";
import {useEffect,useRef,useState, type CSSProperties,type ReactNode} from "react";
import {ArrowUpRight,ArrowRight,Check,Pause,Play} from "lucide-react";
import {markUrl} from "../../../../packages/shared/brand";
import {blues} from "../../../../packages/shared/design";
import {Dialog} from "../components/Controls";
import attendance from "../../../mobile/assets/clay/calendar.png";
import activity from "../../../mobile/assets/clay/notebook.png";
import messages from "../../../mobile/assets/clay/chat.png";
import exam from "../../../mobile/assets/clay/quiz.png";
import {Footer} from "./Footer";
import "../styles/landing.css";

const previews=import.meta.glob<string>("../assets/showcase/*.webp",{eager:true,import:"default"});
const asset=(key:string)=>previews["../assets/showcase/"+key+".webp"];
const faces=["berry","petal","square","spark","drop","orange","leaf","ruby","cloud","cream","diamond","mint"];
const tops=["Your class is ready!","Midterm quiz","25 points earned"];
const start="/login#register";
const custom=(vars:Record<string,string|number>)=>vars as CSSProperties;

function Buddy({id,icon}:{id:number;icon?:string}){
 const art=tools[id%6][1];
 return <span aria-hidden className={"buddy "+faces[id]}><span className="feet"/><span className="mover">
 <span className="arms"/><span className="shape"/><span className="face"><i/><i/><b/></span>
 <img className="prop" alt="" src={icon??asset(art)}/></span></span>;
}
function Parade({small=false}:{small?:boolean}){
 return <div aria-hidden className={small?"parade mini":"parade"}>
 {(small?[0,1,5,6,2,7,9]:[9,7,8,6,3,4,1,0,2,5,10,1,11]).map((id,i)=>{
 const bubble=small?-1:[7,8,5].indexOf(i);
 return <div key={i} style={custom({"--i":i})}><Buddy id={id}/>{bubble>=0&&<span className="speech" style={custom({"--beat":bubble})}>{tops[bubble]}</span>}</div>
 })}
 </div>
}
function Heading({tag,children,detail}:{tag:string;children:ReactNode;detail:string}){
 return <div className="sectionIntro" data-enter=""><div><span className="micro">{tag}</span><h2>{children}</h2></div><p>{detail}</p></div>
}
function Preview({index,full=false}:{index:number;full?:boolean}){
 const [title,,screen]=tools[index];
 return <img loading="lazy" className={full?"appScreen":"crop"} src={asset(screen)} alt={title+" in Cogni"}/>;
}
function Walkthrough(){
 const [index,pick]=useState(0);
 return <section className="walk" data-enter="">
  <div className="studyStage" style={custom({"--t":index})}>
   <div key={index} className="studyPhone"><Preview full index={index}/></div>
   <Buddy id={index}/>
  </div>
  <div><span className="micro">Inside the app</span><h2>From first lesson<br/>to final score.</h2>
   <p>Choose a step to see the student view.</p>
   {tools.slice(0,4).map(([name,art,,title],i)=><button key={name} aria-pressed={index===i} onClick={()=>pick(i)}><img alt="" src={asset(art)}/>{title}<span aria-hidden/></button>)}
  </div>
 </section>
}
function Progress(){
 const [active,tick]=useState(-1);
 const root=useRef<HTMLElement>(null);
 useEffect(()=>{
  const el=root.current!;
  const motion=matchMedia("(prefers-reduced-motion:reduce)");
  let timer:number|undefined;
  const observer=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting||timer!==undefined)return;
    let n=0;timer=window.setInterval(()=>{
     if(el.closest("[data-paused=true]"))return;
     if(motion.matches)n=tools.length;
     tick(n++);
     if(n>tools.length)window.clearInterval(timer);
    },320);
  });
  observer.observe(el);
  return ()=>{observer.disconnect();window.clearInterval(timer)};
 },[]);
 return <section ref={root} className="report" data-enter="">
 <div><span className="micro">A day in Cogni</span><h2>One class.<br/> <em>One place.</em></h2><p>From the first reading to the reward you’ve been saving for, follow a sample day in Visual Design.</p><Buddy id={8} icon={asset("chart")}/></div>
 <div className="timeline"><strong>Visual Design · Example</strong>
 {["Joined Visual Design","Read Color and Contrast","Submitted Midterm Quiz","Checked quiz results","Viewed the merit leaderboard","Requested extra study time"].map((label,i)=>
 <div key={label} data-current={active===i} data-done={active>i}><img src={asset(tools[i][1])} alt=""/>{label}<Check aria-hidden size={16}/></div>)}</div>
 </section>
}
export default function Landing({downloads}:{downloads:ReactNode}){
 const [paused,pause]=useState(false);
 const [preview,open]=useState<number>();
 const root=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const observer=new IntersectionObserver(entries=>{
    for(const e of entries)if(e.isIntersecting){
       e.target.classList.add("arrived");observer.unobserve(e.target);
    }
  },{rootMargin:"0px 0px -4%"});
  root.current!.querySelectorAll("[data-enter]").forEach(el=>observer.observe(el));
  const visibility=new IntersectionObserver(entries=>entries.forEach(entry=>entry.target.toggleAttribute("data-rest",!entry.isIntersecting)),{rootMargin:"100px"});
  root.current!.querySelectorAll(".parade,.team,.ribbon,.extras,.paths,.walk,.report").forEach(el=>visibility.observe(el));
  return ()=>{observer.disconnect();visibility.disconnect()};
 },[]);
 return <div className="campus" ref={root} data-paused={paused} style={custom({"--sky":blues.sky,"--deep":blues.prussian})}>
 <header id="overview">
  <a className="wordmark" href="#overview"><img src={markUrl.light} alt=""/><img src={markUrl.dark} alt=""/>Cogni</a>
  <nav aria-label="Explore Cogni"><a href="#features">Features</a><a href="#learn">How it works</a><a href="#roles">For you</a><a href="#download">Download</a></nav>
  <div><a href="/login">Log in</a><a className="pill" href={start}>Get started</a></div>
 </header>
 <main>
  <section className="welcome">
   <div className="tag"><i/><i/><i/><i/>{tools.length} learning tools in one app</div>
   <h1><span><b>Every class.</b></span><span><b>One <mark>place.</mark></b></span></h1>
   <p>Pick up a lesson, test what you know and turn your progress into rewards. All in Cogni.</p>
   <div className="duo"><a className="pill" href="#features">Meet the tools <ArrowRight size={16}/></a><a className="pill paper" href="#learn">See how it works</a></div>
   <Parade/>
  </section>
  <div className="ribbon">
    <button aria-label={paused?"Resume animation":"Pause animation"} onClick={()=>pause(!paused)}>{paused?<Play size={14}/>:<Pause size={14}/>}</button>
    <strong>What’s inside</strong><div><div className="belt">{[0,1,2,3].map(n=><div key={n} aria-hidden={n!==0}>{tools.map(([title,art])=><span key={title}><img alt="" src={asset(art)}/>{title}</span>)}</div>)}</div></div>
  </div>
  <section id="learn">
   <Heading tag="How it works" detail="Join a class, open the lesson and see how you’re doing. Your work follows you between your phone and the web.">Ready before your<br/>next class starts.</Heading>
   <div className="steps" data-enter="">{[0,1,3].map((i,n)=><article key={i} style={custom({"--i":n})}><b>{n+1}</b><h3>{tools[i][3]}</h3><p>{tools[i][4]}</p><div><Preview index={i}/></div></article>)}</div>
  </section>
  <section id="features">
   <Heading tag="The toolkit" detail="Explore the tools that take you through a school day. Select one for a closer look at the app.">Six tools.<br/>One study routine.</Heading>
   <div className="team" data-enter="">{tools.map(([name,art,,title],i)=>
    <button key={name} style={custom({"--i":i})} onClick={()=>open(i)} aria-label={"Preview "+name}>
     <span className="role"><img alt="" src={asset(art)}/>{name}</span><Buddy id={i}/>
     <span className="plaque"><strong>{name}<small>{title}</small></strong><ArrowUpRight/></span>
    </button>)}</div>
   <div className="extras" data-enter="">{["Attendance","Activities","Messages","Examinations"].map((name,i)=><div key={name}><Buddy id={6+i} icon={[attendance,activity,messages,exam][i]}/>{name}</div>)}</div>
  </section>
  <Walkthrough/><Progress/>
  <section id="roles">
   <Heading tag="For you" detail="Sign in with your school account. Instructors receive an invitation from their administrator.">Your classroom.<br/>Your point of view.</Heading>
   <div className="paths" data-enter="">{[
    ["Students","Join classes","Take quizzes","Redeem points"],
    ["Instructors","Publish lessons","Review submissions","Manage grades"],
    ["Administrators","Invite instructors","Assign classes","Manage access"]
   ].map(([name,...items],i)=><article key={name} style={custom({"--i":i})}><h3>{name}</h3>{items.map(item=><p key={item}><Check size={16}/>{item}</p>)}<div>{[i,i+3,i+6].map(id=><Buddy key={id} id={id}/>)}</div><a className="pill" href={i?"/login":start}>{i?"Log in":"Create account"}</a></article>)}</div>
  </section>
  <section id="download" data-enter=""><h2>Take your classes<br/>with you.</h2><p>Stay connected to your classroom, wherever you study.</p>
    <div className="duo"><a className="pill" href={start}>Get started</a><a className="pill paper" href="/login">Log in</a></div>
    {downloads}<Parade small/>
  </section>
 </main>
 <Footer/>
 {preview!==undefined&&<Dialog title={tools[preview][0]} close={()=>open(undefined)}><div className="featureDemo"><Preview index={preview} full/><p>{tools[preview][4]}</p><a href={start} className="pill">Get started</a></div></Dialog>}
 </div>
}
