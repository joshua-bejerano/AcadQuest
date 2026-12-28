import { client } from "../../../../packages/shared/client";
export const serverUrl = (
  import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, "") ||
    (import.meta.env.DEV
      ? location.protocol + "//" + location.hostname + ":4000"
      : location.origin)
);
const endpoint=new URL(serverUrl);
if(endpoint.pathname!=="/"||endpoint.search||endpoint.hash||endpoint.username||endpoint.password||(import.meta.env.PROD&&location.protocol==="https:"&&endpoint.protocol!=="https:"))throw Error("Check the API origin.");
export const api = client(endpoint.origin);
