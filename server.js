'use strict';

const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const { getFullRoleCatalog, MIN_PLAYERS, MAX_PLAYERS, MIN_ROUNDS, MAX_ROUNDS } = require('./game/roles');
const { RoomManager } = require('./game/roomManager');

const PORT = parseInt(process.env.PORT, 10) || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || '';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  maxHttpBufferSize: 1e6, // Safe limit for small compressed avatar data URLs (~120KB)
  pingInterval: 20000,
  pingTimeout: 25000,
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const roomManager = new RoomManager();
const AUDIO_DIR = path.join(__dirname, 'public', 'audio');
const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.m4a', '.webm'];

// Ensure audio directory exists
if (!fs.existsSync(AUDIO_DIR)) {
  fs.mkdirSync(AUDIO_DIR, { recursive: true });
}

app.use(express.json({ limit: '256kb' }));

// Serve Three.js from node_modules so the 3D scene works reliably without CDN failures
app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules', 'three', 'build')));

// Serve static frontend files
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0
}));

// Health check for Render.com / uptime monitors
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'kallanum-polisum',
    uptime: Math.floor(process.uptime())
  });
});

// Authoritative role hierarchy metadata for bilingual UI
app.get('/api/roles', (_req, res) => {
  res.json({
    ...getFullRoleCatalog(),
    minPlayers: MIN_PLAYERS,
    maxPlayers: MAX_PLAYERS,
    minRounds: MIN_ROUNDS,
    maxRounds: MAX_ROUNDS
  });
});

/**
 * Dynamic audio file manifest for custom sound effects in public/audio/.
 * Prefers .mp3 when multiple extensions exist for the same key (e.g., thief-caught.mp3).
 */
function scanAudioFiles() {
  const map = {};
  const priority = new Map();

  let files = [];
  try {
    files = fs.readdirSync(AUDIO_DIR);
  } catch {
    return map;
  }

  for (const filename of files) {
    const ext = path.extname(filename).toLowerCase();
    const extIdx = AUDIO_EXTENSIONS.indexOf(ext);
    if (extIdx === -1) continue;

    const baseKey = path.basename(filename, path.extname(filename)).toLowerCase();
    const currentPriority = priority.has(baseKey) ? priority.get(baseKey) : 999;

    if (extIdx < currentPriority) {
      priority.set(baseKey, extIdx);
      map[baseKey] = `/audio/${encodeURIComponent(filename)}`;
    }
  }
  return map;
}

app.get('/api/audio-files', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const files = scanAudioFiles();
  res.json({
    ok: true,
    files,
    supported: ['thief-caught', 'thief-escaped']
  });
});

// Optional server-owner admin overview endpoint (protected by ADMIN_KEY env var)
app.get('/api/admin/overview', (req, res) => {
  if (!ADMIN_KEY) {
    return res.status(403).json({
      ok: false,
      error: 'Set ADMIN_KEY environment variable on the server to enable global admin overview.'
    });
  }
  const provided = req.headers['x-admin-key'] || req.query.key;
  if (provided !== ADMIN_KEY) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }
  res.json({ ok: true, ...roomManager.getServerOverview() });
});

// Available preset realistic portraits discovered in public/avatars/
app.get('/api/avatars', (_req, res) => {
  const avatarsDir = path.join(__dirname, 'public', 'avatars');
  let list = [];
  try {
    list = fs
      .readdirSync(avatarsDir)
      .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
      .sort()
      .map((f) => `/avatars/${encodeURIComponent(f)}`);
  } catch {
    list = [];
  }
  res.json({ ok: true, avatars: list });
});

// Broadcast individualized state snapshot to every player in a room
function broadcastRoomState(room, eventName = 'room:state', extra = null) {
  if (!room) return;
  for (const player of room.players.values()) {
    if (!player.socketId || !player.connected) continue;
    const state = roomManager.getStateForPlayer(room, player.id);
    if (extra) {
      io.to(player.socketId).emit(eventName, { state, ...extra });
    } else {
      io.to(player.socketId).emit(eventName, state);
    }
  }
}

function broadcastToast(room, key, params = {}) {
  if (!room) return;
  io.to(room.code).emit('room:toast', { key, params });
}

io.on('connection', (socket) => {
  // Create a new 4-digit room
  socket.on('room:create', (payload = {}, ack) => {
    try {
      const result = roomManager.createRoom({
        socketId: socket.id,
        name: payload.name,
        avatar: payload.avatar,
        totalRounds: payload.totalRounds
      });

      if (result.error) {
        if (typeof ack === 'function') ack({ ok: false, error: result.error });
        return;
      }

      const { room, player, token } = result;
      socket.join(room.code);

      const state = roomManager.getStateForPlayer(room, player.id);
      if (typeof ack === 'function') {
        ack({ ok: true, roomCode: room.code, token, state });
      }
      broadcastRoomState(room);
    } catch (err) {
      console.error('room:create error:', err);
      if (typeof ack === 'function') ack({ ok: false, error: 'SERVER_ERROR' });
    }
  });

  // Join or reconnect to an existing room
  socket.on('room:join', (payload = {}, ack) => {
    try {
      const result = roomManager.joinRoom({
        socketId: socket.id,
        roomCode: payload.roomCode,
        name: payload.name,
        avatar: payload.avatar,
        token: payload.token
      });

      if (result.error) {
        if (typeof ack === 'function') ack({ ok: false, error: result.error });
        return;
      }

      const { room, player, token, reconnected } = result;
      socket.join(room.code);

      const state = roomManager.getStateForPlayer(room, player.id);
      if (typeof ack === 'function') {
        ack({ ok: true, roomCode: room.code, token, reconnected, state });
      }

      broadcastRoomState(room);
      if (reconnected) {
        broadcastToast(room, 'toastReconnected', { name: player.name });
      } else {
        broadcastToast(room, 'toastJoined', { name: player.name });
      }
    } catch (err) {
      console.error('room:join error:', err);
      if (typeof ack === 'function') ack({ ok: false, error: 'SERVER_ERROR' });
    }
  });

  // Update player profile (name / avatar)
  socket.on('player:updateProfile', (payload = {}, ack) => {
    const found = roomManager.getPlayerBySocket(socket.id);
    if (!found) return ack?.({ ok: false, error: 'NOT_IN_ROOM' });
    const res = roomManager.updateProfile(found.room, found.player, payload);
    if (res.error) return ack?.({ ok: false, error: res.error });
    broadcastRoomState(found.room);
    ack?.({ ok: true });
  });

  // Highlight player's seat softly when speaking / raising hand
  socket.on('player:speak', (payload = {}) => {
    const found = roomManager.getPlayerBySocket(socket.id);
    if (!found) return;
    roomManager.triggerSpeaking(found.room, found.player, payload.active !== false);
    broadcastRoomState(found.room);

    setTimeout(() => {
      const currentRoom = roomManager.getRoom(found.room.code);
      if (currentRoom) broadcastRoomState(currentRoom);
    }, 5200);
  });

  // Host updates room settings (rounds 1..10)
  socket.on('host:updateSettings', (payload = {}, ack) => {
    const found = roomManager.getPlayerBySocket(socket.id);
    if (!found) return ack?.({ ok: false, error: 'NOT_IN_ROOM' });
    const res = roomManager.updateSettings(found.room, found.player, payload);
    if (res.error) return ack?.({ ok: false, error: res.error });
    broadcastRoomState(found.room);
    ack?.({ ok: true, totalRounds: res.totalRounds });
  });

  // Host starts game
  socket.on('host:startGame', (_payload, ack) => {
    const found = roomManager.getPlayerBySocket(socket.id);
    if (!found) return ack?.({ ok: false, error: 'NOT_IN_ROOM' });

    const { room, player } = found;
    const res = roomManager.startGame(room, player, () => {
      broadcastRoomState(room);
    });
    if (res.error) return ack?.({ ok: false, error: res.error, min: res.min });

    io.to(room.code).emit('round:dealing', {
      round: room.currentRound,
      totalRounds: room.totalRounds,
      slipCount: room.slips.filter((s) => !s.removed).length
    });
    broadcastRoomState(room);
    ack?.({ ok: true });
  });

  // Optional skip deal animation from host (or after client completes animation)
  socket.on('host:skipDealing', () => {
    const found = roomManager.getPlayerBySocket(socket.id);
    if (!found || !found.player.isHost) return;
    if (roomManager.finishDealingNow(found.room)) {
      broadcastRoomState(found.room);
    }
  });

  // Host toggles pause / resume
  socket.on('host:togglePause', (_payload, ack) => {
    const found = roomManager.getPlayerBySocket(socket.id);
    if (!found) return ack?.({ ok: false, error: 'NOT_IN_ROOM' });
    const res = roomManager.togglePause(found.room, found.player);
    if (res.error) return ack?.({ ok: false, error: res.error });
    broadcastRoomState(found.room);
    broadcastToast(found.room, res.paused ? 'toastPaused' : 'toastResumed');
    ack?.({ ok: true, paused: res.paused });
  });

  // Host kicks inactive player
  socket.on('host:kickPlayer', (payload = {}, ack) => {
    const found = roomManager.getPlayerBySocket(socket.id);
    if (!found) return ack?.({ ok: false, error: 'NOT_IN_ROOM' });
    const { room, player } = found;
    const res = roomManager.kickPlayer(room, player, payload.playerId);
    if (res.error) return ack?.({ ok: false, error: res.error });

    if (res.targetSocketId) {
      io.to(res.targetSocketId).emit('room:kicked', { roomCode: room.code });
      const targetSocket = io.sockets.sockets.get(res.targetSocketId);
      if (targetSocket) targetSocket.leave(room.code);
    }

    if (res.midRoundOutcome?.action === 'REDEAL') {
      broadcastToast(room, 'toastRedealKeyLeft', { name: res.kickedPlayer.name });
      io.to(room.code).emit('round:dealing', {
        round: room.currentRound,
        totalRounds: room.totalRounds,
        slipCount: room.slips.filter((s) => !s.removed).length
      });
    } else if (res.midRoundOutcome?.action === 'RETURN_LOBBY') {
      broadcastToast(room, 'toastReturnedLowPlayers');
    } else {
      broadcastToast(room, 'toastKicked', { name: res.kickedPlayer.name });
    }

    broadcastRoomState(room);
    ack?.({ ok: true });
  });

  // Host advances to next round or final podium
  socket.on('host:nextRound', (_payload, ack) => {
    const found = roomManager.getPlayerBySocket(socket.id);
    if (!found) return ack?.({ ok: false, error: 'NOT_IN_ROOM' });
    const { room, player } = found;
    const res = roomManager.nextRoundOrFinish(room, player, () => {
      broadcastRoomState(room);
    });
    if (res.error) return ack?.({ ok: false, error: res.error, min: res.min });

    if (!res.finished) {
      io.to(room.code).emit('round:dealing', {
        round: room.currentRound,
        totalRounds: room.totalRounds,
        slipCount: room.slips.filter((s) => !s.removed).length
      });
    }
    broadcastRoomState(room);
    ack?.({ ok: true, finished: res.finished });
  });

  // Host ends game early
  socket.on('host:endGame', (_payload, ack) => {
    const found = roomManager.getPlayerBySocket(socket.id);
    if (!found) return ack?.({ ok: false, error: 'NOT_IN_ROOM' });
    const res = roomManager.endGameEarly(found.room, found.player);
    if (res.error) return ack?.({ ok: false, error: res.error });
    broadcastRoomState(found.room);
    ack?.({ ok: true });
  });

  // Host returns room to lobby
  socket.on('host:returnLobby', (_payload, ack) => {
    const found = roomManager.getPlayerBySocket(socket.id);
    if (!found) return ack?.({ ok: false, error: 'NOT_IN_ROOM' });
    const res = roomManager.returnToLobby(found.room, found.player);
    if (res.error) return ack?.({ ok: false, error: res.error });
    broadcastRoomState(found.room);
    ack?.({ ok: true });
  });

  // Player picks a folded paper slip
  socket.on('game:pickSlip', (payload = {}, ack) => {
    const found = roomManager.getPlayerBySocket(socket.id);
    if (!found) return ack?.({ ok: false, error: 'NOT_IN_ROOM' });
    const res = roomManager.pickSlip(found.room, found.player, parseInt(payload.slipIndex, 10));
    if (res.error) return ack?.({ ok: false, error: res.error });

    broadcastRoomState(found.room);
    ack?.({ ok: true, slip: res.slip, allPicked: res.allPicked });
  });

  // Police reveals themselves
  socket.on('game:revealPolice', (_payload, ack) => {
    const found = roomManager.getPlayerBySocket(socket.id);
    if (!found) return ack?.({ ok: false, error: 'NOT_IN_ROOM' });
    const res = roomManager.revealPolice(found.room, found.player);
    if (res.error) return ack?.({ ok: false, error: res.error });

    io.to(found.room.code).emit('police:revealed', {
      policeId: found.player.id,
      policeName: found.player.name,
      policePoints: found.room.policePoints
    });
    broadcastRoomState(found.room);
    ack?.({ ok: true });
  });

  // Police accuses a player of being the Thief
  socket.on('game:guessThief', (payload = {}, ack) => {
    const found = roomManager.getPlayerBySocket(socket.id);
    if (!found) return ack?.({ ok: false, error: 'NOT_IN_ROOM' });
    const res = roomManager.guessThief(found.room, found.player, payload.suspectPlayerId);
    if (res.error) return ack?.({ ok: false, error: res.error });

    io.to(found.room.code).emit('round:revealed', res.result);
    broadcastRoomState(found.room);
    ack?.({ ok: true, result: res.result });
  });

  // Explicit leave room
  socket.on('room:leave', (_payload, ack) => {
    const info = roomManager.leaveRoom(socket.id);
    if (info && !info.roomDeleted && info.room) {
      socket.leave(info.room.code);
      broadcastToast(info.room, 'toastLeft', { name: info.removedPlayer.name });
      if (info.midRoundOutcome?.action === 'REDEAL') {
        io.to(info.room.code).emit('round:dealing', {
          round: info.room.currentRound,
          totalRounds: info.room.totalRounds,
          slipCount: info.room.slips.filter((s) => !s.removed).length
        });
      }
      broadcastRoomState(info.room);
    }
    ack?.({ ok: true });
  });

  // Unexpected disconnect (keep seat briefly for reconnect)
  socket.on('disconnect', () => {
    const info = roomManager.handleDisconnect(socket.id);
    if (info && info.room) {
      broadcastRoomState(info.room);
    }
  });
});

// Fallback route to index.html
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

server.listen(PORT, () => {
  console.log(`Kallanum Polisum server listening on http://localhost:${PORT}`);
});
