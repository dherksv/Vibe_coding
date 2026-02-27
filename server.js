import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// Store session data: { roomId: { users: { socketId: { name, lat, lng } }, destination: { lat, lng } } }
const sessions = {};

io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('join-session', ({ roomId, name, start, dest, geometry }) => {
        socket.join(roomId);

        if (!sessions[roomId]) {
            sessions[roomId] = {
                users: {},
                destination: dest || { lat: 12.9716, lng: 77.5946 },
                startPoint: start || { lat: 12.9279, lng: 77.6271 },
                geometry: geometry || []
            };
        }

        const initialLat = start ? start.lat : sessions[roomId].startPoint.lat;
        const initialLng = start ? start.lng : sessions[roomId].startPoint.lng;
        sessions[roomId].users[socket.id] = { name, lat: initialLat, lng: initialLng };

        // Send current state to the new user
        socket.emit('init-state', sessions[roomId]);

        // Notify others
        socket.to(roomId).emit('user-joined', { id: socket.id, name });
    });

    // Optimized location update (compact array)
    socket.on('u', (data) => {
        const roomId = Array.from(socket.rooms)[1]; // Get the room ID
        if (roomId && sessions[roomId] && sessions[roomId].users[socket.id]) {
            const [lat, lng] = data;
            sessions[roomId].users[socket.id].lat = lat;
            sessions[roomId].users[socket.id].lng = lng;

            // Throttled broadcast (done via client-side throttling or server interval)
            // Here we just relay immediately, but client throttles sends
            socket.to(roomId).emit('v', [socket.id, lat, lng]);
        }
    });

    socket.on('send-msg', (msg) => {
        const roomId = Array.from(socket.rooms)[1];
        if (roomId) {
            const name = sessions[roomId]?.users[socket.id]?.name || 'Unknown';
            io.to(roomId).emit('new-msg', { name, text: msg, time: Date.now() });
        }
    });

    socket.on('disconnecting', () => {
        for (const roomId of socket.rooms) {
            if (sessions[roomId] && sessions[roomId].users[socket.id]) {
                delete sessions[roomId].users[socket.id];
                socket.to(roomId).emit('user-left', socket.id);

                if (Object.keys(sessions[roomId].users).length === 0) {
                    delete sessions[roomId];
                }
            }
        }
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
    });
});

const PORT = 3001;
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
