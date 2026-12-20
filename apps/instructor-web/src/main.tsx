import { createRoot } from "react-dom/client";
import { Portal } from "./Portal";
import { applyAppearance, currentAppearance } from "./theme";
import "./styles/style.css";
import "./styles/records.css";
applyAppearance(currentAppearance());
createRoot(document.getElementById("root")!).render(<Portal />);
