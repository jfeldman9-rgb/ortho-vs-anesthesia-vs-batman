/* Scene assembly, lighting, collectibles, item effects, and resource ownership. */
(function (root) {
  'use strict';

  var GR = root.GR = root.GR || {};
  var THREE = root.THREE;

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }


  function plusTexture() {
    var c = document.createElement('canvas');
    c.width = c.height = 128;
    var g = c.getContext('2d');
    var bg=g.createLinearGradient(0,0,128,128);
    bg.addColorStop(0,'#16699a'); bg.addColorStop(.53,'#112850'); bg.addColorStop(1,'#186c80');
    g.fillStyle=bg; g.fillRect(0,0,128,128);
    g.strokeStyle='#6effe7'; g.lineWidth=6; g.strokeRect(4,4,120,120);
    g.strokeStyle='#afffff'; g.lineWidth=1; g.strokeRect(13,13,102,102);
    g.shadowColor='#58ffda';g.shadowBlur=14;g.fillStyle='#e7fff7';
    g.fillRect(52,26,24,76); g.fillRect(26,52,76,24);
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  GR.createWorld = function (renderer, track) {
    var rng=mulberry32(track.seed), T=THREE;
    var industrial=track.id==='halogen';
    var scene=new T.Scene();
    scene.background=new T.Color(0x101831);
    scene.fog=new T.FogExp2(industrial?0x245258:0x33486b,industrial?.008:.0075);
    var moon=new T.DirectionalLight(0xd6e7ff,1.6);
    moon.position.set(40,90,24);
    var rim=new T.DirectionalLight(industrial?0xff9653:0xc080ff,1.24);
    rim.position.set(-40,19,-60);
    scene.add(moon,rim,new T.HemisphereLight(0xaacbff,0x724969,1.55));
    var ground=new T.Mesh(new T.PlaneGeometry(1600,1600),new T.MeshBasicMaterial({color:0x0c1625}));
    ground.rotation.x=-Math.PI/2;ground.position.y=-1.15;
    scene.add(ground);
    var road=GR.buildRoad(scene,track);
    var city=GR.buildCity(scene,track);
    var roadside=GR.buildTrackside(scene,track);
    var weather=GR.buildWeather(scene,track,rng);
    var wake=GR.buildWake(scene,rng);

    var plus=plusTexture();
    var boxMat=new T.MeshBasicMaterial({map:plus,color:new T.Color(1.35,1.65,1.55)});
    var boxGeometry=new T.BoxGeometry(1.15,1.15,1.15,6,6,6);
    var coords=boxGeometry.getAttribute('position'),v=new T.Vector3(),core=new T.Vector3();
    for(var bi=0;bi<coords.count;bi++){
      v.fromBufferAttribute(coords,bi);core.copy(v).clampScalar(-.46,.46);
      v.sub(core).setLength(.115).add(core);coords.setXYZ(bi,v.x,v.y,v.z);
    }
    var ringGeometry=new T.TorusGeometry(.98,.024,5,36);
    var ringMaterial=new T.MeshBasicMaterial({color:new T.Color(.15,2.3,1.6)});
    var itemBoxes = [];
    [0.17, 0.4, 0.63, 0.86].forEach(function (frac) {
      var p = GR.pointAt(track, frac * track.total);
      var mesh = new THREE.Mesh(boxGeometry, boxMat);
      mesh.position.set(p.x, p.y + 1.45, p.z);
      mesh.userData.baseY = p.y + 1.45;
      mesh.userData.frac = frac;
      mesh.userData.taken = false;
      mesh.userData.timer = 0;
      var ring=new T.Mesh(ringGeometry,ringMaterial);
      ring.rotation.x=1.28;
      mesh.add(ring);
      scene.add(mesh);
      itemBoxes.push(mesh);
    });

    var hazardsRoot = new THREE.Group();
    scene.add(hazardsRoot);
    function poolMesh(build, count) {
      var list = [];
      for (var k = 0; k < count; k++) {
        var m = build();
        m.visible = false;
        hazardsRoot.add(m);
        list.push(m);
      }
      return list;
    }
    // Layered vapor inside the existing collision radius. Only two materials
    // are shared by the six cloud slots; wisps scroll in world time.
    var vaporClock={value:0};
    function vapor(radius, tint){
      var g=new T.SphereGeometry(radius,22,14);
      var m=new T.ShaderMaterial({
        uniforms:{field:{value:GR.surfaceNoise()},clock:vaporClock, hue:{value:new T.Color(tint)}},
        transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
        vertexShader:`
          varying vec3 local;
          varying float rim;
          void main(){
            local=position;
            vec4 pos=modelViewMatrix*vec4(position,1.);
            rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(-pos.xyz)));
            gl_Position=projectionMatrix*pos;
          }`,
        fragmentShader:`
          varying vec3 local;
          varying float rim;
          uniform float clock;
          uniform sampler2D field;
          uniform vec3 hue;
          void main(){
            vec2 p=vec2(local.x+.48*local.z,local.y)*.114;
            vec4 n=texture2D(field,p-vec2(.043,.074)*clock);
            float a=texture2D(field,p*1.57+vec2(.035,-.048)*clock+n.r*.3).r;
            float wisp=smoothstep(.28,.76,.45*n.r+.55*a);
            float alpha=(.055+wisp*.21+rim*rim*.14)*(1.-smoothstep(1.1,6.1,local.y));
            gl_FragColor=vec4(hue*(.76+.75*wisp+rim*rim),alpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      });
      return function(){ return new T.Mesh(g,m); };
    }
    function castSurface(){
      var c=document.createElement('canvas');c.width=512;c.height=128;
      var g=c.getContext('2d');
      g.fillStyle='#ccd8dd';g.fillRect(0,0,512,128);
      for(var i=-1;i<12;i++) {
        g.save();g.translate(i*51,0);g.rotate(.1+(i%3)*.08);
        g.fillStyle='#849caa';g.fillRect(0,-20,57,180);
        g.fillStyle='#f1f5ee';g.fillRect(2,-20,52,180);
        g.fillStyle='#cfdfdc';
        for(var k=0;k<32;k++)g.fillRect(2,k*5,52,1);
        g.restore();
      }
      g.fillStyle='#302638';g.fillRect(0,3,512,14);g.fillRect(0,111,512,14);
      g.fillStyle='#ff753c';
      for(var j=0;j<24;j++){
        g.save();g.translate(j*24,0);g.transform(1,0,-.5,1,0,0);
        g.fillRect(0,3,12,14);g.fillRect(6,111,12,14);g.restore();
      }
      g.font='900 58px sans-serif';g.textBaseline='middle';g.textAlign='center';
      g.fillStyle='#252434';g.fillText('CAST WALL',256,69);
      g.fillStyle='#ff5d31';
      [54,458].forEach(function(x){g.fillRect(x-7,38,14,52);g.fillRect(x-26,57,52,14);});
      var tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
      return new T.MeshBasicMaterial({map:tex});
    }
    var castMat=castSurface();
    var pools = {
      sevo: poolMesh(vapor(6.5,0x39ff9a),3),
      propofol: poolMesh(vapor(6.2,0xb388ff),3),
      hammer: poolMesh(function () {
        var g = new THREE.Group();
        var handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 1.4), new THREE.MeshLambertMaterial({ color: 0x8a5a32 }));
        var head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.4, 0.4), new THREE.MeshStandardMaterial({ color: 0xd5dbe2, metalness: 0.35, roughness: 0.3 }));
        head.position.z = 0.7;
        var band=new T.Mesh(new T.BoxGeometry(.24,.44,.44),new T.MeshBasicMaterial({color:0xff9f31}));
        head.add(band);
        g.add(handle); g.add(head);
        return g;
      }, 3),
      cast: poolMesh(function () {
        return new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.5, 0.55), castMat);
      }, 3),
      spikes: poolMesh(function () {
        var g = new THREE.Group();
        var matS = new T.MeshStandardMaterial({ color: 0xb6cddf, metalness:.42, roughness:.3, emissive:0x3c211d });
        var base = new T.Mesh(new T.BoxGeometry(2.9,.14,.58),new T.MeshBasicMaterial({color:0xff7336}));
        base.position.y=-.09;
        g.add(base);
        for (var s = -2; s <= 2; s++) {
          var spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.7, 6), matS);
          spike.position.set(s * 0.55, 0.35, 0);
          g.add(spike);
        }
        return g;
      }, 3),
      rang: poolMesh(function () {
        var g = new THREE.Group();
        var matR = new THREE.MeshStandardMaterial({ color: 0xf0c14a, emissive: 0xf0c14a, emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.3 });
        var a = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.16), matR);
        var b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.16), matR);
        a.rotation.y = 0.7; b.rotation.y = -0.7;
        a.position.x = -0.25; b.position.x = 0.25;
        g.add(a); g.add(b);
        return g;
      }, 4),
      beam: poolMesh(function () {
        return new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1), new THREE.MeshBasicMaterial({
          color: new T.Color(2.5,1.05,.085), transparent: true, opacity: 0.9
        }));
      }, 2)
    };

    var confetti = new THREE.BufferGeometry();
    var cPos = new Float32Array(80 * 3);
    confetti.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
    var confettiMesh = new THREE.Points(confetti, new THREE.PointsMaterial({ color: 0x3ee0c5, size: 0.28, transparent: true, opacity: 0.9 }));
    confettiMesh.visible = false;
    confettiMesh.frustumCulled = false;
    scene.add(confettiMesh);
    var confettiState = [];

    var clock = 0;
    var q={level:1};

    function acquire(type) {
      var list = pools[type];
      if (!list) return null;
      for (var i = 0; i < list.length; i++) if (!list[i].visible) return list[i];
      return list[0];
    }

    var api = {
      scene: scene, ground: ground, road: road, floor: 0,
      trackId: track.id,
      track: track,
      itemBoxes: itemBoxes,
      moon: moon,
      setQuality: function (opts) {
        q=opts;
        city.setQuality(opts);
        road.setQuality(opts);
        roadside.setQuality(opts);
        weather.setQuality(opts);
      },
      attachHazard: function (type) {
        var mesh = acquire(type);
        if (!mesh) return null;
        mesh.visible = true;
        return mesh;
      },
      releaseHazard: function (mesh) {
        if (mesh) mesh.visible = false;
      },
      showBeam: function (x1, y1, z1, x2, y2, z2) {
        var mesh = acquire('beam');
        if (!mesh) return;
        var dx = x2 - x1, dy = y2 - y1, dz = z2 - z1;
        var len = Math.hypot(dx, dy, dz) || 0.001;
        mesh.visible = true;
        mesh.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
        mesh.scale.set(1, 1, len);
        mesh.lookAt(x2, y2, z2);
        mesh.userData.life = 0.35;
      },
      burst: function (x, y, z, color) {
        confettiMesh.visible = true;
        confettiMesh.material.color.setHex(color || 0x3ee0c5);
        confettiState.length = 0;
        for (var i = 0; i < 80; i++) {
          confettiState.push({
            x: x, y: y + 1.5, z: z,
            vx: (rng() - 0.5) * 14,
            vy: 4 + rng() * 8,
            vz: (rng() - 0.5) * 14,
            life: 1.6 + rng()
          });
        }
      },
      update: function (dt, ctx) {
        clock += dt;
        vaporClock.value=clock;
        api.floor=ctx.py;
        weather.update(ctx,clock);
        road.update(ctx,clock);
        wake(ctx,dt,q);
        hazardsRoot.visible=!ctx.menu;
        confettiMesh.visible=confettiMesh.visible&&!ctx.menu;
        for (var ib = 0; ib < itemBoxes.length; ib++) {
          var box = itemBoxes[ib];
          if (!box.visible) continue;
          box.rotation.y += dt * 1.5;
          box.position.y = box.userData.baseY + Math.sin(clock * 2.2 + ib) * 0.18;
        }

        var beamList = pools.beam;
        for (var bm = 0; bm < beamList.length; bm++) {
          if (!beamList[bm].visible) continue;
          beamList[bm].userData.life -= dt;
          if (beamList[bm].userData.life <= 0) beamList[bm].visible = false;
        }

        if (confettiMesh.visible) {
          var alive = false;
          var arr = confetti.attributes.position.array;
          for (var ci = 0; ci < confettiState.length; ci++) {
            var c = confettiState[ci];
            c.life -= dt;
            c.vy -= 9 * dt;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            c.z += c.vz * dt;
            if (c.life > 0) alive = true;
            arr[ci * 3] = c.x;
            arr[ci * 3 + 1] = c.y;
            arr[ci * 3 + 2] = c.z;
          }
          confetti.attributes.position.needsUpdate = true;
          if (!alive) confettiMesh.visible = false;
        }
      },
      dispose: function () {
        weather.dispose();
        city.dispose();
        roadside.dispose();
        var geos = new Set();
        var mats = new Set();
        scene.traverse(function (obj) {
          if (obj.isInstancedMesh) obj.dispose();
          if (obj.geometry && !(obj.geometry.userData && obj.geometry.userData.persist)) {
            if (!geos.has(obj.geometry)) {
              geos.add(obj.geometry);
              obj.geometry.dispose();
            }
          }
          if (!obj.material) return;
          var list = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (var mi = 0; mi < list.length; mi++) {
            var m = list[mi];
            if (!m || mats.has(m) || (m.userData && m.userData.persist)) continue;
            mats.add(m);
            ['map', 'emissiveMap', 'normalMap', 'alphaMap'].forEach(function (k) {
              if (m[k] && m[k].isTexture) m[k].dispose();
            });
            m.dispose();
          }
        });
      }
    };

    return api;
  };
})(typeof window !== 'undefined' ? window : globalThis);
