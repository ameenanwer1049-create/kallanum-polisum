/* Custom Audio Engine with /api/audio-files mapping, mobile unlock, and Web Audio fallback */

const MUTE_STORAGE_KEY = 'kp_muted';

class GameAudio {
  constructor() {
    this.audioMap = {};
    this.audioCache = new Map();
    this.ctx = null;
    this.unlocked = false;
    this.muted = false;

    try {
      this.muted = localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {
      this.muted = false;
    }

    this.bindUnlockListeners();
  }

  /**
   * Explicitly set a static audio map (key -> URL).
   * Useful for static hosting or overriding /api/audio-files responses.
   */
  setStaticAudioMap(map = {}) {
    if (!map || typeof map !== 'object') return;
    this.audioMap = { ...this.audioMap, ...map };
    this.preloadMappedFiles();
  }

  /**
   * Fetch dynamic audio file mappings from /api/audio-files JSON endpoint.
   * Automatically picks up thief-caught.mp3 / thief-escaped.mp3 dropped in public/audio/.
   */
  async loadAudioFiles() {
    try {
      const res = await fetch('/api/audio-files', { cache: 'no-store' });
      if (!res.ok) return this.audioMap;
      const data = await res.json();
      if (data && data.files && typeof data.files === 'object') {
        this.audioMap = { ...data.files };
        this.preloadMappedFiles();
      }
    } catch (err) {
      console.warn('Audio manifest fetch failed; using Web Audio synth fallback:', err.message);
    }
    return this.audioMap;
  }

  preloadMappedFiles() {
    for (const [key, url] of Object.entries(this.audioMap)) {
      if (!url) continue;
      if (this.audioCache.has(key) && this.audioCache.get(key).dataset.src === url) continue;
      const el = new Audio(url);
      el.preload = 'auto';
      el.dataset.src = url;
      el.playsInline = true;
      this.audioCache.set(key, el);
    }
  }

  bindUnlockListeners() {
    const unlockOnce = () => {
      this.unlock();
      window.removeEventListener('pointerdown', unlockOnce, true);
      window.removeEventListener('touchstart', unlockOnce, true);
      window.removeEventListener('keydown', unlockOnce, true);
    };
    window.addEventListener('pointerdown', unlockOnce, { capture: true, passive: true });
    window.addEventListener('touchstart', unlockOnce, { capture: true, passive: true });
    window.addEventListener('keydown', unlockOnce, { capture: true, passive: true });
  }

  unlock() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!this.ctx && AudioCtx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      // Warm up cached HTMLAudio elements silently on iOS/Android
      if (!this.unlocked) {
        for (const audio of this.audioCache.values()) {
          audio.load();
        }
        this.unlocked = true;
      }
    } catch {
      // ignore unlock errors
    }
  }

  isMuted() {
    return this.muted;
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, String(this.muted));
    } catch {
      // ignore
    }
    if (!this.muted) {
      this.unlock();
      this.playPaperTick();
    }
    return this.muted;
  }

  /**
   * Play a mapped custom sound effect (e.g. 'thief-caught', 'thief-escaped').
   * Falls back smoothly to procedural Web Audio if no custom file exists or playback fails.
   */
  async play(key) {
    if (this.muted) return false;
    this.unlock();

    const url = this.audioMap[key];
    if (url) {
      try {
        let audio = this.audioCache.get(key);
        if (!audio || audio.dataset.src !== url) {
          audio = new Audio(url);
          audio.dataset.src = url;
          audio.playsInline = true;
          this.audioCache.set(key, audio);
        }
        audio.currentTime = 0;
        audio.volume = 0.85;
        await audio.play();
        return true;
      } catch (err) {
        console.warn(`Audio playback fallback for "${key}":`, err?.message || err);
      }
    }

    if (key === 'thief-caught') {
      this.synthCaught();
      return true;
    }
    if (key === 'thief-escaped') {
      this.synthEscaped();
      return true;
    }
    return false;
  }

  playPaperTick() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.08);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.Q.setValueAtTime(1.1, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    noise.connect(filter).connect(gain).connect(this.ctx.destination);
    noise.start(now);
  }

  playShuffleSequence() {
    if (this.muted) return;
    this.unlock();
    for (let i = 0; i < 6; i++) {
      setTimeout(() => this.playPaperTick(), i * 165 + Math.random() * 40);
    }
  }

  playUnfold() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
    this.playPaperTick();
  }

  playPoliceReveal() {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [220, 330].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.11, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.65);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.68);
    });
  }

  synthCaught() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [146.83, 220, 293.66, 369.99, 440].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now + 0.05);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.12 / (i * 0.4 + 1), now + 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now + 0.05);
      osc.stop(now + 1.45);
    });
  }

  synthEscaped() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    [
      { t: 0.0, f: 392.0, d: 0.22 },
      { t: 0.2, f: 369.99, d: 0.22 },
      { t: 0.4, f: 311.13, d: 0.26 },
      { t: 0.64, f: 293.66, d: 0.45 },
      { t: 0.96, f: 196.0, d: 0.9 }
    ].forEach((n) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(750, now + n.t);
      osc.frequency.setValueAtTime(n.f, now + n.t);
      gain.gain.setValueAtTime(0.001, now + n.t);
      gain.gain.linearRampToValueAtTime(0.08, now + n.t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      osc.connect(filter).connect(gain).connect(this.ctx.destination);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.05);
    });
  }
}

export const gameAudio = new GameAudio();
export const loadAudioFiles = () => gameAudio.loadAudioFiles();
export const setStaticAudioMap = (map) => gameAudio.setStaticAudioMap(map);
