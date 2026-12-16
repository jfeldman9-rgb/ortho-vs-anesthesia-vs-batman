/* The race furniture is baked in road coordinates. +R is screen left while
   driving. One texture atlas serves both sides of every sign on the circuit. */
(function (root) {
  'use strict';
  const T = root.THREE, GR = root.GR;

  function lettering(track, mint, rose) {
    const surface = document.createElement('canvas');
    surface.width = surface.height = 1024;
    const c = surface.getContext('2d');
    const rects = {};
    function region(key, x, y, w, h, draw) {
      rects[key] = [(x + 3) / 1024, 1 - (y + h - 3) / 1024,
                    (x + w - 3) / 1024, 1 - (y + 3) / 1024];
      c.save();
      c.translate(x, y);
      c.beginPath(); c.rect(0, 0, w, h); c.clip();
      fill('#091329', 0, 0, w, h);
      draw();
      c.restore();
    }
    function fill(hex, x, y, w, h) {
      c.fillStyle = hex;
      c.fillRect(x, y, w, h);
    }
    function type(text, x, y, width, height, color, slant, space) {
      c.save();
      c.font = '900 96px Arial, Helvetica, sans-serif';
      c.textBaseline = 'alphabetic';
      let len = 0;
      for (const char of text) len += c.measureText(char).width + space;
      len -= space;
      c.translate(x, y);
      c.transform(1, 0, -slant, 1, 0, 0);
      c.scale(width / len, height / 68);
      c.fillStyle = color;
      let left = -len / 2;
      for (const char of text) {
        c.fillText(char, left, 34);
        left += c.measureText(char).width + space;
      }
      c.restore();
    }
    function wedge(x, y, scale, dir, color) {
      c.save();
      c.translate(x,y); c.scale(dir*scale,scale);
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(-34,-35); c.lineTo(5,-35); c.lineTo(32,0); c.lineTo(5,35);
      c.lineTo(-34,35); c.lineTo(-7,0); c.closePath(); c.fill();
      c.restore();
    }
    const colors = [mint, '#FFBD4F', rose, '#A589FF'];
    track.signs.forEach(function (sign, i) {
      const accent = i===8 ? rose : colors[i%4], cream = '#fff3d1';
      region(i, (i%2)*512, Math.floor(i/2)*128, 512, 128, function () {
        fill(sign.bg, 0, 0, 512, 128);
        const grad = c.createLinearGradient(0,0,0,128);
        grad.addColorStop(0, accent+'60'); grad.addColorStop(.5,accent+'09');
        grad.addColorStop(1, accent+'3a');
        c.fillStyle=grad; c.fillRect(0,0,512,128);
        fill(accent, 9,9,494,3);
        fill(accent, 9,116,494,3);
        const graphic = sign.text.indexOf('GOTHAM') !== -1;
        if (graphic) {
          fill(accent, 44,30,25,68); fill(accent,22,51,69,25);
        }
        const x = graphic ? 299 : 256;
        c.shadowBlur = 14; c.shadowColor = accent;
        type(sign.text, x, 51, graphic?368:448, 52, i%2===0?sign.fg:cream, (i%3)*.12, 3);
        c.shadowBlur = 0;
        const l = Math.min(sign.sub.length*15,330);
        type(sign.sub, x, 95, l, 21, accent, 0, 12);
        const f = graphic ? 111 : 30, r = x-l/2-18-f;
        if (r>0) {
          fill(accent, f,93,r,4); fill(accent,x+l/2+18,93,r,4);
        }
      });
    });
    [1,-1].forEach(function (dir,i) {
      region(dir>0?'right':'left',352*i,640,352,96,function () {
        c.shadowColor='#ff850e'; c.shadowBlur=12;
        for (let k=0;k<4;k++) wedge(54+81*k,48,1,dir,'#ffca50');
      });
    });
    region('split',704,640,320,96,function () {
      type('CHECKPOINT',160,48,284,43,'#fff5ce',.18,2);
      fill('#ffbe55',10,8,300,6); fill('#ffbe55',10,82,300,6);
    });
    region('name',0,736,1024,144,function () {
      const grad=c.createLinearGradient(0,0,1024,0);
      grad.addColorStop(0, mint); grad.addColorStop(.5,'#f9ffff'); grad.addColorStop(1,rose);
      c.fillStyle=grad;
      c.fillRect(0,8,1024,5);
      c.fillRect(0,131,1024,5);
      for(let i=0;i<2;i++) {
        wedge(45+61*i,72,1,1,mint); wedge(979-61*i,72,1,-1,rose);
      }
      c.shadowColor = mint; c.shadowBlur = 24;
      type(track.name.toUpperCase(),512,72,680,82,'#e8fcff',.19,8);
    });
    region('finish',0,880,1024,144,function () {
      for(let i=0;i<5;i++) for(let j=0;j<5;j++){
        if ((i+j)%2===0) {
          fill('#edfaff', 6+26*i,7+26*j,26,26);
          fill('#edfaff', 888+26*i,7+26*j,26,26);
        }
      }
      type('START',310,71,260,80,'#f1f8ff',.18,2);
      type('FINISH',704,71,290,80,'#f1f8ff',.18,2);
      c.transform(1,0,-.19,1,14,0);
      fill(mint,482,22,14,100); fill(rose,506,22,14,100);
    });
    const texture = new T.CanvasTexture(surface);
    texture.colorSpace = T.SRGBColorSpace;
    texture.anisotropy = 2;
    return { texture: texture, rects: rects };
  }

  GR.buildTrackside = function (scene, track) {
    const works = track.id === 'halogen';
    const mint = works ? '#3affaf' : '#36edff';
    const rose = works ? '#ff8440' : '#ff547d';
    const metal = 0x354765, steel = 0x6d7c94, black = 0x131c34;
    const brass = 0xcc9256, amber = 0xffbd45;
    const atlas = lettering(track,mint,rose);
    const steelwork = [];
    const solid = new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
    const letteringMat = new T.MeshBasicMaterial({map:atlas.texture});
    const tones = new Map();
    function color(tint) {
      if (!tones.has(tint)) tones.set(tint,new T.Color(tint));
      return tones.get(tint);
    }
    function buf() { return {p:[],c:[],uv:[],f:[]}; }
    let base = buf(), detail = buf();
    const boards = buf(), auras = buf(), shafts = buf();
    function finish(data, mat, name) {
      if (!data.p.length) return;
      const geo = new T.BufferGeometry();
      geo.setIndex(data.f);
      geo.setAttribute('position', new T.Float32BufferAttribute(data.p,3));
      if (data.c.length) geo.setAttribute('color',new T.Float32BufferAttribute(data.c,3));
      if (data.uv.length) geo.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));
      const mesh = new T.Mesh(geo,mat);
      mesh.name = name;
      mesh.matrixAutoUpdate = false;
      if (mat.isShaderMaterial) mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    }
    function flush() {
      // Place the trim after the supports in the same index buffer. Scaling
      // quality changes the range drawn, never the number of draw calls.
      const simple = base.f.length, offset = base.p.length/3;
      base.p=base.p.concat(detail.p);
      base.c=base.c.concat(detail.c);
      for(const idx of detail.f) base.f.push(idx+offset);
      const block=finish(base,solid,'Circuit steelwork');
      block.userData.simpleCount=simple;
      steelwork.push(block);
      base = buf(); detail = buf();
    }
    function face(b,p,q,r,s,tint,light) {
      const idx=b.p.length/3;
      b.p.push(...p,...q,...r,...s);
      if (tint!=null) {
        const col=color(tint);
        for(let i=0;i<4;i++) b.c.push(col.r*light,col.g*light,col.b*light);
      }
      b.f.push(idx,idx+1,idx+2,idx,idx+2,idx+3);
    }
    function prism(b, corners, tint, light) {
      const [a,b1,c,d,e,f,g,h] = corners;
      face(b,a,b1,c,d,tint,light);
      face(b,h,g,f,e,tint,light*.78);
      face(b,e,f,b1,a,tint,light*.49);
      face(b,d,c,g,h,tint,light*1.45);
      face(b,e,a,d,h,tint,light*.76);
      face(b,b1,f,g,c,tint,light*.57);
    }
    // Local frame follows the road, keeping the decorative supports outboard.
    function station(dist) {
      const p = GR.pointAt(track,dist);
      function point(x,y,z) {
        return [p.x + p.rx*x + p.tx*z, p.y+y, p.z + p.rz*x + p.tz*z];
      }
      function box(x,y,z,w,h,d,tint,light=1,b=base,taper=1) {
        const X=w*.5,Z=d*.5,Y=h*.5;
        prism(b, [
          point(x-X,y-Y,z-Z), point(x+X,y-Y,z-Z),
          point(x+X*taper,y+Y,z-Z*taper), point(x-X*taper,y+Y,z-Z*taper),
          point(x-X,y-Y,z+Z), point(x+X,y-Y,z+Z),
          point(x+X*taper,y+Y,z+Z*taper), point(x-X*taper,y+Y,z+Z*taper)
        ],tint,light);
      }
      function brace(x0,y0,x1,y1,z,r,tint,light=1,b=base) {
        const k = r*.5/Math.hypot(x1-x0,y1-y0);
        const x=(y1-y0)*k, y=(x0-x1)*k;
        const pts = [];
        for(const f of [-r*.5,r*.5]) {
          pts.push(point(x0+x,y0+y,z+f),point(x1+x,y1+y,z+f),
                   point(x1-x,y1-y,z+f),point(x0-x,y0-y,z+f));
        }
        prism(b,pts,tint,light);
      }
      function sign(key,x,y,z,w,h,angle=0) {
        const [u,v,U,V] = atlas.rects[key];
        const cs=Math.cos(angle), sn=Math.sin(angle);
        function corner(i,j,l) {
          return point(x-i*w*.5*cs-l*sn,y+j*h*.5,z+i*w*.5*sn-l*cs);
        }
        for (const dir of [-1,1]) {
          face(boards,corner(-dir,-1,dir*.055),corner(dir,-1,dir*.055),
            corner(dir,1,dir*.055),corner(-dir,1,dir*.055));
          boards.uv.push(u,v,U,v,U,V,u,V);
        }
        // End caps and frames connect both readable faces.
        for (const i of [-1,1]) {
          face(base,corner(i,-1,-.055),corner(i,1,-.055),corner(i,1,.055),corner(i,-1,.055),steel,.7);
          face(base,corner(-1,i,-.055),corner(1,i,-.055),corner(1,i,.055),corner(-1,i,.055),metal,1);
        }
      }
      function glow(x,y,z,w,tint,gain=1,shaft=false) {
        const b = shaft ? shafts : auras;
        const pos = point(x,y,z);
        face(b,pos,pos,pos,pos,tint,gain);
        b.uv.push(-w,-w,w,-w,w,w,-w,w);
      }
      return {half:p.width*.5,point,box,brace,sign,glow};
    }

    // A tapered cantilever, brushed edges, glowing glass and an inset strip.
    function lamps(dist) {
      const {half,box,brace,glow} = station(dist);
      for (const s of [-1,1]) {
        const x = s*(half+.59), tip = x-1.85*s, tint=s>0?mint:rose;
        box(x,3.69,0,.33,7.5,.34,metal,1,base,.64);
        box(x,1.16,0,.59,2.5,.64,black,1,base,.74);
        box(x,2.39,0,.51,.15,.56,brass,1.16);
        box(x,4.37,-.16,.093,3.56,.054,tint,1.9);
        brace(x,6.59,tip,7.45,0,.22,steel);
        box(tip,7.40,0,1.65,.24,.57,black,1,base,.78);
        box(tip,7.23,0,1.42,.133,.47,tint,4);
        glow(tip,7.18,0,3.4,tint,1.1);
        glow(tip,7.22,0,1,tint,.82,true);
        brace(x,5.64,tip,7.44,0,.118,brass,1,detail);
        box(x,7.62,0,.33,.6,.33,steel,1,detail,.05);
        box(x,6.71,0,.35,.18,.39,brass,1,detail);
        box(tip,7.18,0,1.18,.067,.51,0xdafcff,3,detail);
      }
    }
    for(let d=0;d<track.total-6;d+=18) {
      lamps(d);
      // Separate blocks give frustum culling a chance on opposite straights.
      if ((d/18)%13===12 && d < track.total-35) flush();
    }
    flush();

    // Chevrons on the outside of a turn point into the new heading.
    for(let d=9;d<track.total;d+=9) {
      const turn=GR.wrapAngle(GR.pointAt(track,d+6).hd-GR.pointAt(track,d-6).hd);
      if (Math.abs(turn)<.206) continue;
      const {half,box,sign} = station(d);
      const s=turn<0?1:-1;
      const x=s*(half+1.53);
      const a=1.19*s;
      sign(s>0?'right':'left',x,2.48,0,4.92,1.41,a);
      for (const n of [-1,1]) box(x-n*Math.cos(a)*1.7,1.04,n*Math.sin(a)*1.7,.14,2,.135,steel);
    }

    const ads = works ?
      [[236,1],[51,1],[870,-1],[195,-1],[686,1],[739,-1],[131,1],[489,1],[34.95,-1],[276,-1]] :
      [[51,1],[887,1],[133,1],[203,-1],[236,1],[276,-1],[686,1],[626,1],[34.95,-1],[472,-1]];
    ads.forEach(function (spec,i) {
      const [dist,s]=spec, {half,sign,box,glow} = station(dist);
      const angle=s*.94, x=s*(half+4.46), h=i===8 ? 4.45 : 5.57+.79*(i%3);
      const tint=s>0?mint:rose;
      const w=i===8 ? 8.11 : 10.3, lat=Math.cos(angle)*w*.397, along=Math.sin(angle)*w*.397;
      for (const j of [-1,1]) {
        box(x-lat*j,(h-1)*.5,along*j,.25,h-1,.27,metal);
        box(x-lat*j,h-1.84,along*j,.33,.18,.33,tint,1.5,detail);
      }
      sign(i,x,h,0,w,.25*w,angle);
      glow(x,h-1.47,0,2.1,tint,.53);
    });

    function gantry(dist, key) {
      const {half,box,brace,sign,glow}=station(dist);
      const check = key==='split', start=key==='finish';
      const spread=half+1.42;
      const y=check?6.63:7.53;
      const span=check?7.1:half*1.72;
      const height=check?1.92:span*.146;
      box(0,y,0,spread*2,1.36,.65,black);
      for (const s of [-1,1]) {
        const x=s*spread, tint=s>0?mint:rose;
        box(x,4.02,0,1.42,8.15,1.54,metal,1,base,.68);
        box(x,1.62,0,1.68,3.36,1.83,black,1,base,.84);
        box(x,3.27,0,1.57,.24,1.75,brass);
        brace(x,4.6,x-s*3.7,y,0,.67,metal);
        brace(x,4.35,x-s*3.7,y-.25,-.36,.11,tint,2.65);
        for(const j of [-1,1]) box(x+j*.33,5.89,-.73,.1,4.87,.21,brass);
        box(x,5.65,-.735,.24,4.39,.21,tint,1.97);
        box(x,8.28,0,1.35,.38,1.51,brass);
        box(x,8.93,0,1.33,1.1,1.48,steel,1,base,.099);
        box(x,9.49,0,.23,.23,.23,tint,4);
        glow(x,9.49,0,2.58,tint,1.95);
        const h = y+(height*.5+.07)*s;
        box(0,h,0,spread*2,.22,1.24,steel);
        box(0,h,-.68,spread*2,.096,.133,s>0?amber:0xe9ffff,2.68);
        for(let a=0;a<3;a++) {
          const r = half + .55-a*.46;
          box(s*r,y,-.43,.23,1.19-a*.23,.11,tint,1.85);
        }
        for (const j of [-1,1]) {
          const top = y+height*.5+.12;
          const slopeStart = s*(half-.32);
          brace(slopeStart,top,0,top+.64,j*.37,.11,brass,1,detail);
          for(let k=1;k<=5;k++) {
            const r = slopeStart*(k/6);
            brace(r,top,r,top+.64*(1-k/6),j*.37,.08,steel,1,detail);
          }
        }
      }
      sign(key,0,y,-.51,span,height);
      sign(key,0,y,.51,span,height);
      if(start) {
        const bottom=y-height*.5-.54;
        box(0,bottom,0,5.47,.79,.68,black);
        for (let i=-2;i<=2;i++) {
          box(i,bottom,-.38,.67,.63,.18,steel,1);
          box(i,bottom,-.49,.49,.42,.11,0x27ff8a,1.85);
          glow(i,bottom,-.57,1.4,0x12ef60,.86);
        }
      }
    }
    gantry(0,'finish');
    gantry(works?76:62,'name');
    gantry(track.total*.33,'split');
    gantry(track.total*.66,'split');
    flush();

    // A pair of stepped bridge towers. Suspension cable height is measured
    // from the deck at each hanger so the span follows both track profiles.
    const samples = track.samples;
    const first = samples.findIndex(p=>p.zone==='bridge');
    const last = samples.findIndex((p,i)=>i>first && p.zone!=='bridge');
    if (first>=0 && last>first) {
      const begin = samples[first].dist, end = samples[last].dist;
      const offset = (end-begin)*.172, span=end-begin-offset*2;
      const west=begin+offset, east=end-offset;
      function tower(dist) {
        const {box,half,brace,glow} = station(dist);
        const towerX = half+1.96;
        for(const s of [-1,1]) {
          const x=s*towerX, tint=s>0?mint:rose;
          box(x,2.2,0,2.72,31.6,3.07,metal,1,base,.76);
          box(x,13.9,0,2.69,1.05,3.16,steel);
          box(x,18,0,2.65,1.18,3.19,steel);
          box(x,19.92,0,2.25,2.94,2.48,metal,1,base,.47);
          box(x,22.63,0,1.18,2.85,1.23,brass,1,base,.04);
          box(x,24.12,0,.28,.26,.28,amber,4);
          glow(x,24.12,0,2.9,amber,1.8);
          for(const side of [-1,1]) {
            box(x+side*.91,7.28,-1.44,.28,14.8,.48,steel);
            box(x+side*.91,7.28,-1.69,.115,13.2,.11,tint,2);
            const part=x+side*.75;
            box(part,16,-1.32,.42,2.97,.42,brass);
            box(part,19.23,-1.32,.38,1.44,.38,brass,1,base,.05);
            brace(x,9,x*.62,14,side*.56,.65,steel);
            brace(x*.62,14,0,16.4,side*.56,.65,steel);
          }
          box(x,7,-1.37,1.15,13.5,.28,black);
          box(x,7,-1.55,.32,12.55,.18,brass);
          box(x,16,-1.33,.66,2.81,.31,tint,1.62);
          glow(x,16,-1.57,2,tint,.85);
          brace(x,8.7,x*.62,13.7,-.92,.14,tint,2.7);
          brace(x*.62,13.7,0,16.18,-.92,.14,tint,2.7);
          box(.805*x,15.5,0,.34,4.1,.94,steel);
          brace(x*.5,14.55,x*.5,17.1,0,.19,steel,1,detail);
          brace(x*.69,14.2,x*.69,17.1,0,.19,steel,1,detail);
        }
        box(0,17.07,0,towerX*2,1.08,1.44,metal);
        box(0,17.64,0,towerX*2,.21,1.87,brass);
        box(0,17.15,-.79,towerX*2,.12,.15,amber,1.6);
        box(0,17,0,1.94,1.97,2,steel);
        box(0,18.66,0,1.78,1.83,1.82,brass,1,base,.04);
        box(0,17,-1.1,.32,1.43,.21,amber,2.3);
        box(0,17,-1.1,1.12,.32,.21,amber,2.3);
        glow(0,17,-1.31,2.76,amber,1.42);
      }
      tower(west); tower(east);
      for (const s of [-1,1]) {
        const x=s*(samples[first].width*.5+1.96);
        const tint=s>0?mint:rose;
        let prev=null;
        const segments=[[begin,west,9],[west,east,Math.ceil(span/4)],[east,end-.45,9]];
        segments.forEach(function (segment, k) {
          const [a,b,n]=segment;
          for (let i=0;i<=n;i++) {
            if (k>0 && i===0) continue;
            const u=i/n;
            const h=k===1 ? 7.2+10.84*Math.pow(2*u-1,2) : 1.21+16.83*Math.pow(k===0?u:1-u,1.4);
            const {point,box,glow}=station(a+(b-a)*u);
            const rail = [point(x,h-.09,0),point(x,h+.09,0),
                          point(x-.09,h,0),point(x+.09,h,0)];
            if (prev) {
              face(base,prev[0],rail[0],rail[1],prev[1],brass,1.2);
              face(base,prev[2],rail[2],rail[3],prev[3],steel,1.3);
            }
            prev=rail;
            box(x,h*.5,0,.087,h,.087,steel);
            box(x-s*.79,.05,0,1.9,.23,.43,metal);
            box(x,h,0,.28,.28,.28,tint,3);
            if (i%2===0) glow(x,h,0,1.58,tint,1.43);
            if (i%4===0) box(x*.87,-6.48,0,1.18,13,1.64,metal,1,detail);
          }
        });
      }

      const ripples=document.createElement('canvas');
      ripples.width=512; ripples.height=128;
      const pen=ripples.getContext('2d');
      pen.fillStyle=works?'#0b3031':'#112645'; pen.fillRect(0,0,512,128);
      for(let j=0;j<1450;j++){
        pen.fillStyle=[mint,rose,'#deb886','#071126'][j%4];
        pen.globalAlpha=(.12+.095*Math.sin(j*83.21));
        pen.fillRect((j*29.372)%512,(j*87.75)%128,7+Math.sin(j*12.108)*6,1.2);
      }
      const waterTex=new T.CanvasTexture(ripples);
      waterTex.colorSpace=T.SRGBColorSpace;
      waterTex.wrapS=waterTex.wrapT=T.RepeatWrapping;
      waterTex.repeat.set(4,6);
      const water=new T.Mesh(new T.PlaneGeometry(end-begin+24,61),
        new T.MeshBasicMaterial({map:waterTex}));
      water.rotation.x=-Math.PI/2;
      water.position.set(0,-.25,samples[first].z);
      water.name='Harbor';
      scene.add(water);
    }
    flush();
    finish(boards,letteringMat,'Track lettering');

    // Single-pass camera-facing light volumes with a soft penumbra and
    // separate lamp cores. Opaque objects clip each at the depth buffer.
    function atmosphere(volume) {
      return new T.ShaderMaterial({
        transparent:true, depthWrite:false, blending:T.AdditiveBlending, vertexColors:true,
        defines:volume ? {VOLUME:1} : {},
        vertexShader:`
          varying vec2 vUV;
          varying vec3 vColor;
          varying float vAlpha;
          void main(){
            vec4 eye=modelViewMatrix*vec4(position,1.);
            float d=-eye.z;
            vUV=sign(uv);
            vColor=color;
            #ifdef VOLUME
              float fall=.5-.5*vUV.y;
              eye.xyz+=mat3(viewMatrix)*vec3(0.,-fall*7.2,0.);
              vUV.x*=.73+fall*3.05;
              eye.x+=vUV.x;
              vAlpha=(1.-smoothstep(56.,115.,d))*smoothstep(1.,5.,d);
            #else
              eye.xy+=uv;
              vAlpha=(1.-smoothstep(65.,154.,d))*smoothstep(.2,3.,d);
            #endif
            if(d<=0. || d>155.) eye=vec4(0.,0.,5.,1.);
            gl_Position=projectionMatrix*eye;
          }`,
        fragmentShader:`
          varying vec2 vUV;
          varying vec3 vColor;
          varying float vAlpha;
          void main(){
            #ifdef VOLUME
              float y=clamp(vUV.y*.5+.5,0.,1.);
              float radius=abs(vUV.x)/(.73+3.05*(1.-y));
              float softness=1.-smoothstep(.02,.97,radius);
              float alpha=(.087*y+.191*y*y)*softness*vAlpha;
            #else
              float radius=length(vUV);
              float soft=1.-smoothstep(0.,.99,radius);
              float core=1.-smoothstep(0.,.3,radius);
              float streak=(1.-smoothstep(.0,.043,abs(vUV.y)))*soft;
              float alpha=vAlpha*(.18*soft*soft+.53*core*core+.23*streak);
            #endif
            gl_FragColor=vec4(vColor,alpha);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      });
    }
    finish(auras,atmosphere(false),'Lamp glow');
    const cones=finish(shafts,atmosphere(true),'Rain-lit shafts');
    // All GPU allocations are standard scene-owned geometries/materials/maps.
    return {
      setQuality:function(q) {
        for(const block of steelwork) block.geometry.setDrawRange(0,q.level>0 ? Infinity : block.userData.simpleCount);
        cones.visible=q.level>0;
      },
      dispose:function() { steelwork.length=0; }
    };
  };
})(window);
