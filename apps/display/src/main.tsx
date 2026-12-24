import TerminalErrorBoundary from "./components/TerminalErrorBoundary";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <TerminalErrorBoundary><App /></TerminalErrorBoundary>
  </React.StrictMode>,
);
