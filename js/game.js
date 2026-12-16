/* Race loop, arcade physics, AI, items, menus, and HUD. */
(function (root) {
  'use strict';

  var GR = root.GR;
  var THREE = root.THREE;
  var SAVE_KEY = 'ovb-save-v1';

  function $(id) { return document.getElementById(id); }

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function fmtTime(t) {
    if (t == null || !isFinite(t)) return '--:--.--';
    var m = Math.floor(t / 60);
    var s = t - m * 60;
    var whole = Math.floor(s);
    var frac = Math.floor((s - whole) * 100 + 1e-4);
    if (frac >= 100) { frac = 0; whole += 1; }
    if (whole >= 60) { whole -= 60; m += 1; }
    return m + ':' + String(whole).padStart(2, '0') + '.' + String(frac).padStart(2, '0');
  }

  function teamHex(team) {
    if (team === 'anesthesia') return '#3ee0c5';
    if (team === 'ortho') return '#ff7a3c';
    return '#f0c14a';
  }

  function placeWord(n) {
    return ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH'][n - 1] || (n + 'TH');
  }

  function quip(n) {
    return [
      'YOU RAN THE CODE',
      'STRONG VITALS',
      'HOLDING STEADY',
      'NEEDS A CONSULT',
      'DELAYED EMERGENCE',
      'STILL IN PREOP'
    ][n - 1] || 'NOTED';
  }

  var WIN = {
    anesthesia: {
      team: 'TEAM ANESTHESIA',
      title: 'AIRWAY SECURED. RACE SECURED.',
      sub: 'Ortho, that\'s not how anatomy works.',
      extra: 'Vitals stable. Egos reduced. Batman has been referred to clinic.'
    },
    ortho: {
      team: 'TEAM ORTHO',
      title: 'REDUCTION COMPLETE.',
      sub: 'Anesthesia, wake up!',
      extra: 'Bone saw supremacy. The night shift can chart this one.'
    }
  };

  function Game() {
    this.errors = [];
    this.state = 'boot';
    this.prevState = 'race';
    this.animTime = 0;
    this.keys = {};
    this.edge = { boost: false, item: false, pause: false };
    this.touch = { left: false, right: false, gas: false, brake: false, drift: false };
    this.tracks = [];
    this.selectedRacerId = 'feldman';
    this.selectedTrackId = 'mercy';
    this.cars = [];
    this.playerCar = null;
    this.hazards = [];
    this.shake = 0;
    this.flashA = 0;
    this.toastT = 0;
    this.subtitleT = 0;
    this.tauntIn = 6;
    this.lastZone = '';
    this.raceTime = 0;
    this.snapCam = true;
    this.cameraAnchor = new THREE.Vector3();
    this.cameraGoal = new THREE.Vector3();
    this.aimGoal = new THREE.Vector3();
    this.camPos = new THREE.Vector3(0, 40, 120);
    this.look = new THREE.Vector3(0, 8, 0);
    this.previewU = 0;
    this.holdLoop = false;
    this.__testBot = null;
    this.forcedSeed = 0;
    this.autoQuality = true;
    this.qLevel = 2;
    this.qCool = 1.2;
    this.qSamples = [];
    this.fpsWindow = [];
    this.perf = { sum: 0, n: 0, slow: 0 };
    this.nanCount = 0;
    this.pendingFinish = false;
    this.finishLock = false;
    this.result = null;
    this.mobile = false;
    this.gpu = '';
    this.software = false;
    this.save = { best: {}, sound: true, quality: 'auto' };
    this.audio = new GR.Audio();
    this.builds = {};
    this.world = null;
    this.track = null;
  }

  Game.prototype.fail = function (err) {
    var msg = (err && err.stack) ? err.stack : String(err);
    this.errors.push(msg);
    var boot = $('boot');
    if (boot) {
      boot.hidden = false;
      boot.textContent = 'The vaporizer failed.\n' + msg;
    }
  };

  Game.prototype.loadSave = function () {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        var data = JSON.parse(raw);
        if (data && typeof data === 'object') {
          this.save.best = data.best || {};
          if (typeof data.sound === 'boolean') this.save.sound = data.sound;
          if (data.quality) this.save.quality = data.quality;
        }
      }
    } catch (e) { /* private mode */ }
  };

  Game.prototype.writeSave = function () {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch (e) {}
  };

  Game.prototype.bestTime = function (trackId, racerId) {
    var v = this.save.best[trackId + '|' + (racerId || '*')];
    return v == null ? null : v;
  };

  Game.prototype.recordBest = function (trackId, racerId, time) {
    var key = trackId + '|' + racerId;
    var any = trackId + '|*';
    var prev = this.save.best[key];
    var improved = prev == null || time < prev - 0.001;
    if (improved) this.save.best[key] = time;
    if (this.save.best[any] == null || time < this.save.best[any]) this.save.best[any] = time;
    this.writeSave();
    return improved;
  };

  Game.prototype.qPreset = function () {
    var level = this.qLevel;
    var mobile = this.mobile;
    var ratio = root.devicePixelRatio || 1;
    var cap = mobile ? [0.96, 1.35, 1.7][level] : [0.90, 1.13, 1.55][level];
    // Limit total fragments as well as DPR. Wide monitors and 3x phones both benefit.
    var budget = mobile ? [420000, 755000, 1160000][level] : [1250000, 2000000, 3000000][level];
    if (this.software && this.autoQuality) budget = 485000;
    return {
      level: level,
      dpr: Math.min(cap, ratio, Math.sqrt(budget / Math.max(1, root.innerWidth * root.innerHeight))),
      rain: [380, 960, 1750][level],
      steam: [22, 88, 220][level],
      headlight: true
    };
  };

  Game.prototype.applyQuality = function () {
    var q = this.qPreset();
    if (this.renderer) this.resize();
    if (this.world) this.world.setQuality(q);
    this.paintQuality();
  };

  Game.prototype.setQuality = function (mode) {
    if (mode === 'auto') {
      this.autoQuality = true;
      this.save.quality = 'auto';
      this.qLevel = this.software ? 0 : this.mobile ? 1 : 2;
    } else {
      this.autoQuality = false;
      this.qLevel = GR.clamp(mode | 0, 0, 2);
      this.save.quality = String(this.qLevel);
    }
    this.qSamples = [];
    this.qCool = 2;
    this.qStable = this.qRecover = 0;
    this.writeSave();
    this.applyQuality();
  };

  // A few sustained slow frames lower graphics first. Require much longer stability
  // to climb back and back off after an unsuccessful upgrade. Manual overrides stick.
  Game.prototype.noteQuality = function (dt) {
    if (!this.autoQuality || this.software || this.state === 'boot' || this.state === 'pause' ||
        !dt || dt > 0.5 || document.hidden) return;
    if (this.qCool > 0) { this.qCool -= dt; return; }
    this.qSamples.push(Math.min(.08, dt));
    if (this.qSamples.length < 36) return;
    var total = 0, slow = 0;
    for (var i = 0; i < this.qSamples.length; i++) {
      total += this.qSamples[i];
      if (this.qSamples[i] > .024) slow++;
    }
    var avg = total / this.qSamples.length;
    this.qSamples.length = 0;
    var previous = this.qLevel;
    if (avg > .0225 || slow >= 10) {
      if (previous > 0) {
        this.qLevel--;
        this.qRecover = Math.min(120, (this.qRecover || 6) * 2);
      }
      this.qStable = 0;
    } else if (avg < .0179 && slow < 2) {
      this.qStable = (this.qStable || 0) + total;
      if (this.qStable > (this.qRecover || 8) && previous < (this.mobile ? 1 : 2)) {
        this.qLevel++;
        this.qStable = 0;
      }
    } else this.qStable = 0;
    if (previous !== this.qLevel) {
      this.applyQuality();
      this.qCool = 1.25;
    }
  };

  Game.prototype.resize = function () {
    if (!this.renderer || !this.camera) return;
    var w = Math.max(1, root.innerWidth), h = Math.max(1, root.innerHeight);
    var q = this.qPreset();
    this.renderer.setDrawingBufferSize(w, h, q.dpr);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.lighting.configure(q);
  };

  Game.prototype.boot = function () {
    var self = this;
    try {
      if (!THREE) throw new Error('Three.js did not load.');
      this.tracks = GR.buildTracks();
      this.loadSave();
      this.mobile = /iPhone|iPad|Android/i.test(navigator.userAgent) ||
        (navigator.maxTouchPoints > 1 && Math.min(root.screen.width, root.screen.height) < 900);
      var canvas = $('c');
      this.renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: !this.mobile,
        alpha: false,
        stencil: false,
        powerPreference: 'high-performance'
      });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.15;
      this.renderer.setClearColor(0x070910);
      this.lighting = GR.createLighting(this.renderer, this.mobile);
      var gl = this.renderer.getContext();
      var ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) this.gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      this.software = /SwiftShader|llvmpipe|Software/i.test(this.gpu);
      if (this.save.quality === '0' || this.save.quality === '1' || this.save.quality === '2') {
        this.autoQuality = false;
        this.qLevel = Number(this.save.quality);
      } else {
        this.autoQuality = true;
        this.qLevel = this.software ? 0 : this.mobile ? 1 : 2;
      }
      this.camera = new THREE.PerspectiveCamera(68, 1, 0.16, 720);
      GR.RACERS.forEach(function (r) { self.builds[r.id] = GR.buildCar(r); });
      this.ensureWorld(this.selectedTrackId);
      this.buildMenus();
      this.bindInput();
      this.audio.setMuted(!this.save.sound);
      this.gotoTitle();
      $('boot').hidden = true;
      this.resize();
      this._loop = function (now) { self.frame(now); };
      requestAnimationFrame(this._loop);
    } catch (err) {
      this.fail(err);
    }
  };

  Game.prototype.ensureWorld = function (id) {
    if (this.world && this.world.trackId === id) {
      this.track = this.world.track;
      return;
    }
    this.detachCars();
    if (this.world) this.world.dispose();
    this.track = this.tracks.filter(function (t) { return t.id === id; })[0] || this.tracks[0];
    this.world = GR.createWorld(this.renderer, this.track);
    this.renderer.setClearColor(this.track.sky);
    this.applyQuality();
    this.attachCars();
  };

  Game.prototype.detachCars = function () {
    var ids = Object.keys(this.builds);
    for (var i = 0; i < ids.length; i++) {
      var g = this.builds[ids[i]].group;
      if (g.parent) g.parent.remove(g);
    }
  };

  Game.prototype.attachCars = function () {
    if (!this.world) return;
    var ids = Object.keys(this.builds);
    for (var i = 0; i < ids.length; i++) {
      var g = this.builds[ids[i]].group;
      g.visible = false;
      this.world.scene.add(g);
    }
  };

  Game.prototype.racer = function (id) {
    for (var i = 0; i < GR.RACERS.length; i++) if (GR.RACERS[i].id === id) return GR.RACERS[i];
    return GR.RACERS[0];
  };

  Game.prototype.buildMenus = function () {
    var self = this;
    var cards = $('char-cards');
    cards.innerHTML = '';
    GR.RACERS.filter(function (r) { return r.playable; }).forEach(function (r) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'card team-' + r.team;
      btn.dataset.id = r.id;
      var stats = [['SPD', r.stats.spd], ['HND', r.stats.hnd], ['BST', r.stats.bst], ['WGT', r.stats.wgt]];
      var bars = stats.map(function (s) {
        return '<div class="stat"><span>' + s[0] + '</span><i style="width:' + (s[1] * 10) + '%"></i></div>';
      }).join('');
      btn.innerHTML = '<div class="card-kicker">' + r.role + '</div><div class="card-name">' + r.name + '</div><p>' + r.blurb + '</p>' + bars;
      btn.addEventListener('click', function () {
        self.selectedRacerId = r.id;
        self.paintCards();
        self.layoutPodium();
      });
      cards.appendChild(btn);
    });

    var tracks = $('track-cards');
    tracks.innerHTML = '';
    this.tracks.forEach(function (t) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'card track-card';
      btn.dataset.id = t.id;
      btn.innerHTML = '<div class="card-kicker">3 LAPS</div><div class="card-name">' + t.name + '</div><p>' + t.subtitle + '</p><canvas class="preview" width="300" height="250"></canvas><div class="best"></div>';
      btn.addEventListener('click', function () {
        self.chooseTrack(t.id);
      });
      tracks.appendChild(btn);
      var canvas = btn.querySelector('canvas');
      self.drawPreview(canvas, t);
    });
    this.paintCards();
    this.paintQuality();
    this.paintSound();
  };

  // Both maps use the actual course proportions, including the chicane and plant.
  function circuitPath(ctx, track, w, h, pad) {
    var b=track.bounds;
    var scale=Math.min((w-2*pad)/(b.maxX-b.minX),(h-2*pad)/(b.maxZ-b.minZ));
    var x0=(w-scale*(b.minX+b.maxX))*.5, y0=(h+scale*(b.minZ+b.maxZ))*.5;
    function point(p) { return [x0+p.x*scale,y0-p.z*scale]; }
    ctx.beginPath();
    for(var i=0;i<track.samples.length;i++) {
      var p=point(track.samples[i]);
      if(i)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1]);
    }
    ctx.closePath();
    ctx.lineCap=ctx.lineJoin='round';
    return point;
  }

  Game.prototype.drawPreview = function (canvas, track) {
    var ctx=canvas.getContext('2d'), w=canvas.width, h=canvas.height;
    ctx.clearRect(0,0,w,h);
    ctx.strokeStyle='rgba(189,226,255,.095)';ctx.lineWidth=1;ctx.beginPath();
    for (var i=0;i<=w;i+=25) {
      ctx.moveTo(i,0);ctx.lineTo(i,h);ctx.moveTo(0,i);ctx.lineTo(w,i);
    }
    ctx.stroke();
    var px=circuitPath(ctx,track,w,h,21);
    var color=track.id==='mercy'?'#45f6d7':'#ffd45a';
    ctx.strokeStyle=color;ctx.lineWidth=11;ctx.shadowColor=color;ctx.shadowBlur=18;ctx.stroke();
    ctx.shadowBlur=0;ctx.strokeStyle='#e1ffff';ctx.lineWidth=2;ctx.stroke();
    var start=px(track.samples[0]);ctx.fillStyle='#08112a';ctx.fillRect(start[0]-15,start[1]-12,30,24);
    ctx.fillStyle='#fff';
    for(var j=0;j<4;j++)for(var k=0;k<3;k++)if((j+k)%2===0)
      ctx.fillRect(start[0]-14+7*j,start[1]-10+7*k,7,7);
  };

  Game.prototype.paintCards = function () {
    var self = this;
    document.querySelectorAll('#char-cards .card').forEach(function (el) {
      el.classList.toggle('selected', el.dataset.id === self.selectedRacerId);
    });
    document.querySelectorAll('#track-cards .card').forEach(function (el) {
      el.classList.toggle('selected', el.dataset.id === self.selectedTrackId);
      var best = el.querySelector('.best');
      var t = self.bestTime(el.dataset.id, '*');
      best.textContent = t ? ('BEST ' + fmtTime(t)) : 'NO TIME YET';
    });
  };

  Game.prototype.paintQuality = function () {
    var self = this;
    document.querySelectorAll('#qbtns button').forEach(function (b) {
      var on = (b.dataset.q === 'auto' && self.autoQuality) || (!self.autoQuality && b.dataset.q === String(self.qLevel));
      b.classList.toggle('selected', on);
    });
    var label = $('q-label');
    if (label) label.textContent = (this.autoQuality ? 'AUTO · ' : '') + ['LOW', 'MED', 'HIGH'][this.qLevel];
  };

  Game.prototype.paintSound = function () {
    var b = $('btn-sound');
    if (b) b.textContent = this.save.sound ? 'SOUND ON' : 'SOUND OFF';
  };

  Game.prototype.bindInput = function () {
    var self = this;
    root.addEventListener('keydown', function (e) {
      self.keys[e.code] = true;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'Space') self.edge.boost = true;
      if (e.code === 'KeyE') self.edge.item = true;
      if (e.code === 'Escape') self.edge.pause = true;
      if (e.code === 'Enter') self.onEnter();
      if (self.state === 'char' || self.state === 'track') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') self.nudge(-1);
        if (e.code === 'ArrowRight' || e.code === 'KeyD') self.nudge(1);
      }
    });
    root.addEventListener('keyup', function (e) { self.keys[e.code] = false; });
    root.addEventListener('resize', function () { self.resize(); });
    document.querySelectorAll('#touch [data-hold]').forEach(function (el) {
      var act = el.dataset.hold;
      function down(e) {
        e.preventDefault();
        self.touch[act] = true;
        el.classList.add('held');
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
      }
      function up() {
        self.touch[act] = false;
        el.classList.remove('held');
      }
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
    document.querySelectorAll('#touch [data-tap]').forEach(function (el) {
      el.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        self.edge[el.dataset.tap] = true;
        el.classList.add('held');
      });
      el.addEventListener('pointerup', function () { el.classList.remove('held'); });
    });
    $('btn-start').addEventListener('click', function () { self.audio.unlock(); self.gotoChar(); });
    $('btn-char-next').addEventListener('click', function () { self.gotoTrack(); });
    $('btn-track-next').addEventListener('click', function () { self.startRace(); });
    $('btn-back-char').addEventListener('click', function () { self.gotoChar(); });
    $('btn-resume').addEventListener('click', function () { self.togglePause(); });
    $('btn-restart').addEventListener('click', function () { self.startRace(); });
    $('btn-quit').addEventListener('click', function () { self.gotoTitle(); });
    $('btn-play-again').addEventListener('click', function () { self.startRace(); });
    $('btn-change').addEventListener('click', function () { self.gotoChar(); });
    $('btn-to-title').addEventListener('click', function () { self.gotoTitle(); });
    $('btn-skip-cut').addEventListener('click', function () { self.endCutscene(); });
    $('btn-pause').addEventListener('click', function () { self.edge.pause = true; });
    $('btn-sound').addEventListener('click', function () {
      self.save.sound = !self.save.sound;
      self.audio.setMuted(!self.save.sound);
      self.writeSave();
      self.paintSound();
    });
    document.querySelectorAll('#qbtns button').forEach(function (b) {
      b.addEventListener('click', function () {
        var q = b.dataset.q;
        self.setQuality(q === 'auto' ? 'auto' : Number(q));
      });
    });
    var coarse = root.matchMedia && root.matchMedia('(pointer: coarse)').matches;
    if (coarse || this.mobile) document.body.classList.add('touch-on');
    root.addEventListener('pointerdown', function () { self.audio.unlock(); }, { once: false });
  };

  Game.prototype.onEnter = function () {
    if (this.state === 'title') this.gotoChar();
    else if (this.state === 'char') this.gotoTrack();
    else if (this.state === 'track') this.startRace();
    else if (this.state === 'cutscene') this.endCutscene();
    else if (this.state === 'finish') this.startRace();
    else if (this.state === 'pause') this.togglePause();
  };

  Game.prototype.nudge = function (dir) {
    var self = this;
    if (this.state === 'char') {
      var ids = GR.RACERS.filter(function (r) { return r.playable; }).map(function (r) { return r.id; });
      var i = ids.indexOf(this.selectedRacerId);
      this.selectedRacerId = ids[(i + dir + ids.length) % ids.length];
      this.paintCards();
      this.layoutPodium();
    } else if (this.state === 'track') {
      var tIds = this.tracks.map(function (t) { return t.id; });
      var j = tIds.indexOf(this.selectedTrackId);
      this.chooseTrack(tIds[(j + dir + tIds.length) % tIds.length]);
    }
  };

  Game.prototype.setState = function (state) {
    this.state = state;
    ['title', 'char', 'track', 'pause', 'finish', 'cutscene'].forEach(function (name) {
      var el = $('screen-' + name);
      if (el) el.classList.toggle('active', name === state);
    });
    var racing = state === 'race' || state === 'countdown' || state === 'pause';
    document.body.classList.toggle('racing', state === 'race' || state === 'countdown');
    $('hud').hidden = !racing && state !== 'cutscene';
    if (state !== 'countdown' && state !== 'race') {
      if (this.goLeft > 0 && state !== 'race') { /* keep */ }
    }
  };

  Game.prototype.gotoTitle = function () {
    this.setState('title');
    this.layoutPodium();
    this.snapCam = true;
  };

  Game.prototype.gotoChar = function () {
    this.audio.unlock();
    this.ensureWorld(this.track ? this.track.id : 'mercy');
    this.setState('char');
    this.layoutPodium();
    this.paintCards();
  };

  Game.prototype.gotoTrack = function () {
    this.setState('track');
    this.hideRaceCars();
    this.chooseTrack(this.selectedTrackId);
  };

  Game.prototype.chooseTrack = function (id) {
    this.selectedTrackId = id;
    this.ensureWorld(id);
    this.paintCards();
    this.previewU = 0;
    if (this.state === 'char') this.layoutPodium();
  };

  Game.prototype.hideRaceCars = function () {
    var ids = Object.keys(this.builds);
    for (var i = 0; i < ids.length; i++) this.builds[ids[i]].group.visible = false;
  };

  Game.prototype.layoutPodium = function () {
    this.hideRaceCars();
    var title=this.state==='title';
    var asphalt=GR.pointAt(this.track,-25);
    var lineup=title ? [['feldman',0,0,-.59], ['marrow',4.12,-2.91,.39], ['batman',4.20,2.72,-.38]]
                     : [[this.selectedRacerId,0,0,-.65]];
    for(var i=0;i<lineup.length;i++) {
      var info=lineup[i], built=this.builds[info[0]];
      built.group.visible=true;
      built.group.position.set(asphalt.x+info[1],asphalt.y,asphalt.z+info[2]);
      built.group.rotation.set(0,-Math.PI/2+info[3],0,'YXZ');
      built.group.scale.setScalar(1);
      built.tilt.rotation.set(0,0,0);
      built.glow.opacity=.57;
      built.shield.visible=false;
      for(var j=0;j<built.fronts.length;j++) built.fronts[j].steer.rotation.y=.11;
    }
  };

  Game.prototype.animatePodium = function (dt) {
    var title=this.state==='title';
    var car=this.builds[title?'feldman':this.selectedRacerId];
    car.group.rotation.y=-Math.PI/2-(title?.58:.76)+Math.sin(this.animTime*.48)*(title?.085:.54);
    if(car.saw)car.saw.rotation.x+=dt*1.25;
    if(title&&this.builds.marrow.saw)this.builds.marrow.saw.rotation.x+=dt*1.25;
  };

  Game.prototype.makeCar = function (id, index, seed, isPlayer) {
    var r = this.racer(id);
    return {
      id: r.id, name: r.name, short: r.short, team: r.team, boss: !!r.boss,
      isPlayer: isPlayer, stats: r.stats, derived: GR.deriveStats(r.stats),
      built: this.builds[r.id], skill: this.skillFor(r.id),
      x: 0, z: 0, y: 0, yaw: 0, vx: 0, vz: 0, speed: 0, fsp: 0,
      hint: 0, prevT: 0, dist: 0, lateral: 0, half: 8, sample: null,
      lap: 0, lapTimes: [], lapMark: 0, forwardTravel: 0, lapLock: 0,
      finished: false, finishTime: null,
      item: null, itemLock: 0, boostMeter: 0.35, boostT: 0, boostMul: 1, boostCd: 0,
      shield: 0, sleepy: 0, sevo: 0, sawT: 0, sawHits: {}, iFrame: 0, wasHit: 0,
      stuckT: 0, grappleCd: 8, scrapeCd: 0,
      radius: GR.deriveStats(r.stats).radius,
      mass: GR.deriveStats(r.stats).mass,
      rng: mulberry32(seed + index * 97 + 3),
      steerVis: 0, throttleVis: 0, drifting: false
    };
  };

  Game.prototype.skillFor = function (id) {
    var table = { feldman: 0.6, vesper: 0.58, marrow: 0.54, hammer: 0.56, patel: 0.5, batman: 0.52 };
    return table[id] || 0.7;
  };

  Game.prototype.buildRoster = function () {
    var self = this;
    var playerId = this.selectedRacerId;
    var others = GR.RACERS.filter(function (r) { return r.id !== playerId && r.id !== 'batman'; });
    var order = [others[0].id, others[1].id, playerId, others[2].id, others[3].id, 'batman'];
    var seed = this.forcedSeed || ((Date.now() % 90000) + 11);
    this.raceSeed = seed;
    this.cars = order.map(function (id, i) { return self.makeCar(id, i, seed, id === playerId); });
    this.playerCar = this.cars.filter(function (c) { return c.isPlayer; })[0];
  };

  Game.prototype.placeOnTrack = function (car, dist, speed, lateral) {
    var p = GR.pointAt(this.track, dist);
    lateral = lateral || 0;
    car.x = p.x + p.rx * lateral;
    car.z = p.z + p.rz * lateral;
    car.y = p.y;
    car.yaw = p.hd;
    car.vx = Math.sin(car.yaw) * speed;
    car.vz = Math.cos(car.yaw) * speed;
    car.speed = speed;
    car.fsp = speed;
    car.hint = p.index;
    car.prevT = p.t;
    car.dist = p.dist;
    car.lateral = lateral;
    car.sample = p;
    car.half = p.width / 2 - car.radius;
    car.built.group.position.set(car.x, car.y, car.z);
    car.built.group.rotation.set(0, car.yaw, 0);
    car.built.group.scale.setScalar(1);
    car.built.tilt.rotation.set(0, 0, 0);
  };

  Game.prototype.layoutGrid = function () {
    for (var i = 0; i < this.cars.length; i++) {
      var row = Math.floor(i / 2);
      var col = (i % 2 === 0) ? -1 : 1;
      this.placeOnTrack(this.cars[i], 16 + row * 9, 0, col * 3.15);
      this.cars[i].built.group.visible = true;
      this.cars[i].built.glow.opacity = 0.28;
      this.cars[i].built.shield.visible = false;
    }
  };

  Game.prototype.resetRace = function () {
    this.raceTime = 0;
    this.finishLock = false;
    this.pendingFinish = false;
    this.result = null;
    this.tauntIn = 5.5;
    this.lastZone = '';
    this.goLeft = 0;
    this.shake = 0;
    this.clearHazards();
    if (this.world) {
      this.world.itemBoxes.forEach(function (box) {
        box.userData.taken = false;
        box.userData.timer = 0;
        box.visible = true;
      });
    }
    for (var i = 0; i < this.cars.length; i++) {
      var c = this.cars[i];
      c.lap = 0; c.lapTimes = []; c.lapMark = 0; c.forwardTravel = 0; c.lapLock = 0;
      c.finished = false; c.finishTime = null;
      c.item = null; c.itemLock = 0; c.boostMeter = 0.3; c.boostT = 0; c.boostCd = 0;
      c.shield = 0; c.sleepy = 0; c.sevo = 0; c.sawT = 0; c.sawHits = {};
      c.iFrame = 0; c.wasHit = 0; c.stuckT = 0; c.grappleCd = 9;
    }
    this.layoutGrid();
    this.snapCam = true;
  };

  Game.prototype.startRace = function () {
    this.audio.unlock();
    this.ensureWorld(this.selectedTrackId);
    this.buildRoster();
    this.resetRace();
    $('zone').textContent = GR.zoneLabel(this.track, this.playerCar.sample.zone);
    this.count = 3;
    this.lastCountShown = 3;
    this.setState('countdown');
    $('countdown').hidden = false;
    $('countdown').textContent = '3';
    this.audio.countdown(3);
    this.perf = { sum: 0, n: 0, slow: 0 };
  };

  Game.prototype.togglePause = function () {
    if (this.state === 'pause') {
      this.setState(this.prevState || 'race');
      return;
    }
    if (this.state !== 'race' && this.state !== 'countdown') return;
    this.prevState = this.state;
    this.setState('pause');
  };

  Game.prototype.resolveInput = function () {
    var k = this.keys;
    var t = this.touch;
    var steer = ((k.ArrowRight || k.KeyD || t.right) ? 1 : 0) - ((k.ArrowLeft || k.KeyA || t.left) ? 1 : 0);
    var throttle = (k.ArrowUp || k.KeyW || t.gas) ? 1 : 0;
    var brake = (k.ArrowDown || k.KeyS || t.brake) ? 1 : 0;
    var drift = !!(k.ShiftLeft || k.ShiftRight || t.drift);
    var boost = this.edge.boost; this.edge.boost = false;
    var item = this.edge.item; this.edge.item = false;
    return { steer: steer, throttle: throttle, brake: brake, drift: drift, boost: boost, item: item };
  };

  Game.prototype.rubber = function (car) {
    if (!this.playerCar || car.isPlayer || car.finished) return 1;
    var delta = (this.playerCar.lap + this.playerCar.prevT) - (car.lap + car.prevT);
    var k = car.boss ? 0.04 : 0.075;
    var d = GR.clamp(delta, car.boss ? -0.25 : -0.45, car.boss ? 0.35 : 0.55);
    return GR.clamp(1 + d * k, car.boss ? 0.975 : 0.94, car.boss ? 1.03 : 1.06);
  };

  Game.prototype.botInput = function (car, skill) {
    var look = (9 + car.speed * 0.38) * (0.82 + skill * 0.28);
    var target = GR.pointAt(this.track, car.dist + look);
    var desired = Math.atan2(target.lx - car.x, target.lz - car.z);
    var err = GR.wrapAngle(desired - car.yaw);
    var steer = GR.clamp(-err * (1.7 + skill * 1.5), -1, 1);
    if (skill < 0.98) {
      var n = car.rng ? car.rng() : Math.random();
      steer = GR.clamp(steer + (n - 0.5) * (1 - skill) * 0.85, -1, 1);
    }
    var a1 = GR.pointAt(this.track, car.dist + 18);
    var a2 = GR.pointAt(this.track, car.dist + 36);
    var curv = Math.abs(GR.wrapAngle(a2.hd - a1.hd));
    var cornerV = (25 + car.stats.hnd * 0.5) * (0.7 + skill * 0.36);
    var throttle = 1;
    var brake = 0;
    if (curv > 0.26 && car.speed > cornerV) {
      throttle = 0.5 + skill * 0.35;
      brake = GR.clamp((car.speed - cornerV) / 32, 0, 0.5) * (1.2 - skill * 0.55);
    } else if (Math.abs(steer) > 0.82 && car.speed > 26 + car.stats.hnd * 0.4) {
      throttle = 0.55;
      brake = 0.12;
    }
    var tangent = car.sample ? car.sample.hd : target.hd;
    var herr = Math.abs(GR.wrapAngle(tangent - car.yaw));
    if (herr > 1.15) {
      throttle = 0.25;
      brake = car.speed > 12 ? 0.55 : 0;
      steer = GR.clamp(-GR.wrapAngle(tangent - car.yaw) * 2.2, -1, 1);
    }
    if (car.stuckT > 0.4 && car.speed < 4) {
      steer = GR.clamp(-GR.wrapAngle(tangent - car.yaw) * 2, -1, 1);
      throttle = 1;
      brake = 0;
    }
    if (skill < 0.8) throttle *= 0.78 + skill * 0.22;
    var boost = false;
    if (car.boostMeter > 0.55 && curv < 0.14 && Math.abs(steer) < 0.35 && car.boostCd <= 0 && car.speed > 18) {
      var roll = car.rng ? car.rng() : Math.random();
      boost = skill > 0.92 ? car.boostMeter > 0.7 : roll < 0.004 + skill * 0.008;
    }
    return { steer: steer, throttle: throttle, brake: brake, drift: false, boost: boost, item: false };
  };

  Game.prototype.nearestGap = function (car, dir) {
    var my = car.lap + car.prevT;
    var best = 99;
    for (var i = 0; i < this.cars.length; i++) {
      var other = this.cars[i];
      if (other === car || other.finished) continue;
      var g = (other.lap + other.prevT) - my;
      if (dir < 0 && g > 0 && g < best) best = g;
      if (dir > 0 && g < 0 && -g < best) best = -g;
    }
    return best;
  };

  Game.prototype.decideItem = function (car, skill) {
    if (!car.item || car.itemLock > 0 || car.finished) return false;
    var id = car.item;
    var curv = car.sample ? car.sample.curv : 0;
    var r = car.rng ? car.rng() : Math.random();
    var behind = this.nearestGap(car, 1);
    var ahead = this.nearestGap(car, -1);
    var smart = skill > 0.95;
    if (id === 'succ' || id === 'grapple') return curv < 0.02 && car.speed > 20 && (smart || r < 0.08);
    if (id === 'airway') return car.shield <= 0 && ((behind > 0 && behind < 0.08) || (!smart && r < 0.004));
    if (id === 'propofol' || id === 'sevo' || id === 'hammer' || id === 'cast' || id === 'spikes') {
      return (behind > 0 && behind < 0.1) || (!smart && r < 0.008);
    }
    if (id === 'saw' || id === 'rang') return (ahead > 0 && ahead < (smart ? 0.12 : 0.09)) || (!smart && r < 0.01);
    return false;
  };

  Game.prototype.stepCar = function (car, input, dt) {
    var steer = GR.clamp(input.steer || 0, -1, 1);
    var throttle = input.throttle ? 1 : 0;
    var brake = input.brake ? 1 : 0;
    if (car.sleepy > 0) { steer *= 0.38; throttle *= 0.85; }
    var Fx = Math.sin(car.yaw), Fz = Math.cos(car.yaw);
    var Rx = Math.cos(car.yaw), Rz = -Math.sin(car.yaw);
    var fsp = car.vx * Fx + car.vz * Fz;
    var lat = car.vx * Rx + car.vz * Rz;
    var boosting = car.boostT > 0;
    var maxSp = car.derived.maxSpeed * this.rubber(car) * (boosting ? car.boostMul : 1);
    if (car.sleepy > 0) maxSp *= 0.74;
    if (car.sevo > 0) maxSp *= 0.58;
    if (throttle > 0 && fsp < maxSp) fsp += car.derived.accel * throttle * dt;
    if (brake > 0) {
      if (Math.abs(fsp) < 1.5 && brake > 0.55 && throttle === 0) fsp -= car.derived.accel * 0.42 * dt;
      else {
        var sign = Math.sign(fsp) || 0;
        var drop = car.derived.brake * brake * dt;
        if (Math.abs(fsp) <= drop) fsp = 0;
        else fsp -= sign * drop;
      }
    }
    var dragK = car.derived.accel / (car.derived.maxSpeed * car.derived.maxSpeed);
    fsp -= fsp * Math.abs(fsp) * dragK * dt;
    if (fsp > maxSp) fsp = maxSp;
    if (fsp < -9) fsp = -9;
    var drifting = !!(input.drift && Math.abs(steer) > 0.12 && Math.abs(fsp) > 12);
    var grip = drifting ? car.derived.driftGrip : car.derived.grip;
    lat *= Math.exp(-grip * dt);
    car.vx = Fx * fsp + Rx * lat;
    car.vz = Fz * fsp + Rz * lat;
    var sp = Math.abs(fsp);
    var speedFactor = GR.clamp(sp / 12, 0.38, 1) / (1 + sp * 0.018);
    var yawRate = -steer * car.derived.turn * speedFactor;
    if (drifting) yawRate *= 1.32;
    car.yaw = GR.wrapAngle(car.yaw + yawRate * dt);
    car.x += car.vx * dt;
    car.z += car.vz * dt;
    car.fsp = fsp;
    car.drifting = drifting;
    car.steerVis = steer;
    car.throttleVis = throttle;
    if (input.boost && car.boostMeter >= 0.4 && car.boostCd <= 0 && !car.finished) {
      car.boostMeter -= 0.4;
      car.boostT = 0.82 + car.stats.bst * 0.035;
      car.boostMul = car.derived.boost;
      car.boostCd = 0.32;
      if (car.isPlayer) this.audio.item('succ');
    }
    var refill = (0.082 + car.stats.bst * 0.0065) * (drifting ? 1.5 : 1);
    car.boostMeter = GR.clamp(car.boostMeter + refill * dt, 0, 1);
    if (car.boostT > 0) car.boostT -= dt;
    if (car.boostCd > 0) car.boostCd -= dt;
    if (car.sleepy > 0) car.sleepy -= dt;
    if (car.shield > 0) car.shield -= dt;
    if (car.iFrame > 0) car.iFrame -= dt;
    if (car.wasHit > 0) car.wasHit -= dt;
    if (car.itemLock > 0) car.itemLock -= dt;
    if (car.grappleCd > 0) car.grappleCd -= dt;
    if (car.sawT > 0) car.sawT -= dt;
    if (car.lapLock > 0) car.lapLock -= dt;
    if (car.scrapeCd > 0) car.scrapeCd -= dt;
    var hitId;
    for (hitId in car.sawHits) {
      car.sawHits[hitId] -= dt;
      if (car.sawHits[hitId] <= 0) delete car.sawHits[hitId];
    }
    car.speed = Math.hypot(car.vx, car.vz);
    if (car.speed < 2.2 && (throttle > 0.5 || !car.isPlayer) && !car.finished) car.stuckT += dt;
    else car.stuckT = Math.max(0, car.stuckT - dt * 2);
    if (!isFinite(car.x) || !isFinite(car.vx)) {
      this.nanCount++;
      this.respawn(car);
    }
  };

  Game.prototype.resolveWall = function (car) {
    var proj = GR.project(this.track, car.x, car.z, car.hint || 0);
    var limit = Math.max(2.2, proj.width / 2 - car.radius);
    if (Math.abs(proj.lateral) > limit) {
      var sign = Math.sign(proj.lateral) || 1;
      var over = Math.abs(proj.lateral) - limit;
      car.x -= proj.rx * sign * over;
      car.z -= proj.rz * sign * over;
      var vlat = car.vx * proj.rx + car.vz * proj.rz;
      if (vlat * sign > 0) {
        car.vx -= proj.rx * vlat;
        car.vz -= proj.rz * vlat;
        var impact = vlat * sign;
        if (impact > 7) {
          car.vx *= 0.9;
          car.vz *= 0.9;
          if (car.isPlayer) {
            this.shake = Math.max(this.shake, Math.min(0.65, impact * 0.028));
            if (car.scrapeCd <= 0) { this.audio.scrape(); car.scrapeCd = 0.22; }
          }
        }
      }
      proj = GR.project(this.track, car.x, car.z, proj.index);
    }
    car.hint = proj.index;
    car.sample = proj;
    car.lateral = proj.lateral;
    car.y = proj.y;
    car.half = limit;
    if (Math.abs(proj.lateral) > limit + 2.8) this.respawn(car);
  };

  Game.prototype.respawn = function (car) {
    var dist = car.dist > 18 ? car.dist - 10 : car.dist + 6;
    var travel = car.forwardTravel;
    var lap = car.lap;
    var prevLock = car.lapLock;
    this.placeOnTrack(car, dist, 16, 0);
    car.forwardTravel = travel;
    car.lap = lap;
    car.lapLock = Math.max(prevLock, 0.4);
    car.stuckT = 0;
    car.iFrame = Math.max(car.iFrame, 0.8);
    if (car.isPlayer && this.state === 'race') {
      this.toast(car.team === 'ortho' ? 'Reduced. Back on the line.' : 'Realigned. Sat is fine.');
    }
  };

  Game.prototype.separateCars = function () {
    var cars = this.cars;
    for (var i = 0; i < cars.length; i++) {
      for (var j = i + 1; j < cars.length; j++) {
        var a = cars[i], b = cars[j];
        if (a.finished || b.finished) continue;
        var dx = b.x - a.x, dz = b.z - a.z;
        var d = Math.hypot(dx, dz);
        var min = a.radius + b.radius;
        if (d < min && d > 0.001) {
          var nx = dx / d, nz = dz / d;
          var overlap = min - d;
          var wa = 1 / a.mass, wb = 1 / b.mass, wt = wa + wb;
          a.x -= nx * overlap * (wa / wt);
          a.z -= nz * overlap * (wa / wt);
          b.x += nx * overlap * (wb / wt);
          b.z += nz * overlap * (wb / wt);
          var kick = overlap * 6;
          a.vx -= nx * kick * wa;
          a.vz -= nz * kick * wa;
          b.vx += nx * kick * wb;
          b.vz += nz * kick * wb;
        }
      }
    }
  };

  Game.prototype.updateProgress = function (car) {
    var proj = car.sample || GR.project(this.track, car.x, car.z, car.hint || 0);
    var t = proj.t;
    var prev = car.prevT;
    var dp = t - prev;
    if (dp < -0.5) dp += 1;
    else if (dp > 0.5) dp -= 1;
    if (dp > 0 && dp < 0.2) car.forwardTravel += dp;
    var crossed = prev > 0.72 && t < 0.22 && dp > 0 && dp < 0.2;
    car.prevT = t;
    car.dist = proj.dist;
    if (crossed && car.forwardTravel > 0.8 && !car.finished && car.lapLock <= 0) this.completeLap(car);
  };

  Game.prototype.completeLap = function (car) {
    var now = this.raceTime;
    car.lapTimes.push(now - car.lapMark);
    car.lapMark = now;
    car.lap += 1;
    car.forwardTravel = 0;
    car.lapLock = 1.3;
    if (car.lap >= this.track.laps) {
      car.finished = true;
      car.finishTime = now;
      if (car.isPlayer) this.pendingFinish = true;
    } else if (car.isPlayer) {
      this.toast('LAP ' + (car.lap + 1) + ' / ' + this.track.laps);
      this.audio.lap();
    }
  };

  Game.prototype.grantItem = function (car) {
    var pool;
    if (car.team === 'anesthesia') pool = ['propofol', 'succ', 'sevo', 'airway'];
    else if (car.team === 'ortho') pool = ['saw', 'hammer', 'cast', 'spikes'];
    else pool = ['rang', 'grapple', 'rang', 'grapple'];
    var r = car.rng ? car.rng() : Math.random();
    car.item = pool[Math.floor(r * pool.length) % pool.length];
    car.itemLock = 0.35;
  };

  Game.prototype.spawnHazard = function (type, x, y, z, yaw, owner, radius, life, extra) {
    var mesh = this.world.attachHazard(type);
    if (!mesh) return;
    var h = {
      type: type, mesh: mesh, x: x, y: y, z: z, yaw: yaw || 0,
      life: life, radius: radius, ownerId: owner.id, age: 0, hit: {},
      ox: x, oz: z
    };
    if (extra) {
      h.fx = extra.fx; h.fz = extra.fz; h.rx = extra.rx; h.rz = extra.rz;
    }
    mesh.visible = true;
    mesh.position.set(x, y, z);
    mesh.rotation.y = h.yaw;
    this.hazards.push(h);
  };

  Game.prototype.clearHazards = function () {
    for (var i = 0; i < this.hazards.length; i++) this.world && this.world.releaseHazard(this.hazards[i].mesh);
    this.hazards = [];
  };

  Game.prototype.useItem = function (car) {
    if (!car.item || car.itemLock > 0) return;
    var id = car.item;
    car.item = null;
    car.itemLock = 0.3;
    var info = GR.ITEMS[id];
    if (car.isPlayer) this.toast(info.name + ' — ' + info.blurb);
    this.audio.item(id);
    var back = GR.pointAt(this.track, car.dist - 7);
    if (id === 'succ') {
      car.boostT = 1.65;
      car.boostMul = 1.22 + car.stats.bst * 0.02;
      car.boostMeter = Math.max(car.boostMeter, 0.45);
    } else if (id === 'airway') {
      car.shield = 6.5;
    } else if (id === 'propofol') {
      this.spawnHazard('propofol', back.x, back.y + 1.2, back.z, car.yaw, car, 6.2, 4.2);
      for (var i = 0; i < this.cars.length; i++) {
        var other = this.cars[i];
        if (other === car || other.finished) continue;
        var gap = (car.lap + car.prevT) - (other.lap + other.prevT);
        if (gap > 0 && gap < 0.14) other.sleepy = Math.max(other.sleepy, 3);
      }
    } else if (id === 'sevo') {
      this.spawnHazard('sevo', back.x, back.y + 1.1, back.z, car.yaw, car, 6.5, 6.2);
    } else if (id === 'saw') {
      car.sawT = 2.35;
    } else if (id === 'hammer') {
      this.spawnHazard('hammer', back.x, back.y + 0.4, back.z, car.yaw, car, 1.55, 9);
    } else if (id === 'cast') {
      this.spawnHazard('cast', back.x, back.y + 0.75, back.z, back.hd, car, 3.3, 8);
    } else if (id === 'spikes') {
      this.spawnHazard('spikes', back.x, back.y + 0.2, back.z, back.hd, car, 1.9, 9);
    } else if (id === 'rang') {
      var Fx = Math.sin(car.yaw), Fz = Math.cos(car.yaw);
      this.spawnHazard('rang', car.x + Fx * 2, car.y + 0.8, car.z + Fz * 2, car.yaw, car, 1.25, 2.6, {
        fx: Fx, fz: Fz, rx: Math.cos(car.yaw), rz: -Math.sin(car.yaw)
      });
    } else if (id === 'grapple') {
      this.zip(car, 16);
    }
  };

  Game.prototype.zip = function (car, meters) {
    var before = car.dist;
    var after = before + meters;
    var p = GR.pointAt(this.track, after);
    var x1 = car.x, y1 = car.y + 0.9, z1 = car.z;
    car.x = p.lx;
    car.z = p.lz;
    car.y = p.y;
    car.yaw = p.hd;
    var sp = Math.max(26, car.speed);
    car.vx = Math.sin(car.yaw) * sp;
    car.vz = Math.cos(car.yaw) * sp;
    car.hint = p.index;
    car.sample = p;
    car.forwardTravel += meters / this.track.total;
    var wraps = Math.floor(after / this.track.total) - Math.floor(before / this.track.total);
    car.prevT = p.t;
    car.dist = p.dist;
    if (wraps > 0 && car.forwardTravel > 0.8 && !car.finished && car.lapLock <= 0) this.completeLap(car);
    if (this.world) this.world.showBeam(x1, y1, z1, car.x, car.y + 0.9, car.z);
  };

  Game.prototype.hurt = function (car, power, yawKick) {
    if (!car || car.finished || car.iFrame > 0) return;
    if (car.shield > 0) {
      car.shield = 0;
      car.iFrame = 0.4;
      this.audio.hit(true);
      if (car.isPlayer) this.toast('Airway held.');
      return;
    }
    car.iFrame = 0.65;
    car.wasHit = 1.4;
    car.vx *= (1 - power);
    car.vz *= (1 - power);
    car.yaw += yawKick || 0;
    this.audio.hit(false);
    if (car.isPlayer) {
      this.shake = Math.max(this.shake, 0.35 + power * 0.5);
      this.flashA = 0.65;
      if (navigator.vibrate) { try { navigator.vibrate(24); } catch (e) {} }
    }
  };

  Game.prototype.updateHazards = function (dt) {
    for (var i = this.hazards.length - 1; i >= 0; i--) {
      var h = this.hazards[i];
      h.life -= dt;
      h.age += dt;
      if (h.type === 'rang') {
        var sway = Math.sin(h.age * 7.5) * 5.5;
        h.x = h.ox + h.fx * h.age * 48 + h.rx * sway;
        h.z = h.oz + h.fz * h.age * 48 + h.rz * sway;
        h.yaw += dt * 8;
      }
      h.mesh.position.set(h.x, h.y + Math.sin(this.animTime * 3 + i) * 0.05, h.z);
      h.mesh.rotation.y = h.yaw;
      if (h.type === 'hammer') h.mesh.rotation.z = Math.sin(this.animTime * 2) * 0.4;
      for (var c = 0; c < this.cars.length; c++) {
        var car = this.cars[c];
        if (car.id === h.ownerId && h.age < 0.28) continue;
        if (car.finished) continue;
        var d = Math.hypot(car.x - h.x, car.z - h.z);
        var reach = h.radius + (h.type === 'sevo' || h.type === 'propofol' ? 0 : car.radius * 0.25);
        if (d > reach) continue;
        if (h.type === 'sevo') car.sevo = 0.15;
        else if (h.type === 'propofol') {
          if (car.sleepy < 0.3) car.sleepy = 2.4;
        } else if (!h.hit[car.id]) {
          h.hit[car.id] = true;
          this.hurt(car, h.type === 'hammer' ? 0.5 : 0.4, (Math.random() - 0.5) * 0.9);
          if (h.type === 'rang') h.life = 0;
        }
        if ((h.type === 'cast' || h.type === 'hammer') && d > 0.05) {
          var nx = (car.x - h.x) / d;
          var nz = (car.z - h.z) / d;
          var push = h.radius - d;
          if (push > 0) { car.x += nx * push; car.z += nz * push; }
        }
      }
      if (h.life <= 0) {
        this.world.releaseHazard(h.mesh);
        this.hazards.splice(i, 1);
      }
    }
  };

  Game.prototype.updateItemBoxes = function (dt) {
    var boxes = this.world.itemBoxes;
    for (var i = 0; i < boxes.length; i++) {
      var box = boxes[i];
      if (box.userData.taken) {
        box.userData.timer -= dt;
        box.visible = false;
        if (box.userData.timer <= 0) {
          box.userData.taken = false;
          box.visible = true;
        }
        continue;
      }
      for (var c = 0; c < this.cars.length; c++) {
        var car = this.cars[c];
        if (car.item || car.finished) continue;
        if (Math.hypot(car.x - box.position.x, car.z - box.position.z) < 2.55) {
          this.grantItem(car);
          box.userData.taken = true;
          box.userData.timer = 8;
          box.visible = false;
          if (car.isPlayer) {
            this.audio.pickup();
            this.toast(GR.ITEMS[car.item].name);
          }
          break;
        }
      }
    }
  };

  Game.prototype.applySaws = function () {
    for (var i = 0; i < this.cars.length; i++) {
      var car = this.cars[i];
      if (car.sawT <= 0) continue;
      for (var j = 0; j < this.cars.length; j++) {
        var other = this.cars[j];
        if (other === car || other.finished) continue;
        if (car.sawHits[other.id] > 0) continue;
        var d = Math.hypot(car.x - other.x, car.z - other.z);
        if (d < car.radius + other.radius + 1.35) {
          car.sawHits[other.id] = 0.75;
          this.hurt(other, 0.42, (Math.random() - 0.5) * 1.2);
        }
      }
    }
  };

  Game.prototype.bossGrapple = function (car) {
    if (!car.boss || car.finished || car.grappleCd > 0) return;
    if (!car.sample || car.sample.curv < 0.09 || car.speed < 28) return;
    this.zip(car, 7);
    car.grappleCd = 32;
  };

  Game.prototype.stepRace = function (dt, playerInput) {
    var i;
    for (i = 0; i < this.cars.length; i++) this.cars[i].sevo = 0;
    this.updateHazards(dt);
    for (i = 0; i < this.cars.length; i++) {
      var car = this.cars[i];
      var input;
      var skill = car.isPlayer ? (this.__testBot != null ? this.__testBot : 1) : car.skill;
      if (car.isPlayer && this.__testBot == null) input = playerInput;
      else input = this.botInput(car, car.isPlayer ? this.__testBot : car.skill);
      if (!(car.isPlayer && this.__testBot == null) && this.decideItem(car, skill)) input.item = true;
      if (car.finished && !car.isPlayer) {
        input.throttle = 0.25;
        input.brake = 0;
        input.item = false;
        input.boost = false;
      }
      this.stepCar(car, input, dt);
      if (input.item) this.useItem(car);
    }
    this.applySaws();
    this.separateCars();
    for (i = 0; i < this.cars.length; i++) {
      this.resolveWall(this.cars[i]);
      this.updateProgress(this.cars[i]);
      var stuckLimit = this.cars[i].isPlayer ? 2.35 : 0.9;
      if (this.cars[i].stuckT > stuckLimit) this.respawn(this.cars[i]);
      this.bossGrapple(this.cars[i]);
    }
    this.updateItemBoxes(dt);
    this.tauntIn -= dt;
    if (this.tauntIn <= 0) {
      this.tauntIn = 8 + Math.random() * 5;
      var speaker = this.cars[Math.floor(Math.random() * this.cars.length)];
      var lines = GR.TAUNTS[speaker.team];
      var line = Math.random() < 0.36 ? lines[0] : lines[Math.floor(Math.random() * lines.length)];
      this.say(speaker, line);
    }
    var zone = this.playerCar && this.playerCar.sample && this.playerCar.sample.zone;
    if (zone && zone !== this.lastZone) {
      this.lastZone = zone;
      var zoneEl = $('zone');
      if (zoneEl) zoneEl.textContent = GR.zoneLabel(this.track, zone);
    }
    if (this.pendingFinish) {
      this.pendingFinish = false;
      this.onPlayerFinish();
    }
  };

  Game.prototype.score = function (car) {
    if (car.finished) return 1000 - car.finishTime;
    return car.lap + car.prevT;
  };

  Game.prototype.standings = function () {
    var list = this.cars.slice().sort(function (a, b) { return this.score(b) - this.score(a); }.bind(this));
    return list.map(function (car, i) {
      return {
        place: i + 1, id: car.id, name: car.name, short: car.short, team: car.team,
        isPlayer: car.isPlayer, finished: car.finished, finishTime: car.finishTime,
        lap: car.lap, t: car.prevT
      };
    });
  };

  Game.prototype.placeOf = function (car) {
    var list = this.standings();
    for (var i = 0; i < list.length; i++) if (list[i].id === car.id && list[i].isPlayer === car.isPlayer) return list[i].place;
    return list.length;
  };

  Game.prototype.onPlayerFinish = function () {
    if (this.finishLock) return;
    this.finishLock = true;
    var place = this.placeOf(this.playerCar);
    var time = this.playerCar.finishTime;
    var improved = this.recordBest(this.track.id, this.playerCar.id, time);
    this.result = {
      place: place,
      time: time,
      improved: improved,
      lapTimes: this.playerCar.lapTimes.slice(),
      standings: this.standings()
    };
    if (place === 1) {
      var copy = WIN[this.playerCar.team] || WIN.anesthesia;
      $('cut-team').textContent = copy.team;
      $('cut-title').textContent = copy.title;
      $('cut-sub').textContent = copy.sub;
      $('cut-extra').textContent = copy.extra;
      $('screen-cutscene').style.setProperty('--team', teamHex(this.playerCar.team));
      this.cutT = 5.4;
      this.setState('cutscene');
      this.audio.win();
      if (this.world) this.world.burst(this.playerCar.x, this.playerCar.y, this.playerCar.z, this.playerCar.built.racer.colors.glow);
    } else {
      this.showFinish();
    }
  };

  Game.prototype.endCutscene = function () {
    if (this.state !== 'cutscene') return;
    this.showFinish();
  };

  Game.prototype.showFinish = function () {
    var res = this.result;
    if (!res) return;
    $('finish-place').textContent = placeWord(res.place);
    $('finish-label').textContent = quip(res.place);
    $('finish-time').textContent = fmtTime(res.time);
    var personal = this.bestTime(this.track.id, this.playerCar.id);
    var trackBest = this.bestTime(this.track.id, '*');
    $('finish-best').textContent = fmtTime(personal);
    $('finish-trackbest').textContent = fmtTime(trackBest);
    $('finish-new').hidden = !res.improved;
    $('finish-eyebrow').textContent = this.track.name + ' · ' + this.playerCar.short;
    var list = $('finish-list');
    list.innerHTML = '';
    res.standings.forEach(function (row) {
      var li = document.createElement('li');
      li.className = 'team-' + row.team + (row.isPlayer ? ' you' : '');
      var time = row.finished ? fmtTime(row.finishTime) : ('LAP ' + Math.min(3, row.lap + 1));
      [placeWord(row.place), row.short, time].forEach(function (label) {
        var span = document.createElement('span');
        span.textContent = label;
        li.appendChild(span);
      });
      list.appendChild(li);
    });
    var splits = $('finish-splits');
    splits.textContent = res.lapTimes.map(function (t, i) { return 'L' + (i + 1) + ' ' + fmtTime(t); }).join('   ');
    this.setState('finish');
  };

  Game.prototype.say = function (car, line) {
    var el = $('subtitle');
    el.hidden = false;
    el.innerHTML = '';
    var b = document.createElement('b');
    b.style.color = teamHex(car.team);
    b.textContent = car.short;
    el.appendChild(b);
    el.appendChild(document.createTextNode('  ' + line));
    this.subtitleT = 3.3;
  };

  Game.prototype.toast = function (text) {
    var el = $('toast');
    el.hidden = false;
    el.textContent = text;
    this.toastT = 2.2;
  };

  Game.prototype.tickCountdown = function (dt) {
    this.count -= dt;
    if (this.count <= 0) {
      this.setState('race');
      this.raceTime = 0;
      this.goLeft = 0.65;
      for (var i = 0; i < this.cars.length; i++) this.cars[i].lapMark = 0;
      this.audio.countdown(0);
      $('countdown').hidden = false;
      $('countdown').textContent = 'GO';
      this.snapCam = true;
      return;
    }
    var shown = Math.ceil(this.count);
    $('countdown').hidden = false;
    $('countdown').textContent = String(shown);
    if (shown !== this.lastCountShown) {
      this.lastCountShown = shown;
      this.audio.countdown(shown);
    }
  };

  Game.prototype.sim = function (dt) {
    if (this.state === 'countdown') {
      this.tickCountdown(dt);
      return;
    }
    if (this.state === 'cutscene') {
      this.cutT -= dt;
      if (this.cutT <= 0) this.endCutscene();
      return;
    }
    if (this.state !== 'race') return;
    if (this.goLeft > 0) {
      this.goLeft -= dt;
      $('countdown').hidden = false;
      $('countdown').textContent = 'GO';
      if (this.goLeft <= 0) $('countdown').hidden = true;
    }
    this.raceTime += dt;
    var input = this.resolveInput();
    this.stepRace(dt, input);
  };

  Game.prototype.syncVisuals = function (dt) {
    for (var i = 0; i < this.cars.length; i++) {
      var car = this.cars[i];
      var g = car.built.group;
      g.visible = true;
      // Fit only the render model to the bridge. The simulation keeps its sampled Y.
      var segment = car.sample.index;
      var a = this.track.samples[segment], b = this.track.samples[(segment+1)%this.track.samples.length];
      var grade = (b.y-a.y)/((b.dist || this.track.total)-a.dist);
      var relative = car.yaw-a.hd;
      g.position.set(car.x, a.y + (car.sample.dist-a.dist)*grade, car.z);
      g.rotation.set(-Math.atan(grade*Math.cos(relative)),car.yaw,-Math.atan(grade*Math.sin(relative)),'YXZ');
      var roll = GR.clamp(-car.steerVis * 0.07 * GR.clamp(car.speed / 28, 0, 1), -0.12, 0.12);
      if (car.sleepy > 0) roll += Math.sin(this.animTime * 14 + i) * 0.05;
      car.built.tilt.rotation.z += (roll - car.built.tilt.rotation.z) * 0.15;
      car.built.tilt.rotation.x += ((car.throttleVis - (car.fsp < 0 ? 0.2 : 0)) * 0.03 - car.built.tilt.rotation.x) * 0.1;
      var spin = car.speed * dt / Math.max(0.3, car.built.wheelR);
      for (var w = 0; w < car.built.wheels.length; w++) car.built.wheels[w].spin.rotation.x -= spin;
      for (var f = 0; f < car.built.fronts.length; f++) car.built.fronts[f].steer.rotation.y = -car.steerVis * 0.32;
      if (car.built.saw) car.built.saw.rotation.x += dt * (9 + car.speed * 0.4 + (car.sawT > 0 ? 18 : 0));
      car.built.shield.visible = car.shield > 0;
      if (car.shield > 0) car.built.shield.rotation.z += dt * 2.4;
      car.built.glow.opacity = 0.22 + (car.boostT > 0 ? 0.5 : 0) + (car.drifting ? 0.15 : 0);
    }
  };

  Game.prototype.updateCamera = function (dt) {
    var cam = this.camera;
    var portrait=cam.aspect<=1;
    var title=this.state==='title', garage=this.state==='char';
    if (title||garage) {
      var b=this.builds[title?'feldman':this.selectedRacerId], hero=b.group.position;
      var truck=b.racer.style==='truck';
      var targetX=portrait?.50:.72;
      var targetY=portrait?(title?.575:.34):(title?.605:.54);
      var depth=title?6.6:(truck?6.85:6.05);
      var rise=title?1.64:(truck?2.61:2.14);
      var fov=portrait?2*Math.atan(.478/cam.aspect)*180/Math.PI:(title?52:45);
      if(!portrait) fov=Math.max(fov,2*Math.atan(.66/cam.aspect)*180/Math.PI);
      cam.fov=fov;
      var w=root.innerWidth,h=root.innerHeight;
      cam.setViewOffset(w,h,(.5-targetX)*w,(.5-targetY)*h,w,h);
      cam.position.set(hero.x-depth,rise+Math.sin(this.animTime*.49)*.085,hero.z+.16);
      cam.lookAt(hero.x,truck?1.31:1.06,hero.z);
      this.camPos.copy(cam.position);
      return;
    }
    if(cam.view&&cam.view.enabled) { cam.fov=68; cam.clearViewOffset(); }
    if (this.state === 'track') {
      this.previewU+=dt*.021;
      var dist=(this.previewU%1)*this.track.total;
      var p=GR.pointAt(this.track,dist), ahead=GR.pointAt(this.track,dist+28);
      cam.position.set(p.x,p.y+4.9,p.z);
      cam.lookAt(ahead.x,ahead.y+1.7,ahead.z);
      this.camPos.copy(cam.position);
      return;
    }
    var car = this.playerCar;
    if (!car) return;
    var fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    var orbit = this.state === 'cutscene' || this.state === 'finish';
    var desired = this.cameraGoal, look = this.aimGoal;
    var anchor = car.built.group.position;
    if (orbit) {
      var ang = this.animTime * 0.35;
      desired.set(car.x + Math.cos(ang) * 9, car.y + 3.4, car.z + Math.sin(ang) * 9);
      look.set(car.x, car.y + 1.1, car.z);
    } else {
      // Smooth the orbit independently of forward travel. Otherwise at 40m/s
      // ordinary position damping adds almost ten metres of unwanted camera lag.
      var pace = GR.clamp(car.speed / 42, 0, 1);
      var chase = (portrait ? 8.7 : 7.25) + pace * .58;
      var slope = -Math.tan(car.built.group.rotation.x);
      desired.set(car.x - fx * chase, anchor.y + (portrait ? 2.97 : 2.89) + .49*pace - slope*chase, car.z - fz * chase);
      look.set(car.x + fx * 8.2, anchor.y + (portrait ? .43 : .91) + 8.2*slope, car.z + fz * 8.2);
      var proj = GR.project(this.track, desired.x, desired.z, car.hint);
      var limit = proj.width / 2 + 0.4;
      if (Math.abs(proj.lateral) > limit) {
        var sign = Math.sign(proj.lateral) || 1;
        var over = Math.abs(proj.lateral) - limit;
        desired.x -= proj.rx * sign * over;
        desired.z -= proj.rz * sign * over;
      }
    }
    if (this.snapCam || anchor.distanceToSquared(this.cameraAnchor) > 36) {
      this.camPos.copy(desired);
      this.look.copy(look);
      this.snapCam = false;
    } else {
      if (!orbit) {
        this.camPos.sub(this.cameraAnchor).add(anchor);
        this.look.sub(this.cameraAnchor).add(anchor);
      }
      var k = 1 - Math.exp(-(orbit ? 4.2 : 6.65) * dt);
      this.camPos.lerp(desired, k);
      this.look.lerp(look, k);
    }
    this.cameraAnchor.copy(anchor);
    var sx = 0, sy = 0;
    if (this.shake > 0) {
      sx = (Math.random() - 0.5) * this.shake;
      sy = (Math.random() - 0.5) * this.shake * 0.65;
      this.shake *= Math.exp(-3.2 * dt);
      if (this.shake < 0.01) this.shake = 0;
    }
    // The smoothed camera can cut inside a wall or into an uphill deck.
    var projected=GR.project(this.track,this.camPos.x,this.camPos.z,car.hint);
    var overhang=Math.max(0,Math.abs(projected.lateral)-projected.width*.5+.32);
    var shift=overhang*Math.sign(projected.lateral);
    cam.position.set(this.camPos.x + sx - projected.rx*shift,
      Math.max(projected.y+1.92,this.camPos.y+sy), this.camPos.z-projected.rz*shift);
    cam.lookAt(this.look);
    var fov = (car.boostT > 0 && !orbit) ? 76 : 68;
    if (Math.abs(cam.fov - fov) > 0.05) {
      cam.fov += (fov - cam.fov) * 0.08;
      cam.updateProjectionMatrix();
    }
  };

  Game.prototype.drawMap = function () {
    var canvas = $('map');
    if (!canvas || !this.track || !this.playerCar) return;
    var ctx = canvas.getContext('2d');
    var w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    // Cache the static street outline. Only the six markers move each frame.
    if (!this.mapLayer || this.mapTrack !== this.track) {
      this.mapTrack=this.track;
      var base=this.mapLayer=document.createElement('canvas');
      base.width=w;base.height=h;
      var pen=base.getContext('2d');
      this.mapPoint=circuitPath(pen,this.track,w,h,15);
      pen.strokeStyle='rgba(6,13,24,.9)';pen.lineWidth=9;pen.stroke();
      pen.strokeStyle='rgba(202,233,247,.85)';pen.lineWidth=4;pen.stroke();
      var s0=this.mapPoint(this.track.samples[0]);
      pen.fillStyle='#fff';pen.fillRect(s0[0]-2,s0[1]-6,4,12);
    }
    ctx.drawImage(this.mapLayer,0,0);
    var px=this.mapPoint;
    for(var i=0;i<this.cars.length;i++){
      var rival=this.cars[i];
      if(rival.isPlayer)continue;
      var at=px(rival);
      ctx.fillStyle=teamHex(rival.team);ctx.lineWidth=1.7;ctx.strokeStyle='#101627';
      ctx.beginPath();ctx.arc(at[0],at[1],rival.boss?5.8:4.55,0,Math.PI*2);
      ctx.fill();ctx.stroke();
    }
    var pt=px(this.playerCar);
    ctx.save();ctx.translate(pt[0],pt[1]);ctx.rotate(this.playerCar.yaw);
    ctx.fillStyle='#fff';ctx.strokeStyle='#0b101b';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(6.8,7);ctx.lineTo(0,4);ctx.lineTo(-6.8,7);
    ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
  };

  function setHUDText(id, text) {
    var node=$(id);
    if (node.textContent !== text) node.textContent=text;
  }

  Game.prototype.updateHUD = function (dt) {
    if (this.flashA > 0) {
      this.flashA = Math.max(0, this.flashA - dt * 1.8);
      $('flash').style.opacity = String(this.flashA);
    }
    if (this.toastT > 0) {
      this.toastT -= dt;
      if (this.toastT <= 0) $('toast').hidden = true;
    }
    if (this.subtitleT > 0) {
      this.subtitleT -= dt;
      if (this.subtitleT <= 0) $('subtitle').hidden = true;
    }
    var car = this.playerCar;
    var show = this.state === 'race' || this.state === 'countdown' || this.state === 'pause';
    if (!show || !car) return;
    var stand = this.standings();
    var place = 1;
    for (var i = 0; i < stand.length; i++) if (stand[i].isPlayer) place = stand[i].place;
    setHUDText('pos','P' + place + ' / ' + stand.length);
    var lapShow = car.finished ? 3 : Math.min(3, car.lap + 1);
    setHUDText('lap','LAP ' + lapShow + ' / 3');
    setHUDText('time',fmtTime(this.state === 'countdown' ? 0 : this.raceTime));
    setHUDText('speed',String(Math.round(car.speed * 4.5)));
    var boostWidth = Math.round(car.boostMeter*100) + '%';
    var fill = $('boost-fill');
    if (fill.style.width !== boostWidth) fill.style.width=boostWidth;
    $('speedbox').classList.toggle('armed',car.boostMeter>=.4 && car.boostCd<=0);
    $('speedbox').classList.toggle('boosting',car.boostT>0);
    var item = $('item');
    var nextClass = car.item ? 'team-' + car.team : 'empty';
    if(item.className !== nextClass) item.className=nextClass;
    setHUDText('item-name',car.item ? GR.ITEMS[car.item].name : 'EMPTY');
    if(this.itemArt !== car.item) {
      this.itemArt=car.item;
      $('item-symbol').setAttribute('href',car.item ? '#art-'+car.item : '#aid');
    }
    var fwd = 1;
    if (car.sample) fwd = car.sample.tx * Math.sin(car.yaw) + car.sample.tz * Math.cos(car.yaw);
    $('wrongway').hidden = !(this.state === 'race' && fwd < -0.25 && car.speed > 8);
    this.drawMap();
    if (this.fpsWindow.length) {
      var sum = 0;
      for (var f = 0; f < this.fpsWindow.length; f++) sum += this.fpsWindow[f];
      var fps = this.fpsWindow.length / sum;
      setHUDText('fps', Math.round(fps) + ' FPS · ' + ['LOW', 'MED', 'HIGH'][this.qLevel]);
    }
  };

  Game.prototype.notePerf = function (raw) {
    if (!(raw > 0)) return;
    this.fpsWindow.push(raw);
    if (this.fpsWindow.length > 40) this.fpsWindow.shift();
    if (this.state !== 'race') return;
    if (this.raceTime < 6 || this.raceTime > 16) return;
    if (raw > 0.25) return;
    var ms = raw * 1000;
    this.perf.sum += ms;
    this.perf.n += 1;
    if (ms > 33) this.perf.slow += 1;
  };

  Game.prototype.frame = function (now) {
    if (!this.lastNow) this.lastNow = now;
    var raw = (now - this.lastNow) / 1000;
    this.lastNow = now;
    if (!(raw >= 0)) raw = 0;
    var dt = Math.min(0.05, raw > 0.25 ? 0.05 : raw);
    this.animTime += dt;
    if (this.edge.pause) {
      this.edge.pause = false;
      this.togglePause();
    }
    if (!this.holdLoop && this.state !== 'pause') this.sim(dt);
    if (this.state === 'char' || this.state === 'title') this.animatePodium(dt);
    if (this.cars.length && (this.state === 'race' || this.state === 'countdown' || this.state === 'cutscene' || this.state === 'finish')) {
      this.syncVisuals(dt);
    }
    this.updateCamera(dt);
    if (this.world) {
      var car = this.playerCar;
      var menu = this.state === 'title' || this.state === 'char' || this.state === 'track' || this.state === 'boot';
      this.world.update(dt, {
        state: this.state, menu: menu, cars: this.cars, height: this.renderer.domElement.height,
        camX: this.camera.position.x,
        camZ: this.camera.position.z,
        px: (!car || menu) ? this.camera.position.x : car.x,
        py: (!car || menu) ? 0 : car.y,
        pz: (!car || menu) ? this.camera.position.z : car.z,
        yaw: (!car || menu) ? 0 : car.yaw,
        headlight: !menu
      });
    }
    this.lighting.draw(this.world, this.camera);
    this.audio.update(dt, {
      mode: this.state,
      speed: this.playerCar && this.state === 'race' ? this.playerCar.speed : 0,
      throttle: this.playerCar ? this.playerCar.throttleVis : 0,
      boost: !!(this.playerCar && this.playerCar.boostT > 0 && this.state === 'race')
    });
    this.updateHUD(dt);
    this.notePerf(raw);
    this.noteQuality(raw);
    requestAnimationFrame(this._loop);
  };

  Game.prototype.debugState = function () {
    var perfAvg = this.perf.n ? this.perf.sum / this.perf.n : 0;
    return {
      state: this.state,
      raceTime: this.raceTime,
      quality: this.qLevel,
      autoQuality: this.autoQuality,
      gpu: this.gpu,
      software: this.software,
      mobile: this.mobile,
      perf: {
        avgMs: perfAvg,
        fps: perfAvg ? 1000 / perfAvg : 0,
        slow: this.perf.slow,
        n: this.perf.n
      },
      nan: this.nanCount,
      errors: this.errors.slice(),
      result: this.result,
      cars: this.cars.map(function (c) {
        return {
          id: c.id, team: c.team, isPlayer: c.isPlayer, boss: !!c.boss,
          lap: c.lap, t: c.prevT, x: c.x, z: c.z, speed: c.speed,
          finished: c.finished, finishTime: c.finishTime,
          lateral: c.lateral, half: c.half, stuck: c.stuckT, item: c.item,
          off: c.half != null && Math.abs(c.lateral) > c.half + 0.2
        };
      }),
      standings: this.cars.length ? this.standings() : []
    };
  };

  Game.prototype.debugQuickRace = function (racerId, trackId, skill, seed) {
    this.holdLoop = true;
    this.__testBot = skill;
    this.forcedSeed = seed || 1;
    this.selectedRacerId = racerId;
    this.selectedTrackId = trackId;
    this.startRace();
    var guard = 0;
    while (this.state === 'countdown' && guard < 800) { this.sim(1 / 60); guard++; }
    guard = 0;
    while (this.state === 'race' && guard < 25000) { this.sim(1 / 60); guard++; }
    var g2 = 0;
    while (this.state === 'cutscene' && g2 < 800) { this.sim(1 / 60); g2++; }
    var snap = this.debugState();
    snap.steps = guard;
    this.holdLoop = false;
    this.__testBot = null;
    this.forcedSeed = 0;
    return snap;
  };

  var game = new Game();
  root.GAME = game;
  root.addEventListener('error', function (e) {
    game.errors.push(String((e && e.message) || e));
  });
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { game.boot(); });
  } else {
    game.boot();
  }
})(window);
