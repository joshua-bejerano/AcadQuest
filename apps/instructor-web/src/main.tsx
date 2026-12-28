import { VerifyEmail } from "./layouts/Verification";
import { resolvePage } from "./routes/routes";
import { createRoot } from "react-dom/client";
import { applyAppearance, currentAppearance } from "./theme";

applyAppearance(currentAppearance());
const viewport = window.visualViewport;
if (viewport) {
  const measure = () =>
    document.documentElement.style.setProperty(
      "--visible-height",
      viewport.height + "px",
    );
  measure();
  viewport.addEventListener("resize", measure);
}
const page = resolvePage(location.pathname)?.page;
// The animated landing preview has its own frozen desktop components and CSS.
const landing = page === "Landing" && location.hash !== "#sign-in";
const confirming =
  page === "Verify email" || (page === "Delete account" && !!location.hash);
const workspace = confirming ? undefined : import("./Portal");
const styles = landing
  ? import("./styles/style.css")
  : import("./styles/app.css");
void styles
  .then(() => import("./styles/records.css"))
  .then(async () => {
    if(!landing){
      const { Processing }=await import("./components/Processing");
      createRoot(document.body.appendChild(document.createElement("div"))).render(<Processing/>);
    }
    const root = createRoot(document.getElementById("root")!);
    if (!workspace) {
      root.render(<VerifyEmail />);
      return;
    }
    const { Portal } = await workspace;
    if (page === "Delete account") {
      // Mail clients can reuse the tab where the user requested deletion.
      // Fragment-only navigation does not reload the document.
      function reviewDeletion() {
        if (!location.hash) return;
        window.removeEventListener("hashchange", reviewDeletion);
        root.render(<VerifyEmail />);
      }
      window.addEventListener("hashchange", reviewDeletion);
    }
    root.render(<Portal />);
  });
