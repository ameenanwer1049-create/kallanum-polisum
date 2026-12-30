import {
  initI18n,
  toggleLang,
  t,
  tError,
  tObj,
  roleName,
  roleSecondaryName
} from './i18n.js';
import { gameAudio, loadAudioFiles } from './audio.js';
import {
  fetchAvailableAvatars,
  loadSavedAvatar,
  saveAvatar,
  compressImageFileToDataUrl,
  getRoleIconSvg
} from './avatars.js';
import { TabletopScene3D } from './table3d.js';

const NAME_STORAGE_KEY = 'kp_player_name';
const SESSION_ROOM_KEY = 'kp_session_room';
const SESSION_TOKEN_KEY = 'kp_session_token';

const state = {
  socket: null,
  table3d: null,
  room: null,
  rolesCatalog: null,
  avatars: [],
  selectedAvatar: loadSavedAvatar(),
  pendingSuspectId: null,
  lastRevealTimestamp: 0,
  confettiRaf: null,
  confettiActive: false,
  confettiParticles: [],
  slipShownForRound: 0
};

/* ---------------- DOM Helpers ---------------- */
const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(message, duration = 3200) {
  const container = $('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, duration);
}

function showHomeError(msg) {
  const errEl = $('home-error');
  if (!errEl) return;
  if (!msg) {
    errEl.classList.add('hidden');
    errEl.textContent = '';
  } else {
    errEl.textContent = msg;
    errEl.classList.remove('hidden');
  }
}

/* ---------------- Sound Icon & Mute Sync ---------------- */
const ICON_SOUND_ON = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
const ICON_SOUND_OFF = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;

function updateMuteButtons() {
  const muted = gameAudio.isMuted();
  document.querySelectorAll('.mute-toggle').forEach((btn) => {
    const icon = btn.querySelector('.mute-icon');
    const label = btn.querySelector('.mute-label');
    if (icon) icon.innerHTML = muted ? ICON_SOUND_OFF : ICON_SOUND_ON;
    if (label) label.textContent = muted ? t('soundOff') : t('soundOn');
  });
}

/* ---------------- View Switching ---------------- */
function showView(viewName) {
  $('view-home').classList.toggle('active', viewName === 'home');
  $('view-game').classList.toggle('active', viewName === 'game');
}

/* ---------------- Profile / Avatars ---------------- */
function renderAvatarPresets() {
  const wrap = $('home-avatar-presets');
  if (!wrap) return;
  wrap.innerHTML = state.avatars
    .map(
      (a) => `
      <button type="button" class="avatar-option ${state.selectedAvatar === a.url ? 'selected' : ''}" data-avatar-url="${escapeHtml(a.url)}" title="${escapeHtml(a.label)}">
        <img src="${escapeHtml(a.url)}" alt="${escapeHtml(a.label)}" />
      </button>`
    )
    .join('');

  wrap.querySelectorAll('.avatar-option').forEach((btn) => {
    btn.addEventListener('click', () => {
      const url = btn.getAttribute('data-avatar-url');
      selectAvatar(url);
    });
  });

  $('home-avatar-preview').src = state.selectedAvatar;
}

function selectAvatar(url) {
  state.selectedAvatar = url;
  saveAvatar(url);
  $('home-avatar-preview').src = url;
  document.querySelectorAll('.avatar-option').forEach((btn) => {
    btn.classList.toggle('selected', btn.getAttribute('data-avatar-url') === url);
  });
}

async function handlePhotoUpload(evt) {
  const file = evt.target.files?.[0];
  evt.target.value = '';
  if (!file) return;
  try {
    const dataUrl = await compressImageFileToDataUrl(file, 256, 0.82);
    selectAvatar(dataUrl);
  } catch {
    showHomeError(t('errors.SERVER_ERROR'));
  }
}

/* ---------------- Info Modals (Rules & Role Hierarchy) ---------------- */
function renderRulesModal() {
  const rules = tObj('rulesList') || [];
  $('rules-content').innerHTML = rules
    .map(
      (r) => `
      <div class="rule-item">
        <h4>${escapeHtml(r.title)}</h4>
        <p>${escapeHtml(r.text)}</p>
      </div>`
    )
    .join('');
}

const LOCAL_ROLES_FALLBACK = {
  special: [
    { id: 'police', en: 'Police', ml: 'പോലീസ്', rank: 0, points: null },
    { id: 'thief', en: 'Thief', ml: 'കള്ളൻ', rank: 99, points: 0 }
  ],
  hierarchy: [
    { id: 'king',     rank: 1,  points: 250, en: 'King',     ml: 'രാജാവ്' },
    { id: 'queen',    rank: 2,  points: 230, en: 'Queen',    ml: 'രാജ്ഞി' },
    { id: 'minister', rank: 3,  points: 210, en: 'Minister', ml: 'മന്ത്രി' },
    { id: 'general',  rank: 4,  points: 195, en: 'General',  ml: 'സേനാപതി' },
    { id: 'judge',    rank: 5,  points: 180, en: 'Judge',    ml: 'ജഡ്ജി' },
    { id: 'merchant', rank: 6,  points: 170, en: 'Merchant', ml: 'വ്യാപാരി' },
    { id: 'doctor',   rank: 7,  points: 160, en: 'Doctor',   ml: 'ഡോക്ടർ' },
    { id: 'teacher',  rank: 8,  points: 150, en: 'Teacher',  ml: 'അധ്യാപകൻ' },
    { id: 'farmer',   rank: 9,  points: 140, en: 'Farmer',   ml: 'കർഷകൻ' },
    { id: 'artisan',  rank: 10, points: 130, en: 'Artisan',  ml: 'ശിൽപി' },
    { id: 'coolie',   rank: 11, points: 120, en: 'Coolie',   ml: 'കൂലി' },
    { id: 'guard',    rank: 12, points: 110, en: 'Guard',    ml: 'കാവൽക്കാരൻ' },
    { id: 'helper',   rank: 13, points: 100, en: 'Helper',   ml: 'സഹായി' }
  ]
};

async function ensureRolesCatalog() {
  if (state.rolesCatalog) return state.rolesCatalog;
  try {
    const res = await fetch('/api/roles');
    if (res.ok) state.rolesCatalog = await res.json();
  } catch {
    // use authoritative fallback
  }
  if (!state.rolesCatalog) {
    state.rolesCatalog = LOCAL_ROLES_FALLBACK;
  }
  return state.rolesCatalog;
}

async function renderRolesCatalogModal() {
  const cat = await ensureRolesCatalog();
  if (!cat) return;

  const police = cat.special.find((r) => r.id === 'police');
  const thief = cat.special.find((r) => r.id === 'thief');

  const html = `
    <div class="reveal-section-title">${escapeHtml(t('alwaysIncluded'))}</div>
    <div class="role-catalog-row special-police">
      <div class="role-cat-icon">${getRoleIconSvg('police')}</div>
      <div class="role-cat-info">
        <strong>${escapeHtml(roleName(police))} · ${escapeHtml(roleSecondaryName(police))}</strong>
        <span>${escapeHtml(t('policePointsNote'))}</span>
      </div>
      <div class="role-cat-pts">100–200</div>
    </div>
    <div class="role-catalog-row special-thief">
      <div class="role-cat-icon">${getRoleIconSvg('thief')}</div>
      <div class="role-cat-info">
        <strong>${escapeHtml(roleName(thief))} · ${escapeHtml(roleSecondaryName(thief))}</strong>
        <span>${escapeHtml(t('thiefPointsNote'))}</span>
      </div>
      <div class="role-cat-pts">0</div>
    </div>

    <div class="reveal-section-title">${escapeHtml(t('hierarchyHeading'))}</div>
    ${cat.hierarchy
      .map(
        (r) => `
        <div class="role-catalog-row">
          <div class="role-cat-icon">${getRoleIconSvg(r.id)}</div>
          <div class="role-cat-info">
            <strong>#${r.rank} ${escapeHtml(roleName(r))}</strong>
            <span>${escapeHtml(roleSecondaryName(r))}</span>
          </div>
          <div class="role-cat-pts">${r.points} pts</div>
        </div>`
      )
      .join('')}
  `;

  $('roles-catalog-content').innerHTML = html;
}

function openModal(id) {
  if (id === 'modal-rules') renderRulesModal();
  if (id === 'modal-roles') renderRolesCatalogModal();
  $(id)?.classList.remove('hidden');
}

function closeModal(id) {
  $(id)?.classList.add('hidden');
}

/* ---------------- Private Unfolded Paper Slip ---------------- */
function openMySlipModal() {
  const room = state.room;
  if (!room || !room.mySlip) return;
  const role = room.mySlip.role;

  // Replay CSS 3D paper unfold animation cleanly
  const card = $('paper-slip-card');
  card.style.animation = 'none';
  // Force reflow
  void card.offsetWidth;
  card.style.animation = '';

  const emblem = $('slip-role-emblem');
  emblem.innerHTML = getRoleIconSvg(role.id);
  emblem.className = `slip-role-emblem ${role.id === 'thief' ? 'is-thief' : role.id === 'police' ? 'is-police' : ''}`;

  $('slip-role-title').textContent = roleName(role);
  $('slip-role-sub').textContent = roleSecondaryName(role);
  $('slip-role-points').textContent = t('rolePointsLabel', { pts: role.points });

  let note = '';
  if (role.id === 'police') {
    note = t('policePointsBadge', { pts: role.points });
  } else if (role.id === 'thief') {
    note = t('thiefZeroNote');
  }
  $('slip-role-note').textContent = note;

  $('slip-modal').classList.remove('hidden');
  gameAudio.playUnfold();
}

function closeMySlipModal() {
  $('slip-modal').classList.add('hidden');
}

/* ---------------- Subtle Golden Confetti (Final Podium) ---------------- */
function startGoldenConfetti() {
  const canvas = $('confetti-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  resize();

  const colors = ['#f1d484', '#d4af5e', '#b98f42', '#fff1c9', '#a67b36'];
  state.confettiParticles = Array.from({ length: 78 }, () => ({
    x: Math.random() * canvas.width,
    y: -Math.random() * canvas.height * 0.7,
    w: 5 + Math.random() * 6,
    h: 3 + Math.random() * 4,
    vy: 1.4 + Math.random() * 2.2,
    vx: (Math.random() - 0.5) * 1.1,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.12,
    color: colors[Math.floor(Math.random() * colors.length)],
    alpha: 0.6 + Math.random() * 0.4
  }));

  state.confettiActive = true;
  const step = () => {
    if (!state.confettiActive) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of state.confettiParticles) {
      p.y += p.vy;
      p.x += p.vx + Math.sin(p.y * 0.02) * 0.35;
      p.rot += p.vrot;
      if (p.y > canvas.height + 20) {
        p.y = -15;
        p.x = Math.random() * canvas.width;
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    state.confettiRaf = requestAnimationFrame(step);
  };
  if (state.confettiRaf) cancelAnimationFrame(state.confettiRaf);
  step();
}

function stopGoldenConfetti() {
  state.confettiActive = false;
  if (state.confettiRaf) {
    cancelAnimationFrame(state.confettiRaf);
    state.confettiRaf = null;
  }
  const canvas = $('confetti-canvas');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  }
}

/* ---------------- Activity Log Formatting ---------------- */
function formatAdminLogEntry(entry) {
  const p = entry.payload || {};
  const map = {
    ROOM_CREATED: 'logRoomCreated',
    PLAYER_JOINED: 'logJoined',
    PLAYER_RECONNECTED: 'logReconnected',
    PLAYER_DISCONNECTED: 'logDisconnected',
    PLAYER_LEFT: 'logLeft',
    HOST_CHANGED: 'logHostChanged',
    ROUNDS_UPDATED: 'logRoundsUpdated',
    PLAYER_KICKED: 'logKicked',
    ROUND_STARTED: 'logRoundStarted',
    ROUND_REDEALT: 'logRoundRedealt',
    ROUND_CANCELLED_LOW_PLAYERS: 'logRoundCancelledLow',
    SLIP_PICKED: 'logSlipPicked',
    ALL_SLIPS_PICKED: 'logAllPicked',
    POLICE_REVEALED: 'logPoliceRevealed',
    THIEF_CAUGHT: 'logThiefCaught',
    THIEF_ESCAPED: 'logThiefEscaped',
    GAME_PAUSED: 'logPaused',
    GAME_RESUMED: 'logResumed',
    GAME_FINISHED: 'logFinished',
    GAME_ENDED_BY_HOST: 'logEndedByHost',
    RETURNED_TO_LOBBY: 'logReturnedLobby'
  };
  const key = map[entry.type];
  return key ? t(key, p) : entry.type;
}

/* ---------------- Room State Rendering ---------------- */
function renderRoomState(room) {
  state.room = room;
  if (!room) return;

  // Update 3D tabletop scene
  if (state.table3d) {
    state.table3d.updateState(room);
  }

  // Top HUD chips
  $('hud-room-code').textContent = room.code;

  const roundChip = $('hud-round-chip');
  if (room.currentRound > 0) {
    roundChip.textContent = t('roundLabel', { c: room.currentRound, t: room.totalRounds });
    roundChip.classList.remove('hidden');
  } else {
    roundChip.classList.add('hidden');
  }

  const bountyChip = $('hud-police-bounty');
  if (room.policePoints && room.phase !== 'LOBBY') {
    bountyChip.textContent = t('policePointsBadge', { pts: room.policePoints });
    bountyChip.classList.remove('hidden');
  } else {
    bountyChip.classList.add('hidden');
  }

  // Admin button (ONLY visible to host!)
  $('btn-game-admin').classList.toggle('hidden', !room.isHost);
  if (!room.isHost) {
    $('admin-drawer').classList.add('hidden');
    document.body.classList.remove('admin-open');
  } else {
    renderAdminDrawer(room);
  }

  // Status banner text (hidden in LOBBY to avoid duplicating seat count)
  const banner = $('status-banner');
  const bannerText = $('status-banner-text');
  const isPolice = Boolean(room.mySlip && room.mySlip.role.id === 'police');
  const policeObj = room.players.find((p) => p.id === room.policePlayerId);
  const pickedCount = room.slips.filter((s) => s.picked).length;

  banner.classList.remove('urgent');
  banner.classList.toggle('hidden', room.phase === 'LOBBY');
  if (room.phase === 'LOBBY') {
    bannerText.textContent = t('seatsFilled', { n: room.players.length, max: room.maxPlayers });
  } else if (room.paused) {
    bannerText.textContent = t('phasePaused');
    banner.classList.add('urgent');
  } else if (room.phase === 'DEALING') {
    bannerText.textContent = t('phaseDealing');
  } else if (room.phase === 'PICKING') {
    if (room.mySlip) {
      bannerText.textContent = t('phasePickingDone', { picked: pickedCount, total: room.slips.length });
    } else {
      bannerText.textContent = t('phasePicking');
      banner.classList.add('urgent');
    }
  } else if (room.phase === 'POLICE_REVEAL') {
    if (isPolice) {
      bannerText.textContent = t('phasePoliceRevealSelf');
      banner.classList.add('urgent');
    } else {
      bannerText.textContent = t('phasePoliceReveal');
    }
  } else if (room.phase === 'POLICE_GUESS') {
    if (isPolice) {
      bannerText.textContent = t('phasePoliceGuessSelf');
      banner.classList.add('urgent');
    } else {
      bannerText.textContent = t('phasePoliceGuess', { name: policeObj ? policeObj.name : '' });
    }
  } else if (room.phase === 'ROUND_REVEAL') {
    bannerText.textContent = room.lastRoundResult?.caught ? t('caughtTitle') : t('escapedTitle');
  } else if (room.phase === 'FINISHED') {
    bannerText.textContent = t('podiumTitle');
  }

  // Lobby Overlay
  const inLobby = room.phase === 'LOBBY';
  $('lobby-overlay').classList.toggle('hidden', !inLobby);
  if (inLobby) {
    stopGoldenConfetti();
    closeMySlipModal();
    $('reveal-modal').classList.add('hidden');
    $('podium-overlay').classList.add('hidden');
    renderLobby(room);
  }

  // Paused Overlay
  $('paused-overlay').classList.toggle('hidden', !room.paused || inLobby || room.phase === 'FINISHED');
  $('btn-paused-resume').classList.toggle('hidden', !room.isHost);

  // Bottom Active Game Dock
  const showDock =
    !inLobby &&
    room.phase !== 'FINISHED' &&
    room.phase !== 'ROUND_REVEAL';
  $('game-bottom-dock').classList.toggle('hidden', !showDock);

  $('btn-view-my-slip').classList.toggle('hidden', !room.mySlip);
  $('btn-reveal-police').classList.toggle(
    'hidden',
    !(room.phase === 'POLICE_REVEAL' && isPolice && !room.paused)
  );
  $('btn-skip-deal').classList.toggle(
    'hidden',
    !(room.phase === 'DEALING' && room.isHost)
  );

  // Suspect quick-pick strip for Police during POLICE_GUESS
  const showSuspects = room.phase === 'POLICE_GUESS' && isPolice && !room.paused;
  $('police-suspect-strip').classList.toggle('hidden', !showSuspects);
  if (showSuspects) {
    renderSuspectStrip(room);
  }

  // Round Reveal Modal
  if (room.phase === 'ROUND_REVEAL' && room.lastRoundResult) {
    closeMySlipModal();
    $('accuse-modal').classList.add('hidden');
    renderRoundReveal(room);
    $('reveal-modal').classList.remove('hidden');
  } else {
    $('reveal-modal').classList.add('hidden');
  }

  // Final Podium Overlay
  if (room.phase === 'FINISHED') {
    closeMySlipModal();
    $('reveal-modal').classList.add('hidden');
    $('accuse-modal').classList.add('hidden');
    renderPodium(room);
    $('podium-overlay').classList.remove('hidden');
    if (!state.confettiActive) startGoldenConfetti();
  } else {
    $('podium-overlay').classList.add('hidden');
    if (state.confettiActive) stopGoldenConfetti();
  }
}

function renderLobby(room) {
  $('lobby-invite-text').textContent = t('shareInvitePrompt', { code: room.code });
  $('lobby-seat-count').textContent = t('seatsFilled', { n: room.players.length, max: room.maxPlayers });

  $('lobby-players-grid').innerHTML = room.players
    .map((p) => {
      const isMe = p.id === room.myId;
      const badges = [];
      if (p.isHost) badges.push(`<span class="mini-badge">${escapeHtml(t('hostBadge'))}</span>`);
      if (isMe) badges.push(`<span class="mini-badge">${escapeHtml(t('youBadge'))}</span>`);
      if (!p.connected) badges.push(`<span class="mini-badge offline">${escapeHtml(t('offlineBadge'))}</span>`);
      return `
        <div class="lobby-player-tile ${isMe ? 'is-me' : ''}">
          <img src="${escapeHtml(p.avatar)}" alt="${escapeHtml(p.name)}" />
          <div class="lobby-player-name">${escapeHtml(p.name)}</div>
          <div class="lobby-badges">${badges.join('')}</div>
        </div>`;
    })
    .join('');

  $('lobby-host-controls').classList.toggle('hidden', !room.isHost);
  $('lobby-guest-wait').classList.toggle('hidden', room.isHost);

  if (room.isHost) {
    $('lobby-rounds-input').value = room.totalRounds;
    $('lobby-rounds-value').textContent = room.totalRounds;
    const canStart = room.players.length >= room.minPlayers;
    $('btn-start-game').disabled = !canStart;
    $('lobby-min-hint').textContent = canStart
      ? ''
      : t('needMorePlayers', { min: room.minPlayers, n: room.players.length });
  }
}

function renderSuspectStrip(room) {
  const candidates = room.players.filter((p) => p.id !== room.myId);
  $('suspect-strip-items').innerHTML = candidates
    .map(
      (p) => `
      <button type="button" class="suspect-chip" data-suspect-id="${escapeHtml(p.id)}">
        <img src="${escapeHtml(p.avatar)}" alt="${escapeHtml(p.name)}" />
        <span>${escapeHtml(p.name)}</span>
      </button>`
    )
    .join('');

  $('suspect-strip-items')
    .querySelectorAll('.suspect-chip')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        promptAccusation(btn.getAttribute('data-suspect-id'));
      });
    });
}

function promptAccusation(playerId) {
  const room = state.room;
  if (!room || room.phase !== 'POLICE_GUESS' || room.paused) return;
  if (!room.mySlip || room.mySlip.role.id !== 'police') return;
  if (playerId === room.myId) return;

  const suspect = room.players.find((p) => p.id === playerId);
  if (!suspect) return;

  state.pendingSuspectId = playerId;
  $('accuse-avatar').src = suspect.avatar;
  $('accuse-text').textContent = t('accuseConfirm', { name: suspect.name });
  $('accuse-modal').classList.remove('hidden');
}

function renderRoundReveal(room) {
  const res = room.lastRoundResult;
  if (!res) return;

  const badge = $('reveal-outcome-badge');
  badge.textContent = res.caught ? t('caughtTitle') : t('escapedTitle');
  badge.className = `reveal-outcome-badge ${res.caught ? 'caught' : 'escaped'}`;

  $('reveal-outcome-sub').textContent = res.caught
    ? t('caughtSubtitle', { police: res.policeName, thief: res.thiefName })
    : t('escapedSubtitle', {
        police: res.policeName,
        suspect: res.suspectName,
        thief: res.thiefName,
        pts: res.policePoints
      });

  $('reveal-list').innerHTML = (res.reveals || [])
    .map(
      (r) => `
      <div class="reveal-row ${r.isPolice ? 'is-police' : r.isThief ? 'is-thief' : ''}">
        <img src="${escapeHtml(r.avatar)}" alt="${escapeHtml(r.name)}" />
        <div class="reveal-row-main">
          <div class="reveal-row-name">
            <span>${escapeHtml(r.name)}</span>
            ${r.isSuspect ? `<span class="mini-badge offline">${escapeHtml(t('accusedBadge'))}</span>` : ''}
          </div>
          <div class="reveal-row-role">
            ${getRoleIconSvg(r.role.id)}
            <span>${escapeHtml(roleName(r.role))} (${escapeHtml(roleSecondaryName(r.role))})</span>
          </div>
        </div>
        <div class="reveal-row-score">
          <div class="reveal-delta ${r.delta === 0 ? 'zero' : ''}">${r.delta > 0 ? t('pointsWon', { pts: r.delta }) : t('pointsZero')}</div>
          <div class="reveal-total">${escapeHtml(t('totalPtsLabel'))}: ${r.totalScore}</div>
        </div>
      </div>`
    )
    .join('');

  const isLast = room.currentRound >= room.totalRounds;
  const nextBtn = $('btn-next-round');
  nextBtn.textContent = isLast ? t('viewFinalBtn') : t('nextRoundBtn');
  nextBtn.classList.toggle('hidden', !room.isHost);
  $('reveal-wait-host').classList.toggle('hidden', room.isHost);
}

function renderPodium(room) {
  $('podium-subtitle').textContent = t('podiumSubtitle', { rounds: room.roundHistory.length || room.totalRounds });

  const board = room.leaderboard || [];
  const top3 = board.slice(0, 3);
  const rankLabels = [t('championBadge'), t('runnerUpBadge'), t('thirdPlaceBadge')];

  $('podium-top3').innerHTML = top3
    .map(
      (p, idx) => `
      <div class="podium-spot rank-${idx + 1}">
        <span class="podium-rank-tag">${escapeHtml(rankLabels[idx])}</span>
        <img src="${escapeHtml(p.avatar)}" alt="${escapeHtml(p.name)}" />
        <div class="podium-name">${escapeHtml(p.name)}</div>
        <div class="podium-pts">${p.score} pts</div>
      </div>`
    )
    .join('');

  $('podium-full-list').innerHTML = board
    .map(
      (p) => `
      <div class="standing-row">
        <span class="standing-rank">#${p.rank}</span>
        <img src="${escapeHtml(p.avatar)}" alt="${escapeHtml(p.name)}" />
        <span class="standing-name">${escapeHtml(p.name)}</span>
        <span class="standing-meta">${escapeHtml(t('caughtStat', { n: p.caughtCount }))} • ${escapeHtml(t('escapedStat', { n: p.escapedCount }))}</span>
        <span class="standing-score">${p.score} pts</span>
      </div>`
    )
    .join('');

  $('btn-play-again').classList.toggle('hidden', !room.isHost);
  $('btn-back-lobby').classList.toggle('hidden', !room.isHost);
}

function renderAdminDrawer(room) {
  if (!room.isHost || !room.adminData) return;
  const d = room.adminData;

  $('admin-stat-phase').textContent = room.paused ? 'PAUSED' : room.phase;
  $('admin-stat-online').textContent = `${d.connectedCount}/${room.players.length}`;
  $('admin-stat-picked').textContent = `${d.pickedCount}/${d.totalSlips}`;

  const pauseBtn = $('btn-admin-pause');
  pauseBtn.textContent = room.paused ? t('adminResumeBtn') : t('adminPauseBtn');
  pauseBtn.disabled = room.phase === 'LOBBY' || room.phase === 'FINISHED';

  $('admin-players-list').innerHTML = room.players
    .map(
      (p) => `
      <div class="admin-player-row">
        <img src="${escapeHtml(p.avatar)}" alt="${escapeHtml(p.name)}" />
        <div class="admin-player-info">
          <strong><span class="status-dot ${p.connected ? '' : 'offline'}"></span>${escapeHtml(p.name)}</strong>
          <span>${p.score} pts ${p.hasPicked ? '• ✓' : ''}</span>
        </div>
        ${
          p.id !== room.myId
            ? `<button type="button" class="glass-btn btn-xs btn-subtle-danger admin-kick-btn" data-kick-id="${escapeHtml(p.id)}" data-kick-name="${escapeHtml(p.name)}">${escapeHtml(t('adminKickBtn'))}</button>`
            : `<span class="mini-badge">${escapeHtml(t('hostBadge'))}</span>`
        }
      </div>`
    )
    .join('');

  $('admin-players-list')
    .querySelectorAll('.admin-kick-btn')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        const pid = btn.getAttribute('data-kick-id');
        const pname = btn.getAttribute('data-kick-name');
        if (!window.confirm(t('adminKickConfirm', { name: pname }))) return;
        state.socket.emit('host:kickPlayer', { playerId: pid }, (ack) => {
          if (!ack?.ok) showToast(tError(ack?.error));
        });
      });
    });

  const logs = d.activityLog || [];
  $('admin-log-list').innerHTML = logs.length
    ? logs.map((e) => `<div class="admin-log-row">${escapeHtml(formatAdminLogEntry(e))}</div>`).join('')
    : `<div class="admin-log-row">${escapeHtml(t('adminNoLogs'))}</div>`;
}

/* ---------------- Socket.io Wiring ---------------- */
function saveSession(roomCode, token) {
  try {
    sessionStorage.setItem(SESSION_ROOM_KEY, roomCode);
    sessionStorage.setItem(SESSION_TOKEN_KEY, token);
  } catch {
    // ignore
  }
}

function clearSession() {
  try {
    sessionStorage.removeItem(SESSION_ROOM_KEY);
    sessionStorage.removeItem(SESSION_TOKEN_KEY);
  } catch {
    // ignore
  }
}

function initSocket() {
  const socket = io({
    reconnection: true,
    reconnectionAttempts: 12,
    reconnectionDelay: 1000
  });
  state.socket = socket;

  socket.on('room:state', (roomState) => {
    renderRoomState(roomState);
  });

  socket.on('round:dealing', () => {
    state.slipShownForRound = 0;
    closeMySlipModal();
    gameAudio.playShuffleSequence();
    state.table3d?.triggerDealAnimation();
  });

  socket.on('police:revealed', () => {
    gameAudio.playPoliceReveal();
  });

  socket.on('round:revealed', (result) => {
    if (!result || result.timestamp === state.lastRevealTimestamp) return;
    state.lastRevealTimestamp = result.timestamp;
    // Play thief-caught.mp3 or thief-escaped.mp3 immediately!
    gameAudio.play(result.audioKey || (result.caught ? 'thief-caught' : 'thief-escaped'));
  });

  socket.on('room:toast', ({ key, params }) => {
    showToast(t(key, params || {}));
  });

  socket.on('room:kicked', () => {
    clearSession();
    state.room = null;
    stopGoldenConfetti();
    showView('home');
    showToast(t('toastYouKicked'), 4500);
  });

  socket.on('disconnect', () => {
    if (state.room) {
      showToast(t('toastConnectionLost'), 3000);
    }
  });

  socket.on('connect', () => {
    // Attempt automatic reconnect if returning inside same tab
    try {
      const savedRoom = sessionStorage.getItem(SESSION_ROOM_KEY);
      const savedToken = sessionStorage.getItem(SESSION_TOKEN_KEY);
      if (savedRoom && savedToken) {
        socket.emit('room:join', { roomCode: savedRoom, token: savedToken }, (ack) => {
          if (ack?.ok && ack.state) {
            showView('game');
            renderRoomState(ack.state);
          } else {
            clearSession();
          }
        });
      }
    } catch {
      // ignore
    }
  });
}

/* ---------------- Actions ---------------- */
function handlePickSlip(slipIndex) {
  if (!state.room || state.room.phase !== 'PICKING' || state.room.paused) return;
  if (state.room.mySlip) return;
  gameAudio.unlock();
  state.socket.emit('game:pickSlip', { slipIndex }, (ack) => {
    if (!ack?.ok) {
      showToast(tError(ack?.error));
      return;
    }
    if (state.room) {
      state.room.mySlip = ack.slip;
      openMySlipModal();
    }
  });
}

function copyText(text, labelEl) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast(t('copied')));
  } else {
    const tmp = document.createElement('textarea');
    tmp.value = text;
    document.body.appendChild(tmp);
    tmp.select();
    document.execCommand('copy');
    tmp.remove();
    showToast(t('copied'));
  }
  if (labelEl) {
    const prev = labelEl.textContent;
    labelEl.textContent = t('copied');
    setTimeout(() => (labelEl.textContent = prev), 1400);
  }
}

function updateRoundsSliderLabel(val) {
  const n = parseInt(val, 10) || 5;
  $('label-rounds-val').textContent = n === 1 ? t('roundsValueSingle') : t('roundsValue', { n });
}

/* ---------------- Initialization ---------------- */
async function boot() {
  initI18n();
  updateMuteButtons();

  // Preload dynamic custom audio manifest (/api/audio-files)
  loadAudioFiles();

  // Initialize 3D tabletop scene immediately behind home screen & game room
  state.table3d = new TabletopScene3D($('table-3d-container'), {
    onPickSlip: (slipIndex) => handlePickSlip(slipIndex),
    onAccusePlayer: (playerId) => promptAccusation(playerId)
  });

  // Load saved display name & realistic avatars
  try {
    const savedName = localStorage.getItem(NAME_STORAGE_KEY);
    if (savedName) $('input-player-name').value = savedName;
  } catch {
    // ignore
  }

  state.avatars = await fetchAvailableAvatars();
  if (
    !state.selectedAvatar.startsWith('data:image/') &&
    !state.avatars.some((a) => a.url === state.selectedAvatar) &&
    state.avatars[0]
  ) {
    state.selectedAvatar = state.avatars[0].url;
  }
  renderAvatarPresets();
  updateRoundsSliderLabel($('input-total-rounds').value);

  // Support direct invite link (?room=1234)
  const params = new URLSearchParams(window.location.search);
  const invitedCode = params.get('room');
  if (invitedCode && /^\d{4}$/.test(invitedCode)) {
    $('input-room-code').value = invitedCode;
    switchHomeTab('join');
  }

  initSocket();
  bindUIEvents();
}

function switchHomeTab(tab) {
  const isCreate = tab === 'create';
  $('tab-create').classList.toggle('active', isCreate);
  $('tab-create').setAttribute('aria-selected', String(isCreate));
  $('tab-join').classList.toggle('active', !isCreate);
  $('tab-join').setAttribute('aria-selected', String(!isCreate));
  $('form-create-room').classList.toggle('hidden', !isCreate);
  $('form-join-room').classList.toggle('hidden', isCreate);
  showHomeError('');
}

function bindUIEvents() {
  // Language toggles (Home + Game Room) — instant live bilingual switch!
  document.querySelectorAll('.lang-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      toggleLang();
      updateMuteButtons();
      updateRoundsSliderLabel($('input-total-rounds').value);
      if (!$('modal-rules').classList.contains('hidden')) renderRulesModal();
      if (!$('modal-roles').classList.contains('hidden')) renderRolesCatalogModal();
      if (state.room) renderRoomState(state.room);
      if (!$('slip-modal').classList.contains('hidden') && state.room?.mySlip) {
        const r = state.room.mySlip.role;
        $('slip-role-title').textContent = roleName(r);
        $('slip-role-sub').textContent = roleSecondaryName(r);
        $('slip-role-points').textContent = t('rolePointsLabel', { pts: r.points });
      }
    });
  });

  // Mute / Unmute toggles
  document.querySelectorAll('.mute-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      gameAudio.toggleMute();
      updateMuteButtons();
    });
  });

  // Info modals
  $('btn-home-rules').addEventListener('click', () => openModal('modal-rules'));
  $('btn-home-roles').addEventListener('click', () => openModal('modal-roles'));
  $('btn-game-rules').addEventListener('click', () => openModal('modal-rules'));
  $('btn-game-roles').addEventListener('click', () => openModal('modal-roles'));

  document.querySelectorAll('.modal-close').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close')));
  });

  ['modal-rules', 'modal-roles'].forEach((id) => {
    $(id).addEventListener('click', (e) => {
      if (e.target === $(id)) closeModal(id);
    });
  });

  // Photo upload & camera capture
  $('input-avatar-upload').addEventListener('change', handlePhotoUpload);
  $('input-avatar-camera').addEventListener('change', handlePhotoUpload);

  // Home tabs
  $('tab-create').addEventListener('click', () => switchHomeTab('create'));
  $('tab-join').addEventListener('click', () => switchHomeTab('join'));

  // Rounds slider
  $('input-total-rounds').addEventListener('input', (e) => updateRoundsSliderLabel(e.target.value));

  // Create room submit
  $('form-create-room').addEventListener('submit', (e) => {
    e.preventDefault();
    gameAudio.unlock();
    const name = $('input-player-name').value.trim();
    if (!name) return showHomeError(t('errors.NAME_REQUIRED'));
    try { localStorage.setItem(NAME_STORAGE_KEY, name); } catch {}
    showHomeError('');

    state.socket.emit(
      'room:create',
      {
        name,
        avatar: state.selectedAvatar,
        totalRounds: parseInt($('input-total-rounds').value, 10) || 5
      },
      (ack) => {
        if (!ack?.ok) return showHomeError(tError(ack?.error));
        saveSession(ack.roomCode, ack.token);
        showView('game');
        renderRoomState(ack.state);
        try {
          const url = `${window.location.origin}${window.location.pathname}?room=${ack.roomCode}`;
          window.history.replaceState({}, '', url);
        } catch {}
      }
    );
  });

  // Join room submit
  $('form-join-room').addEventListener('submit', (e) => {
    e.preventDefault();
    gameAudio.unlock();
    const name = $('input-player-name').value.trim();
    const roomCode = $('input-room-code').value.trim();
    if (!name) return showHomeError(t('errors.NAME_REQUIRED'));
    if (!/^\d{4}$/.test(roomCode)) return showHomeError(t('errors.ROOM_NOT_FOUND'));
    try { localStorage.setItem(NAME_STORAGE_KEY, name); } catch {}
    showHomeError('');

    state.socket.emit(
      'room:join',
      {
        roomCode,
        name,
        avatar: state.selectedAvatar
      },
      (ack) => {
        if (!ack?.ok) return showHomeError(tError(ack?.error));
        saveSession(ack.roomCode, ack.token);
        showView('game');
        renderRoomState(ack.state);
        try {
          const url = `${window.location.origin}${window.location.pathname}?room=${ack.roomCode}`;
          window.history.replaceState({}, '', url);
        } catch {}
      }
    );
  });

  // Copy code & invite link
  $('btn-copy-code').addEventListener('click', () => {
    if (state.room) copyText(state.room.code);
  });

  const handleCopyLink = (btn) => {
    if (!state.room) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${state.room.code}`;
    copyText(url, btn);
  };
  $('btn-copy-link').addEventListener('click', (e) => handleCopyLink(e.currentTarget));
  $('btn-guest-copy-link').addEventListener('click', (e) => handleCopyLink(e.currentTarget));

  // Lobby host controls
  $('lobby-rounds-input').addEventListener('input', (e) => {
    $('lobby-rounds-value').textContent = e.target.value;
  });
  $('lobby-rounds-input').addEventListener('change', (e) => {
    state.socket.emit('host:updateSettings', { totalRounds: parseInt(e.target.value, 10) });
  });

  $('btn-start-game').addEventListener('click', () => {
    gameAudio.unlock();
    state.socket.emit('host:startGame', {}, (ack) => {
      if (!ack?.ok) showToast(tError(ack?.error));
    });
  });

  // Active game dock
  $('btn-view-my-slip').addEventListener('click', () => openMySlipModal());
  $('btn-close-slip').addEventListener('click', () => closeMySlipModal());
  $('slip-modal').addEventListener('click', (e) => {
    if (e.target === $('slip-modal') || e.target.classList.contains('slip-unfold-stage')) {
      closeMySlipModal();
    }
  });

  $('btn-reveal-police').addEventListener('click', () => {
    gameAudio.unlock();
    state.socket.emit('game:revealPolice', {}, (ack) => {
      if (!ack?.ok) showToast(tError(ack?.error));
    });
  });

  $('btn-speak-pulse').addEventListener('click', () => {
    gameAudio.unlock();
    state.socket.emit('player:speak', { active: true });
    showToast(t('speaking'), 1500);
  });

  $('btn-skip-deal').addEventListener('click', () => {
    state.socket.emit('host:skipDealing');
  });

  // Accusation confirm modal
  $('btn-accuse-cancel').addEventListener('click', () => {
    state.pendingSuspectId = null;
    $('accuse-modal').classList.add('hidden');
  });
  $('btn-accuse-confirm').addEventListener('click', () => {
    const suspectPlayerId = state.pendingSuspectId;
    state.pendingSuspectId = null;
    $('accuse-modal').classList.add('hidden');
    if (!suspectPlayerId) return;
    gameAudio.unlock();
    state.socket.emit('game:guessThief', { suspectPlayerId }, (ack) => {
      if (!ack?.ok) showToast(tError(ack?.error));
    });
  });

  // Round reveal -> next round / finish
  $('btn-next-round').addEventListener('click', () => {
    state.socket.emit('host:nextRound', {}, (ack) => {
      if (!ack?.ok) showToast(tError(ack?.error));
    });
  });

  // Final podium actions
  $('btn-play-again').addEventListener('click', () => {
    stopGoldenConfetti();
    state.socket.emit('host:startGame', {}, (ack) => {
      if (!ack?.ok) showToast(tError(ack?.error));
    });
  });
  $('btn-back-lobby').addEventListener('click', () => {
    stopGoldenConfetti();
    state.socket.emit('host:returnLobby');
  });

  const handleLeave = () => {
    stopGoldenConfetti();
    closeMySlipModal();
    $('admin-drawer').classList.add('hidden');
    document.body.classList.remove('admin-open');
    state.socket.emit('room:leave', {}, () => {
      clearSession();
      state.room = null;
      showView('home');
      try { window.history.replaceState({}, '', window.location.pathname); } catch {}
    });
  };
  $('btn-leave-room').addEventListener('click', handleLeave);
  $('btn-podium-leave').addEventListener('click', handleLeave);

  // Admin Drawer
  $('btn-game-admin').addEventListener('click', () => {
    const willOpen = $('admin-drawer').classList.contains('hidden');
    $('admin-drawer').classList.toggle('hidden', !willOpen);
    document.body.classList.toggle('admin-open', willOpen);
  });
  $('btn-close-admin').addEventListener('click', () => {
    $('admin-drawer').classList.add('hidden');
    document.body.classList.remove('admin-open');
  });
  $('btn-admin-pause').addEventListener('click', () => {
    state.socket.emit('host:togglePause', {}, (ack) => {
      if (!ack?.ok) showToast(tError(ack?.error));
    });
  });
  $('btn-paused-resume').addEventListener('click', () => {
    state.socket.emit('host:togglePause');
  });
  $('btn-admin-end').addEventListener('click', () => {
    if (!window.confirm(t('adminConfirmEnd'))) return;
    state.socket.emit('host:endGame');
    $('admin-drawer').classList.add('hidden');
    document.body.classList.remove('admin-open');
  });
  $('btn-admin-lobby').addEventListener('click', () => {
    state.socket.emit('host:returnLobby');
    $('admin-drawer').classList.add('hidden');
    document.body.classList.remove('admin-open');
  });
}

boot();
