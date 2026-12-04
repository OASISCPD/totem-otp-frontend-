import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import App from "./App.tsx";

const queryClient = new QueryClient();

// Prevent keyboard zoom shortcuts
if (typeof window !== "undefined") {
  // Prevent Ctrl + +/- keys and other zoom shortcuts
  window.addEventListener("keydown", (e) => {
    if (
      e.ctrlKey &&
      (e.key === "+" ||
        e.key === "-" ||
        e.key === "=" ||
        e.key === "0" ||
        e.key === "8" ||
        e.key === "9")
    ) {
      e.preventDefault();
    }
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
);
