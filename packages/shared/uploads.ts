export type Attachment = {
  name: string;
  size: number;
  uri?: string;
  data: Blob;
  type: string;
};
export type Change = Attachment | null | undefined;
export const materialAccept = ".pdf,.png,.jpg,.jpeg";
export function fileIssue(
  name: string,
  size: number,
  accept = materialAccept,
  mb = 8,
) {
  const ext = name.split(".").pop()?.toLowerCase();
  if (!accept.split(",").includes("." + ext))
    return "Choose a file ending in " + accept.split(",").join(", ") + ".";
  if (!size || size > mb * 1024 * 1024)
    return "Choose a non-empty file up to " + mb + " MB.";
  return "";
}
type Progress = (percent: number) => void;
const progress = new WeakMap<FormData, Progress>();
export function track(data: FormData, update: Progress) {
  progress.set(data, update);
  return data;
}
export function withFile(payload: object, change: Change, update: Progress) {
  if (change === undefined) return payload;
  if (change === null) return { ...payload, removeFile: true };
  const form = new FormData();
  form.append("payload", JSON.stringify(payload));
  form.append("file", change.data, change.name);
  return track(form, update);
}
export function send(url: string, options: RequestInit) {
  const data = options.body;
  if (
    !(data instanceof FormData) ||
    !progress.has(data) ||
    typeof XMLHttpRequest === "undefined"
  )
    return fetch(url, options);
  const notify = progress.get(data)!;
  return new Promise<Response>((resolve, reject) => {
    const req = new XMLHttpRequest();
    req.open("POST", url);
    req.withCredentials = options.credentials === "include";
    req.setRequestHeader(
      "Authorization",
      (options.headers as Record<string, string>).Authorization,
    );
    req.upload.onprogress = (e) => {
      if (e.lengthComputable) notify(Math.round((100 * e.loaded) / e.total));
    };
    req.onerror =
      req.ontimeout =
      req.onabort =
        () => reject(Error("Interrupted upload"));
    req.onload = () =>
      resolve(new Response(req.responseText, { status: req.status }));
    req.onloadend = () => notify(0);
    notify(1);
    req.send(data);
  });
}
