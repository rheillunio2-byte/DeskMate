import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";

// The overlay window is transparent, so its document must not paint a background.
if (window.location.hash === "#/overlay") document.documentElement.classList.add("overlay-route");

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode><App /></React.StrictMode>
);
