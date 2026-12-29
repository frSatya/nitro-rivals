const express = require('express');
const http = require('http');
const os = require('os');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(express.static('public'));
app.get('/health', (req, res) => res.status(200).send('OK'));

const rooms = {};

io.on('connection', (socket) => {
  let currentRoom = null;

  socket.on('joinGame', (data) => {
    if (data.mode === 'solo') currentRoom = 'solo_' + socket.id;
    else if (data.mode === 'friends' && data.roomCode) currentRoom = 'room_' + data.roomCode.toUpperCase();
    else currentRoom = 'public_world';

    socket.join(currentRoom);
    if (!rooms[currentRoom]) rooms[currentRoom] = {};

    const spawns = { metro: { x: 0, z: 40 }, suburb: { x: 720, z: 80 }, harbor: { x: 640, z: -320 }, tech: { x: -480, z: 320 } };
    const sp = spawns[data.city] || spawns.metro;

    rooms[currentRoom][socket.id] = {
      id: socket.id,
      name: (data.name || 'Racer').slice(0, 14),
      carType: data.carType || 'supercar',
      color: data.color || '#dc2626',
      x: sp.x + (Math.random() - 0.5) * 8, y: 0, z: sp.z + (Math.random() - 0.5) * 8, rotY: 0, speed: 0
    };

    socket.emit('currentPlayers', rooms[currentRoom]);
    socket.to(currentRoom).emit('newPlayer', rooms[currentRoom][socket.id]);
  });

  socket.on('playerMovement', (data) => {
    if (currentRoom && rooms[currentRoom] && rooms[currentRoom][socket.id]) {
      Object.assign(rooms[currentRoom][socket.id], { x: data.x, y: data.y, z: data.z, rotY: data.rotY, speed: data.speed });
      socket.to(currentRoom).emit('playerMoved', rooms[currentRoom][socket.id]);
    }
  });

  socket.on('disconnect', () => {
    if (currentRoom && rooms[currentRoom] && rooms[currentRoom][socket.id]) {
      delete rooms[currentRoom][socket.id];
      io.to(currentRoom).emit('playerDisconnected', socket.id);
      if (Object.keys(rooms[currentRoom]).length === 0) delete rooms[currentRoom];
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚀 SERVER RUNNING ON PORT ${PORT} | Open: http://localhost:${PORT}`);
  try {
    const nets = os.networkInterfaces();
    for (const n of Object.keys(nets)) for (const net of nets[n])
      if (net.family === 'IPv4' && !net.internal) console.log(`👥 Hotspot Link: http://${net.address}:${PORT}`);
  } catch (e) {}
});
