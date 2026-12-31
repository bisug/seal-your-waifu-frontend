import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { bootLegacyApp } from "./legacy/boot";

const root = createRoot(document.getElementById("root")!);
root.render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Boot the existing app logic after React mounts the shell.
queueMicrotask(() => {
  void bootLegacyApp();
});
