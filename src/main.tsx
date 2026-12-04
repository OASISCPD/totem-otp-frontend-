import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { OtpDemo } from "./otp-demo/OtpDemo";
import "./index.css";

const queryClient = new QueryClient();

window.addEventListener("keydown", (event) => {
  if (event.ctrlKey && ["+", "-", "=", "0", "8", "9"].includes(event.key)) {
    event.preventDefault();
  }
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <OtpDemo />
    </QueryClientProvider>
  </StrictMode>,
);
