import React from "react";
import ReactDOM from "react-dom/client";
import "./styles/theme.css";
import "./styles/wenkai.css";
import { App } from "./App";
import { startAppUpdates } from "./infrastructure/pwa/appUpdates";

startAppUpdates();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
