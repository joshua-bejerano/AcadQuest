import { RoleBadge } from "../components/RoleBadge";
import { Skeleton } from "../layouts/Loading";
import {useState,useEffect,useMemo} from "react";
import {ChevronLeft,ChevronRight} from "lucide-react";
import type {Room} from "../../../../packages/shared";
import {workspaceSearch,type Destination,type SearchPage} from "../../../../packages/shared/search";
import {roleOf,type DirectoryUser} from "../../../../packages/shared/community";
import {filters,resultLink,searchURL} from "../components/Explore";
import {api} from "../services/api";
import {Avatar} from "../components/Avatar";
import {Tile,Clay} from "../components/Discovery";
import {Dialog,Segments} from "../components/Controls";
import {Profile} from "./Community";

export function SearchResultsPage({rooms,student=false}:{rooms:Room[];student?:boolean}){
 const page=Math.max(1,Number.parseInt(new URLSearchParams(location.search).get("page")||"1")||1);
 const [people,set]=useState<{items:DirectoryUser[];more:boolean}>(),[results,show]=useState<SearchPage<Destination>>(),[error,fail]=useState(""),[preview,view]=useState("");
 const users=filters.scope==="users";
 const source=useMemo(()=>workspaceSearch(rooms,!student),[rooms,student]);
 useEffect(()=>{
 const c=new AbortController();
 if(!users&&(filters.room||filters.category||filters.q.length<2)){
 const selected=filters.category?[filters.category]:source.shortcuts!.map(x=>x.label);
 const matches=(filters.q?source.all!(filters.q):selected.flatMap(key=>source.all!(key).filter(x=>x.value.section===key))).filter(x=>selected.includes(x.value.section)&&(!filters.room||filters.room===x.value.room));
 show({results:matches.slice((page-1)*10,page*10),page,count:matches.length,pageSize:10});return
 }
 const path=users?"users?"+new URLSearchParams({q:filters.q,role:filters.role,page:String(page)}):"search?q="+encodeURIComponent(filters.q)+"&page="+page;
 api.call(path,undefined,true,c.signal).then(data=>{if(!c.signal.aborted){if(users)set(data);else show(data)}}).catch(e=>{if(!c.signal.aborted)fail(e.message)});
 return ()=>c.abort()
 },[users,page,source]);
 const count=people?.items.length??results?.count;
 const more=people?.more??(results&&results.count>page*results.pageSize);
 return <>
 <div className="spread"><Segments options={["Academic content","Users"]} current={users?"Users":"Academic content"} set={value=>location.assign(searchURL({...filters,scope:value==="Users"?"users":"content"}))}/>
 </div>
 <h1>{users?"People":"Academic content"}{filters.q&&" matching “"+filters.q+"”"}</h1>
 {error?<p role="alert">{error}</p>:count===undefined?<Skeleton label="Searching" />:<>
 <small aria-live="polite">{count} {count===1?"result":"results"}{users?" on this page":""} · Page {page}</small>
 {!count&&<div className="empty"><Clay name="folder"/><h2>No results found</h2><a href={users?"/search?scope=users":"/search"}>Clear search</a></div>}
 <div className="listings">{results?.results.map(x=><Tile key={resultLink(x.value,student)} name={x.title} detail={x.detail} kind={x.value.section} product={x.value.section==="Rewards"?rooms.find(r=>r.id===x.value.room)?.rewards.find(r=>r.id===x.value.id)?.file:undefined} url={resultLink(x.value,student)}/>)}{people?.items.map(p=><button key={p.id} className="personCard" onClick={()=>view(p.id)}><Avatar {...p}/><strong>{p.name} <RoleBadge role={roleOf(p)}/></strong><small>{p.shared} shared classes</small></button>)}</div>
 {(page>1||more)&&<nav className="pages" aria-label="Search pages">{page>1&&<a className="chip" aria-label="Previous page" href={searchURL(filters,page-1)}><ChevronLeft/></a>}{page}{more&&<a className="chip" aria-label="Next page" href={searchURL(filters,page+1)}><ChevronRight/></a>}</nav>}</>}
 {preview&&<Dialog title="Profile" close={()=>view("")}><Profile path={"users/"+preview} preview/></Dialog>}
 </>
}
