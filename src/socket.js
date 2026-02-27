import { io } from "socket.io-client";

const SOCKET_URL = "http://localhost:3001"; // Should be updated for production

export const socket = io(SOCKET_URL, {
    autoConnect: false,
    transports: ['websocket'] // Force websocket for reliability in low coverage
});

export const joinRoom = (roomId, name, start, dest, geometry) => {
    socket.connect();
    socket.emit("join-session", { roomId, name, start, dest, geometry });
};

// Optimized compact updates
export const sendLocationUpdate = (lat, lng) => {
    if (socket.connected) {
        socket.emit("u", [lat, lng]);
    }
};

export const sendChatMessage = (text) => {
    if (socket.connected) {
        socket.emit("send-msg", text);
    }
};
