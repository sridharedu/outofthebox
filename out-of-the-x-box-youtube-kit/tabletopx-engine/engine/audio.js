// TabletopX live Web Audio foley & voiceover scheduler.
// Loads the 5 project WAV cues and synthesizes coin_clink & switch_click procedurally.
(function (root) {
  const SFX_NAMES = [
    "paper_slap",
    "card_thud",
    "marker_swipe",
    "mouse_click",
    "soft_whoosh",
    "coin_clink",
    "switch_click",
  ];

  function createCoinClinkBuffer(ctx) {
    const sr = ctx.sampleRate;
    const dur = 0.24;
    const length = Math.floor(sr * dur);
    const buffer = ctx.createBuffer(1, length, sr);
    const data = buffer.getChannelData(0);
    const freqs = [2420, 3680, 5140, 6820];
    for (let i = 0; i < length; i++) {
      const t = i / sr;
      const env = Math.exp(-t * 22);
      const transient = t < 0.004 ? Math.sin(2 * Math.PI * 4200 * t) * (1 - t / 0.004) : 0;
      let s = 0;
      for (let k = 0; k < freqs.length; k++) {
        s += Math.sin(2 * Math.PI * freqs[k] * t) * (0.28 / (k + 1)) * Math.exp(-t * (16 + k * 7));
      }
      data[i] = Math.max(-0.95, Math.min(0.95, (s + transient * 0.4) * env * 0.85));
    }
    return buffer;
  }

  function createSwitchClickBuffer(ctx) {
    const sr = ctx.sampleRate;
    const dur = 0.095;
    const length = Math.floor(sr * dur);
    const buffer = ctx.createBuffer(1, length, sr);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const t = i / sr;
      let s = 0;
      if (t < 0.014) {
        const p = t / 0.014;
        s += Math.sin(2 * Math.PI * (900 - 420 * p) * t) * Math.exp(-t * 260) * 0.8;
      }
      if (t >= 0.018 && t < 0.045) {
        const d = t - 0.018;
        s += Math.sin(2 * Math.PI * 1650 * d) * Math.exp(-d * 180) * 0.55;
        const n = Math.sin(i * 12.9898) * 43758.5453;
        s += ((n - Math.floor(n)) * 2 - 1) * Math.exp(-d * 320) * 0.35;
      }
      data[i] = Math.max(-0.95, Math.min(0.95, s));
    }
    return buffer;
  }

  class TabletopAudioEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.foleyGain = null;
      this.voGain = null;
      this.buffers = new Map();
      this.loaded = false;
      this.loadingPromise = null;
      this.muted = false;
      this.foleyLevel = 0.48;
      this.voLevel = 0.92;
      this.events = [];
      this.lastTime = -1;
      this.voElement = null;
      this.voUrl = null;
      this.voName = null;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.foleyGain = this.ctx.createGain();
        this.voGain = this.ctx.createGain();
        this.foleyGain.connect(this.masterGain);
        this.voGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.applyGains();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    applyGains() {
      if (!this.masterGain || !this.foleyGain || !this.voGain) return;
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.foleyGain.gain.value = this.foleyLevel;
      this.voGain.gain.value = this.voLevel;
      if (this.voElement) {
        this.voElement.volume = this.muted ? 0 : Math.min(1, Math.max(0, this.voLevel));
      }
    }

    async loadAll(baseUrl = "/engine/sfx/") {
      const ctx = this.ensureContext();
      if (!ctx) return false;
      if (this.loaded) return true;
      if (this.loadingPromise) return this.loadingPromise;

      this.loadingPromise = (async () => {
        this.buffers.set("coin_clink", createCoinClinkBuffer(ctx));
        this.buffers.set("switch_click", createSwitchClickBuffer(ctx));
        const fileCues = ["paper_slap", "card_thud", "marker_swipe", "mouse_click", "soft_whoosh"];
        await Promise.all(
          fileCues.map(async (name) => {
            try {
              const res = await fetch(`${baseUrl}${name}.wav`);
              if (!res.ok) return;
              const arr = await res.arrayBuffer();
              const decoded = await ctx.decodeAudioData(arr);
              this.buffers.set(name, decoded);
            } catch {
              // Ignore individual load errors; other cues remain playable.
            }
          })
        );
        this.loaded = true;
        return true;
      })();
      return this.loadingPromise;
    }

    setEvents(events) {
      this.events = Array.isArray(events) ? events.slice().sort((a, b) => a.at - b.at) : [];
      this.lastTime = -1;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      this.applyGains();
    }

    setFoleyLevel(level) {
      this.foleyLevel = Math.max(0, Math.min(1.5, Number(level) || 0));
      this.applyGains();
    }

    setVoLevel(level) {
      this.voLevel = Math.max(0, Math.min(1.5, Number(level) || 0));
      this.applyGains();
    }

    loadVoiceoverFile(file) {
      if (this.voUrl) URL.revokeObjectURL(this.voUrl);
      if (this.voElement) {
        this.voElement.pause();
        this.voElement = null;
      }
      if (!file) {
        this.voUrl = null;
        this.voName = null;
        return null;
      }
      this.voUrl = URL.createObjectURL(file);
      this.voName = file.name;
      const el = new Audio(this.voUrl);
      el.preload = "auto";
      el.volume = this.muted ? 0 : Math.min(1, this.voLevel);
      this.voElement = el;
      return this.voName;
    }

    playCue(name, volumeScale = 1) {
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      const buf = this.buffers.get(name);
      if (!buf) {
        this.loadAll().then(() => {
          const loadedBuf = this.buffers.get(name);
          if (loadedBuf && !this.muted) this._triggerBuffer(loadedBuf, volumeScale);
        });
        return;
      }
      this._triggerBuffer(buf, volumeScale);
    }

    _triggerBuffer(buf, volumeScale = 1) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const gain = this.ctx.createGain();
      gain.gain.value = volumeScale;
      src.connect(gain);
      gain.connect(this.foleyGain);
      src.start();
    }

    syncPlayback(time, playing, playbackRate = 1) {
      if (!playing) {
        if (this.voElement && !this.voElement.paused) this.voElement.pause();
        this.lastTime = time;
        return;
      }
      this.ensureContext();
      if (this.voElement) {
        this.voElement.playbackRate = playbackRate;
        if (Math.abs(this.voElement.currentTime - time) > 0.18) {
          try {
            this.voElement.currentTime = Math.max(0, Math.min(this.voElement.duration || time, time));
          } catch {
            // Audio metadata not ready yet.
          }
        }
        if (this.voElement.paused) this.voElement.play().catch(() => {});
      }

      if (this.lastTime >= 0 && time >= this.lastTime && time - this.lastTime < 0.5) {
        for (const ev of this.events) {
          if (ev.at > this.lastTime && ev.at <= time) {
            this.playCue(ev.name, ev.gain ?? 1);
          }
        }
      }
      this.lastTime = time;
    }

    resetSeek(time) {
      this.lastTime = time;
      if (this.voElement) {
        try {
          this.voElement.currentTime = Math.max(0, Math.min(this.voElement.duration || time, time));
        } catch {
          // Ignore seek before metadata load.
        }
      }
    }
  }

  const api = { SFX_NAMES, TabletopAudioEngine };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.TabletopAudio = api;
})(typeof window !== "undefined" ? window : globalThis);
