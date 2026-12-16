/* Wet circuit. Track coordinates are metres, across then along the strip.
   Reflections combine a mobile analytic lamp model with projected scenery on High. */
(function (GR, T) {
  'use strict';

  // Four seamless fields in one texture. Keep generation out of the frame loop.
  var atlas;
  GR.surfaceNoise = function () {
    if (!atlas) {
      var N = 256, mask = N - 1, data = new Uint8Array(N*N*4);
      var seed = 5959;
      function rand() { seed = (Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296; }
      var grid = new Float32Array(N*N);
      for (var n=0; n<grid.length; ++n) grid[n] = rand();
      function noise(x,y,step) {
        var i=x&-step, j=y&-step, k=(i+step)&mask, l=(j+step)&mask;
        var a=(x-i)/step, b=(y-j)/step;
        a=a*a*(3-2*a); b=b*b*(3-2*b);
        return (grid[j*N+i]*(1-a)+grid[j*N+k]*a)*(1-b)+(grid[l*N+i]*(1-a)+grid[l*N+k]*a)*b;
      }
      for (var y=0; y<N; ++y) for (var x=0; x<N; ++x) {
        var off=(x+y*N)*4, v=0;
        for (var s=64;s>=1;s>>=1) v+=noise(x,y,s)*Math.sqrt(s);
        data[off]=Math.min(255, v*255/24.9);
        data[off+1]=255*rand();
        data[off+2]=255*(noise(x,y,4)*.6+noise(x,y,2)*.4);
        data[off+3]=255*(noise(x,y,16)*.7+noise(x,y,8)*.3);
      }
      atlas=new T.DataTexture(data,N,N,T.RGBAFormat);
      atlas.generateMipmaps=true;
      atlas.minFilter=T.LinearMipmapLinearFilter;
      atlas.magFilter=T.LinearFilter;
      atlas.wrapS=atlas.wrapT=T.RepeatWrapping;
      atlas.needsUpdate=true;
    }
    return atlas;
  };

  function makeBarrier(plant) {
    var c=document.createElement('canvas'); c.width=1024; c.height=256;
    var g=c.getContext('2d');
    function rect(x,y,w,h,color) { g.fillStyle=color; g.fillRect(x,y,w,h); }
    function panel(x,y,w,h,d,color) {
      g.beginPath(); g.moveTo(x+d,y); g.lineTo(x+w-d,y); g.lineTo(x+w,y+d);
      g.lineTo(x+w,y+h-d); g.lineTo(x+w-d,y+h); g.lineTo(x+d,y+h);
      g.lineTo(x,y+h-d); g.lineTo(x,y+d); g.closePath(); g.fillStyle=color; g.fill();
    }
    var hue=plant?['#59ffbc','#ff913a']:['#39e4ff','#ff4d7c'];
    for (var l=0;l<2;l++) {
      g.save(); g.translate(0,l*128);
      var grad=g.createLinearGradient(0,0,0,128);
      ['#657591','#21314b','#132038','#151d2f','#060e1d'].forEach(function(v,i){grad.addColorStop(i/4,v);});
      rect(0,0,1024,128,grad);
      rect(0,3,1024,4,hue[l]); rect(0,4,1024,1,'#efffff');
      rect(0,13,1024,2,'#060e1a'); rect(0,103,1024,4,'#10131c');
      for(var i=0;i<4;i++) {
        var x=i*256;
        rect(x,8,2,120,'#070d1c');rect(x+2,8,2,112,'#35435e');
        panel(x+14,28,230,60,9,'#48526b');panel(x+14,26,230,60,9,'#090f1e');
        panel(x+17,30,224,54,6,'#1b2840');
        if(i===0) {
          for(var j=0;j<8;j++){
            g.fillStyle=hue[l];g.globalAlpha=.83;
            var a=x+31+j*25;
            g.beginPath();g.moveTo(a,76);g.lineTo(a+15,76);g.lineTo(a+31,38);g.lineTo(a+16,38);g.fill();
          }
          g.globalAlpha=1;
        } else if (i===2) {
          for(var u=0;u<8;u++) rect(x+33,37+u*5,189,2,'#070f1b');
          rect(x+96,69,64,3,hue[l]);
        } else {
          for(var t=0;t<2;t++) {
            panel(x+26+t*188,44,13,24,3,hue[l]); rect(x+28+t*188,48,9,16,'#e7ffff');
          }
          rect(x+58,52,139,8,'#0b1528');
        }
        rect(x+36,113,184,3,hue[l]);
      }
      g.restore();
    }
    var map=new T.CanvasTexture(c);
    map.colorSpace=T.SRGBColorSpace; map.wrapS=T.RepeatWrapping; map.anisotropy=4;
    return map;
  }

  function geometry(data) {
    var g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(data.p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(data.u,2));
    if(data.a) g.setAttribute('roadFrame',new T.Float32BufferAttribute(data.a,3));
    g.setIndex(data.i);return g;
  }
  function quad(data) {
    var j=data.p.length/3-4;
    data.i.push(j,j+1,j+2,j,j+2,j+3);
  }
  GR.buildRoad=function(scene,track){
    var plant=track.id==='halogen';
    var S=track.samples, road={p:[],u:[],a:[],i:[]}, wall={p:[],u:[],i:[]};
    var deck={p:[],u:[],i:[]};
    function node(out,s,d,sign,inset,height,v) {
      var w=s.width*.5, lat=sign*(w+inset);
      out.p.push(s.x+s.rx*lat,s.y+height,s.z+s.rz*lat);
      if (out.a) {
        out.u.push(lat,d);out.a.push(s.rx,s.rz,w);
      } else out.u.push(d/12,v);
    }
    for(var i=0;i<S.length;i++){
      var a=S[i], b=S[(i+1)%S.length], d=a.dist, e=b.dist||track.total;
      node(road,a,d,-1,0,0);node(road,a,d,1,0,0);
      node(road,b,e,1,0,0);node(road,b,e,-1,0,0);quad(road);
      for(var side=-1;side<=1;side+=2) {
        var h=a.zone==='bridge'?.94:1.30, h2=b.zone==='bridge'?.94:1.30;
        var v=side===1?.5:0;
        node(wall,a,d,side,0,-.06,v+.006);node(wall,a,d,side,.08,h,v+.496);
        node(wall,b,e,side,.08,h2,v+.496);node(wall,b,e,side,0,-.06,v+.006);quad(wall);
        node(wall,a,d,side,.08,h,v+.464);node(wall,a,d,side,.56,h,v+.496);
        node(wall,b,e,side,.56,h2,v+.496);node(wall,b,e,side,.08,h2,v+.464);quad(wall);
        node(deck,a,d,side,.56,h,0);node(deck,a,d,side,.56,-.8,1);
        node(deck,b,e,side,.56,-.8,1);node(deck,b,e,side,.56,h2,0);quad(deck);
        if(a.y<1) {
          node(deck,a,d,side,0,-.05,0);node(deck,a,d,side,12,-.05,1);
          node(deck,b,e,side,12,-.05,1);node(deck,b,e,side,0,-.05,0);quad(deck);
        }
      }
    }
    var rail=new T.Mesh(geometry(wall),new T.MeshBasicMaterial({map:makeBarrier(plant),side:T.DoubleSide}));
    var sidewalk=new T.Mesh(geometry(deck),new T.MeshBasicMaterial({color:0x172235,side:T.DoubleSide}));
    scene.add(rail,sidewalk);
    var uniforms={
      uSurface:{value:GR.surfaceNoise()}, uClock:{value:0}, uHead:{value:new T.Vector4()},
      uLeft:{value:new T.Color(plant?0x3affaf:0x36edff)},
      uRight:{value:new T.Color(plant?0xff8440:0xff487b)},
      uFog:{value:scene.fog.color}, uDensity:{value:scene.fog.density},
      uMirror:{value:null},uReflection:{value:new T.Matrix4()},uWet:{value:0},uRipples:{value:1}
    };
    var mat=new T.ShaderMaterial({
      side:T.DoubleSide, uniforms:uniforms,
      vertexShader:`
        attribute vec3 roadFrame;
        uniform mat4 uReflection;
        varying vec4 vP, vMirror;
        varying vec2 vUv, vRight;
        void main(){
          vP=vec4(position,roadFrame.z); vRight=roadFrame.xy; vUv=uv;
          vMirror=uReflection*vec4(position,1.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec4 vP, vMirror;
        varying vec2 vUv,vRight;
        uniform sampler2D uSurface, uMirror;
        uniform vec3 uLeft,uRight,uFog;
        uniform float uClock,uDensity,uWet,uRipples;
        uniform vec4 uHead;
        float line(float d,float w,float aa) {return 1.-smoothstep(w-aa,w+aa,abs(d));}
        float lobe(float x) {return 1./(1.+x*x);}
        // Project the direction to a virtual row of bulbs below the road.
        float lamps(vec2 ray, float edge, float side, float jitter, float dist) {
          float lateral=ray.x*side;
          float span=(edge-1.1)/max(.12,lateral);
          float along=vUv.y+ray.y*span;
          float error=mod(along+9.+jitter,18.)-9.;
          float facing=smoothstep(-.12,.3,lateral);
          float hot=lobe(error*1.9)*.72+lobe(error*.52)*.31;
          return facing*hot*lobe((span-6.)*.085)*(.55+.45*smoothstep(0.,6.,dist));
        }
        void main(){
          vec3 delta=vP.xyz-cameraPosition;
          float dist=length(delta);
          vec2 r=normalize(vRight);
          vec2 dir=vec2(dot(delta.xz,r),dot(delta.xz,vec2(-r.y,r.x)))/max(length(delta.xz),.01);
          float x=vUv.x, y=vUv.y, edge=vP.w-abs(x);
          float aa=clamp(.0018*dist,.012,.33);
          vec4 n=texture2D(uSurface,vUv*vec2(.11,.14));
          vec4 rip=texture2D(uSurface,vUv*vec2(.063,.37)+.2);
          float grit=texture2D(uSurface,vUv*.38).g;
          float pools=smoothstep(.31,.62,n.r+.35*(rip.r-.5)+.13*(grit-.5));
          float breakup=clamp(.7+(rip.b-.5)*1.7+(n.g-.5)*.6,.1,1.4);
          float scatter=(rip.b-.5)*1.4+(rip.g-.5)*.9+(n.a-.5)*1.2;
          float jitter=scatter*(1.65-pools);
          float fresnel=1.-clamp(abs(delta.y)/max(dist,.01),0.,1.);
          float wet=(.32+.68*pools)*breakup*(.35+.65*fresnel);
          float trackMark=1.-.34*line(abs(abs(x)-3.1)-.89,.15,.15);
          vec3 col=vec3(.013,.021,.039)*(.50+n.a+grit*.55)*trackMark;
          col+=vec3(.025,.047,.083)*wet;
          float L=lamps(dir,vP.w-x,1.,jitter,dist);
          float R=lamps(dir,vP.w+x,-1.,jitter,dist);
          float pulse=.75+.25*sin(y*.349066+1.25);
          vec3 edgeLight=x>0.?uLeft:uRight;
          col+=edgeLight*(.3*exp(-max(edge,0.)*.73)*pulse+ .17*lobe((edge-1.9+jitter*.18)*1.9))*(.28+wet);
          col+=(uLeft*L+uRight*R)*(.13+1.45*wet);
          float glass=step(.54,rip.a)*rip.r*step(.52,n.a);
          col+=mix(uRight,uLeft,smoothstep(-4.,4.,x))*(.035+.14*glass)*wet;
          if(uWet>.001 && vMirror.w>.01) {
            vec2 tc=vMirror.xy/vMirror.w*.5+.5;
            tc+=vec2((n.b-.5)*.012,jitter*.044)*(1.22-.76*pools);
            float fade=smoothstep(0.,.08,min(min(tc.x,tc.y),min(1.-tc.x,1.-tc.y)));
            vec3 reflection=texture2D(uMirror,clamp(tc,.001,.999)).rgb;
            col+=min(reflection,vec3(2.5))*uWet*fade*(.06+.54*wet);
          }
          // A rain impact expands then vanishes. Cell offsets stop neighboring
          // puddles from rippling in sync. Skip entirely on the lowest setting.
          if(uRipples>.5 && dist<20.){
            vec2 cell=vUv*1.25;
            vec4 randomCell=texture2D(uSurface,(floor(cell)+.5)/256.,-8.);
            float age=fract(uClock*(.83+randomCell.r)+randomCell.g);
            vec2 offset=fract(cell)-.5-(randomCell.ba-.5)*.6;
            float ring=1.-smoothstep(.012,.042,abs(length(offset)-age*.245));
            col+=vec3(.13,.22,.27)*ring*(1.-age)*pools*(1.-smoothstep(9.,20.,dist));
          }
          vec2 fromCar=vP.xz-uHead.xy;
          float f=dot(fromCar,uHead.zw), side=abs(dot(fromCar,vec2(uHead.w,-uHead.z)));
          float head=smoothstep(.9,3.,f)*(1.-smoothstep(5.,21.,f))*lobe((side-.83)*2.4/(1.+max(f,0.)*.38));
          col+=vec3(.094,.146,.173)*head*(.7+.3*breakup);
          float paint=line(edge-.80,.067,aa)+line(edge-.57,.025,aa*.8);
          paint+=line(x,.085,aa)*(1.-smoothstep(1.9,2.15,abs(mod(y+6.,12.)-6.)));
          float curb=1.-smoothstep(.30-aa,.30+aa,edge);
          vec3 ink=mix(vec3(.48,.61,.69),vec3(.78,.12,.045),step(1.5,mod(y,3.))*curb);
          float check=step(y,2.4); float tile=mod(floor((x+vP.w)/.8)+floor(y/.8),2.);
          paint=max(paint,curb);
          if(check>.5){ ink=mix(vec3(.006,.009,.012),vec3(.68,.76,.82),tile);paint=1.; }
          float grid=abs(mod(y-3.5,9.)-4.5);
          float slot=abs(abs(x)-3.15);
          float gridLine=max(line(grid,.058,aa)*step(slot,1.6),line(slot-1.6,.048,aa)*step(grid,.95));
          paint=max(paint,gridLine*step(10.,y)*step(y,39.));
          float wear=smoothstep(.05,.36,.55*n.a+.45*grit);
          col=mix(col,ink*(.48+.38*grit)+col*.36,clamp(paint,0.,1.)*wear);
          col=mix(col,uFog,1.-exp(-dist*dist*uDensity*uDensity));
          gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    var surface=new T.Mesh(geometry(road),mat);
    surface.name='Rain-polished asphalt';
    scene.add(surface);
    return { mesh:surface, uniforms:uniforms,
      setQuality:function(q){uniforms.uRipples.value=q.level;},
      update:function(ctx,clock) {
        uniforms.uClock.value=clock;
        uniforms.uHead.value.set(ctx.px,ctx.pz,ctx.headlight?Math.sin(ctx.yaw):0,ctx.headlight?Math.cos(ctx.yaw):0);
      }
    };
  };
})(window.GR,window.THREE);
