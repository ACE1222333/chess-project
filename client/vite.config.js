import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Listen on the LAN interface too (not just localhost) so phones on the
    // same Wi-Fi can reach the dev server at http://<your-laptop-IP>:5173.
    host: true,
    // Proxy API calls to the Express server during development so the
    // frontend can use relative "/api/..." URLs without CORS headaches.
    proxy: {
      "/api": {
        target: "http://localhost:4000",
        changeOrigin: true,
      },
      // Proxy the Socket.IO connection (incl. websocket upgrade) to the backend
      // so the client connects same-origin and the auth cookie is sent.
      "/socket.io": {
        target: "http://localhost:4000",
        changeOrigin: true,
        ws: true,
      },
    },
  },
});
