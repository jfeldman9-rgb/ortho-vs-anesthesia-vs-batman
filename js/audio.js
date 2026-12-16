/* Procedural audio: engine, rain, a short original synth loop, and one-shot stings.
   Nothing here is a recording. Playback starts on the first user gesture. */
(function (root) {
  'use strict';

  var GR = root.GR = root.GR || {};
  var ROOT = 73.42; // D2

  function noiseBuffer(ctx, seconds) {
    var length = Math.floor(ctx.sampleRate * seconds);
    var buf = ctx.createBuffer(1, length, ctx.sampleRate);
    var data = buf.getChannelData(0);
    var v = 0;
    for (var i = 0; i < length; i++) {
      v = v * 0.86 + (Math.random() * 2 - 1) * 0.14;
      data[i] = v + (Math.random() * 2 - 1) * 0.35;
    }
    return buf;
  }

  GR.Audio = function () {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.master = null;
    this.step = 0;
    this.nextTime = 0;
    this.thunderIn = 20;
  };

  GR.Audio.prototype.unlock = function () {
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.85;
      this.master.connect(this.ctx.destination);
      this._engine();
      this._rain();
      this._music();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.ready = true;
  };

  GR.Audio.prototype.setMuted = function (m) {
    this.muted = !!m;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.85;
  };

  GR.Audio.prototype._engine = function () {
    var ctx = this.ctx;
    this.eng = ctx.createOscillator();
    this.eng.type = 'sawtooth';
    this.eng.frequency.value = 48;
    this.eng2 = ctx.createOscillator();
    this.eng2.type = 'triangle';
    this.eng2.frequency.value = 24;
    this.engFilter = ctx.createBiquadFilter();
    this.engFilter.type = 'lowpass';
    this.engFilter.frequency.value = 220;
    this.engFilter.Q.value = 2.4;
    this.engGain = ctx.createGain();
    this.engGain.gain.value = 0;
    this.eng.connect(this.engFilter);
    this.eng2.connect(this.engFilter);
    this.engFilter.connect(this.engGain);
    this.engGain.connect(this.master);
    this.eng.start();
    this.eng2.start();
  };

  GR.Audio.prototype._rain = function () {
    var ctx = this.ctx;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, 2);
    src.loop = true;
    var hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 5200;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.02;
    src.connect(hp);
    hp.connect(lp);
    lp.connect(this.rainGain);
    this.rainGain.connect(this.master);
    src.start();
  };

  GR.Audio.prototype._music = function () {
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.22;
    var lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1600;
    this.musicGain.connect(lp);
    lp.connect(this.master);
    this.bass = [0, 0, -5, 0, 3, 0, -2, -5];
    this.lead = [12, 15, 19, 15, 12, 10, 15, 12, 22, 19, 15, 12, 10, 7, 12, 15];
  };

  GR.Audio.prototype._tone = function (freq, time, dur, type, vol, dest) {
    var o = this.ctx.createOscillator();
    var g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = Math.max(20, freq);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), time + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.05, dur));
    o.connect(g);
    g.connect(dest || this.master);
    o.start(time);
    o.stop(time + dur + 0.03);
  };

  GR.Audio.prototype.update = function (dt, state) {
    if (!this.ready || !this.ctx) return;
    var t = this.ctx.currentTime;
    var racing = state.mode === 'race' || state.mode === 'countdown';
    var spd = Math.max(0, state.speed || 0);
    var throttle = state.throttle || 0;
    var f = 40 + spd * 2.35 + (state.boost ? 34 : 0) + throttle * 12;
    this.eng.frequency.setTargetAtTime(f, t, 0.06);
    this.eng2.frequency.setTargetAtTime(f * 0.5, t, 0.06);
    this.engFilter.frequency.setTargetAtTime(170 + spd * 16 + throttle * 90 + (state.boost ? 80 : 0), t, 0.08);
    var vol = racing ? (0.04 + Math.min(0.07, spd * 0.002) + throttle * 0.028 + (state.boost ? 0.02 : 0)) : 0;
    this.engGain.gain.setTargetAtTime(vol, t, 0.08);
    var rain = (state.mode === 'boot') ? 0 : 0.018;
    this.rainGain.gain.setTargetAtTime(rain, t, 0.4);
    this.musicGain.gain.setTargetAtTime(state.mode === 'race' ? 0.2 : 0.12, t, 0.3);

    var tempo = state.mode === 'race' ? 0.26 : 0.34;
    if (!this.nextTime) this.nextTime = t + 0.05;
    var guard = 0;
    while (this.nextTime < t + 0.35 && guard < 8) {
      var i = this.step;
      var bSemi = this.bass[i % this.bass.length];
      this._tone(ROOT * Math.pow(2, bSemi / 12), this.nextTime, tempo * 0.92, 'triangle', 0.55, this.musicGain);
      if (i % 2 === 0) {
        var lSemi = this.lead[(i >> 1) % this.lead.length];
        this._tone(ROOT * Math.pow(2, lSemi / 12), this.nextTime, tempo * 1.35, 'square', 0.07, this.musicGain);
      }
      this.step++;
      this.nextTime += tempo;
      guard++;
    }

    this.thunderIn -= dt;
    if (this.thunderIn <= 0 && racing) {
      this.thunderIn = 24 + Math.random() * 20;
      this._noise(0.8, 180, 0.04);
    }
  };

  GR.Audio.prototype._noise = function (dur, freq, vol) {
    if (!this.ready) return;
    var ctx = this.ctx;
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, Math.max(0.2, dur));
    var f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    var g = ctx.createGain();
    var t = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur + 0.02);
  };

  GR.Audio.prototype.countdown = function (n) {
    if (!this.ready) return;
    if (n > 0) this._tone(420 + (3 - n) * 40, this.ctx.currentTime, 0.12, 'square', 0.08);
    else {
      this._tone(660, this.ctx.currentTime, 0.18, 'square', 0.09);
      this._tone(880, this.ctx.currentTime + 0.07, 0.22, 'square', 0.07);
    }
  };

  GR.Audio.prototype.pickup = function () {
    if (!this.ready) return;
    this._tone(520, this.ctx.currentTime, 0.08, 'square', 0.06);
    this._tone(780, this.ctx.currentTime + 0.07, 0.1, 'square', 0.05);
  };

  GR.Audio.prototype.item = function (id) {
    if (!this.ready) return;
    var t = this.ctx.currentTime;
    if (id === 'succ' || id === 'grapple') {
      this._tone(220, t, 0.25, 'sawtooth', 0.07);
      this._tone(440, t + 0.08, 0.22, 'sawtooth', 0.05);
    } else if (id === 'propofol' || id === 'sevo') {
      this._noise(0.35, 900, 0.06);
      this._tone(330, t, 0.3, 'sine', 0.05);
    } else {
      this._noise(0.18, 500, 0.07);
      this._tone(160, t, 0.14, 'square', 0.06);
    }
  };

  GR.Audio.prototype.hit = function (blocked) {
    if (!this.ready) return;
    if (blocked) this._tone(880, this.ctx.currentTime, 0.08, 'triangle', 0.06);
    else {
      this._noise(0.22, 240, 0.09);
      this._tone(90, this.ctx.currentTime, 0.16, 'sine', 0.08);
    }
  };

  GR.Audio.prototype.lap = function () {
    if (!this.ready) return;
    var t = this.ctx.currentTime;
    this._tone(523, t, 0.1, 'square', 0.05);
    this._tone(659, t + 0.09, 0.12, 'square', 0.05);
    this._tone(784, t + 0.18, 0.16, 'square', 0.05);
  };

  GR.Audio.prototype.win = function () {
    if (!this.ready) return;
    var t = this.ctx.currentTime;
    [523, 659, 784, 1046].forEach(function (f, i) {
      this._tone(f, t + i * 0.11, 0.2, 'triangle', 0.07);
    }, this);
  };

  GR.Audio.prototype.scrape = function () {
    if (!this.ready) return;
    this._noise(0.09, 700, 0.03);
  };
})(typeof window !== 'undefined' ? window : globalThis);
