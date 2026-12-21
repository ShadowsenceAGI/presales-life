(function (root) {
  'use strict';

  var STORAGE_KEY = 'xingxun-cozy-audio';
  var ctx = null;
  var master = null;
  var bgmTimer = null;
  var bgmStep = 0;
  var lastVoiceAt = 0;
  var lastHoverAt = 0;
  var lastStepAt = 0;

  var mode = 'sfx'; // 'sfx' | 'all' | 'mute'
  try {
    var saved = root.localStorage && root.localStorage.getItem(STORAGE_KEY);
    if (saved === 'sfx' || saved === 'all' || saved === 'mute') mode = saved;
  } catch (_) {}

  function ensureContext() {
    if (mode === 'mute') return null;
    if (!ctx) {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.28;
        master.connect(ctx.destination);
      } catch (_) {
        ctx = null;
        return null;
      }
    }
    if (ctx && ctx.state === 'suspended') {
      try { ctx.resume(); } catch (_) {}
    }
    return ctx;
  }

  function tone(freq, duration, opts) {
    var c = ensureContext();
    if (!c || !master || c.state !== 'running') return;
    opts = opts || {};
    var now = c.currentTime + (opts.delay || 0);
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = opts.type || 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    if (opts.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.slideTo), now + duration);
    }
    var peak = (opts.gain || 0.22);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + Math.min(0.014, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function click() {
    if (mode === 'mute') return;
    tone(520, 0.055, { type: 'sine', slideTo: 690, gain: 0.18 });
    tone(780, 0.04, { type: 'triangle', delay: 0.015, gain: 0.1 });
  }

  function hover() {
    if (mode === 'mute') return;
    var t = Date.now();
    if (t - lastHoverAt < 65) return;
    lastHoverAt = t;
    tone(660, 0.028, { type: 'sine', slideTo: 720, gain: 0.055 });
  }

  function step(isRun) {
    if (mode === 'mute') return;
    var t = Date.now();
    var minGap = isRun ? 155 : 250;
    if (t - lastStepAt < minGap) return;
    lastStepAt = t;
    var base = isRun ? 195 : 155;
    var jitter = (Math.random() - 0.5) * 26;
    tone(base + jitter, 0.045, { type: 'triangle', slideTo: 95, gain: isRun ? 0.085 : 0.06 });
  }

  var VOICE_BASES = {
    ahe: 560,
    guyan: 340,
    xiaolan: 620,
    xiaomai: 440,
    hero: 500
  };

  function voice(npcId) {
    if (mode === 'mute') return;
    var t = Date.now();
    if (t - lastVoiceAt < 58) return;
    lastVoiceAt = t;
    var base = VOICE_BASES[npcId] || 480;
    var semi = [0, 2, 4, 7, 9][Math.floor(Math.random() * 5)];
    var freq = base * Math.pow(2, semi / 12);
    tone(freq, 0.052, { type: 'sine', slideTo: freq * 1.08, gain: 0.11 });
  }

  function sparkle() {
    if (mode === 'mute') return;
    [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
      tone(f, 0.16, { type: 'triangle', delay: i * 0.055, gain: 0.16 });
    });
  }

  function coin() {
    if (mode === 'mute') return;
    tone(784, 0.09, { type: 'sine', gain: 0.2 });
    tone(1174.66, 0.24, { type: 'triangle', delay: 0.065, gain: 0.22 });
  }

  function stamp() {
    if (mode === 'mute') return;
    tone(190, 0.07, { type: 'triangle', slideTo: 110, gain: 0.24 });
    tone(587.33, 0.13, { type: 'sine', delay: 0.06, gain: 0.16 });
    tone(880, 0.18, { type: 'triangle', delay: 0.12, gain: 0.18 });
  }

  function gacha() {
    if (mode === 'mute') return;
    for (var i = 0; i < 6; i++) {
      tone(360 + i * 55, 0.045, { type: 'triangle', delay: i * 0.12, gain: 0.14 });
    }
    [659.25, 783.99, 987.77, 1318.5].forEach(function (f, j) {
      tone(f, 0.2, { type: 'sine', delay: 0.88 + j * 0.07, gain: 0.18 });
    });
  }

  // Gentle cozy kalimba lullaby progression (Fmaj7 -> G6 -> Em7 -> Am7)
  var CHORDS = [
    [349.23, 440.00, 523.25, 659.25, 523.25, 440.00],
    [392.00, 493.88, 587.33, 659.25, 587.33, 493.88],
    [329.63, 392.00, 493.88, 587.33, 493.88, 392.00],
    [220.00, 329.63, 440.00, 523.25, 440.00, 329.63]
  ];

  function tickBgm() {
    if (mode !== 'all' || (typeof document !== 'undefined' && document.hidden)) return;
    var c = ensureContext();
    if (!c || c.state !== 'running') return;
    var bar = Math.floor(bgmStep / 6) % CHORDS.length;
    var noteIdx = bgmStep % 6;
    var freq = CHORDS[bar][noteIdx];
    tone(freq, 0.42, { type: 'sine', gain: 0.048 });
    if (noteIdx === 0) {
      tone(freq * 0.5, 0.75, { type: 'triangle', gain: 0.036 });
    }
    bgmStep += 1;
  }

  function syncBgm() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
    if (mode === 'all') {
      ensureContext();
      bgmTimer = setInterval(tickBgm, 430);
    }
  }

  function setMode(next) {
    if (next !== 'sfx' && next !== 'all' && next !== 'mute') return mode;
    mode = next;
    try {
      if (root.localStorage) root.localStorage.setItem(STORAGE_KEY, mode);
    } catch (_) {}
    if (mode !== 'mute') {
      ensureContext();
      click();
    }
    syncBgm();
    return mode;
  }

  function cycleMode() {
    var order = ['sfx', 'all', 'mute'];
    var next = order[(order.indexOf(mode) + 1) % order.length];
    return setMode(next);
  }

  if (typeof document !== 'undefined') {
    var unlock = function () {
      if (mode !== 'mute') ensureContext();
      if (mode === 'all' && !bgmTimer) syncBgm();
    };
    document.addEventListener('pointerdown', unlock, { passive: true });
    document.addEventListener('keydown', unlock, { passive: true });
  }

  root.CozyAudio = {
    get mode() { return mode; },
    setMode: setMode,
    cycleMode: cycleMode,
    click: click,
    hover: hover,
    step: step,
    voice: voice,
    sparkle: sparkle,
    coin: coin,
    stamp: stamp,
    gacha: gacha
  };
})(typeof window !== 'undefined' ? window : globalThis);
