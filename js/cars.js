/* Racers, item copy, taunts, and procedural vehicle meshes.
   Batman’s car is an original armored wedge: no studio logo, no emblem. */
(function (root) {
  'use strict';

  var GR = root.GR = root.GR || {};
  var THREE = root.THREE;

  GR.RACERS = [
    {
      id: 'feldman', name: 'Dr. Feldman, DO', short: 'FELDMAN', team: 'anesthesia',
      role: 'Anesthesiologist', style: 'machine', playable: true,
      blurb: 'Souped-up anesthesia machine. Calm hands, brutal on the brakes, never drops a sat.',
      stats: { spd: 7, hnd: 9, bst: 8, wgt: 4 },
      colors: { body: 0xf3f7f6, accent: 0x14c4b4, dark: 0x102c29, glow: 0x3ee0c5, trim: 0xcfd8d6 }
    },
    {
      id: 'vesper', name: 'CRNA Vesper', short: 'VESPER', team: 'anesthesia',
      role: 'Night-shift CRNA', style: 'sedan', playable: true,
      blurb: 'Silent rocket sedan. The charting is done. Your lead is not.',
      stats: { spd: 8, hnd: 7, bst: 7, wgt: 5 },
      colors: { body: 0xd5e6f6, accent: 0x3aa0ff, dark: 0x102033, glow: 0x7ec8ff, trim: 0x8fb4d6 }
    },
    {
      id: 'marrow', name: 'Dr. Marrow', short: 'MARROW', team: 'ortho',
      role: 'Orthopedic surgeon', style: 'truck', playable: true,
      blurb: 'Monster truck, giant bone-saw bumper, gym-bro energy with a license.',
      stats: { spd: 8, hnd: 6, bst: 9, wgt: 9 },
      colors: { body: 0xff8a3d, accent: 0x221814, dark: 0x1a0d08, glow: 0xff5a1f, trim: 0x2a2a2a }
    },
    {
      id: 'hammer', name: 'PA “The Hammer”', short: 'HAMMER', team: 'ortho',
      role: 'Ortho PA', style: 'pickup', playable: true,
      blurb: 'Pickup, roof hammer, cast-iron confidence. Reduces fractures and gaps.',
      stats: { spd: 8, hnd: 6, bst: 7, wgt: 7 },
      colors: { body: 0xe23b3b, accent: 0xf2c14e, dark: 0x2a1010, glow: 0xffb020, trim: 0x241414 }
    },
    {
      id: 'patel', name: 'Dr. Patel', short: 'PATEL', team: 'anesthesia',
      role: 'Attending', style: 'sedan', playable: false,
      blurb: 'Backup attending. Smooth lines, no wasted motion.',
      stats: { spd: 7, hnd: 7, bst: 6, wgt: 5 },
      colors: { body: 0xe7fff8, accent: 0x1abc9c, dark: 0x12332e, glow: 0x2ee6c7, trim: 0xb7ddd4 }
    },
    {
      id: 'batman', name: 'Batman', short: 'BATMAN', team: 'batman',
      role: 'Not on the call schedule', style: 'armor', playable: false, boss: true,
      blurb: 'Armored black car. Grapples corners. Hardest rival on the grid. Works alone.',
      stats: { spd: 8, hnd: 6, bst: 8, wgt: 6 },
      colors: { body: 0x141414, accent: 0xf0c14a, dark: 0x050505, glow: 0xf0c14a, trim: 0x2a2a2a }
    }
  ];

  GR.TAUNTS = {
    anesthesia: [
      'Ortho, that\'s not how anatomy works.',
      'Vitals are stable. Your driving is not.',
      'We keep everyone alive. Including you, somehow.',
      'Have you tried reading the chart?',
      'The airway is secured. Your ego isn\'t.',
      'Sat\'s 100. Your lap times aren\'t.',
      'Relax. This is conscious sedation.'
    ],
    ortho: [
      'Anesthesia, wake up!',
      'BONE. SAW. SUPREMACY.',
      'We fix what you sleep through!',
      'Hammers don\'t need consults.',
      'That\'s not a lap time, that\'s a sedation.',
      'Hold still. This might reduce your lead.',
      'Call a consult. I\'ll be at the finish.'
    ],
    batman: [
      'I work alone.',
      'Gotham doesn\'t need a consult.',
      'I\'m not on your call schedule.',
      'The night is mine.',
      'Grapple. Shortcut. Silence.',
      'You brought a bone saw to a night race.'
    ]
  };

  GR.ITEMS = {
    propofol: { name: 'Propofol Fog', team: 'anesthesia', blurb: 'Night night, whoever is behind you.' },
    succ: { name: 'Succ Boost', team: 'anesthesia', blurb: 'Don\'t fight it.' },
    sevo: { name: 'Sevo Cloud', team: 'anesthesia', blurb: 'Everybody take a deep breath.' },
    airway: { name: 'Airway Secured', team: 'anesthesia', blurb: 'One free block. Try to look calm.' },
    saw: { name: 'Bone Saw Spin', team: 'ortho', blurb: 'Consult this.' },
    hammer: { name: 'Hammer Drop', team: 'ortho', blurb: 'Reduction, delivered late.' },
    cast: { name: 'Cast Wall', team: 'ortho', blurb: 'Immobilized. Six to eight weeks.' },
    spikes: { name: 'Rod and Screws', team: 'ortho', blurb: 'Internal fixation, external problem.' },
    rang: { name: 'Boomerang', team: 'batman', blurb: 'A pointed argument.' },
    grapple: { name: 'Grapple Line', team: 'batman', blurb: 'I work alone.' }
  };

  GR.deriveStats = function (stats) {
    return {
      maxSpeed: 31.5 + stats.spd * 1.42,
      accel: 22 + stats.spd * 0.85 + (10 - stats.wgt) * 0.5,
      brake: 34 + stats.hnd * 1.5,
      turn: 2.05 + stats.hnd * 0.07,
      grip: 2.5 + stats.hnd * 0.34 - stats.wgt * 0.045,
      driftGrip: 1.02 + stats.hnd * 0.075,
      boost: 1.1 + stats.bst * 0.018,
      mass: 0.75 + stats.wgt * 0.16,
      radius: 1.42 + stats.wgt * 0.06
    };
  };

  // All of the fixed panels, instruments, lights, driver and trim on each
  // chassis share one vertex-painted mesh. Only the moving parts split off.
  var lacquer;
  function carPaint() {
    if (lacquer) return lacquer;
    lacquer = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, fog: true,
      uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      vertexShader: [
        '#include <fog_pars_vertex>',
        'attribute vec4 paint;',
        'varying vec4 coat;',
        'varying vec3 N, eye;',
        'void main(){',
        '  vec4 world = modelMatrix * vec4(position,1.0);',
        '  vec4 mvPosition = viewMatrix * world;',
        '  gl_Position = projectionMatrix * mvPosition;',
        '  N = mat3(modelMatrix) * normal;',
        '  eye = cameraPosition - world.xyz;',
        '  coat = paint;',
        // Reflected streetlights slide over curved bodywork as it passes.
        '  float cyan = abs(fract((world.x+world.z)*.055)*2.-1.);',
        '  float pink = abs(fract((world.x-world.z)*.048)*2.-1.);',
        '  vec3 wash = vec3(.24,.04,.22)*pink*pink + vec3(.04,.25,.28)*cyan*cyan;',
        '  if (paint.w <= 1.) coat.rgb *= vec3(.84,.87,.96) + wash;',
        '  #include <fog_vertex>',
        '}'
      ].join('\n'),
      fragmentShader: [
        '#include <fog_pars_fragment>',
        'varying vec4 coat;',
        'varying vec3 N, eye;',
        'void main(){',
        '  vec3 n = normalize(N), v = normalize(eye);',
        '  if (dot(n,v)<0.) n=-n;',
        '  vec3 r = reflect(-v,n);',
        '  float edge = 1.-max(dot(n,v),0.);',
        '  float spec = min(1.,coat.w);',
        // Broad lavender sky, two strips of reflected city light and a
        // colored clearcoat edge, without per-car environment maps.
        '  float sun = max(0.,dot(n,normalize(vec3(.6,.78,.4))));',
        '  vec3 sky = vec3(.51,.66,.94) * (.54+.38*n.y);',
        '  vec3 c = coat.rgb * (sky + vec3(.59,.46,.32)*sun + .145);',
        '  vec3 rim = mix(vec3(.45,.34,.97),vec3(.19,.72,.94),.5+.5*r.x);',
        '  float strip = 1.-smoothstep(.012,.086,abs(r.y-.19));',
        '  float cloud = smoothstep(.52,.63,r.y);',
        '  c += spec * (rim * (.049 + .45*strip + .21*cloud) + .036*n.y);',
        '  c += rim * edge*edge * (.06+spec*.76);',
        '  c += vec3(.74,.09,.29) * smoothstep(.7,.82,-r.x) * spec * .22;',
        '  c += vec3(1.,.91,.72) * spec * 1.8 * smoothstep(.965,.998,dot(r,normalize(vec3(.36,.84,.38))));',
        '  if (coat.w>1.) c=coat.rgb*coat.w;',
        '  gl_FragColor = vec4(max(c,vec3(0.)),1.);',
        '  #include <tonemapping_fragment>',
        '  #include <colorspace_fragment>',
        '  #include <fog_fragment>',
        '}'
      ].join('\n')
    });
    lacquer.userData.persist = true;
    return lacquer;
  }

  var PI = Math.PI, TAU = 2 * PI;
  var sides = [-1, 1], colorCache = Object.create(null);
  var coal = 0x121724, rubber = 0x101321, graphite = 0x28324a, steel = 0xa1b3c3;
  var ice = 0xe5f9ff, gold = 0xffad29, tail = 0xff122d;
  function unit(x, y, z) {
    var length = Math.sqrt(x*x + y*y + z*z) || 1;
    return [x/length, y/length, z/length];
  }
  function cross(a, b) {
    return unit(a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]);
  }
  function minus(a, b) {
    return [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
  }

  function Batch() {
    this.pos = []; this.norm = []; this.paint = []; this.index = [];
  }
  Batch.prototype.v = function (p, n, color, gloss) {
    var i = this.pos.length / 3;
    var c = colorCache[color] || (colorCache[color] = new THREE.Color(color));
    this.pos.push(p[0], p[1], p[2]);
    this.norm.push(n[0], n[1], n[2]);
    this.paint.push(c.r, c.g, c.b, gloss || 0);
    return i;
  };
  Batch.prototype.face = function (c, g, a, b, d, e) {
    var n = cross(minus(b,a), minus(d,a));
    var i = this.v(a, n, c, g);
    this.v(b, n, c, g); this.v(d, n, c, g);
    this.index.push(i, i+1, i+2);
    if (e) { this.v(e, n, c, g); this.index.push(i, i+2, i+3); }
  };
  Batch.prototype.join = function (a, b) {
    for (var j = 0; j < a.length; j++) {
      var k = (j+1) % a.length;
      this.index.push(a[j], a[k], b[k], a[j], b[k], b[j]);
    }
  };
  Batch.prototype.fill = function (c, g, ring) {
    var n = cross(minus(ring[1],ring[0]),minus(ring[2],ring[0]));
    var start = this.pos.length/3;
    for (var i=0; i<ring.length; i++) {
      this.v(ring[i], n, c, g);
      if (i>1) this.index.push(start, start+i-1, start+i);
    }
  };
  // Cross sections run along local +Z, using [z, half-width, floor, roof, centerX].
  Batch.prototype.shell = function (c, g, cuts, bevel) {
    var prev;
    for (var i=0; i<cuts.length; i++) {
      var row=cuts[i], z=row[0], w=row[1], b=row[2], t=row[3], x=row[4]||0;
      var l=x-w, r=x+w;
      var h=Math.min((t-b)*.39,w*.7,bevel==null ? .09 : bevel);
      var ring=h>0 ? [[l+h,b,z],[r-h,b,z],[r,b+h,z],[r,t-h,z],[r-h,t,z],[l+h,t,z],[l,t-h,z],[l,b+h,z]]
        : [[l,b,z],[r,b,z],[r,t,z],[l,t,z]];
      if (prev) {
        for (var j=0; j<ring.length; j++) {
          var k=(j+1)%ring.length;
          this.face(c,g,prev[j],prev[k],ring[k],ring[j]);
        }
      }
      if (!i || i===cuts.length-1) this.fill(c,g,ring);
      prev=ring;
    }
  };
  Batch.prototype.block = function (c,g,x,y,z,w,h,d) {
    this.shell(c,g,[[z-d*.5,w*.5,y-h*.5,y+h*.5,x],[z+d*.5,w*.5,y-h*.5,y+h*.5,x]],0);
  };
  Batch.prototype.ball = function (c,g,x,y,z,w,h,d,seg,rows) {
    seg=seg||8; rows=rows||5;
    var prev;
    for (var i=0; i<=rows; i++) {
      var el=(i/rows-.5)*PI, a=Math.cos(el), b=Math.sin(el), ring=[];
      for (var j=0; j<seg; j++) {
        var sx=Math.cos(TAU*j/seg)*a, sz=Math.sin(TAU*j/seg)*a;
        ring.push(this.v([x+sx*w,y+b*h,z+sz*d], unit(sx/w,b/h,sz/d),c,g));
      }
      if (prev) this.join(prev,ring);
      prev=ring;
    }
  };
  Batch.prototype.rod = function (c,g,a,b,r,s,n,open) {
    n=n||7; if (s==null) s=r;
    var axis=minus(b,a), u=cross(axis, Math.abs(axis[0])+Math.abs(axis[1])<.00001 ? [1,0,0] : [0,0,1]);
    var v=cross(axis,u), first=[], last=[], low=[], high=[];
    for (var i=0; i<n; i++) {
      var ca=Math.cos(TAU*i/n), sa=Math.sin(TAU*i/n), p=[], q=[], normal=[];
      for (var j=0; j<3; j++) {
        normal[j]=ca*u[j]+sa*v[j];
        p[j]=a[j]+normal[j]*r; q[j]=b[j]+normal[j]*s;
      }
      low.push(p); high.push(q);
      first.push(this.v(p,normal,c,g)); last.push(this.v(q,normal,c,g));
    }
    this.join(first,last);
    if (!open) { this.fill(c,g,low); this.fill(c,g,high); }
  };
  Batch.prototype.cable = function (c,g,r,points,n) {
    for (var i=1;i<points.length;i++) this.rod(c,g,points[i-1],points[i],r,r,n||6,true);
  };
  Batch.prototype.finish = function (parent) {
    var geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(this.pos,3));
    geom.setAttribute('normal', new THREE.Float32BufferAttribute(this.norm,3));
    geom.setAttribute('paint', new THREE.Float32BufferAttribute(this.paint,4));
    geom.setIndex(this.index);
    geom.userData.persist=true;
    var mesh = new THREE.Mesh(geom, carPaint());
    mesh.castShadow=true;
    parent.add(mesh);
    return mesh;
  };

  // Lathed tire with rolled shoulders. The spokes and pinstripe are part of
  // the moving wheel, so the original spin and steering pivots still work.
  function tire(parent, side, x, z, R, width, color, chunky, armored) {
    var steer=new THREE.Group(), spin=new THREE.Group(), b=new Batch();
    steer.position.set(x*side,R,z); parent.add(steer); steer.add(spin);
    var half=width*.5, n=chunky?16:18;
    var last;
    function ring(w, radius, dx, dr, c, g, split) {
      var ids=[];
      for (var i=0;i<n;i++) {
        var a=TAU*i/n, cy=Math.cos(a), sz=Math.sin(a);
        ids.push(b.v([w*half*side,cy*R*radius,sz*R*radius], [side*dx,cy*dr,sz*dr],c,g));
      }
      if (last && !split) b.join(last,ids);
      last=ids;
    }
    ring(-1,.50,-1,0,graphite,.14);
    ring(-1,.86,-.91,.4,rubber,.05);
    ring(-.77,.999,-.25,.97,0x222636,.04);
    ring(.77,.999,.25,.97,0x1a1d29,.04);
    ring(1,.86,.89,.45,rubber,.07);
    ring(1.04,.71,1,0,rubber,.06);
    ring(1.04,.71,1,0,color,1.28,true);
    ring(1.04,.67,1,0,color,1.28);
    ring(1,.67,.97,0,steel,.6,true);
    ring(.89,.56,.91,-.4,0x636c80,.62);
    ring(.84,.55,1,0,coal,.05,true);
    ring(.84,.12,1,0,0x060915,.02);
    b.rod(graphite,.16,[-side*half,0,0],[side*half*.78,0,0],R*.51,R*.25,10);
    b.rod(steel,.6,[side*half*.78,0,0],[side*half*1.08,0,0],R*.25,R*.24,10);
    b.rod(color,.3,[side*half*1.08,0,0],[side*(half*1.08+.023),0,0],R*.15,R*.15,6);
    function p(t, rad, u) { return [side*u*half, R*rad*Math.cos(t), R*rad*Math.sin(t)]; }
    var count=armored?9:6;
    for (var k=0;k<count;k++) {
      var t=TAU*k/count;
      b.face(armored ? graphite : 0x8f9eaf,.66,p(t-.28,.18,1.07),p(t+.24,.18,1.07),p(t+.32,.61,1),p(t+.08,.61,1));
      if (k===0||k===3) b.face(ice,.05,p(t,.78,1.04),p(t+.51,.78,1.04),p(t+.51,.84,1.04),p(t,.84,1.04));
    }
    for (var j=0;j<n;j++) {
      var a=TAU*j/n, d=chunky ? .21:.055, r=chunky?1.045:1.005;
      b.face(chunky ? 0x2a2d38 : 0x060914,.03,p(a,r,-.89),p(a+d,r,-.89),p(a+d+.11,r,.89),p(a+.11,r,.89));
      if (chunky) {
        b.face(rubber,.05,p(a,r,-.89),p(a+.11,r,.89),p(a+.11,.91,.89),p(a,.91,-.89));
        b.face(rubber,.06,p(a+.11,r,.89),p(a+d+.11,r,.89),p(a+d+.11,.87,1.02),p(a+.11,.87,1.02));
      }
    }
    b.finish(spin);
    return {steer:steer,spin:spin,front:z>0};
  }

  // A curved hairline wraps around the back of the cap, leaving the ears free.
  function hair(b, id, y, z) {
    var shade={feldman:0x361f24,vesper:0x341e31,marrow:0x8a4932,hammer:0x271820,patel:0x281d26}[id];
    var prev;
    for (var i=0;i<4;i++) {
      var row=[];
      for (var j=0;j<=12;j++) {
        var a=(j/12-.5)*3.367;
        var h=[.196,.026,-.143,-.253][i]+(i===3 ? .166*Math.pow(Math.abs(a/1.69),3)+(j%2)*.024 : 0);
        var r=Math.sqrt(1-h*h/.181);
        var x=Math.sin(a)*r, v=-Math.cos(a)*r;
        row.push(b.v([.432*x,y+h,z+.423*v],unit(x,h/.43,v),shade,.054));
        if (j && i) b.index.push(prev[j-1],prev[j],row[j],prev[j-1],row[j],row[j-1]);
      }
      prev=row;
    }
  }

  // Seven-segment numbers are geometry, so the team liveries need no font.
  function numberPlate(b, racer, y, z) {
    var text={feldman:'01',vesper:'02',marrow:'03',hammer:'04',patel:'05'}[racer.id];
    var masks=[63,6,91,79,102,109];
    var bars=[[0,8,5,1],[4,4,1,4],[4,-4,1,4],[0,-8,5,1],[-4,-4,1,4],[-4,4,1,4],[0,0,5,1]];
    function point(x,v) { return [-(x+.16*v)*.011,y+.011*v,z]; }
    for (var j=0;j<2;j++) {
      for (var i=0;i<bars.length;i++) {
        if (!(masks[text[j]] & (1<<i))) continue;
        var a=bars[i], x=a[0]+(j===0?-6.5:6.5), t=a[1], w=a[2]+.29, h=a[3]+.29;
        b.face(ice,.03,point(x-w,t-h),point(x+w,t-h),point(x+w,t+h),point(x-w,t+h));
      }
    }
    sides.forEach(function(s) {
      b.face(racer.colors.glow,1.25,[s*.192,y-.021,z],[s*.241,y-.086,z],
        [s*.241,y+.086,z],[s*.192,y+.021,z]);
    });
  }

  // Character proportions favor a readable head and silhouette at race scale.
  function driver(b, racer, y, z) {
    var id=racer.id, armor=id==='batman', ortho=racer.team==='ortho';
    var cap={feldman:0x04c4b6,vesper:0x3d78ef,marrow:0xff6824,hammer:0xe92845,patel:0x219ca4,batman:0x162033}[id];
    var scrub=armor ? coal : ortho ? 0x315da3 : id==='vesper' ? 0x36367b : 0x08717e;
    var skin={feldman:0xe9955e,vesper:0xc48266,marrow:0xf0a56d,hammer:0x9a5842,patel:0xa65a34}[id];
    var glove=armor ? graphite : 0x7ce2fa, suit=armor?graphite:scrub;
    var capBand=armor ? 0x121928 : ortho?0x842238:0x174375;
    // Seat shell and cockpit.
    b.shell(graphite,.29,[[z-.54,.36,y-.85,y-.32],[z-.35,.48,y-1.04,y-.25],[z-.20,.38,y-1,y-.29]]);
    if (!armor && id!=='hammer') numberPlate(b,racer,y-.509,z-.554);
    b.ball(suit,.05,0,y-.57,z,.43,.42,.29,10,5);
    b.rod(coal,.12,[0,y-.78,z+.72],[0,y-.59,z+.55],.08,.1,6);
    var wheel=[];
    for (var i=0;i<=10;i++) wheel.push([.285*Math.cos(TAU*i/10),y-.62+.205*Math.sin(TAU*i/10),z+.56-.08*Math.sin(TAU*i/10)]);
    b.cable(coal,.08,.039,wheel,5);
    sides.forEach(function (s) {
      b.rod(suit,.08,[s*.28,y-.45,z],[s*.485,y-.67,z+.23],.18,.143,7);
      b.rod(glove,.065,[s*.48,y-.67,z+.23],[s*.30,y-.56,z+.49],.125,.088,7);
      b.ball(glove,.07,s*.285,y-.565,z+.535,.118,.126,.136,7,4);
      b.cable(armor?gold:ice,.16,.018,[[s*.49,y-.59,z+.07],[s*.43,y-.46,z-.12],[s*.31,y-.39,z-.2]],5);
    });
    b.ball(armor?coal:skin,.015,0,y,z,.412,.414,.392,16,10);
    if (armor) {
      // Angular cowl, high collar and slit visor on the supplied rival.
      b.ball(0x1e2941,.27,0,y+.07,z-.025,.445,.386,.41,12,6);
      sides.forEach(function (s) {
        b.shell(0x182135,.28,[[z-.31,.06,y+.19,y+.74,s*.36],[z-.13,.105,y+.19,y+.48,s*.32],[z+.085,.065,y+.2,y+.33,s*.319]],0);
        b.face(0x121928,.22,[0,y+.19,z+.424],[s*.385,y+.21,z+.209],[s*.29,y-.16,z+.286],[0,y-.17,z+.426]);
        b.face(0xffd561,3.3,[s*.051,y+.009,z+.443],[s*.303,y+.074,z+.314],[s*.254,y-.01,z+.341],[s*.095,y-.046,z+.425]);
        b.face(0x333c52,.21,[0,y+.074,z+.439],[s*.34,y+.159,z+.28],[s*.315,y+.074,z+.313],[0,y,z+.456]);
        b.face(coal,.24,[0,y+.095,z+.434],[s*.065,y-.087,z+.44],[0,y-.143,z+.509]);
        b.shell(0x182033,.25,[[z-.68,.14,y-.56,y-.38,s*.47],[z-.3,.155,y-.58,y-.13,s*.38],[z+.19,.09,y-.57,y-.32,s*.48]]);
      });
      b.shell(0x684438,.07,[[z+.25,.21,y-.318,y-.108],[z+.39,.157,y-.285,y-.112]],.045);
      b.block(coal,.03,0,y-.209,z+.396,.178,.016,.02);
      return;
    }
    hair(b,id,y,z);
    sides.forEach(function (s) {
      b.ball(skin,0,s*.403,y-.031,z-.02,.078,.108,.063,7,4);
      var x=s*.144;
      // White sclera, bold iris, glint and inward sloping brows.
      b.ball(ice,0,x,y+.043,z+.352,.102,.093,.042,8,5);
      b.ball(coal,.01,x*.91,y+.035,z+.387,.055,.071,.024,8,5);
      b.ball(ice,1.7,x*.91-.014,y+.062,z+.411,.018,.018,.008,5,3);
      b.face(0x331a20,0,[s*.038,y+.079,z+.419],[s*.22,y+.132,z+.366],[s*.25,y+.177,z+.343],[s*.043,y+.128,z+.411]);
      b.cable(0xe9f9fb,0,.016,[[s*.219,y-.049,z+.375],[s*.427,y+.048,z+.042],[s*.429,y+.024,z-.086],[s*.304,y-.234,z+.234]],5);
    });
    // Folded surgical mask and nose wire.
    var mask=id==='patel'?0x98eadf:0xafdffd;
    b.shell(mask,.025,[[z+.183,.329,y-.29,y-.034],[z+.345,.25,y-.336,y-.035],[z+.446,.102,y-.266,y-.012]],.044);
    for (var f=0; f<3; f++) {
      var yf=y-.06-f*.077;
      b.cable(f===0 ? ice : 0x6badce,0,.009,[[-.235,yf-.016,z+.361],[-.10,yf,z+.449],[.10,yf,z+.449],[.235,yf-.016,z+.361]],4);
    }
    // Puffy scrub cap with hem, rear knot and two fabric ties.
    b.ball(cap,.032,0,y+.302,z-.034,.486,.248,.481,14,8);
    b.rod(capBand,.035,[0,y+.157,z-.025],[0,y+.202,z-.025],.446,.457,16);
    b.rod(cap,.05,[0,y+.19,z-.025],[0,y+.251,z-.025],.454,.48,16);
    b.ball(capBand,.05,0,y+.153,z-.487,.099,.073,.064,7,4);
    sides.forEach(function (s) {
      b.cable(cap,.045,.032,[[0,y+.162,z-.477],[s*.13,y+.083,z-.496],[s*.196,y-.051+s*.051,z-.427]],5);
      b.face(ice,.02,[s*.04,y+.159,z-.494],[s*.222,y+.169,z-.439],[s*.185,y+.247,z-.458],[s*.063,y+.195,z-.495]);
    });
    // Plain medical plus stitched into the front. Vesper has a high bun.
    b.block(ice,.025,0,y+.316,z+.452,.143,.043,.012);
    b.block(ice,.025,0,y+.316,z+.453,.043,.149,.012);
    if (id==='vesper') {
      b.ball(0x422c41,.085,0,y+.385,z-.412,.225,.219,.22,9,6);
      b.rod(0xb684fc,.2,[0,y+.32,z-.45],[0,y+.424,z-.45],.205,.201,10);
    }
    if (id==='marrow') {
      // A small head mirror on the surgeon's cap.
      b.rod(coal,.12,[0,y+.328,z+.397],[0,y+.328,z+.468],.123,.123,12);
      b.rod(steel,.85,[0,y+.328,z+.469],[0,y+.328,z+.486],.102,.102,12);
      b.rod(coal,.12,[0,y+.328,z+.486],[0,y+.328,z+.50],.03,.03,7);
    }
  }

  function exhaust(b, jets, x,y,z,rad,color) {
    jets.push([x,y,z-.03]);
    b.rod(graphite,.44,[x,y,z+.29],[x,y,z+.013],rad*1.15,rad,10);
    b.rod(steel,.68,[x,y,z+.073],[x,y,z],rad*1.08,rad*1.10,12);
    b.rod(coal,.04,[x,y,z],[x,y,z-.013],rad*.84,rad*.84,12);
    b.rod(color,2.45,[x,y,z-.013],[x,y,z-.024],rad*.57,rad*.57,10);
  }

  // Front and rear light clusters repeat an inset chevron. Keeping the lenses
  // in the opaque pass avoids a separate sprite or light on every wheel arch.
  function lights(b, s, x, y, z, front, width, c) {
    var dir=front?1:-1, w=width*.5;
    b.block(coal,.22,s*x,y,z,width+.06,.173,.068);
    b.face(c,2.6,[s*(x-w),y-.065,z+dir*.038],[s*(x+w),y-.007,z+dir*.038],
      [s*(x+w),y+.052,z+dir*.038],[s*(x-w),y+.025,z+dir*.038]);
    b.block(front?0x81f1ff:0xff7891,3.2,s*(x+w-.031),y+.006,z+dir*.042,.052,.086,.017);
  }

  function shock(b, s, x, y, z, c) {
    b.rod(steel,.7,[s*x,y,z],[s*x*.82,y+.52,z],.065,.08,7);
    for (var j=0;j<4;j++) {
      var m=j*.098, xx=s*x*(.985-m*.34);
      b.rod(c,.25,[xx,y+.057+m,z],[xx,y+.106+m,z],.102,.106,7,true);
    }
  }

  function monitor(b,y,z,color) {
    b.shell(coal,.12,[[z,.416,y-.16,y+.16],[z+.13,.453,y-.194,y+.184]],.033);
    b.block(0x062130,.035,0,y,z-.004,.741,.236,.008);
    var wave=[[-.33,-.013],[-.217,-.013],[-.17,.023],[-.133,-.013],[-.068,-.013],
      [-.039,-.085],[.005,.101],[.048,-.028],[.079,-.013],[.163,-.013],[.215,.032],[.264,-.013],[.33,-.013]];
    for (var i=1;i<wave.length;i++) {
      var l=wave[i-1], r=wave[i];
      b.face(color,3,[l[0],y+l[1]-.015,z-.016],[r[0],y+r[1]-.015,z-.016],
        [r[0],y+r[1]+.015,z-.016],[l[0],y+l[1]+.015,z-.016]);
    }
  }

  // Follow the sloped hood exactly, including a pulse graphic on the gas kart.
  function racingHood(b,machine,iv) {
    function p(x,z) { return [x,.845-(z-.825)*.357,z]; }
    sides.forEach(function(s) {
      b.face(coal,.15,p(.403*s,.858),p(.426*s,.858),p(.312*s,1.54),p(.292*s,1.54));
      for (var i=0;i<3;i++) {
        var z=.917+i*.083, x=(.248+i*.003)*s;
        b.face(graphite,.18,p(x,z),p(x+s*.084,z),p(x+s*.076,z+.049),p(x,z+.049));
      }
    });
    if (machine) {
      var wave=[[-.243,1.268],[-.137,1.268],[-.082,1.165],[-.035,1.443],[.032,1.073],[.087,1.325],[.134,1.268],[.24,1.268]];
      for (var k=1;k<wave.length;k++) {
        var l=wave[k-1], r=wave[k];
        var dx=r[0]-l[0], dz=r[1]-l[1], width=.016/Math.sqrt(dx*dx+dz*dz);
        var ox=-dz*width, oz=dx*width;
        b.face(0x0b404f,.07,p(l[0]-ox,l[1]-oz),p(r[0]-ox,r[1]-oz),
          p(r[0]+ox,r[1]+oz),p(l[0]+ox,l[1]+oz));
      }
    } else {
      sides.forEach(function(s) {
        b.face(iv ? 0x183479 : 0x0e856c,.19,p(.047*s,.862),p(.128*s,.862),p(.104*s,1.544),p(.041*s,1.544));
      });
    }
  }

  function anaesthesia(b, racer, jets) {
    var machine=racer.style==='machine', iv=racer.id==='vesper';
    var accent=racer.colors.accent, body=racer.colors.body, neon=racer.colors.glow;
    if (!machine && !iv) body=0x65d7c1;
    // Layered monocoque, splitter, intake tunnels, heel guard and dash.
    b.shell(coal,.18,[[-1.73,.72,.17,.51],[-1.38,.81,.142,.51],[.62,.78,.134,.48],[1.82,.59,.187,.28]]);
    b.shell(accent,.4,[[-1.64,.728,.315,.54],[-.61,.853,.23,.61],[.52,.858,.23,.48],[1.75,.629,.225,.346]]);
    b.shell(body,.27,[[-1.65,.65,.434,.834],[-.69,.693,.35,.88],[.52,.67,.33,.817],[1.54,.61,.309,.562],[1.749,.478,.321,.439]]);
    b.shell(coal,.15,[[-.74,.525,.756,.926],[.278,.52,.67,.896],[.8,.458,.62,.793]]);
    b.shell(racer.id==='patel' ? 0xe7fff8 : accent,.32,[[.453,.405,.786,.91],[.825,.426,.72,.839],[1.565,.3,.435,.575],[1.75,.251,.386,.454]]);
    racingHood(b,machine,iv);
    b.shell(0x25405a,.72,[[.424,.405,.84,1.01],[.737,.437,.803,.926]],.067);
    b.shell(coal,.22,[[1.395,.756,.202,.314],[1.78,.824,.152,.235],[1.94,.45,.172,.223]]);
    b.block(neon,1.85,0,.211,1.945,.816,.036,.012);
    b.shell(accent,.345,[[-1.679,.636,.628,.917],[-1.351,.757,.574,1.023],[-.643,.608,.55,.972]]);
    b.block(graphite,.29,0,.406,-1.746,.84,.29,.056);
    for (var i=-2;i<=2;i++) b.block(coal,.16,i*.135,.397,-1.787,.061,.234,.077);
    sides.forEach(function(s) {
      b.shell(body,.33,[[-.814,.167,.26,.596,s*.738],[-.563,.217,.271,.78,s*.8],[.37,.222,.282,.71,s*.816],[.826,.173,.231,.425,s*.738]]);
      b.shell(accent,.23,[[-.61,.036,.319,.55,s*1.009],[.341,.03,.31,.441,s*1.029]],.013);
      for (var j=0;j<3;j++) {
        var zz=-.36+j*.127, xx=s*1.061;
        b.face(coal,.05,[xx,.357,zz],[xx,.357,zz+.075],[xx,.523,zz+.195],[xx,.523,zz+.119]);
      }
      b.block(ice,.08,s*1.068,.404,.21,.022,.122,.032);
      b.block(ice,.08,s*1.069,.404,.21,.022,.035,.126);
      b.cable(neon,1.9,.019,[[s*.949,.295,-.704],[s*1.058,.292,-.542],[s*1.064,.292,.369],[s*.923,.252,.701]],4);
      b.shell(body,.34,[[.68,.099,.53,.706,s*.61],[1.136,.142,.58,.774,s*.595],[1.609,.137,.318,.536,s*.58]]);
      lights(b,s,.541,.443,1.631,true,.225,ice);
      lights(b,s,.525,.663,-1.686,false,.242,tail);
      b.rod(steel,.58,[s*.55,.57,1.161],[s*.86,.465,1.161],.047,.052,6);
      b.rod(steel,.42,[s*.56,.52,-1.179],[s*.902,.478,-1.179],.066,.06,6);
      b.shell(graphite,.19,[[1.706,.068,.275,.353,s*.319],[1.809,.09,.236,.303,s*.32]],.011);
      exhaust(b,jets,s*.561,.407,-1.786,.132,neon);
      b.cable(graphite,.27,.03,[[s*.54,.845,.387],[s*.793,.94,.486]],5);
      b.block(accent,.3,s*.825,.946,.486,.193,.097,.114);
    });
    if (machine) {
      // Twin vaporizers and hoses frame the monitor without hiding the driver.
      sides.forEach(function(s) {
        var x=s*.59, k=s>0?0xffca28:0xab65ff;
        b.rod(graphite,.26,[x,.812,-1.079],[x,1.069,-1.079],.214,.204,10);
        b.rod(k,.205,[x,1.013,-1.079],[x,1.461,-1.079],.174,.174,12);
        b.rod(steel,.57,[x,1.438,-1.079],[x,1.518,-1.079],.178,.093,10);
        b.rod(coal,.23,[x,1.509,-1.079],[x,1.604,-1.079],.096,.106,8);
        b.rod(ice,.14,[x,1.177,-1.079],[x,1.26,-1.079],.179,.179,12,true);
        b.cable(0x32465d,.245,.051,[[x,1.522,-1.073],[s*.806,1.432,-.986],[s*.884,1.18,-.627],[s*.901,.792,-.386],[s*.855,.643,-.09]]);
        b.rod(steel,.32,[s*.375,1.264,-1.156],[s*.375,1.264,-1.296],.108,.114,10);
        b.rod(ice,.09,[s*.375,1.264,-1.296],[s*.375,1.264,-1.315],.088,.088,10);
        b.rod(coal,.01,[s*.375,1.264,-1.324],[s*.409,1.316,-1.324],.011,.008,5,true);
      });
      monitor(b,1.036,-1.543,0x17ff8a);
      b.block(neon,2,0,.665,-1.69,.588,.033,.023);
    } else {
      // Low fastback, elevated rear wing and a bag suspended from the IV mast.
      sides.forEach(function (s) {
        if (iv) {
          b.shell(0x255fc4,.248,[[.744,.084,.793,.863,s*.844],[1.201,.207,.921,1.014,s*.91],[1.51,.185,.785,.894,s*.922],[1.698,.108,.548,.686,s*.814]],.046);
          b.cable(neon,1.49,.019,[[s*1.114,.962,1.19],[s*1.093,.837,1.51],[s*.923,.608,1.702]],4);
        }
        b.shell(accent,.3,[[-1.394,.186,.891,1.014,s*.587],[-1.124,.218,.86,1.025,s*.662],[-.553,.167,.69,.84,s*.655]]);
        b.rod(coal,.23,[s*.568,.865,-1.218],[s*.677,1.138,-1.545],.066,.045,6);
        b.shell(accent,.34,[[-1.756,.047,1.072,1.313,s*.953],[-1.254,.035,1.145,1.185,s*.952]],0);
        b.block(ice,.04,s*.24,.471,1.669,.092,.041,.092);
      });
      b.shell(iv?0x1f3d80:graphite,.45,[[-1.76,.924,1.137,1.226],[-1.354,.928,1.072,1.144]],.027);
      b.block(neon,1.73,0,1.17,-1.764,1.706,.028,.015);
      b.block(tail,1.81,0,.698,-1.682,.79,.046,.042);
      if (iv) {
        b.cable(steel,.52,.026,[[-.712,.68,-.836],[-.712,1.904,-.836],[-.944,1.904,-.836],[-.944,1.811,-.836]]);
        b.shell(0xbafaff,.14,[[-.917,.105,1.502,1.804,-.942],[-.759,.11,1.498,1.809,-.942]],.057);
        b.block(0x308bff,1.54,-.94,1.573,-.841,.218,.113,.164);
        b.cable(neon,.12,.013,[[-.944,1.502,-.842],[-.97,1.193,-.765],[-.88,.987,-.517],[-.714,.811,-.349]]);
      } else monitor(b,.813,-1.702,neon);
    }
    driver(b,racer,1.631,-.069);
  }

  // Stylized rotating orthopedic saw with inset hub and contrasting teeth.
  function saw(tilt) {
    var spinner=new THREE.Group(), b=new Batch();
    spinner.position.set(0,.849,1.725);
    tilt.add(spinner);
    sides.forEach(function(s) {
      var x=.405*s;
      b.rod(steel,.51,[x-.047,0,0],[x+.047,0,0],.497,.497,20);
      b.rod(graphite,.15,[x-.058,0,0],[x+.058,0,0],.33,.33,16);
      b.rod(gold,.38,[x-.066,0,0],[x+.066,0,0],.205,.205,10);
      function p(a,r,d) { return [x+d,r*Math.cos(a),r*Math.sin(a)]; }
      for (var i=0;i<14;i++) {
        var t=i*TAU/14, t1=t+.38, tip=t+.14;
        sides.forEach(function(u) {
          b.face(ice,.48,p(t,.476,u*.047),p(tip,.609,u*.047),p(t1,.476,u*.047));
        });
        b.face(0x697484,.45,p(t,.476,-.047),p(tip,.609,-.047),p(tip,.609,.047),p(t,.476,.047));
        b.face(steel,.48,p(tip,.609,-.047),p(t1,.476,-.047),p(t1,.476,.047),p(tip,.609,.047));
      }
    });
    b.rod(graphite,.5,[-.637,0,0],[.637,0,0],.108,.108,8);
    b.finish(spinner);
    return spinner;
  }

  function ortho(b,racer,jets) {
    var truck=racer.style==='truck', body=racer.colors.body, k=truck?0xff9e24:gold;
    var floor=truck ? .78:.384, hood=floor+.55, deck=floor+.471;
    var axleY=truck ? .684:.523;
    b.shell(coal,.19,[[-1.739,.75,floor-.19,floor+.25],[1.743,.76,floor-.19,floor+.21]]);
    b.shell(body,.265,[[-1.734,.778,floor,deck],[-1.492,.937,floor,deck+.087],
      [-.667,.945,floor-.042,deck+.068],[-.427,.846,floor-.062,deck+.025],[.58,.831,floor-.062,hood],
      [1.16,.891,floor-.022,hood],[1.638,.784,floor,hood-.094]],.114);
    b.shell(coal,.12,[[-.775,.568,deck-.21,deck+.111],[.438,.594,deck-.087,hood+.028]]);
    b.shell(0x1d344a,.64,[[.436,.645,hood,hood+.183],[.68,.598,hood-.01,hood+.109]]);
    b.shell(graphite,.165,[[-1.56,.679,deck-.044,deck+.115],[-.731,.65,deck-.026,deck+.12]]);
    b.block(coal,.08,0,floor+.237,1.654,1.515,.361,.073);
    b.block(graphite,.2,0,floor-.01,1.653,1.837,.178,.204);
    b.block(graphite,.2,0,floor+.021,-1.73,1.762,.191,.143);
    b.block(coal,.15,0,floor+.27,-1.748,1.401,.288,.045);
    b.block(k,1.67,0,floor+.041,-1.815,1.464,.047,.028);
    for (var j=-3;j<=3;j++) b.block(0x4a5065,.46,j*.127,floor+.218,1.702,.066,.241,.029);
    if (truck) {
      for (var i=-1;i<=1;i++) b.block(0x47516b,.125,0,floor+.265+.066*i,-1.781,.723,.027,.028);
    } else numberPlate(b,racer,floor+.267,-1.79);
    sides.forEach(function(s) {
      // Side steps and fender tops clear the spinning tires.
      b.shell(coal,.19,[[-.61,.105,floor-.074,floor+.034,s*.909],[.57,.106,floor-.074,floor+.034,s*.891]],.045);
      b.block(k,1.44,s*.993,floor,.012,.06,.041,.842);
      for (var m=0;m<3;m++) {
        var uz=-.342+.137*m;
        function stripe(h,d) { return [s*(.853-.013*d),floor+h,d]; }
        b.face(m===2 ? k : coal,.11,stripe(.077,uz),stripe(.077,uz+.086),stripe(.384,uz+.261),stripe(.384,uz+.175));
      }
      b.rod(steel,.6,[s*.51,axleY,1.134],[s*1.096,axleY,1.134],.103,.085,6);
      b.rod(steel,.6,[s*.51,axleY,-1.134],[s*1.096,axleY,-1.134],.103,.085,6);
      shock(b,s,.754,axleY-.1,-1.273,k);
      shock(b,s,.741,axleY-.1,1.228,k);
      lights(b,s,.61,floor+.236,1.703,true,.255,ice);
      lights(b,s,.592,floor+.28,-1.785,false,.292,tail);
      exhaust(b,jets,s*.598,floor-.138,-1.859,truck ? .145:.111,0xff7e19);
      b.cable(steel,.58,.046,[[s*.694,deck-.002,-1.366],[s*.694,deck+.28,-1.073],[s*.615,deck+.318,-.566],[s*.773,deck-.004,-.205]]);
      b.block(coal,.12,s*.825,hood+.062,.429,.232,.116,.115);
      b.shell(truck?coal:k,.18,[[.673,.099,hood-.011,hood+.013,s*.237],[1.188,.089,hood-.017,hood+.01,s*.238],[1.627,.074,hood-.178,hood-.078,s*.212]],0);
      if (truck) {
        b.rod(graphite,.26,[s*.774,deck,-1.211],[s*.774,deck+.586,-1.211],.115,.106,9);
        b.rod(steel,.63,[s*.774,deck+.47,-1.211],[s*.774,deck+.618,-1.211],.121,.118,9);
        b.rod(coal,.03,[s*.774,deck+.617,-1.211],[s*.774,deck+.625,-1.211],.083,.083,9);
        b.shell(body,.32,[[-1.607,.135,1.368,1.439,s*.989],[-1.212,.221,1.42,1.516,s*1.074],[-.696,.132,1.365,1.412,s*.98]],.046);
      } else {
        b.shell(body,.3,[[.674,.088,1.002,1.088,s*.84],[1.103,.172,1.076,1.154,s*.923],[1.511,.107,.994,1.074,s*.893]],.05);
      }
    });
    if (truck) {
      b.shell(0x272a36,.32,[[.75,.241,hood,hood+.14],[1.263,.284,hood-.054,hood+.094]],.032);
      b.block(coal,.01,0,hood+.018,1.27,.422,.081,.039);
      b.block(k,1.3,0,deck+.132,-1.122,.749,.046,.269);
    } else {
      // Chunky mallet across the open bed, with brass end caps.
      b.rod(0xae5529,.1,[-.373,deck+.055,-.77],[.251,deck+.698,-1.433],.081,.103,8);
      b.rod(steel,.64,[-.164,deck+.697,-1.435],[.654,deck+.697,-1.435],.177,.177,8);
      sides.forEach(function (s) {
        var x=.241+s*.376;
        b.rod(gold,.38,[x,deck+.697,-1.435],[x+s*.055,deck+.697,-1.435],.19,.191,8);
        b.rod(graphite,.24,[x+s*.055,deck+.697,-1.435],[x+s*.121,deck+.697,-1.435],.171,.161,8);
      });
    }
    driver(b,racer,truck?2.055:1.708,-.114);
  }

  function armor(b,racer,jets) {
    var black=0x101727, blue=0x273046, trim=0xffb12c;
    b.shell(coal,.31,[[-2.03,.57,.165,.55],[-1.611,.882,.105,.656],[.682,.88,.098,.531],[2.061,.39,.132,.249]],.143);
    b.shell(black,.465,[[-1.969,.425,.211,.822],[-1.188,.681,.19,.966],[-.32,.732,.167,.792],[.569,.656,.182,.768],[2.179,.214,.208,.386]],.161);
    b.shell(blue,.413,[[.294,.358,.493,.828],[.909,.226,.387,.781],[2.237,.069,.261,.33]],.092);
    b.shell(0x263b59,.773,[[.175,.551,.718,1.034],[.561,.485,.669,.921],[.953,.339,.602,.735]],.127);
    sides.forEach(function(s) {
      // Outboard split fenders sweep up into individual, faceted fins.
      b.rod(graphite,.18,[s*.27,.463,1.321],[s*.952,.463,1.321],.125,.083,7);
      b.shell(black,.46,[[-2.008,.191,.527,.949,s*.858],[-1.426,.312,.855,1.074,s*.96],
        [-.815,.254,.608,.935,s*.93],[-.376,.264,.153,.741,s*.788],[.408,.21,.168,.68,s*.791],
        [.869,.201,.549,.853,s*.948],[1.335,.262,.886,.992,s*.977],[1.787,.256,.437,.756,s*.923],[2.102,.184,.24,.406,s*.711]]);
      b.shell(blue,.37,[[-2.227,.026,1.379,1.728,s*1.121],[-1.863,.093,.755,1.473,s*.961],[-1.295,.113,.889,1.217,s*.852],[-.552,.065,.558,.717,s*.722]],.044);
      b.cable(trim,1.37,.018,[[s*1.12,1.724,-2.23],[s*.962,1.468,-1.86],[s*.855,1.214,-1.292],[s*.722,.715,-.552]],4);
      b.shell(graphite,.4,[[-.825,.138,.302,.504,s*.892],[-.42,.21,.193,.629,s*.906],[.374,.16,.172,.532,s*.893],[.818,.095,.21,.348,s*.818]]);
      b.cable(trim,1.68,.019,[[s*.966,.242,-.667],[s*1.109,.214,-.333],[s*1.051,.19,.336],[s*.885,.222,.816]],5);
      lights(b,s,.712,.328,2.118,true,.293,0xffbb45);
      lights(b,s,.865,.77,-2.028,false,.307,tail);
      for (var i=0;i<3;i++) {
        var z=1.475-i*.147, y=.924+i*.039;
        b.block(coal,.22,s*.974,y,z,.337,.05,.06);
        b.block(0x45506c,.4,s*(.516+i*.131),.332,-1.956,.06,.376,.113);
      }
      b.cable(0xff8d15,1.61,.015,[[s*.462,.769,.616],[s*.342,.639,1.07],[s*.113,.398,2.09]],4);
    });
    exhaust(b,jets,0,.558,-2.127,.385,0xff7d1c);
    b.rod(0xffdf77,3.6,[0,.558,-2.152],[0,.558,-2.168],.113,.115,14);
    for (var j=0;j<12;j++) {
      var t=TAU*j/12;
      b.rod(graphite,.41,[.32*Math.cos(t),.558+.32*Math.sin(t),-2.148],[.25*Math.cos(t+.139),.558+.25*Math.sin(t+.139),-2.17],.041,.026,5,true);
    }
    driver(b,racer,1.366,-.236);
  }

  // Small analytic opacity maps bake all four tire contacts and the chassis
  // shadow into one quad. The second adds the team's light spill on asphalt.
  function contact(parent,racer,x,z,width) {
    var size=64, color=new THREE.Color(racer.colors.glow);
    var spanX=x*2+2.88, spanZ=z*2+4.36;
    var shade=new Uint8Array(size*size*4), light=new Uint8Array(size*size*4);
    function sq(x) { return x*x; }
    for (var i=0;i<size*size;i++) {
      var u=Math.abs(((i%size+.5)/size-.5)*spanX), v=(.5-((i/size|0)+.5)/size)*spanZ;
      var core=Math.exp(-.74*(sq(sq(u/(x+.06)))+sq(sq(v/(z+.37)))));
      var tire=Math.exp(-sq((u-x)/(width*.84))-sq((Math.abs(v)-z)/.41));
      shade[i*4+3]=Math.min(248,Math.round(211*core+242*tire));
      var pool=Math.exp(-sq(u/1.37)-sq(v/1.98));
      var skirt=.75*Math.exp(-sq((u-x)/.44)-sq(v/1.09));
      var reflection=Math.exp(-sq((u-.57)/.243)-sq((v+1.995)/.713));
      light[i*4]=Math.min(255,255*(color.r+reflection));
      light[i*4+1]=255*color.g*(1-reflection);
      light[i*4+2]=255*(color.b*(1-reflection)+reflection*.087);
      light[i*4+3]=Math.min(255,Math.round(211*pool+171*skirt+242*reflection));
    }
    var geo=new THREE.PlaneGeometry(spanX,spanZ);
    geo.userData.persist=true;
    function projected(bytes,add) {
      var map=new THREE.DataTexture(bytes,size,size);
      map.minFilter=map.magFilter=THREE.LinearFilter; map.needsUpdate=true;
      var m=new THREE.MeshBasicMaterial({
        map:map,transparent:true,depthWrite:false,opacity:add ? .28:1,
        blending:add?THREE.AdditiveBlending:THREE.NormalBlending,
        toneMapped:false, fog:false
      });
      m.userData.persist=true;
      var mesh=new THREE.Mesh(geo,m);
      mesh.rotation.x=-PI*.5;
      mesh.position.y=.082;
      mesh.renderOrder=add?-1:-2;
      parent.add(mesh);
      return m;
    }
    projected(shade,false);
    return projected(light,true);
  }

  function shield(parent, color) {
    var g=new THREE.Group();
    var mat=new THREE.MeshBasicMaterial({
      color:color,transparent:true,opacity:.82,depthWrite:false,
      blending:THREE.AdditiveBlending,toneMapped:false
    });
    var geo=new THREE.TorusGeometry(1.84,.046,6,33,PI*.54);
    geo.userData.persist=mat.userData.persist=true;
    for (var i=0;i<3;i++) {
      var arc=new THREE.Mesh(geo,mat);
      arc.rotation.z=i*TAU/3; g.add(arc);
    }
    g.rotation.x=PI/2;
    g.position.y=1.012;
    g.visible=false;
    parent.add(g);
    return g;
  }

  GR.buildCar = function (racer) {
    var g=new THREE.Group(), tilt=new THREE.Group();
    g.name=racer.id;
    g.userData.persist=true;
    g.add(tilt);
    var truck=racer.style==='truck', pickup=racer.style==='pickup', armored=racer.style==='armor';
    var x=truck?1.104:armored ? .975:.953;
    var z=truck?1.14:armored?1.321:pickup?1.125:1.178;
    var r=truck ? .683:armored ? .462:pickup ? .524:.462;
    var width=truck ? .619:armored ? .518:.433;
    var b=new Batch(), jets=[];
    if (armored) armor(b,racer,jets);
    else if (truck || pickup) ortho(b,racer,jets);
    else anaesthesia(b,racer,jets);
    b.finish(tilt);
    var wheels=[], fronts=[];
    sides.forEach(function(side) {
      var front=tire(g,side,x,z,r,width,racer.colors.glow,truck,armored);
      var rear=tire(g,side,x,-z,r,width+.064,racer.colors.glow,truck,armored);
      wheels.push(front,rear); fronts.push(front);
    });
    return {
      group:g, tilt:tilt, wheels:wheels, fronts:fronts, saw:truck?saw(tilt):null,
      shield:shield(tilt,racer.colors.glow), glow:contact(g,racer,x,z,width),
      wheelR:r, racer:racer, jets:jets
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
