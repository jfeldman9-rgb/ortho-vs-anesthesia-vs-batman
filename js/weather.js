/* Sky, searchlight, gusts, vent plumes and rain. No skybox downloads. */
(function(GR,T) {
  'use strict';
  function signalMask(){
    var canvas=document.createElement('canvas'); canvas.width=canvas.height=256;
    var g=canvas.getContext('2d');
    g.translate(128,128);
    // An original flying creature with bent, fingered wings and a forked tail.
    g.fillStyle='white'; g.strokeStyle='rgba(0,0,0,.38)';g.lineWidth=2;
    for(var wing=0;wing<2;wing++){
      g.beginPath();g.moveTo(-1,-19);g.lineTo(5,-18);g.lineTo(12,-31);
      g.lineTo(12,-9);g.quadraticCurveTo(25,-16,39,-38);
      g.lineTo(52,-45);g.bezierCurveTo(66,-46,94,-34,111,-14);
      g.quadraticCurveTo(77,-22,76,12);g.quadraticCurveTo(53,-1,45,26);
      g.quadraticCurveTo(23,11,16,43);g.lineTo(8,36);g.lineTo(-1,57);g.fill();
      [16,45,76].forEach(function(x) {
        g.beginPath();g.moveTo(52,-39);g.quadraticCurveTo(50,-26,x,x===16?43:x===45?26:12);g.stroke();
      });
      g.scale(-1,1);
    }
    return new T.CanvasTexture(canvas);
  }

  function buildSky(scene,industrial) {
    var mask=signalMask();
    var uniforms={
      uField:{value:GR.surfaceNoise()},uSignal:{value:mask},uT:{value:0},
      uHaze:{value:scene.fog.color},uPlant:{value:industrial?1:0}
    };
    var sky=new T.Mesh(new T.SphereGeometry(460,24,14),new T.ShaderMaterial({
      uniforms:uniforms,side:T.BackSide,depthWrite:false,
      vertexShader:`
        varying vec3 vDir;
        void main(){
          vDir=position;
          gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
          gl_Position.z=gl_Position.w;
        }`,
      fragmentShader:`
        varying vec3 vDir;
        uniform vec3 uHaze;
        uniform float uT,uPlant;
        uniform sampler2D uField,uSignal;
        void main(){
          vec3 d=normalize(vDir);
          float elev=max(.0,d.y);
          vec2 p=d.xz/(elev+.17)*.195;
          vec4 f=texture2D(uField,p+vec2(uT*.0017,0.));
          vec4 f2=texture2D(uField,p*2.05+vec2(f.r*.19,uT*.0029));
          float clouds=smoothstep(.25,.76,.64*f.r+.31*f2.r+.13*f2.a);
          vec3 ink=mix(vec3(.025,.043,.104),vec3(.012,.065,.086),uPlant);
          vec3 col=mix(uHaze,ink*(.30+clouds*1.1),smoothstep(.0,.55,elev));
          vec3 urban=mix(vec3(.22,.065,.106),vec3(.23,.096,.039),uPlant);
          col+=urban*(.27+clouds*.69)*exp(-elev*7.)*smoothstep(-.09,.12,elev);
          vec3 axis=normalize(vec3(1.,.326,.116+.015*sin(uT*.126)));
          vec3 right=normalize(cross(axis,vec3(0.,1.,0.)));
          vec2 v=vec2(dot(d,right),dot(d,cross(right,axis)));
          float front=smoothstep(.6,.9,dot(d,axis));
          v.y*=1.10;
          float beam=smoothstep(-.39,-.01,v.y)*(1.-smoothstep(-.06,.018,v.y));
          float width=max(.001,.079+.16*v.y);
          float falloff=1.-smoothstep(.08,.96,abs(v.x-v.y*.54)/width);
          float power=beam*falloff*(.12+.15*clouds);
          float r=length(v)*10.;
          float halo=exp(-3.0*r*r)*.31+exp(-.55*r*r)*.115;
          float face=1.-smoothstep(.88,1.05,r+(f2.r-.5)*.09);
          float bat=texture2D(uSignal,clamp(v*5.7+.5,0.,1.)).a;
          vec3 icy=vec3(.65,.85,1.0);
          col+=icy*front*(power+halo)*(.29+clouds);
          col=mix(col,icy*(.62+clouds*.85+f2.a*.15),face*front);
          col=mix(col,ink*.43+icy*.038*clouds,bat*face*front*.98);
          float moon=length(d-normalize(vec3(-.68,.36,-.64)));
          col+=icy*(.2*exp(-7.*moon)+1.2*(1.-smoothstep(.059,.063,moon)))*(.22+.74*clouds);
          gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }));
    sky.name='Storm deck and rookery beacon';sky.frustumCulled=false;sky.renderOrder=12;
    scene.add(sky);
    return {mask:mask,uniforms:uniforms};
  }
  function rainSheet(scene,rnd) {
    var g=new T.BufferGeometry(), pos=[], data=[], max=1800;
    for(var i=0;i<max;i++){
      var x=(rnd()-.5)*44,z=(rnd()-.5)*44,y=rnd()*19;
      var l=.29+rnd()*.42, speed=19+rnd()*12, opacity=.04+.26*rnd();
      pos.push(x,y,z,x,y,z);
      data.push(speed,opacity*.12,0,speed,opacity,l);
    }
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('fall',new T.Float32BufferAttribute(data,3));
    var sheet=new T.LineSegments(g,new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{uT:{value:0}},
      vertexShader:`
        attribute vec3 fall;
        uniform float uT;
        varying float vA;
        void main(){
          vec3 p=mod(position+vec3(1.8,-fall.x,-2.9)*uT-cameraPosition,vec3(44.,19.,44.))-vec3(22.,7.,22.);
          vA=fall.y*smoothstep(1.6,6.,length(p))*(1.-smoothstep(13.,21.,length(p)));
          if(abs(p.x)>21.8||abs(p.z)>21.8||p.y>11.1||p.y< -6.1) vA=0.;
          gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p+fall.z*vec3(.08,-1.,-.12)),1.);
        }`,
      fragmentShader:`
        varying float vA;
        void main(){
          gl_FragColor=vec4(.46,.65,.9,vA);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }));
    sheet.frustumCulled=false; sheet.name='Gusts';sheet.renderOrder=8;scene.add(sheet);
    return sheet;
  }
  function steamVents(scene,track,rnd) {
    var metal=new T.MeshStandardMaterial({color:0x46526a,roughness:.72,metalness:.4});
    var count=Math.floor(track.total/39),g=new T.BufferGeometry(),pos=[],data=[];
    var vents=new T.InstancedMesh(new T.CylinderGeometry(.54,.68,1.55,12),metal,count);
    var grilles=new T.InstancedMesh(new T.CylinderGeometry(.48,.48,.11,12),new T.MeshBasicMaterial({color:0xff9464}),count);
    var matrix=new T.Matrix4(), jets=[];
    for(var i=0;i<count;i++){
      var p=GR.pointAt(track,10+39*i),side=i%2?1:-1;
      var x=p.x+p.rx*(p.width/2+1.45)*side,z=p.z+p.rz*(p.width/2+1.45)*side;
      vents.setMatrixAt(i,matrix.makeTranslation(x,p.y+.74,z));
      grilles.setMatrixAt(i,matrix.makeTranslation(x,p.y+1.495,z));
      jets.push({x:x,z:z,y:p.y+1.51});
    }
    for(var n=0;n<9;n++) for(var j=0;j<count;j++) {
      var a=jets[j];
      pos.push(a.x,a.y,a.z);data.push((n+rnd())/9,rnd(),rnd());
    }
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('drift',new T.Float32BufferAttribute(data,3));
    var plumes=new T.Points(g,new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{uT:{value:0},uSize:{value:1},uSmoke:{value:GR.surfaceNoise()}},
      vertexShader:`
        uniform float uT,uSize;
        attribute vec3 drift;
        varying float vA;
        varying vec2 vU;
        void main(){
          float age=fract(drift.x+uT*(.37+.08*drift.z));
          vec3 p=position+vec3(age*(drift.y*2.-.35)+sin(5.*age+drift.z*9.)*.23,age*5.,age*(drift.z-1.1));
          vec4 mv=viewMatrix*vec4(p,1.);
          vA=.25*(1.-age)*smoothstep(0.,.12,age)*(1.-smoothstep(30.,88.,-mv.z));
          vU=drift.yz+vec2(age*.25,0.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp(uSize*projectionMatrix[1][1]*(.62+age*1.85)/max(1.,-mv.z),1.,180.);
        }`,
      fragmentShader:`
        varying float vA;
        varying vec2 vU;
        uniform sampler2D uSmoke;
        void main(){
          float s=texture2D(uSmoke,vU+gl_PointCoord*.56).r;
          float a=(1.-smoothstep(.02,.49,length(gl_PointCoord-.5)))*s*vA;
          gl_FragColor=vec4(.57,.78,1.,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }));
    plumes.renderOrder=6;scene.add(vents,grilles,plumes);
    return plumes;
  }
  GR.buildWeather=function(scene,track,rnd) {
    var sky=buildSky(scene,track.id==='halogen'), drops=rainSheet(scene,rnd), vents=steamVents(scene,track,rnd);
    return {
      setQuality:function(q){
        drops.geometry.setDrawRange(0,Math.min(q.rain,1800)*2);
        vents.geometry.setDrawRange(0,Math.min(q.steam,vents.geometry.attributes.position.count));
        vents.visible=q.steam>0;
      },
      update:function(ctx,t) {
        sky.uniforms.uT.value=t;
        drops.material.uniforms.uT.value=t;
        vents.material.uniforms.uT.value=t;
        vents.material.uniforms.uSize.value=ctx.height;
      },
      dispose:function(){sky.mask.dispose();}
    };
  };
})(window.GR,window.THREE);
