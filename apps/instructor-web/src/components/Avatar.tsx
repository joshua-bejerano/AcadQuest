import { useEffect, useState } from "react";
import { api } from "../services/api";
const requests=new Map<string,Promise<{uri:string}>>();
function photoRequest(photo:string){
 const key=api.profile()?.id+":"+photo;
 let work=requests.get(key);
 if(!work){
  work=api.call("photos/"+encodeURIComponent(photo)).finally(()=>requests.delete(key));
  requests.set(key,work);
 }
 return work;
}
export function Avatar({ name, photo }: { name: string; photo?: string }) {
  const [image, set] = useState<{ photo: string; uri: string }>();
  useEffect(() => {
    if (!photo) return;
    let live=true;
    void photoRequest(photo).then(({uri})=>{if(live)set({photo,uri})}).catch(()=>{});
    return ()=>{live=false};
  }, [photo]);
  return (
    <span className="avatar" aria-hidden>
      {photo && image?.photo === photo ? (
        <img
          src={image.uri}
          alt=""
          style={{
            width: "100%",
            height: "100%",
            borderRadius: "50%",
            objectFit: "cover",
          }}
        />
      ) : (
        name.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]).join("").toUpperCase()
      )}
    </span>
  );
}
