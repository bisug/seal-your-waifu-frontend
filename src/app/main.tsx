import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./styles/index.css";
import { bootLegacyApp } from "./bootstrap/boot.ts";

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
