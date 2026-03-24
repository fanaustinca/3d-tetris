const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const path = require('path');
const GameRoom = require('./game-room');

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const PORT = process.env.PORT || 8080;
const rooms = new Map(); // roomId -> GameRoom
const playerRooms = new Map(); // socketId -> roomId

// Serve Angular app
app.use(express.static(path.join(__dirname, '../dist/3d-tetris/browser')));

io.on('connection', (socket) => {
  console.log(`Player connected: ${socket.id}`);

  socket.on('create_room', ({ playerName }) => {
    const roomId = generateRoomId();
    const room = new GameRoom(roomId);
    room.addPlayer({ id: socket.id, name: playerName });
    rooms.set(roomId, room);
    playerRooms.set(socket.id, roomId);
    socket.join(roomId);
    socket.emit('room_joined', { room: toRoomInfo(room) });
    console.log(`Room created: ${roomId} by ${playerName}`);
  });

  socket.on('join_room', ({ roomId, playerName }) => {
    const room = rooms.get(roomId);
    if (!room) {
      socket.emit('error', { message: 'Room not found' });
      return;
    }
    if (room.players.length >= 2) {
      socket.emit('error', { message: 'Room is full' });
      return;
    }
    room.addPlayer({ id: socket.id, name: playerName });
    playerRooms.set(socket.id, roomId);
    socket.join(roomId);
    io.to(roomId).emit('player_joined', { room: toRoomInfo(room) });
    console.log(`Player ${playerName} joined room ${roomId}`);

    if (room.players.length === 2) {
      room.initGame();
      io.to(roomId).emit('game_start', {
        gameState: room.gameState,
        currentTurn: room.currentTurn
      });
      console.log(`Game started in room ${roomId}`);
    }
  });

  socket.on('move', ({ dx, dy }) => {
    const room = getRoomForPlayer(socket.id);
    if (!room || room.currentTurn !== socket.id) return;
    if (room.applyMove(dx, dy)) {
      io.to(room.id).emit('game_update', {
        gameState: room.gameState,
        currentTurn: room.currentTurn
      });
    }
  });

  socket.on('rotate', ({ axis, dir }) => {
    const room = getRoomForPlayer(socket.id);
    if (!room || room.currentTurn !== socket.id) return;
    room.applyRotate(axis, dir);
    io.to(room.id).emit('game_update', {
      gameState: room.gameState,
      currentTurn: room.currentTurn
    });
  });

  socket.on('drop', () => {
    const room = getRoomForPlayer(socket.id);
    if (!room || room.currentTurn !== socket.id) return;
    const result = room.applyDrop();
    if (result.gameOver) {
      io.to(room.id).emit('game_over', {
        scores: { score: room.gameState.score }
      });
    } else {
      io.to(room.id).emit('game_update', {
        gameState: room.gameState,
        currentTurn: room.currentTurn
      });
    }
  });

  socket.on('disconnect', () => {
    console.log(`Player disconnected: ${socket.id}`);
    const roomId = playerRooms.get(socket.id);
    if (roomId) {
      const room = rooms.get(roomId);
      if (room) {
        room.removePlayer(socket.id);
        if (room.players.length === 0) {
          rooms.delete(roomId);
          console.log(`Room ${roomId} deleted (empty)`);
        } else {
          io.to(roomId).emit('player_left', { playerId: socket.id });
        }
      }
      playerRooms.delete(socket.id);
    }
  });
});

function generateRoomId() {
  return Math.random().toString(36).substr(2, 6).toUpperCase();
}

function toRoomInfo(room) {
  return {
    id: room.id,
    players: room.players,
    currentTurn: room.currentTurn,
    gameState: room.gameState
  };
}

function getRoomForPlayer(socketId) {
  const roomId = playerRooms.get(socketId);
  return roomId ? rooms.get(roomId) : null;
}

// Fallback: serve index.html for any non-API route (SPA support)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../dist/3d-tetris/browser/index.html'));
});

httpServer.listen(PORT, () => {
  console.log(`3D Tetris server running on port ${PORT}`);
});
