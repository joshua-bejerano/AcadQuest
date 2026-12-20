// This module runs in both the instructor iframe and the native WebView.
import { getDocument, GlobalWorkerOptions } from "./pdf.mjs";
GlobalWorkerOptions.workerSrc = "/api/v1/pdfjs/pdf.worker.mjs";

const viewport = document.querySelector("main");
let canvas = document.querySelector("canvas");
const byId = (id) => document.getElementById(id);
const mode = byId("scale");
const status = byId("status");
const native = window.ReactNativeWebView;
const notify = (type) => {
  if (native) native.postMessage(type);
  else window.parent.postMessage(type, "*");
};
let pdf,
  task,
  pageNumber = 1,
  zoom = 1,
  generation = 0;
function error(message) {
  canvas.hidden = true;
  status.hidden = false;
  status.textContent = message;
  status.setAttribute("role", "alert");
  const retry = document.createElement("button");
  retry.textContent = "Retry";
  retry.onclick = () => notify("retry");
  status.append(retry);
}
async function render(reset = false) {
  if (!pdf) return;
  const id = ++generation;
  task?.cancel();
  try {
    const page = await pdf.getPage(pageNumber);
    if (id !== generation) return;
    // PDF units are 1/72 inch. PDF.js applies the page's rotation and UserUnit.
    const unit = 96 / 72;
    const natural = page.getViewport({ scale: unit });
    const width = (viewport.clientWidth - 24) / natural.width;
    const height = (viewport.clientHeight - 24) / natural.height;
    if (mode.value === "page") zoom = Math.min(width, height);
    else if (mode.value === "width") zoom = width;
    else if (mode.value === "actual") zoom = 1;
    if (zoom <= 0) return;
    const view = page.getViewport({ scale: unit * zoom });
    const ratio = Math.min(
      devicePixelRatio || 1,
      Math.sqrt(15000000 / (view.width * view.height)),
      8192 / Math.max(view.width, view.height),
    );
    // Keep the last complete page visible while a new size renders.
    const next = document.createElement("canvas");
    next.width = Math.ceil(view.width * ratio);
    next.height = Math.ceil(view.height * ratio);
    next.style.width = view.width + "px";
    next.style.height = view.height + "px";
    next.setAttribute(
      "aria-label",
      "Page " + pageNumber + " of " + pdf.numPages,
    );
    next.hidden = false;
    task = page.render({
      canvas: next,
      viewport: view,
      transform: [ratio, 0, 0, ratio, 0, 0],
    });
    await task.promise;
    if (id !== generation) return;
    status.hidden = true;
    canvas.replaceWith(next);
    canvas = next;
    if (reset) viewport.scrollTo(0, 0);
    byId("count").textContent = pageNumber + " / " + pdf.numPages;
    byId("percent").textContent = Math.round(zoom * 100) + "%";
    byId("previous").disabled = pageNumber === 1;
    byId("next").disabled = pageNumber === pdf.numPages;
    byId("minus").disabled = zoom <= 0.01;
    byId("plus").disabled = zoom >= 8;
    canvas.dataset.rendered = String(pageNumber);
  } catch (e) {
    if (id === generation && e.name !== "RenderingCancelledException")
      error("Unable to render this page.");
  }
}
function turn(delta) {
  if (!pdf || pageNumber + delta < 1 || pageNumber + delta > pdf.numPages)
    return;
  pageNumber += delta;
  render(true);
}
function adjust(multiplier) {
  mode.value = "custom";
  zoom = Math.max(0.01, Math.min(8, zoom * multiplier));
  render();
}
byId("previous").onclick = () => turn(-1);
byId("next").onclick = () => turn(1);
byId("minus").onclick = () => adjust(0.8);
byId("plus").onclick = () => adjust(1.25);
mode.onchange = () => render(true);
byId("download").onclick = () => notify("download");
let expanded = false;
byId("fullscreen").onclick = () => {
  expanded = !expanded;
  byId("fullscreen").setAttribute("aria-pressed", String(expanded));
  byId("fullscreen").title = expanded ? "Exit full screen" : "Full screen";
  notify("fullscreen");
};
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && expanded) byId("fullscreen").click();
});
new ResizeObserver(() => render()).observe(viewport);
try {
  const response = await fetch(location.pathname + "?inline=1");
  if (!response.ok) throw new Error((await response.json()).error);
  pdf = await getDocument({
    data: await response.arrayBuffer(),
    cMapUrl: "/api/v1/pdfjs/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "/api/v1/pdfjs/standard_fonts/",
    isEvalSupported: false,
    useWasm: false,
  }).promise;
  await render(true);
} catch (e) {
  error(
    e.message?.startsWith("LibreOffice")
      ? e.message
      : "Document unavailable. Check access or download the original.",
  );
}
