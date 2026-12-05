import { io } from "socket.io-client";
import { API_URL, newCorrelationId } from "./api";

const SOCKET_URL = API_URL.replace(/\/api\/?$/, "");

let socket = null;
let currentToken = null;

export const getSocket = (token) => {
  if (!token) return null;
  if (socket && currentToken === token) return socket;

  socket?.disconnect();
  currentToken = token;
  socket = io(SOCKET_URL, {
    auth: { token, correlationId: newCorrelationId() },
    transports: ["websocket", "polling"],
  });
  return socket;
};

export const disconnectSocket = () => {
  socket?.disconnect();
  socket = null;
  currentToken = null;
};
