import { useSyncExternalStore } from "react";

const sizes = {
  mobile: matchMedia("(max-width: 760px)"),
  wide: matchMedia("(min-width: 1100px)"),
};
export function useViewport(size: keyof typeof sizes) {
 const media=sizes[size];
 return useSyncExternalStore(notify=>{
 media.addEventListener("change",notify);
 return ()=>media.removeEventListener("change",notify);
 },()=>media.matches)
}
