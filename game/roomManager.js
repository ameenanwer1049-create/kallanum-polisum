'use strict';

const crypto = require('crypto');
const {
  MIN_PLAYERS,
  MAX_PLAYERS,
  MIN_ROUNDS,
  MAX_ROUNDS,
  createDeckForRound
} = require('./roles');

const ROOM_PHASES = {
  LOBBY: 'LOBBY',
  DEALING: 'DEALING',
  PICKING: 'PICKING',
  POLICE_REVEAL: 'POLICE_REVEAL',
  POLICE_GUESS: 'POLICE_GUESS',
  ROUND_REVEAL: 'ROUND_REVEAL',
  FINISHED: 'FINISHED'
};

const PRESET_AVATARS = new Set([
  '/avatars/avatar-1.jpg',
  '/avatars/avatar-2.jpg',
  '/avatars/avatar-3.jpg'
]);

const MAX_AVATAR_DATA_URL_LENGTH = 160000; // ~120 KB binary JPEG/WebP
const EMPTY_ROOM_TTL_MS = 30 * 60 * 1000;
const DEALING_ANIMATION_MS = 2400;

function sanitizeName(name) {
  if (typeof name !== 'string') return '';
  return name.trim().replace(/\s+/g, ' ').slice(0, 22);
}

function sanitizeAvatar(avatar) {
  if (typeof avatar !== 'string') return '/avatars/avatar-1.jpg';
  const trimmed = avatar.trim();
  if (PRESET_AVATARS.has(trimmed)) return trimmed;
  if (
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed) &&
    trimmed.length <= MAX_AVATAR_DATA_URL_LENGTH
  ) {
    return trimmed;
  }
  return '/avatars/avatar-1.jpg';
}

function generateToken() {
  return crypto.randomBytes(16).toString('hex');
}

class RoomManager {
  constructor() {
    this.rooms = new Map();
    this.socketIndex = new Map(); // socketId -> { roomCode, playerId }
    this.cleanupTimer = setInterval(() => this.cleanupStaleRooms(), 5 * 60 * 1000);
    if (typeof this.cleanupTimer.unref === 'function') {
      this.cleanupTimer.unref();
    }
  }

  generateRoomCode() {
    for (let attempt = 0; attempt < 1000; attempt++) {
      const code = String(Math.floor(1000 + Math.random() * 9000));
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('Unable to allocate unique room code.');
  }

  addLog(room, type, payload = {}) {
    room.activityLog.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ts: Date.now(),
      type,
      payload
    });
    if (room.activityLog.length > 40) {
      room.activityLog.length = 40;
    }
  }

  getRoom(roomCode) {
    if (!roomCode) return null;
    return this.rooms.get(String(roomCode).trim()) || null;
  }

  getPlayerBySocket(socketId) {
    const info = this.socketIndex.get(socketId);
    if (!info) return null;
    const room = this.rooms.get(info.roomCode);
    if (!room) return null;
    const player = room.players.get(info.playerId);
    if (!player) return null;
    return { room, player };
  }

  createRoom({ socketId, name, avatar, totalRounds = 5 }) {
    const cleanName = sanitizeName(name);
    if (!cleanName) {
      return { error: 'NAME_REQUIRED' };
    }

    const rounds = Math.max(MIN_ROUNDS, Math.min(MAX_ROUNDS, parseInt(totalRounds, 10) || 5));
    const code = this.generateRoomCode();
    const playerId = `p_${crypto.randomBytes(6).toString('hex')}`;
    const token = generateToken();

    const player = {
      id: playerId,
      token,
      socketId,
      name: cleanName,
      avatar: sanitizeAvatar(avatar),
      seatIndex: 0,
      isHost: true,
      connected: true,
      score: 0,
      lastRoundDelta: 0,
      lastActiveAt: Date.now(),
      speakingUntil: 0,
      caughtCount: 0,
      escapedCount: 0
    };

    const room = {
      code,
      hostId: playerId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      lastEmptyAt: null,
      phase: ROOM_PHASES.LOBBY,
      paused: false,
      totalRounds: rounds,
      currentRound: 0,
      players: new Map([[playerId, player]]),
      slips: [],
      policePoints: 0,
      policePlayerId: null,
      thiefPlayerId: null,
      policeRevealed: false,
      guessedPlayerId: null,
      lastRoundResult: null,
      roundHistory: [],
      activityLog: [],
      dealingTimer: null,
      seatOrder: [playerId],
      kickedTokens: new Set()
    };

    this.rooms.set(code, room);
    this.socketIndex.set(socketId, { roomCode: code, playerId });
    this.addLog(room, 'ROOM_CREATED', { name: cleanName, rounds });

    return { room, player, token };
  }

  joinRoom({ socketId, roomCode, name, avatar, token }) {
    const code = String(roomCode || '').trim();
    const room = this.rooms.get(code);
    if (!room) {
      return { error: 'ROOM_NOT_FOUND' };
    }

    // Attempt reconnect with existing player token
    if (token) {
      if (room.kickedTokens.has(token)) {
        return { error: 'KICKED_FROM_ROOM' };
      }
      for (const player of room.players.values()) {
        if (player.token === token) {
          if (player.socketId && player.socketId !== socketId) {
            this.socketIndex.delete(player.socketId);
          }
          player.socketId = socketId;
          player.connected = true;
          player.lastActiveAt = Date.now();
          if (name) {
            const cleaned = sanitizeName(name);
            if (cleaned) player.name = cleaned;
          }
          if (avatar) {
            player.avatar = sanitizeAvatar(avatar);
          }
          this.socketIndex.set(socketId, { roomCode: code, playerId: player.id });
          room.lastEmptyAt = null;
          room.updatedAt = Date.now();
          this.addLog(room, 'PLAYER_RECONNECTED', { name: player.name });
          return { room, player, token: player.token, reconnected: true };
        }
      }
    }

    const cleanName = sanitizeName(name);
    if (!cleanName) {
      return { error: 'NAME_REQUIRED' };
    }

    if (room.players.size >= MAX_PLAYERS) {
      return { error: 'ROOM_FULL' };
    }

    if (room.phase !== ROOM_PHASES.LOBBY) {
      return { error: 'GAME_ALREADY_STARTED' };
    }

    const playerId = `p_${crypto.randomBytes(6).toString('hex')}`;
    const newToken = generateToken();
    const seatIndex = this.findNextSeatIndex(room);

    const player = {
      id: playerId,
      token: newToken,
      socketId,
      name: cleanName,
      avatar: sanitizeAvatar(avatar),
      seatIndex,
      isHost: false,
      connected: true,
      score: 0,
      lastRoundDelta: 0,
      lastActiveAt: Date.now(),
      speakingUntil: 0,
      caughtCount: 0,
      escapedCount: 0
    };

    room.players.set(playerId, player);
    room.seatOrder.push(playerId);
    this.reindexSeats(room);
    this.socketIndex.set(socketId, { roomCode: code, playerId });
    room.lastEmptyAt = null;
    room.updatedAt = Date.now();
    this.addLog(room, 'PLAYER_JOINED', { name: cleanName, count: room.players.size });

    return { room, player, token: newToken, reconnected: false };
  }

  findNextSeatIndex(room) {
    return room.seatOrder.length;
  }

  reindexSeats(room) {
    room.seatOrder = room.seatOrder.filter((id) => room.players.has(id));
    room.seatOrder.forEach((id, idx) => {
      const p = room.players.get(id);
      if (p) p.seatIndex = idx;
    });
  }

  handleDisconnect(socketId) {
    const info = this.socketIndex.get(socketId);
    if (!info) return null;
    this.socketIndex.delete(socketId);

    const room = this.rooms.get(info.roomCode);
    if (!room) return null;

    const player = room.players.get(info.playerId);
    if (!player) return null;

    // Only mark disconnected if this socket is still the player's active socket
    if (player.socketId === socketId) {
      player.connected = false;
      player.lastActiveAt = Date.now();
      room.updatedAt = Date.now();
      this.addLog(room, 'PLAYER_DISCONNECTED', { name: player.name });
    }

    const anyConnected = Array.from(room.players.values()).some((p) => p.connected);
    if (!anyConnected) {
      room.lastEmptyAt = Date.now();
    }

    return { room, player };
  }

  leaveRoom(socketId) {
    const found = this.getPlayerBySocket(socketId);
    if (!found) return null;
    const { room, player } = found;

    this.socketIndex.delete(socketId);
    room.players.delete(player.id);
    room.seatOrder = room.seatOrder.filter((id) => id !== player.id);
    this.reindexSeats(room);
    room.updatedAt = Date.now();
    this.addLog(room, 'PLAYER_LEFT', { name: player.name });

    if (room.players.size === 0) {
      this.clearDealingTimer(room);
      this.rooms.delete(room.code);
      return { roomDeleted: true, roomCode: room.code };
    }

    if (room.hostId === player.id) {
      this.assignNewHost(room);
    }

    const midRoundOutcome = this.handlePlayerRemovedMidRound(room, player.id);
    return { room, removedPlayer: player, midRoundOutcome };
  }

  assignNewHost(room) {
    const players = Array.from(room.players.values());
    const nextHost = players.find((p) => p.connected) || players[0];
    if (nextHost) {
      for (const p of players) p.isHost = false;
      nextHost.isHost = true;
      room.hostId = nextHost.id;
      this.addLog(room, 'HOST_CHANGED', { name: nextHost.name });
    }
  }

  clearDealingTimer(room) {
    if (room.dealingTimer) {
      clearTimeout(room.dealingTimer);
      room.dealingTimer = null;
    }
  }

  updateSettings(room, hostPlayer, { totalRounds }) {
    if (room.hostId !== hostPlayer.id) return { error: 'NOT_HOST' };
    if (room.phase !== ROOM_PHASES.LOBBY && room.phase !== ROOM_PHASES.FINISHED) {
      return { error: 'CANNOT_CHANGE_NOW' };
    }
    const rounds = Math.max(MIN_ROUNDS, Math.min(MAX_ROUNDS, parseInt(totalRounds, 10) || room.totalRounds));
    room.totalRounds = rounds;
    room.updatedAt = Date.now();
    this.addLog(room, 'ROUNDS_UPDATED', { rounds });
    return { ok: true, totalRounds: rounds };
  }

  updateProfile(room, player, { name, avatar }) {
    const cleaned = sanitizeName(name);
    if (cleaned) player.name = cleaned;
    if (avatar) player.avatar = sanitizeAvatar(avatar);
    player.lastActiveAt = Date.now();
    room.updatedAt = Date.now();
    return { ok: true };
  }

  triggerSpeaking(room, player, active) {
    player.speakingUntil = active ? Date.now() + 5000 : 0;
    player.lastActiveAt = Date.now();
    return { ok: true, speakingUntil: player.speakingUntil };
  }

  kickPlayer(room, hostPlayer, targetPlayerId) {
    if (room.hostId !== hostPlayer.id) return { error: 'NOT_HOST' };
    if (targetPlayerId === hostPlayer.id) return { error: 'CANNOT_KICK_SELF' };
    const target = room.players.get(targetPlayerId);
    if (!target) return { error: 'PLAYER_NOT_FOUND' };

    const targetSocketId = target.socketId;
    if (targetSocketId) {
      this.socketIndex.delete(targetSocketId);
    }
    room.kickedTokens.add(target.token);
    room.players.delete(targetPlayerId);
    room.seatOrder = room.seatOrder.filter((id) => id !== targetPlayerId);
    this.reindexSeats(room);
    room.updatedAt = Date.now();
    this.addLog(room, 'PLAYER_KICKED', { name: target.name });

    const midRoundOutcome = this.handlePlayerRemovedMidRound(room, targetPlayerId);
    return { ok: true, kickedPlayer: target, targetSocketId, midRoundOutcome };
  }

  handlePlayerRemovedMidRound(room, removedPlayerId) {
    const activePhases = new Set([
      ROOM_PHASES.DEALING,
      ROOM_PHASES.PICKING,
      ROOM_PHASES.POLICE_REVEAL,
      ROOM_PHASES.POLICE_GUESS
    ]);
    if (!activePhases.has(room.phase)) return null;

    if (room.players.size < MIN_PLAYERS) {
      this.clearDealingTimer(room);
      room.phase = ROOM_PHASES.LOBBY;
      room.paused = false;
      room.slips = [];
      room.policePlayerId = null;
      room.thiefPlayerId = null;
      room.policeRevealed = false;
      room.guessedPlayerId = null;
      this.addLog(room, 'ROUND_CANCELLED_LOW_PLAYERS', {});
      return { action: 'RETURN_LOBBY' };
    }

    const removedSlip = room.slips.find((s) => s.pickedBy === removedPlayerId);
    const wasKeyRole =
      removedPlayerId === room.policePlayerId ||
      removedPlayerId === room.thiefPlayerId ||
      (removedSlip && (removedSlip.role.id === 'police' || removedSlip.role.id === 'thief'));

    if (wasKeyRole) {
      this.clearDealingTimer(room);
      // Re-deal current round cleanly
      this.beginRound(room, room.currentRound, true);
      return { action: 'REDEAL' };
    }

    // Remove one unpicked non-special slip if needed, or release the player's slip so counts match
    if (removedSlip) {
      removedSlip.removed = true;
    } else {
      const spare = room.slips.find(
        (s) => !s.pickedBy && !s.removed && s.role.id !== 'police' && s.role.id !== 'thief'
      );
      if (spare) spare.removed = true;
    }

    if (room.phase === ROOM_PHASES.PICKING) {
      const activeSlips = room.slips.filter((s) => !s.removed);
      if (activeSlips.length > 0 && activeSlips.every((s) => s.pickedBy !== null)) {
        room.phase = ROOM_PHASES.POLICE_REVEAL;
        this.addLog(room, 'ALL_SLIPS_PICKED', {});
      }
    }

    return { action: 'CONTINUE' };
  }

  togglePause(room, hostPlayer) {
    if (room.hostId !== hostPlayer.id) return { error: 'NOT_HOST' };
    if (room.phase === ROOM_PHASES.LOBBY || room.phase === ROOM_PHASES.FINISHED) {
      return { error: 'NOT_IN_ROUND' };
    }
    room.paused = !room.paused;
    room.updatedAt = Date.now();
    this.addLog(room, room.paused ? 'GAME_PAUSED' : 'GAME_RESUMED', {});
    return { ok: true, paused: room.paused };
  }

  startGame(room, hostPlayer, onDealingComplete) {
    if (room.hostId !== hostPlayer.id) return { error: 'NOT_HOST' };
    if (room.players.size < MIN_PLAYERS) return { error: 'MIN_PLAYERS_REQUIRED', min: MIN_PLAYERS };
    if (room.phase !== ROOM_PHASES.LOBBY && room.phase !== ROOM_PHASES.FINISHED) {
      return { error: 'GAME_ALREADY_STARTED' };
    }

    // Reset scores for a fresh match
    for (const p of room.players.values()) {
      p.score = 0;
      p.lastRoundDelta = 0;
      p.caughtCount = 0;
      p.escapedCount = 0;
    }
    room.roundHistory = [];
    room.lastRoundResult = null;
    room.paused = false;

    this.beginRound(room, 1, false, onDealingComplete);
    return { ok: true };
  }

  beginRound(room, roundNumber, isRedeal = false, onDealingComplete = null) {
    this.clearDealingTimer(room);
    const { policePoints, slips } = createDeckForRound(room.players.size);

    room.currentRound = roundNumber;
    room.phase = ROOM_PHASES.DEALING;
    room.paused = false;
    room.slips = slips.map((s) => ({ ...s, removed: false }));
    room.policePoints = policePoints;
    room.policePlayerId = null;
    room.thiefPlayerId = null;
    room.policeRevealed = false;
    room.guessedPlayerId = null;
    room.lastRoundResult = null;
    room.updatedAt = Date.now();

    for (const p of room.players.values()) {
      p.lastRoundDelta = 0;
    }

    this.addLog(room, isRedeal ? 'ROUND_REDEALT' : 'ROUND_STARTED', {
      round: roundNumber,
      totalRounds: room.totalRounds,
      playerCount: room.players.size
    });

    if (onDealingComplete) {
      room.dealingTimer = setTimeout(() => {
        room.dealingTimer = null;
        if (room.phase === ROOM_PHASES.DEALING) {
          room.phase = ROOM_PHASES.PICKING;
          room.updatedAt = Date.now();
          onDealingComplete();
        }
      }, DEALING_ANIMATION_MS);
    } else {
      room.phase = ROOM_PHASES.PICKING;
    }
  }

  finishDealingNow(room) {
    if (room.phase === ROOM_PHASES.DEALING) {
      this.clearDealingTimer(room);
      room.phase = ROOM_PHASES.PICKING;
      room.updatedAt = Date.now();
      return true;
    }
    return false;
  }

  pickSlip(room, player, slipIndex) {
    if (room.paused) return { error: 'GAME_PAUSED' };
    if (room.phase !== ROOM_PHASES.PICKING) return { error: 'NOT_PICKING_PHASE' };

    const alreadyPicked = room.slips.find((s) => s.pickedBy === player.id && !s.removed);
    if (alreadyPicked) return { error: 'ALREADY_PICKED' };

    const slip = room.slips.find((s) => s.slipIndex === slipIndex && !s.removed);
    if (!slip) return { error: 'INVALID_SLIP' };
    if (slip.pickedBy !== null) return { error: 'SLIP_ALREADY_TAKEN' };

    slip.pickedBy = player.id;
    player.lastActiveAt = Date.now();

    if (slip.role.id === 'police') {
      room.policePlayerId = player.id;
    } else if (slip.role.id === 'thief') {
      room.thiefPlayerId = player.id;
    }

    const activeSlips = room.slips.filter((s) => !s.removed);
    const allPicked = activeSlips.every((s) => s.pickedBy !== null);
    if (allPicked) {
      room.phase = ROOM_PHASES.POLICE_REVEAL;
      this.addLog(room, 'ALL_SLIPS_PICKED', {});
    }

    room.updatedAt = Date.now();
    this.addLog(room, 'SLIP_PICKED', { name: player.name });

    return { ok: true, slip, allPicked };
  }

  revealPolice(room, player) {
    if (room.paused) return { error: 'GAME_PAUSED' };
    if (room.phase !== ROOM_PHASES.POLICE_REVEAL) return { error: 'NOT_POLICE_REVEAL_PHASE' };
    if (room.policePlayerId !== player.id) return { error: 'NOT_POLICE' };

    room.policeRevealed = true;
    room.phase = ROOM_PHASES.POLICE_GUESS;
    player.speakingUntil = Date.now() + 6000;
    player.lastActiveAt = Date.now();
    room.updatedAt = Date.now();
    this.addLog(room, 'POLICE_REVEALED', { name: player.name, policePoints: room.policePoints });

    return { ok: true };
  }

  guessThief(room, player, suspectPlayerId) {
    if (room.paused) return { error: 'GAME_PAUSED' };
    if (room.phase !== ROOM_PHASES.POLICE_GUESS) return { error: 'NOT_GUESS_PHASE' };
    if (room.policePlayerId !== player.id) return { error: 'NOT_POLICE' };
    if (suspectPlayerId === player.id) return { error: 'CANNOT_ACCUSE_SELF' };

    const suspect = room.players.get(suspectPlayerId);
    if (!suspect) return { error: 'SUSPECT_NOT_FOUND' };

    const policePlayer = room.players.get(room.policePlayerId);
    const thiefPlayer = room.players.get(room.thiefPlayerId);
    const caught = suspectPlayerId === room.thiefPlayerId;

    room.guessedPlayerId = suspectPlayerId;
    room.phase = ROOM_PHASES.ROUND_REVEAL;
    room.updatedAt = Date.now();

    const reveals = [];
    for (const slip of room.slips) {
      if (slip.removed || !slip.pickedBy) continue;
      const p = room.players.get(slip.pickedBy);
      if (!p) continue;

      let delta = slip.role.points;
      if (slip.role.id === 'police') {
        delta = caught ? room.policePoints : 0;
        if (caught) p.caughtCount += 1;
      } else if (slip.role.id === 'thief') {
        delta = caught ? 0 : room.policePoints;
        if (!caught) p.escapedCount += 1;
      }

      p.score += delta;
      p.lastRoundDelta = delta;

      reveals.push({
        playerId: p.id,
        name: p.name,
        avatar: p.avatar,
        seatIndex: p.seatIndex,
        slipIndex: slip.slipIndex,
        role: slip.role,
        delta,
        totalScore: p.score,
        isSuspect: p.id === suspectPlayerId,
        isPolice: p.id === room.policePlayerId,
        isThief: p.id === room.thiefPlayerId
      });
    }

    // Sort reveals nicely by role order (Police, Thief, then King->Helper)
    reveals.sort((a, b) => {
      if (a.isPolice) return -1;
      if (b.isPolice) return 1;
      if (a.isThief) return -1;
      if (b.isThief) return 1;
      return a.role.rank - b.role.rank;
    });

    const result = {
      round: room.currentRound,
      caught,
      policePoints: room.policePoints,
      policeId: policePlayer ? policePlayer.id : null,
      policeName: policePlayer ? policePlayer.name : '',
      thiefId: thiefPlayer ? thiefPlayer.id : null,
      thiefName: thiefPlayer ? thiefPlayer.name : '',
      suspectId: suspect.id,
      suspectName: suspect.name,
      audioKey: caught ? 'thief-caught' : 'thief-escaped',
      reveals,
      timestamp: Date.now()
    };

    room.lastRoundResult = result;
    room.roundHistory.push({
      round: result.round,
      caught: result.caught,
      policePoints: result.policePoints,
      policeName: result.policeName,
      thiefName: result.thiefName,
      suspectName: result.suspectName
    });

    this.addLog(room, caught ? 'THIEF_CAUGHT' : 'THIEF_ESCAPED', {
      policeName: result.policeName,
      thiefName: result.thiefName,
      suspectName: result.suspectName,
      points: room.policePoints
    });

    return { ok: true, result };
  }

  nextRoundOrFinish(room, hostPlayer, onDealingComplete) {
    if (room.hostId !== hostPlayer.id) return { error: 'NOT_HOST' };
    if (room.paused) return { error: 'GAME_PAUSED' };
    if (room.phase !== ROOM_PHASES.ROUND_REVEAL) return { error: 'NOT_REVEAL_PHASE' };

    if (room.currentRound >= room.totalRounds) {
      room.phase = ROOM_PHASES.FINISHED;
      room.updatedAt = Date.now();
      this.addLog(room, 'GAME_FINISHED', { rounds: room.totalRounds });
      return { ok: true, finished: true };
    }

    if (room.players.size < MIN_PLAYERS) {
      room.phase = ROOM_PHASES.LOBBY;
      room.updatedAt = Date.now();
      return { error: 'MIN_PLAYERS_REQUIRED', min: MIN_PLAYERS };
    }

    this.beginRound(room, room.currentRound + 1, false, onDealingComplete);
    return { ok: true, finished: false, round: room.currentRound };
  }

  endGameEarly(room, hostPlayer) {
    if (room.hostId !== hostPlayer.id) return { error: 'NOT_HOST' };
    this.clearDealingTimer(room);
    if (room.roundHistory.length > 0) {
      room.phase = ROOM_PHASES.FINISHED;
    } else {
      room.phase = ROOM_PHASES.LOBBY;
    }
    room.paused = false;
    room.updatedAt = Date.now();
    this.addLog(room, 'GAME_ENDED_BY_HOST', {});
    return { ok: true };
  }

  returnToLobby(room, hostPlayer) {
    if (room.hostId !== hostPlayer.id) return { error: 'NOT_HOST' };
    this.clearDealingTimer(room);
    room.phase = ROOM_PHASES.LOBBY;
    room.paused = false;
    room.currentRound = 0;
    room.slips = [];
    room.policePlayerId = null;
    room.thiefPlayerId = null;
    room.policeRevealed = false;
    room.guessedPlayerId = null;
    room.lastRoundResult = null;
    room.updatedAt = Date.now();
    this.addLog(room, 'RETURNED_TO_LOBBY', {});
    return { ok: true };
  }

  /**
   * Build viewer-safe room snapshot.
   * Roles of other players are NEVER leaked before ROUND_REVEAL / FINISHED.
   */
  getStateForPlayer(room, viewerPlayerId) {
    const now = Date.now();
    const isRevealOrEnd =
      room.phase === ROOM_PHASES.ROUND_REVEAL || room.phase === ROOM_PHASES.FINISHED;

    const pickedByPlayer = new Map();
    for (const s of room.slips) {
      if (!s.removed && s.pickedBy) {
        pickedByPlayer.set(s.pickedBy, s);
      }
    }

    const players = room.seatOrder
      .map((id) => room.players.get(id))
      .filter(Boolean)
      .map((p) => {
        const pickedSlip = pickedByPlayer.get(p.id);
        const isPoliceVisible = room.policeRevealed && p.id === room.policePlayerId;
        return {
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          seatIndex: p.seatIndex,
          isHost: p.isHost,
          connected: p.connected,
          score: p.score,
          lastRoundDelta: isRevealOrEnd ? p.lastRoundDelta : 0,
          hasPicked: Boolean(pickedSlip),
          pickedSlipIndex: pickedSlip ? pickedSlip.slipIndex : null,
          isPoliceRevealed: isPoliceVisible,
          isSpeaking: p.speakingUntil > now,
          lastActiveAt: p.lastActiveAt,
          caughtCount: p.caughtCount,
          escapedCount: p.escapedCount
        };
      });

    const leaderboard = [...players]
      .sort((a, b) => b.score - a.score || b.caughtCount - a.caughtCount || a.seatIndex - b.seatIndex)
      .map((p, idx) => ({ ...p, rank: idx + 1 }));

    const viewerSlipObj = pickedByPlayer.get(viewerPlayerId);
    const mySlip = viewerSlipObj
      ? {
          slipIndex: viewerSlipObj.slipIndex,
          role: viewerSlipObj.role
        }
      : null;

    const slips = room.slips
      .filter((s) => !s.removed)
      .map((s) => ({
        slipIndex: s.slipIndex,
        picked: s.pickedBy !== null,
        pickedBy: s.pickedBy,
        pickedByMe: s.pickedBy === viewerPlayerId,
        revealedRole: isRevealOrEnd ? s.role : null
      }));

    const viewer = room.players.get(viewerPlayerId);
    const isHost = Boolean(viewer && viewer.isHost);

    return {
      code: room.code,
      phase: room.phase,
      paused: room.paused,
      totalRounds: room.totalRounds,
      currentRound: room.currentRound,
      maxPlayers: MAX_PLAYERS,
      minPlayers: MIN_PLAYERS,
      policePoints:
        room.policeRevealed || isRevealOrEnd || (mySlip && mySlip.role.id === 'police')
          ? room.policePoints
          : null,
      policePlayerId: room.policeRevealed || isRevealOrEnd ? room.policePlayerId : null,
      policeRevealed: room.policeRevealed,
      guessedPlayerId: room.guessedPlayerId,
      players,
      leaderboard,
      slips,
      myId: viewerPlayerId,
      mySlip,
      isHost,
      lastRoundResult: isRevealOrEnd ? room.lastRoundResult : null,
      roundHistory: room.roundHistory,
      adminData: isHost
        ? {
            createdAt: room.createdAt,
            updatedAt: room.updatedAt,
            activityLog: room.activityLog.slice(0, 25),
            connectedCount: players.filter((p) => p.connected).length,
            pickedCount: slips.filter((s) => s.picked).length,
            totalSlips: slips.length
          }
        : null
    };
  }

  getServerOverview() {
    const rooms = [];
    for (const room of this.rooms.values()) {
      rooms.push({
        code: room.code,
        phase: room.phase,
        paused: room.paused,
        currentRound: room.currentRound,
        totalRounds: room.totalRounds,
        playerCount: room.players.size,
        connectedCount: Array.from(room.players.values()).filter((p) => p.connected).length,
        createdAt: room.createdAt,
        updatedAt: room.updatedAt
      });
    }
    return {
      activeRooms: rooms.length,
      totalPlayers: rooms.reduce((acc, r) => acc + r.playerCount, 0),
      uptimeSeconds: Math.floor(process.uptime()),
      rooms
    };
  }

  cleanupStaleRooms() {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      if (room.lastEmptyAt && now - room.lastEmptyAt > EMPTY_ROOM_TTL_MS) {
        this.clearDealingTimer(room);
        this.rooms.delete(code);
      }
    }
  }
}

module.exports = {
  RoomManager,
  ROOM_PHASES,
  PRESET_AVATARS
};
