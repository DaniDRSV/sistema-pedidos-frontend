import { useContext, useEffect, useRef, useState } from "react";
import { AuthContext } from "../context/AuthContext";
import { getSocket } from "../services/socket";

export default function useOrderEvents({ onCreated, onUpdated } = {}) {
  const { token } = useContext(AuthContext);
  const handlers = useRef({ onCreated, onUpdated });
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    handlers.current = { onCreated, onUpdated };
  });

  useEffect(() => {
    const socket = getSocket(token);
    if (!socket) return undefined;

    const handleConnect = () => setConnected(true);
    const handleDisconnect = () => setConnected(false);
    const handleCreated = (event) => handlers.current.onCreated?.(event.order, event);
    const handleUpdated = (event) => handlers.current.onUpdated?.(event.order, event);

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("order:created", handleCreated);
    socket.on("order:updated", handleUpdated);
    if (socket.connected) window.setTimeout(handleConnect, 0);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("order:created", handleCreated);
      socket.off("order:updated", handleUpdated);
    };
  }, [token]);

  return connected;
}
