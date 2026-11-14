import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

const rootElement = document.getElementById("root")!;
// Drop the crawler-only copy and show the app. The logo loader stays until the app has painted.
rootElement.innerHTML = "";
rootElement.classList.remove("prerender");
createRoot(rootElement).render(<App />);
requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById("boot-loader")?.remove()));
