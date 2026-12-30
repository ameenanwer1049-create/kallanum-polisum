Custom Audio Integration — Kallanum Polisum (കള്ളനും പോലീസും)
================================================================

Drop your custom sound effect files right into this folder (public/audio/):

  1. thief-caught.mp3
     Played immediately during the Round Reveal when the Police guesses RIGHT.

  2. thief-escaped.mp3
     Played immediately during the Round Reveal when the Police guesses WRONG
     and the Thief escapes with the Police's points.

The Express server exposes /api/audio-files which scans this directory
automatically — no code changes required!

Supported formats (priority order): .mp3, .wav, .ogg, .m4a, .webm
If a .mp3 file is placed alongside a .wav file with the same base name,
the .mp3 takes priority automatically.

Note: Default synthesized .wav sound effects are included so the game
has dramatic audio right out of the box. Replace them anytime by adding
thief-caught.mp3 and thief-escaped.mp3 here.
