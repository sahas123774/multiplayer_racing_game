import { io } from "socket.io-client";

export const socket = io(
  import.meta.env.VITE_SERVER_URL ||
    (import.meta.env.DEV ? "http://localhost:3000" : undefined),
  { transports: ["websocket", "polling"], tryAllTransports: true },
);
