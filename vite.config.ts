import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: "/",
  build: {
    outDir: "../backend/dist",
    emptyOutDir: true,
  },
  server: {
    host: true, // escucha en 0.0.0.0, accesible desde la red (ej: 10.3.51.132)
    port: 5173,
    strictPort: true,
    allowedHosts: [".ngrok-free.dev", "10.3.51.190", "localhost"],
  },
});
