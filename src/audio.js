// Small procedural sound kit: no audio files, everything is synthesized.
const STORAGE_KEY = 'hongguoyuan-defense-3d-muted';

export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.noiseBuffer = null;
    this.muted = this.readMuted();
    this.lastPlayed = new Map();
    this.volumes = { masterVolume: 80, musicVolume: 45, sfxVolume: 90 };
    this.musicTimer = null;
    this.musicStep = 0;
    this.musicIntensity = 1;
    this.musicTheme = 'autumn';
    this.ambientSource = null;
    this.ambientTimer = null;
    this.musicMode = 'title';
    this.musicBuffers = new Map();
    this.musicData = null;
    this.musicDataPromise = null;
    this.musicDecodePromise = null;
    this.musicUsePrerendered = false;
    this.musicSource = null;
    this.musicFiles = {
      title: 'assets/music/title_theme.mp3',
      battle: 'assets/music/battle_theme.mp3',
      boss: 'assets/music/boss_theme.mp3',
      victory: 'assets/music/victory_theme.mp3',
      defeat: 'assets/music/defeat_theme.mp3',
    };
    this.musicDataPromise = this.fetchMusicData();
  }

  async fetchMusicData() {
    const entries = await Promise.all(Object.entries(this.musicFiles).map(async ([mode, url]) => {
      try {
        const response = await fetch(url, { cache: 'force-cache' });
        if (!response.ok) return [mode, null];
        return [mode, await response.arrayBuffer()];
      } catch (error) {
        return [mode, null];
      }
    }));
    this.musicData = new Map(entries.filter(([, data]) => data));
    return this.musicData;
  }

  loadMusicTracks(files) {
    if (!files) return;
    this.musicFiles = { ...this.musicFiles, ...files };
    this.musicData = null;
    this.musicDataPromise = this.fetchMusicData();
    this.musicBuffers.clear();
    this.musicUsePrerendered = false;
    this.musicDecodePromise = null;
    if (this.ctx) {
      this.ensureMusicDecoded().then(() => {
        if (this.musicSource && this.musicSource.track !== this.musicSource.mode) {
          this.stopPrerendered(0.2);
          this.playPrerendered(this.musicMode, 1.0);
        }
      }).catch(() => {});
    }
  }

  async ensureMusicDecoded() {
    if (!this.ctx) return false;
    if (this.musicUsePrerendered) return true;
    if (this.musicDecodePromise) return this.musicDecodePromise;
    this.musicDecodePromise = (async () => {
      const data = await this.musicDataPromise;
      if (!data || data.size === 0) return false;
      const decode = (buffer) => new Promise((resolve, reject) => {
        this.ctx.decodeAudioData(buffer.slice(0), resolve, reject);
      });
      for (const [mode, buffer] of data) {
        try {
          this.musicBuffers.set(mode, await decode(buffer));
        } catch (error) {
          // A malformed track should not break the procedural fallback.
        }
      }
      this.musicUsePrerendered = this.musicBuffers.size > 0;
      if (this.musicBuffers.has(this.musicMode)) {
        this.stopMusic();
        this.playPrerendered(this.musicMode, 1.2);
      } else if (!this.musicTimer) {
        this.startMusic();
      }
      return this.musicUsePrerendered;
    })();
    return this.musicDecodePromise;
  }

  setMusicMode(mode) {
    if (!mode || mode === this.musicMode) return;
    this.musicMode = mode;
    if (this.playPrerendered(mode, 1.4)) {
      this.stopMusic();
      return;
    }
    this.stopPrerendered(0.7);
    const wasRunning = Boolean(this.musicTimer);
    this.startMusic();
    if (wasRunning) this.playMusicPhrase();
  }

  playPrerendered(mode = 'title', fade = 1.5) {
    if (!this.ctx || !this.musicBus) return false;
    const requested = mode;
    const actual = mode;
    const buffer = this.musicBuffers.get(actual);
    if (!buffer) return false;
    if (this.musicSource && this.musicSource.mode === requested) return true;
    const now = this.ctx.currentTime;
    const old = this.musicSource;
    if (old) {
      try {
        old.gain.gain.cancelScheduledValues(now);
        old.gain.gain.setValueAtTime(Math.max(0.0001, old.gain.gain.value), now);
        old.gain.gain.exponentialRampToValueAtTime(0.0001, now + fade);
        old.source.stop(now + fade + 0.1);
      } catch (error) {
        // Already stopped.
      }
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = actual !== 'victory' && actual !== 'defeat';
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.9, now + fade);
    source.connect(gain);
    gain.connect(this.musicBus);
    source.start(now);
    this.musicSource = { source, gain, mode: requested, track: actual };
    return true;
  }

  stopPrerendered(fade = 0.6) {
    const old = this.musicSource;
    if (!old || !this.ctx) return;
    this.musicSource = null;
    const now = this.ctx.currentTime;
    try {
      old.gain.gain.cancelScheduledValues(now);
      old.gain.gain.setValueAtTime(Math.max(0.0001, old.gain.gain.value), now);
      old.gain.gain.exponentialRampToValueAtTime(0.0001, now + fade);
      old.source.stop(now + fade + 0.1);
    } catch (error) {
      // Already stopped.
    }
  }

  setVolumes(settings = {}) {
    this.volumes = {
      masterVolume: Number.isFinite(Number(settings.masterVolume)) ? Number(settings.masterVolume) : this.volumes.masterVolume,
      musicVolume: Number.isFinite(Number(settings.musicVolume)) ? Number(settings.musicVolume) : this.volumes.musicVolume,
      sfxVolume: Number.isFinite(Number(settings.sfxVolume)) ? Number(settings.sfxVolume) : this.volumes.sfxVolume,
    };
    this.applyGains();
  }

  applyGains() {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(
      this.muted ? 0 : (this.volumes.masterVolume / 100) * 0.9,
      now,
      0.03,
    );
    if (this.sfxBus) {
      this.sfxBus.gain.setTargetAtTime(this.volumes.sfxVolume / 100, now, 0.03);
    }
    if (this.musicBus) {
      const intensityGain = 0.9 + this.musicIntensity * 0.035;
      this.musicBus.gain.setTargetAtTime(
        Math.min(1, (this.volumes.musicVolume / 100) * 1.5 * intensityGain),
        now,
        0.05,
      );
    }
  }

  startAmbience() {
    if (!this.ctx || this.ambientSource) return;
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      last = last * 0.985 + (Math.random() * 2 - 1) * 0.015;
      data[i] = last;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.035;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus || this.master);
    source.start();
    this.ambientSource = { source, gain };
    this.ambientTimer = setInterval(() => this.playAmbientEvent(), 9000);
  }

  playAmbientEvent() {
    if (!this.ctx || this.muted) return;
    const roll = Math.random();
    if (roll < 0.4) {
      // A distant campus bird.
      const base = 1800 + Math.random() * 900;
      this.musicTone({ freq: base, dur: 0.16, gain: 0.008, delay: 0, attack: 0.01, type: 'sine', filterFreq: 4200 });
      this.musicTone({ freq: base * 1.18, dur: 0.2, gain: 0.006, delay: 0.2, attack: 0.01, type: 'sine', filterFreq: 4200 });
    } else if (roll < 0.72) {
      // Distant railway horn.
      this.musicTone({ freq: 185, dur: 1.3, gain: 0.007, delay: 0, attack: 0.08, type: 'triangle', filterFreq: 440 });
      this.musicTone({ freq: 220, dur: 1.1, gain: 0.005, delay: 0.12, attack: 0.08, type: 'triangle', filterFreq: 440 });
    } else {
      // Bell across the campus.
      this.musicTone({ freq: 659.25, dur: 2.2, gain: 0.009, delay: 0, attack: 0.01, type: 'sine', filterFreq: 2400 });
      this.musicTone({ freq: 987.77, dur: 1.8, gain: 0.005, delay: 0.05, attack: 0.01, type: 'sine', filterFreq: 3000 });
    }
  }

  bossPhase(phase = 2) {
    if (!this.ctx || this.muted) return;
    this.musicTone({ freq: phase === 3 ? 73.42 : 92.5, dur: 0.8, gain: 0.03, delay: 0, attack: 0.01, type: 'triangle', filterFreq: 380 });
    this.musicTone({ freq: phase === 3 ? 146.83 : 185, dur: 0.55, gain: 0.018, delay: 0.08, attack: 0.01, type: 'sine', filterFreq: 900 });
  }

  setMusicIntensity(level) {
    this.musicIntensity = Math.max(0, Math.min(3, Math.floor(level)));
    this.applyGains();
  }

  readMuted() {
    try {
      return localStorage.getItem(STORAGE_KEY) === '1';
    } catch (error) {
      return false;
    }
  }

  persistMuted(muted) {
    try {
      localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
    } catch (error) {
      // Storage can be unavailable in some WebViews; sound still works this session.
    }
  }

  unlock() {
    if (!this.ctx) {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0;
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -18;
        this.compressor.knee.value = 20;
        this.compressor.ratio.value = 3;
        this.compressor.attack.value = 0.003;
        this.compressor.release.value = 0.25;
        this.master.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);
        this.sfxBus = this.ctx.createGain();
        this.musicBus = this.ctx.createGain();
        this.reverb = this.ctx.createConvolver();
        this.reverb.buffer = this.createImpulse(2.4, 2.6);
        this.reverbGain = this.ctx.createGain();
        this.reverbGain.gain.value = 0.16;
        this.reverb.connect(this.reverbGain);
        this.reverbGain.connect(this.master);
        this.sfxBus.connect(this.master);
        this.sfxBus.connect(this.reverb);
        this.musicBus.connect(this.master);
        this.musicBus.connect(this.reverb);
        this.noiseBuffer = this.createNoise();
        this.applyGains();
        this.startMusic();
        this.startAmbience();
        this.ensureMusicDecoded();
      } catch (error) {
        console.warn('Audio unavailable', error);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  createImpulse(duration = 2.4, decay = 2.6) {
    const rate = this.ctx.sampleRate;
    const length = Math.max(1, Math.floor(rate * duration));
    const buffer = this.ctx.createBuffer(2, length, rate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < length; i++) {
        const envelope = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * envelope;
      }
    }
    return buffer;
  }

  setMusicTheme(theme) {
    if (theme === 'autumn' || theme === 'winter' || theme === 'spring') {
      this.musicTheme = theme;
    }
  }

  createNoise() {
    const length = this.ctx.sampleRate * 0.6;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = muted;
    this.persistMuted(muted);
    this.applyGains();
    if (!muted && this.ctx) {
      if (this.playPrerendered(this.musicMode, 1.0)) return;
      if (!this.musicTimer) this.startMusic();
    }
  }

  musicTone({
    freq = 220,
    type = 'sine',
    dur = 7,
    gain = 0.03,
    delay = 0,
    attack = 0.9,
    filterFreq = 1100,
    detune = 0,
    pan = 0,
  } = {}) {
    if (!this.ctx || !this.musicBus || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    osc.detune.setValueAtTime(detune, t0);
    let node = osc;
    if (filterFreq) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      filter.Q.value = 0.7;
      node.connect(filter);
      node = filter;
    }
    if (pan !== 0 && this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      node = panner;
    }
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    node.connect(amp);
    amp.connect(this.musicBus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  musicNoise({ dur = 0.16, gain = 0.02, filterFreq = 3000, type = 'highpass', delay = 0, pan = 0 } = {}) {
    this.noise({ dur, gain, filterFreq, type, delay, bus: 'music', pan });
  }

  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    if (this.playPrerendered(this.musicMode, 1.0)) return;
    this.playMusicPhrase();
    this.musicTimer = setInterval(() => this.playMusicPhrase(), 8500);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playMusicPhrase() {
    if (!this.ctx || this.muted) return;
    const chordSets = {
      autumn: [
        [146.83, 174.61, 220.00, 261.63],
        [116.54, 146.83, 174.61, 220.00],
        [87.31, 110.00, 130.81, 164.81],
        [130.81, 164.81, 196.00, 246.94],
      ],
      winter: [
        [146.83, 174.61, 220.00, 293.66],
        [130.81, 164.81, 196.00, 261.63],
        [98.00, 146.83, 196.00, 246.94],
        [110.00, 138.59, 164.81, 220.00],
      ],
      spring: [
        [130.81, 164.81, 196.00, 261.63],
        [110.00, 130.81, 164.81, 220.00],
        [87.31, 130.81, 174.61, 220.00],
        [98.00, 123.47, 146.83, 196.00],
      ],
    };
    const chordSet = chordSets[this.musicTheme] || chordSets.autumn;
    const chord = chordSet[this.musicStep % chordSet.length];
    this.musicStep += 1;
    // Warm detuned pad.
    chord.forEach((freq, index) => {
      this.musicTone({
        freq,
        dur: 9.6,
        gain: 0.042,
        delay: index * 0.18,
        attack: 1.15,
        type: index === 0 ? 'triangle' : 'sine',
        filterFreq: 1000,
        detune: index % 2 === 0 ? -5 : 5,
        pan: (index - 1.5) * 0.16,
      });
    });
    // Soft bass anchor.
    this.musicTone({
      freq: chord[0] / 2,
      dur: 9.6,
      gain: 0.05,
      attack: 0.65,
      type: 'sine',
      filterFreq: 430,
      detune: -3,
    });
    // Panoramic pentatonic melody.
    const melody = [587.33, 659.25, 783.99, 880.00, 783.99, 659.25, 523.25, 587.33];
    for (let i = 0; i < 6; i++) {
      const note = melody[(this.musicStep * 2 + i) % melody.length];
      this.musicTone({
        freq: note,
        dur: 1.8,
        gain: 0.022,
        delay: 1.0 + i * 1.2,
        attack: 0.02,
        type: 'triangle',
        filterFreq: 2400,
        pan: i % 2 === 0 ? -0.28 : 0.28,
      });
    }
    if (this.musicIntensity >= 2) {
      // Kick and shaker: subtle battlefield pulse.
      for (let i = 0; i < 4; i++) {
        this.musicTone({
          freq: 86,
          dur: 0.42,
          gain: 0.04,
          delay: 0.45 + i * 1.8,
          attack: 0.008,
          type: 'sine',
          filterFreq: 260,
        });
        this.musicNoise({
          dur: 0.2,
          gain: 0.012,
          filterFreq: 3600,
          type: 'highpass',
          delay: 1.25 + i * 1.8,
          pan: 0.2,
        });
      }
    }
    if (this.musicIntensity >= 3) {
      for (let i = 0; i < 8; i++) {
        const note = melody[(this.musicStep * 3 + i) % melody.length] * 2;
        this.musicTone({
          freq: note,
          dur: 0.6,
          gain: 0.009,
          delay: 0.25 + i * 0.7,
          attack: 0.01,
          type: 'sine',
          filterFreq: 3200,
          pan: i % 2 === 0 ? -0.4 : 0.4,
        });
      }
    }
  }

  toggleMuted() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  canPlay(name, minGap = 0.045) {
    if (!this.ctx || this.muted) return false;
    const now = this.ctx.currentTime;
    const last = this.lastPlayed.get(name) || 0;
    if (now - last < minGap) return false;
    this.lastPlayed.set(name, now);
    return true;
  }

  tone({
    freq = 440,
    endFreq = freq,
    type = 'sine',
    dur = 0.16,
    gain = 0.15,
    attack = 0.006,
    delay = 0,
    filterFreq = 0,
  } = {}) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    }
    let node = osc;
    if (filterFreq) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      node.connect(filter);
      node = filter;
    }
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    node.connect(amp);
    amp.connect(this.sfxBus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  noise({ dur = 0.12, gain = 0.1, filterFreq = 1400, type = 'lowpass', delay = 0, bus = 'sfx', pan = 0 } = {}) {
    if (!this.ctx || !this.noiseBuffer) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(filterFreq, t0);
    filter.Q.value = 0.8;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(Math.max(0.0002, gain), t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = src;
    node.connect(filter);
    node = filter;
    if (pan !== 0 && this.ctx.createStereoPanner) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      node = panner;
    }
    node.connect(amp);
    amp.connect(bus === 'music' ? this.musicBus : this.sfxBus);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  click() {
    if (!this.canPlay('click', 0.03)) return;
    this.tone({ freq: 620, endFreq: 760, type: 'triangle', dur: 0.06, gain: 0.06 });
  }

  shootGinkgo() {
    if (!this.canPlay('ginkgo')) return;
    this.tone({ freq: 520, endFreq: 980, type: 'triangle', dur: 0.12, gain: 0.055 });
    this.noise({ dur: 0.06, gain: 0.02, filterFreq: 2400, type: 'highpass' });
  }

  shootSignal() {
    if (!this.canPlay('signal', 0.05)) return;
    this.tone({ freq: 1180, endFreq: 380, type: 'square', dur: 0.08, gain: 0.032, filterFreq: 2600 });
  }

  labChain() {
    if (!this.canPlay('lab', 0.05)) return;
    this.tone({ freq: 2100, endFreq: 420, type: 'sawtooth', dur: 0.12, gain: 0.026, filterFreq: 3000 });
    this.tone({ freq: 1380, endFreq: 680, type: 'triangle', dur: 0.1, gain: 0.02, delay: 0.025 });
    this.noise({ dur: 0.09, gain: 0.022, filterFreq: 3600, type: 'highpass' });
  }

  crit() {
    if (!this.canPlay('crit', 0.1)) return;
    this.tone({ freq: 1460, endFreq: 2360, type: 'triangle', dur: 0.09, gain: 0.035, attack: 0.004 });
    this.tone({ freq: 2280, type: 'sine', dur: 0.16, gain: 0.022, delay: 0.03 });
  }

  heal() {
    if (!this.canPlay('heal', 0.2)) return;
    this.tone({ freq: 523, endFreq: 660, type: 'sine', dur: 0.2, gain: 0.035, attack: 0.02 });
    this.tone({ freq: 784, type: 'sine', dur: 0.24, gain: 0.026, delay: 0.08 });
    this.noise({ dur: 0.12, gain: 0.008, filterFreq: 2400, type: 'highpass' });
  }

  bell() {
    if (!this.canPlay('bell', 0.12)) return;
    const partials = [
      [196.00, 1.3, 0.10],
      [392.00, 1.0, 0.055],
      [583.00, 0.8, 0.032],
      [809.00, 0.6, 0.02],
    ];
    for (const [freq, dur, gain] of partials) {
      this.tone({ freq, dur, type: 'sine', gain, attack: 0.005 });
    }
    this.noise({ dur: 0.12, gain: 0.018, filterFreq: 2600, type: 'bandpass' });
  }

  whoosh() {
    if (!this.canPlay('whoosh', 0.1)) return;
    this.noise({ dur: 0.28, gain: 0.055, filterFreq: 700, type: 'bandpass' });
    this.tone({ freq: 240, endFreq: 90, type: 'sine', dur: 0.24, gain: 0.04 });
  }

  steam() {
    if (!this.canPlay('steam', 0.12)) return;
    this.noise({ dur: 0.22, gain: 0.05, filterFreq: 1100, type: 'bandpass' });
    this.tone({ freq: 180, endFreq: 120, type: 'sine', dur: 0.25, gain: 0.035 });
  }

  hit() {
    if (!this.canPlay('hit', 0.06)) return;
    this.tone({ freq: 128, endFreq: 82, type: 'sine', dur: 0.07, gain: 0.025 });
    this.noise({ dur: 0.07, gain: 0.035, filterFreq: 900, type: 'bandpass' });
  }

  kill() {
    if (!this.canPlay('kill', 0.07)) return;
    this.tone({ freq: 330, endFreq: 130, type: 'triangle', dur: 0.16, gain: 0.06 });
    this.tone({ freq: 880, endFreq: 420, type: 'sine', dur: 0.1, gain: 0.018, delay: 0.02 });
    this.noise({ dur: 0.12, gain: 0.035, filterFreq: 700, type: 'bandpass' });
  }

  build() {
    if (!this.ctx || this.muted) return;
    [523, 659, 784].forEach((freq, i) => {
      this.tone({ freq, dur: 0.22, type: 'sine', gain: 0.08, delay: i * 0.075 });
    });
  }

  upgrade() {
    if (!this.ctx || this.muted) return;
    [440, 554, 659, 880].forEach((freq, i) => {
      this.tone({ freq, dur: 0.2, type: 'triangle', gain: 0.075, delay: i * 0.07 });
    });
  }

  sell() {
    if (!this.ctx || this.muted) return;
    [660, 500, 380].forEach((freq, i) => {
      this.tone({ freq, dur: 0.13, type: 'sine', gain: 0.06, delay: i * 0.06 });
    });
  }

  deny() {
    if (!this.canPlay('deny', 0.12)) return;
    this.tone({ freq: 160, endFreq: 108, type: 'square', dur: 0.12, gain: 0.05, filterFreq: 500 });
  }

  waveStart() {
    if (!this.ctx || this.muted) return;
    this.tone({ freq: 146, endFreq: 220, type: 'sawtooth', dur: 0.5, gain: 0.06, filterFreq: 900 });
    this.tone({ freq: 293, endFreq: 440, type: 'triangle', dur: 0.55, gain: 0.05, delay: 0.12 });
    this.tone({ freq: 73.42, dur: 0.45, type: 'sine', gain: 0.055, filterFreq: 240 });
    this.noise({ dur: 0.3, gain: 0.045, filterFreq: 420, type: 'lowpass' });
  }

  waveClear() {
    if (!this.ctx || this.muted) return;
    [523, 659, 784, 1046].forEach((freq, i) => {
      this.tone({ freq, dur: 0.3, type: 'triangle', gain: 0.075, delay: i * 0.09 });
    });
  }

  coreHit() {
    if (!this.canPlay('core', 0.2)) return;
    this.tone({ freq: 110, endFreq: 55, type: 'sawtooth', dur: 0.35, gain: 0.1, filterFreq: 500 });
    this.noise({ dur: 0.2, gain: 0.06, filterFreq: 500 });
  }

  victory() {
    if (!this.ctx || this.muted) return;
    const notes = [392, 523, 659, 784, 1046, 784, 1046];
    notes.forEach((freq, i) => {
      this.tone({ freq, dur: 0.45, type: 'triangle', gain: 0.075, delay: i * 0.13 });
      this.tone({ freq: freq / 2, dur: 0.5, type: 'sine', gain: 0.04, delay: i * 0.13 });
    });
    [523, 659, 784, 1046].forEach((freq) => {
      this.tone({ freq, dur: 2.2, type: 'sine', gain: 0.025, delay: 0.85 });
    });
  }

  defeat() {
    if (!this.ctx || this.muted) return;
    [330, 293, 246, 164].forEach((freq, i) => {
      this.tone({ freq, endFreq: freq * 0.96, dur: 0.5, type: 'sine', gain: 0.09, delay: i * 0.16 });
    });
  }
}
