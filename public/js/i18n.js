/* Complete Bilingual Dictionary (English & Malayalam) with localStorage persistence */

const LANG_STORAGE_KEY = 'kp_language';

const TRANSLATIONS = {
  en: {
    brandTitle: 'Kallanum Polisum',
    brandSubtitle: 'The Classic Tabletop Game of Deduction',
    tagline: 'Gather up to 15 friends around the table. Folded slips, sharp instincts, one hidden Thief.',
    langToggleLabel: 'English | മലയാളം',
    howToPlay: 'How to Play',
    roleHierarchy: 'Role Hierarchy',
    soundOn: 'Sound On',
    soundOff: 'Muted',
    adminPanel: 'Admin Panel',
    leaveRoom: 'Leave',
    copyCode: 'Copy Code',
    copyLink: 'Copy Invite Link',
    copied: 'Copied!',
    speak: 'Speak',
    speaking: 'Speaking',

    // Home Screen
    yourProfile: 'Your Seat & Portrait',
    displayNameLabel: 'Display Name',
    displayNamePlaceholder: 'Enter your name',
    chooseAvatar: 'Choose Portrait or Upload Photo',
    uploadPhoto: 'Upload Photo',
    takePhoto: 'Camera',
    photoHint: 'JPG/PNG auto-cropped & resized for fast play.',
    createRoomTab: 'Create Room',
    joinRoomTab: 'Join Room',
    roundsLabel: 'Number of Rounds',
    roundsValue: '{n} Rounds',
    roundsValueSingle: '1 Round',
    createRoomBtn: 'Host New Table',
    roomCodeLabel: '4-Digit Room Code',
    roomCodePlaceholder: 'e.g. 4821',
    joinRoomBtn: 'Join Table',
    minPlayersNotice: 'Supports 3 to 15 players • Mobile-first 3D Tabletop',

    // Lobby
    roomLabel: 'Room',
    roundLabel: 'Round {c} of {t}',
    waitingPlayers: 'Waiting for Players',
    seatsFilled: '{n} / {max} Seated',
    hostBadge: 'Host',
    youBadge: 'You',
    offlineBadge: 'Reconnecting',
    startGameBtn: 'Deal Round 1',
    needMorePlayers: 'Need at least {min} players to start ({n}/{min})',
    waitingForHost: 'Waiting for host to start the game...',
    roundsSetting: 'Total Rounds',
    shareInvitePrompt: 'Share room code {code} or the invite link with friends.',

    // Phases
    phaseDealing: 'Shuffling & tossing folded slips...',
    phasePicking: 'Tap a folded paper slip on the table',
    phasePickingDone: 'Slip secured! Waiting for others ({picked}/{total})',
    phasePoliceReveal: 'All slips picked! Waiting for the Police to reveal themselves...',
    phasePoliceRevealSelf: 'You are the Police! Reveal yourself to begin the search.',
    phasePoliceGuess: '{name} (Police) is looking for the Thief...',
    phasePoliceGuessSelf: 'You are the Police! Tap the seat or portrait of the Thief.',
    phasePaused: 'Game Paused by Host',
    phasePausedSub: 'Please wait until the host resumes the round.',

    // Actions & Private Slip
    secretSlipTitle: 'Your Private Slip',
    secretSlipSub: 'Tap outside to hide it from prying eyes',
    viewMySlip: 'View My Slip',
    hideSlip: 'Keep Secret',
    revealPoliceBtn: 'Reveal Police',
    accusePrompt: 'Tap a suspect to accuse:',
    accuseConfirm: 'Accuse {name} as the Thief?',
    policePointsBadge: 'Police Bounty: {pts} pts',
    thiefWarning: 'Stay composed. If Police guesses wrong, you steal {pts} pts!',
    thiefZeroNote: '0 pts if caught • Steals Police pts if escaped',
    rolePointsLabel: '{pts} pts',
    tapToUnfold: 'Tap to unfold',
    skipAnim: 'Skip',
    confirmBtn: 'Confirm',
    cancelBtn: 'Cancel',

    // Round Reveal
    caughtTitle: 'Thief Caught!',
    caughtSubtitle: '{police} (Police) correctly caught {thief}!',
    escapedTitle: 'Thief Escaped!',
    escapedSubtitle: '{police} accused {suspect}, but {thief} got away with {pts} pts!',
    nextRoundBtn: 'Deal Next Round',
    viewFinalBtn: 'View Final Leaderboard',
    waitingHostNext: 'Waiting for host to deal next round...',
    accusedBadge: 'Accused',
    roundBreakdownTitle: 'All Roles Revealed',
    totalPtsLabel: 'Total',
    pointsWon: '+{pts}',
    pointsZero: '0',

    // Final Leaderboard / Podium
    podiumTitle: 'Final Standings',
    podiumSubtitle: 'After {rounds} thrilling rounds around the table',
    championBadge: 'Champion',
    runnerUpBadge: '2nd Place',
    thirdPlaceBadge: '3rd Place',
    standingsTitle: 'Complete Leaderboard',
    caughtStat: '{n} caught',
    escapedStat: '{n} escaped',
    playAgainBtn: 'Play Again',
    backToLobbyBtn: 'Back to Lobby',
    instaCardTitle: 'Follow on Instagram for more games & updates!',
    instaCardSub: 'Created with craft by @__abdulla_anwer__',
    followBtn: 'Follow',
    madeByText: 'Made by @__abdulla_anwer__',

    // Admin Panel
    adminTitle: 'Host Admin Dashboard',
    adminSub: 'Visible only to room creator',
    adminStatus: 'Room Status',
    adminConnected: 'Online',
    adminPicked: 'Slips Picked',
    adminPauseBtn: 'Pause Game',
    adminResumeBtn: 'Resume Game',
    adminEndGameBtn: 'End Game Early',
    adminReturnLobbyBtn: 'Reset to Lobby',
    adminPlayersTitle: 'Seated Players',
    adminKickBtn: 'Kick',
    adminKickConfirm: 'Kick {name} from the room?',
    adminFairPlayNote: 'Fair-play lock: players’ secret roles remain hidden until Round Reveal.',
    adminLogTitle: 'Live Activity Log',
    adminConfirmEnd: 'End the game now and show standings?',
    adminNoLogs: 'No activity yet.',

    // Activity Log Entries
    logRoomCreated: '{name} created room ({rounds} rounds)',
    logJoined: '{name} took a seat ({count} total)',
    logReconnected: '{name} reconnected',
    logDisconnected: '{name} lost connection',
    logLeft: '{name} left the table',
    logHostChanged: '{name} is now Host',
    logRoundsUpdated: 'Host set rounds to {rounds}',
    logKicked: '{name} was removed by Host',
    logRoundStarted: 'Round {round}/{totalRounds} dealt ({playerCount} players)',
    logRoundRedealt: 'Round {round} re-dealt cleanly',
    logRoundCancelledLow: 'Round returned to lobby (under 3 players)',
    logSlipPicked: '{name} picked a folded slip',
    logAllPicked: 'All players picked their slips',
    logPoliceRevealed: '{name} revealed as Police ({policePoints} pts)',
    logThiefCaught: '{policeName} caught {thiefName} (+{points} pts)',
    logThiefEscaped: '{thiefName} escaped! {policeName} accused {suspectName}',
    logPaused: 'Host paused the game',
    logResumed: 'Host resumed the game',
    logFinished: 'Match finished after {rounds} rounds',
    logEndedByHost: 'Host ended the game early',
    logReturnedLobby: 'Host returned room to lobby',

    // Modals: How to Play & Roles
    howToPlayTitle: 'How to Play',
    rulesList: [
      {
        title: '1. Gather 3 to 15 Players',
        text: 'Create a 4-digit room code and share the link. Everyone sets their name and portrait photo around the 3D wooden table.'
      },
      {
        title: '2. Pick a Folded Slip',
        text: 'Each round, folded paper slips are shuffled and tossed onto the table. Tap one to privately read your role and point value.'
      },
      {
        title: '3. Police Reveals & Hunts',
        text: 'Once every slip is picked, the player holding Police taps "Reveal Police" and accuses the player they suspect is the Thief.'
      },
      {
        title: '4. Scoring & Steal Rule',
        text: 'Police gets randomized 100–200 points. Guess RIGHT to keep them; guess WRONG and the Thief steals those points! Everyone else keeps their own role points.'
      },
      {
        title: '5. Win After Up to 10 Rounds',
        text: 'Play up to 10 rounds. The player with the highest total score takes the crown on the final podium.'
      }
    ],
    rolesModalTitle: 'Exact Role Hierarchy',
    rolesModalSubtitle: 'Police & Thief are always included in every round. Remaining seats fill strictly from King down to Helper.',
    policePointsNote: 'Randomized per round: 100, 120, 150, 180, or 200 pts',
    thiefPointsNote: '0 pts (Steals Police points if Police guesses wrong)',
    alwaysIncluded: 'Always in Round',
    hierarchyHeading: 'Ranked Citizens (Filled in Order)',
    closeBtn: 'Close',

    // Toasts & Errors
    toastJoined: '{name} joined the table.',
    toastReconnected: '{name} reconnected.',
    toastLeft: '{name} left the table.',
    toastKicked: '{name} was kicked by the host.',
    toastRedealKeyLeft: '{name} held a key role and left. Re-dealing round!',
    toastReturnedLowPlayers: 'Under 3 players left — returned to lobby.',
    toastPaused: 'Game paused by host.',
    toastResumed: 'Game resumed.',
    toastYouKicked: 'You were removed from the room by the host.',
    toastConnectionLost: 'Connection lost. Reconnecting...',
    toastAudioUnlocked: 'Audio ready',

    errors: {
      NAME_REQUIRED: 'Please enter your display name.',
      ROOM_NOT_FOUND: 'Room not found. Check the 4-digit code.',
      ROOM_FULL: 'This room is full (max 15 players).',
      GAME_ALREADY_STARTED: 'This game is already in progress.',
      KICKED_FROM_ROOM: 'You were kicked from this room.',
      MIN_PLAYERS_REQUIRED: 'At least 3 players are required to start.',
      NOT_HOST: 'Only the host can perform that action.',
      GAME_PAUSED: 'The game is currently paused.',
      ALREADY_PICKED: 'You already picked a slip this round.',
      SLIP_ALREADY_TAKEN: 'That slip was just picked! Choose another.',
      NOT_POLICE: 'Only the Police can do that.',
      CANNOT_ACCUSE_SELF: 'You cannot accuse yourself.',
      SERVER_ERROR: 'Something went wrong. Please try again.'
    }
  },

  ml: {
    brandTitle: 'കള്ളനും പോലീസും',
    brandSubtitle: 'സൂക്ഷ്മബുദ്ധിയുടെയും അഭിനയത്തിന്റെയും ക്ലാസിക് മേശക്കളി',
    tagline: '15 സുഹൃത്തുക്കൾ വരെ ഒരു മേശയ്ക്ക് ചുറ്റും. മടക്കിയ ചീട്ടുകൾ, കൂർമ്മബുദ്ധി, ഒളിച്ചിരിക്കുന്ന ഒരു കള്ളൻ.',
    langToggleLabel: 'English | മലയാളം',
    howToPlay: 'കളിക്കുന്ന വിധം',
    roleHierarchy: 'ചീട്ടുകളുടെ ക്രമം',
    soundOn: 'ശബ്ദം ഓൺ',
    soundOff: 'മ്യൂട്ട്',
    adminPanel: 'അഡ്മിൻ പാനൽ',
    leaveRoom: 'പുറത്തിറങ്ങുക',
    copyCode: 'കോഡ് പകർത്തുക',
    copyLink: 'ലിങ്ക് പകർത്തുക',
    copied: 'പകർത്തി!',
    speak: 'സംസാരിക്കുക',
    speaking: 'സംസാരിക്കുന്നു',

    // Home Screen
    yourProfile: 'നിങ്ങളുടെ പേരും ചിത്രവും',
    displayNameLabel: 'പേര്',
    displayNamePlaceholder: 'നിങ്ങളുടെ പേര് നൽകുക',
    chooseAvatar: 'പോർട്രെയ്റ്റ് തിരഞ്ഞെടുക്കുക അല്ലെങ്കിൽ ഫോട്ടോ ചേർക്കുക',
    uploadPhoto: 'ഫോട്ടോ അപ്‌ലോഡ്',
    takePhoto: 'ക്യാമറ',
    photoHint: 'വേഗതയേറിയ കളിക്കായി ഫോട്ടോ സ്വയമേവ ക്രമീകരിക്കും.',
    createRoomTab: 'റൂം തുടങ്ങുക',
    joinRoomTab: 'റൂമിൽ ചേരുക',
    roundsLabel: 'റൗണ്ടുകളുടെ എണ്ണം',
    roundsValue: '{n} റൗണ്ടുകൾ',
    roundsValueSingle: '1 റൗണ്ട്',
    createRoomBtn: 'പുതിയ മേശ ഒരുക്കുക',
    roomCodeLabel: '4-അക്ക റൂം കോഡ്',
    roomCodePlaceholder: 'ഉദാ: 4821',
    joinRoomBtn: 'മേശയിൽ ചേരുക',
    minPlayersNotice: '3 മുതൽ 15 കളിക്കാർ വരെ • മൊബൈലിന് അനുയോജ്യമായ 3D മേശ',

    // Lobby
    roomLabel: 'റൂം',
    roundLabel: 'റൗണ്ട് {c} / {t}',
    waitingPlayers: 'കളിക്കാരെ കാത്തിരിക്കുന്നു',
    seatsFilled: '{n} / {max} ഇരുന്നു',
    hostBadge: 'ഹോസ്റ്റ്',
    youBadge: 'നിങ്ങൾ',
    offlineBadge: 'കണക്റ്റ് ചെയ്യുന്നു',
    startGameBtn: 'റൗണ്ട് 1 തുടങ്ങുക',
    needMorePlayers: 'കളി തുടങ്ങാൻ കുറഞ്ഞത് {min} പേർ വേണം ({n}/{min})',
    waitingForHost: 'ഹോസ്റ്റ് കളി തുടങ്ങുന്നത് കാത്തിരിക്കുന്നു...',
    roundsSetting: 'ആകെ റൗണ്ടുകൾ',
    shareInvitePrompt: 'റൂം കോഡ് {code} അല്ലെങ്കിൽ ക്ഷണ ലിങ്ക് സുഹൃത്തുക്കൾക്ക് അയക്കൂ.',

    // Phases
    phaseDealing: 'മടക്കിയ ചീട്ടുകൾ കൂട്ടിക്കലർത്ത് മേശയിലേക്ക് എറിയുന്നു...',
    phasePicking: 'മേശയിലെ ഒരു മടക്കിയ ചീട്ട് തിരഞ്ഞെടുക്കുക',
    phasePickingDone: 'ചീട്ട് എടുത്തു! മറ്റുള്ളവരെ കാത്തിരിക്കുന്നു ({picked}/{total})',
    phasePoliceReveal: 'എല്ലാവരും ചീട്ടെടുത്തു! പോലീസ് സ്വയം വെളിപ്പെടുത്താൻ കാത്തിരിക്കുന്നു...',
    phasePoliceRevealSelf: 'നിങ്ങൾ പോലീസാണ്! കള്ളനെ തിരയാൻ സ്വയം വെളിപ്പെടുത്തുക.',
    phasePoliceGuess: '{name} (പോലീസ്) കള്ളനെ തിരയുന്നു...',
    phasePoliceGuessSelf: 'നിങ്ങൾ പോലീസാണ്! കള്ളനാണെന്ന് സംശയിക്കുന്നയാളുടെ ചിത്രത്തിൽ തൊടുക.',
    phasePaused: 'ഹോസ്റ്റ് കളി താൽക്കാലികമായി നിർത്തിയിരിക്കുന്നു',
    phasePausedSub: 'ഹോസ്റ്റ് കളി പുനരാരംഭിക്കുന്നതുവരെ കാത്തിരിക്കുക.',

    // Actions & Private Slip
    secretSlipTitle: 'നിങ്ങളുടെ രഹസ്യ ചീട്ട്',
    secretSlipSub: 'മറ്റുള്ളവർ കാണാതിരിക്കാൻ പുറത്ത് തൊട്ട് മറയ്ക്കുക',
    viewMySlip: 'എന്റെ ചീട്ട് കാണുക',
    hideSlip: 'രഹസ്യമാക്കുക',
    revealPoliceBtn: 'ഞാൻ പോലീസ്',
    accusePrompt: 'സംശയിക്കുന്നയാളെ തിരഞ്ഞെടുക്കുക:',
    accuseConfirm: '{name} ആണോ കള്ളൻ?',
    policePointsBadge: 'പോലീസ് പോയിന്റ്: {pts}',
    thiefWarning: 'ശാന്തനായിരിക്കുക! പോലീസിന് തെറ്റിയാൽ {pts} പോയിന്റ് നിങ്ങൾക്ക്!',
    thiefZeroNote: 'പിടിക്കപ്പെട്ടാൽ 0 • രക്ഷപ്പെട്ടാൽ പോലീസിന്റെ പോയിന്റ്',
    rolePointsLabel: '{pts} പോയിന്റ്',
    tapToUnfold: 'തുറക്കാൻ തൊടുക',
    skipAnim: 'ഒഴിവാക്കുക',
    confirmBtn: 'ഉറപ്പാക്കുക',
    cancelBtn: 'വേണ്ട',

    // Round Reveal
    caughtTitle: 'കള്ളൻ പിടിക്കപ്പെട്ടു!',
    caughtSubtitle: '{police} (പോലീസ്) കള്ളനായ {thief}-നെ കൃത്യമായി പിടികൂടി!',
    escapedTitle: 'കള്ളൻ രക്ഷപ്പെട്ടു!',
    escapedSubtitle: '{police}, {suspect}-നെയാണ് സംശയിച്ചത് — പക്ഷേ {thief} {pts} പോയിന്റുമായി രക്ഷപ്പെട്ടു!',
    nextRoundBtn: 'അടുത്ത റൗണ്ട്',
    viewFinalBtn: 'അന്തിമ ഫലം കാണുക',
    waitingHostNext: 'അടുത്ത റൗണ്ടിനായി ഹോസ്റ്റിനെ കാത്തിരിക്കുന്നു...',
    accusedBadge: 'സംശയിച്ചത്',
    roundBreakdownTitle: 'എല്ലാ ചീട്ടുകളും വെളിപ്പെടുത്തി',
    totalPtsLabel: 'ആകെ',
    pointsWon: '+{pts}',
    pointsZero: '0',

    // Final Leaderboard / Podium
    podiumTitle: 'അന്തിമ ലീഡർബോർഡ്',
    podiumSubtitle: '{rounds} ആവേശകരമായ റൗണ്ടുകൾക്ക് ശേഷം',
    championBadge: 'ജേതാവ്',
    runnerUpBadge: 'രണ്ടാം സ്ഥാനം',
    thirdPlaceBadge: 'മൂന്നാം സ്ഥാനം',
    standingsTitle: 'പൂർണ്ണ പോയിന്റ് പട്ടിക',
    caughtStat: '{n} പിടിച്ചു',
    escapedStat: '{n} രക്ഷപ്പെട്ടു',
    playAgainBtn: 'വീണ്ടും കളിക്കുക',
    backToLobbyBtn: 'ലോബിയിലേക്ക്',
    instaCardTitle: 'കൂടുതൽ കളികൾക്കും അപ്ഡേറ്റുകൾക്കും ഇൻസ്റ്റാഗ്രാമിൽ ഫോളോ ചെയ്യൂ!',
    instaCardSub: 'നിർമ്മിച്ചത്: @__abdulla_anwer__',
    followBtn: 'ഫോളോ',
    madeByText: 'Made by @__abdulla_anwer__',

    // Admin Panel
    adminTitle: 'ഹോസ്റ്റ് അഡ്മിൻ ഡാഷ്‌ബോർഡ്',
    adminSub: 'റൂം സ്രഷ്ടാവിന് മാത്രം കാണാം',
    adminStatus: 'റൂം നില',
    adminConnected: 'ഓൺലൈൻ',
    adminPicked: 'എടുത്ത ചീട്ടുകൾ',
    adminPauseBtn: 'താൽക്കാലികമായി നിർത്തുക',
    adminResumeBtn: 'പുനരാരംഭിക്കുക',
    adminEndGameBtn: 'കളി അവസാനിപ്പിക്കുക',
    adminReturnLobbyBtn: 'ലോബിയിലേക്ക് മാറ്റുക',
    adminPlayersTitle: 'ഇരിക്കുന്ന കളിക്കാർ',
    adminKickBtn: 'ഒഴിവാക്കുക',
    adminKickConfirm: '{name}-നെ റൂമിൽ നിന്ന് ഒഴിവാക്കണോ?',
    adminFairPlayNote: 'ന്യായമായ കളി: റൗണ്ട് വെളിപ്പെടുത്തുന്നത് വരെ മറ്റുള്ളവരുടെ ചീട്ടുകൾ രഹസ്യമായിരിക്കും.',
    adminLogTitle: 'തത്സമയ പ്രവർത്തനങ്ങൾ',
    adminConfirmEnd: 'കളി ഇപ്പോൾ അവസാനിപ്പിച്ച് ഫലം കാണിക്കണോ?',
    adminNoLogs: 'പ്രവർത്തനങ്ങളൊന്നുമില്ല.',

    // Activity Log Entries
    logRoomCreated: '{name} റൂം തുടങ്ങി ({rounds} റൗണ്ട്)',
    logJoined: '{name} മേശയിൽ ചേർന്നു (ആകെ {count})',
    logReconnected: '{name} വീണ്ടും കണക്റ്റ് ചെയ്തു',
    logDisconnected: '{name} കണക്ഷൻ നഷ്ടപ്പെട്ടു',
    logLeft: '{name} മേശ വിട്ടുപോയി',
    logHostChanged: '{name} ഇപ്പോൾ ഹോസ്റ്റാണ്',
    logRoundsUpdated: 'ഹോസ്റ്റ് റൗണ്ടുകൾ {rounds} ആയി മാറ്റി',
    logKicked: 'ഹോസ്റ്റ് {name}-നെ ഒഴിവാക്കി',
    logRoundStarted: 'റൗണ്ട് {round}/{totalRounds} തുടങ്ങി ({playerCount} പേർ)',
    logRoundRedealt: 'റൗണ്ട് {round} വീണ്ടും വിതരണം ചെയ്തു',
    logRoundCancelledLow: 'കളിക്കാർ കുറവായതിനാൽ ലോബിയിലേക്ക് മാറ്റി',
    logSlipPicked: '{name} ഒരു ചീട്ട് എടുത്തു',
    logAllPicked: 'എല്ലാവരും ചീട്ടുകൾ എടുത്തു',
    logPoliceRevealed: '{name} പോലീസാണെന്ന് വെളിപ്പെടുത്തി ({policePoints} പോയിന്റ്)',
    logThiefCaught: '{policeName}, {thiefName}-നെ പിടിച്ചു (+{points})',
    logThiefEscaped: '{thiefName} രക്ഷപ്പെട്ടു! {policeName} {suspectName}-നെ സംശയിച്ചു',
    logPaused: 'ഹോസ്റ്റ് കളി നിർത്തിവച്ചു',
    logResumed: 'ഹോസ്റ്റ് കളി തുടർന്നു',
    logFinished: '{rounds} റൗണ്ടുകൾക്ക് ശേഷം കളി പൂർത്തിയായി',
    logEndedByHost: 'ഹോസ്റ്റ് കളി അവസാനിപ്പിച്ചു',
    logReturnedLobby: 'റൂം ലോബിയിലേക്ക് മാറ്റി',

    // Modals: How to Play & Roles
    howToPlayTitle: 'കളിക്കുന്ന വിധം',
    rulesList: [
      {
        title: '1. 3 മുതൽ 15 കളിക്കാർ വരെ ചേരുക',
        text: '4-അക്ക റൂം കോഡ് ഉണ്ടാക്കി ലിങ്ക് പങ്കിടുക. എല്ലാവരും പേരും ഫോട്ടോയും നൽകി 3D മേശയ്ക്ക് ചുറ്റും ഇരിക്കുക.'
      },
      {
        title: '2. മടക്കിയ ചീട്ട് തിരഞ്ഞെടുക്കുക',
        text: 'ഓരോ റൗണ്ടിലും മടക്കിയ ചീട്ടുകൾ മേശയിലേക്ക് വീഴും. ഒന്ന് തൊട്ട് നിങ്ങളുടെ ചീട്ടും പോയിന്റും രഹസ്യമായി കാണുക.'
      },
      {
        title: '3. പോലീസ് വെളിപ്പെടുത്തലും തിരച്ചിലും',
        text: 'എല്ലാവരും ചീട്ടെടുത്താൽ, പോലീസ് "ഞാൻ പോലീസ്" അമർത്തി കള്ളനാണെന്ന് സംശയിക്കുന്നയാളെ ചൂണ്ടിക്കാണിക്കുക.'
      },
      {
        title: '4. പോയിന്റ് നിയമം',
        text: 'പോലീസിന് 100–200 പോയിന്റ് റാൻഡമായി ലഭിക്കും. കള്ളനെ പിടിച്ചാൽ അത് നിലനിർത്താം; തെറ്റിയാൽ കള്ളൻ ആ പോയിന്റ് തട്ടിയെടുക്കും! മറ്റുള്ളവർക്ക് സ്വന്തം പോയിന്റ് ലഭിക്കും.'
      },
      {
        title: '5. 10 റൗണ്ട് വരെ കളിച്ചു ജയിക്കൂ',
        text: 'പരമാവധി 10 റൗണ്ട് വരെ കളിക്കാം. അവസാനം ഏറ്റവും കൂടുതൽ പോയിന്റുള്ളയാൾ വിജയിയാകും.'
      }
    ],
    rolesModalTitle: 'ചീട്ടുകളുടെ കൃത്യമായ ക്രമം',
    rolesModalSubtitle: 'പോലീസും കള്ളനും എല്ലാ റൗണ്ടിലും ഉണ്ടാകും. ബാക്കി ചീട്ടുകൾ രാജാവ് മുതൽ സഹായി വരെ ക്രമത്തിൽ ചേർക്കും.',
    policePointsNote: 'ഓരോ റൗണ്ടിലും റാൻഡം: 100, 120, 150, 180, അല്ലെങ്കിൽ 200',
    thiefPointsNote: '0 പോയിന്റ് (പോലീസിന് തെറ്റിയാൽ പോലീസിന്റെ പോയിന്റ് സ്വന്തം)',
    alwaysIncluded: 'എല്ലാ റൗണ്ടിലും',
    hierarchyHeading: 'മറ്റു കഥാപാത്രങ്ങൾ (ക്രമപ്രകാരം)',
    closeBtn: 'അടയ്ക്കുക',

    // Toasts & Errors
    toastJoined: '{name} മേശയിൽ ചേർന്നു.',
    toastReconnected: '{name} വീണ്ടും എത്തി.',
    toastLeft: '{name} മേശ വിട്ടു.',
    toastKicked: 'ഹോസ്റ്റ് {name}-നെ ഒഴിവാക്കി.',
    toastRedealKeyLeft: '{name} പ്രധാന ചീട്ടിൽ ആയിരുന്നതിനാൽ റൗണ്ട് വീണ്ടും തുടങ്ങുന്നു!',
    toastReturnedLowPlayers: '3-ൽ താഴെ കളിക്കാർ മാത്രമേ ഉള്ളൂ — ലോബിയിലേക്ക് മാറ്റി.',
    toastPaused: 'ഹോസ്റ്റ് കളി നിർത്തിവച്ചു.',
    toastResumed: 'കളി പുനരാരംഭിച്ചു.',
    toastYouKicked: 'ഹോസ്റ്റ് നിങ്ങളെ റൂമിൽ നിന്ന് ഒഴിവാക്കി.',
    toastConnectionLost: 'കണക്ഷൻ നഷ്ടപ്പെട്ടു. വീണ്ടും ശ്രമിക്കുന്നു...',
    toastAudioUnlocked: 'ശബ്ദം തയ്യാർ',

    errors: {
      NAME_REQUIRED: 'ദയവായി നിങ്ങളുടെ പേര് നൽകുക.',
      ROOM_NOT_FOUND: 'റൂം കണ്ടെത്താനായില്ല. 4-അക്ക കോഡ് പരിശോധിക്കുക.',
      ROOM_FULL: 'ഈ റൂം നിറഞ്ഞു (പരമാവധി 15 പേർ).',
      GAME_ALREADY_STARTED: 'ഈ കളി ഇതിനകം ആരംഭിച്ചു.',
      KICKED_FROM_ROOM: 'നിങ്ങളെ ഈ റൂമിൽ നിന്ന് ഒഴിവാക്കിയിട്ടുണ്ട്.',
      MIN_PLAYERS_REQUIRED: 'കളി തുടങ്ങാൻ കുറഞ്ഞത് 3 പേർ വേണം.',
      NOT_HOST: 'ഹോസ്റ്റിന് മാത്രമേ ഇത് ചെയ്യാനാകൂ.',
      GAME_PAUSED: 'കളി താൽക്കാലികമായി നിർത്തിയിരിക്കുന്നു.',
      ALREADY_PICKED: 'ഈ റൗണ്ടിൽ നിങ്ങൾ ഇതിനകം ചീട്ടെടുത്തു.',
      SLIP_ALREADY_TAKEN: 'ആ ചീട്ട് മറ്റൊരാൾ എടുത്തു! വേറൊന്ന് തിരഞ്ഞെടുക്കൂ.',
      NOT_POLICE: 'പോലീസിന് മാത്രമേ ഇത് ചെയ്യാനാകൂ.',
      CANNOT_ACCUSE_SELF: 'നിങ്ങൾക്ക് സ്വയം സംശയിക്കാനാകില്ല.',
      SERVER_ERROR: 'ഒരു പിശക് സംഭവിച്ചു. വീണ്ടും ശ്രമിക്കൂ.'
    }
  }
};

let currentLang = 'en';

try {
  const saved = localStorage.getItem(LANG_STORAGE_KEY);
  if (saved === 'ml' || saved === 'en') {
    currentLang = saved;
  }
} catch {
  currentLang = 'en';
}

export function getLang() {
  return currentLang;
}

export function setLang(lang) {
  currentLang = lang === 'ml' ? 'ml' : 'en';
  try {
    localStorage.setItem(LANG_STORAGE_KEY, currentLang);
  } catch {
    // ignore storage errors
  }
  document.documentElement.lang = currentLang;
  document.body.classList.toggle('lang-ml', currentLang === 'ml');
  applyStaticTranslations();
  window.dispatchEvent(new CustomEvent('kp:langchange', { detail: { lang: currentLang } }));
  return currentLang;
}

export function toggleLang() {
  return setLang(currentLang === 'en' ? 'ml' : 'en');
}

export function t(key, params = {}) {
  const pack = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  let value = pack[key];
  if (value === undefined) value = TRANSLATIONS.en[key];
  if (typeof value !== 'string') return key;
  return value.replace(/\{(\w+)\}/g, (_match, k) => (params[k] !== undefined ? String(params[k]) : ''));
}

export function tError(code) {
  const pack = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  return (pack.errors && pack.errors[code]) || TRANSLATIONS.en.errors[code] || t('errors.SERVER_ERROR');
}

export function tObj(key) {
  const pack = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  return pack[key] !== undefined ? pack[key] : TRANSLATIONS.en[key];
}

export function roleName(role) {
  if (!role) return '';
  return currentLang === 'ml' ? (role.ml || role.en) : (role.en || role.ml);
}

export function roleSecondaryName(role) {
  if (!role) return '';
  return currentLang === 'ml' ? role.en : role.ml;
}

export function applyStaticTranslations() {
  document.documentElement.lang = currentLang;
  document.body.classList.toggle('lang-ml', currentLang === 'ml');

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key);
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (key) el.setAttribute('placeholder', t(key));
  });

  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const key = el.getAttribute('data-i18n-title');
    if (key) el.setAttribute('title', t(key));
  });

  // Update all bilingual switcher pills
  document.querySelectorAll('.lang-toggle').forEach((btn) => {
    const enSpan = btn.querySelector('[data-lang-opt="en"]');
    const mlSpan = btn.querySelector('[data-lang-opt="ml"]');
    if (enSpan && mlSpan) {
      enSpan.classList.toggle('active', currentLang === 'en');
      mlSpan.classList.toggle('active', currentLang === 'ml');
    }
  });
}

export function initI18n() {
  applyStaticTranslations();
  return currentLang;
}
