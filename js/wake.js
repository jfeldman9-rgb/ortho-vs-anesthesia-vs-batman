/* Visuals consume a read-only race snapshot. All racers share one streak buffer. */
(function(GR,T) {
  'use strict';
  GR.buildWake=function(scene,rnd){
    var capacity=320, pool=[], cursor=0, order=[];
    var geometry=new T.BufferGeometry();
    var positions=new T.BufferAttribute(new Float32Array(capacity*12),3).setUsage(T.DynamicDrawUsage);
    var colors=new T.BufferAttribute(new Float32Array(capacity*16),4).setUsage(T.DynamicDrawUsage);
    var shape=[];
    for(var i=0;i<capacity;i++){
      order.push(i*4,i*4+1,i*4+2,i*4+2,i*4+3,i*4);
      shape.push(-1,0,1,0,1,1,-1,1);
      pool.push({age:2,life:0});
    }
    geometry.setAttribute('position',positions);geometry.setAttribute('tint',colors);
    geometry.setAttribute('uv',new T.Float32BufferAttribute(shape,2));geometry.setIndex(order);
    var mesh=new T.Mesh(geometry,new T.ShaderMaterial({
      side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`
        attribute vec4 tint;
        varying vec4 vTint;
        varying vec2 vUv;
        void main(){
          vTint=tint;vUv=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec4 vTint;
        varying vec2 vUv;
        void main(){
          float center=1.-abs(vUv.x);
          float glow=center*center;
          float a=glow*(1.-vUv.y);
          gl_FragColor=vec4(vTint.rgb*(.84+glow*.45)+glow*glow*.08,a*vTint.a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }));
    mesh.renderOrder=7;mesh.frustumCulled=false;mesh.visible=false;mesh.name='Tire spray, sparks and overdrive';scene.add(mesh);
    var t=0, used=0, shade=new T.Color(), jet=new T.Vector3(), lastRace=null;
    function strip(x,y,z,x2,y2,z2,rx,ry,rz,scale,r,g,b,opacity){
      if(used>=capacity)return;
      var j=used*4;
      positions.setXYZ(j,x-rx,y-ry,z-rz);positions.setXYZ(j+1,x+rx,y+ry,z+rz);
      positions.setXYZ(j+2,x2+rx*scale,y2+ry*scale,z2+rz*scale);positions.setXYZ(j+3,x2-rx*scale,y2-ry*scale,z2-rz*scale);
      for(var a=0;a<4;a++)colors.setXYZW(j+a,r,g,b,opacity);
      used++;
    }
    function spawn(car,sgn,spark,side,fx,fz) {
      var s=pool[cursor++%capacity], lateral=sgn*(side?1.32:.94),back=side?0:-1.31;
      s.spark=spark;s.age=0;s.life=spark?.22+.2*rnd():.16+.18*rnd();
      s.x=car.x+lateral*fz+back*fx; s.z=car.z-lateral*fx+back*fz;
      s.y=car.built.group.position.y+(side?.54:.19);s.floor=s.y-.18;
      var w=(side?-1:1)*sgn*(.3+rnd())*(spark?5:1.55), f=spark?5+rnd()*10:1+rnd()*3;
      s.dx=w*fz-f*fx; s.dz=-w*fx-f*fz;s.dy=spark?1+rnd()*4:.35+rnd()*1.55;
      s.w=spark?.023+rnd()*.038:.07+rnd()*.08;s.alpha=spark?1:.13;
      s.r=spark?2:.28; s.g=spark?.14+rnd()*.75:.57;s.b=spark?.028:.74;
    }
    return function update(ctx,dt,quality){
      var cars=ctx.cars;
      if(!cars||ctx.menu||ctx.state==='countdown'||lastRace!==cars){
        mesh.visible=false;lastRace=cars;
        for(var i=0;i<capacity;i++)pool[i].age=2;
        return;
      }
      if(ctx.state==='pause')return;
      t+=dt;used=0;
      for(var k=0;k<cars.length;k++){
        var c=cars[k];
        var dx=c.x-ctx.camX,dz=c.z-ctx.camZ;
        if(dx*dx+dz*dz>2400)continue;
        var fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);
        if(c.boostT>0){
          var jets=c.built.jets||[[-.6,.49,-1.7],[.6,.49,-1.7]];
          shade.setHex(c.built.racer.colors.glow);
          c.built.group.updateMatrixWorld();
          for(var j=0;j<jets.length;j++){
            jet.fromArray(jets[j]).applyMatrix4(c.built.group.matrixWorld);
            var length=2.35+Math.min(2.0,c.speed*.043)+.25*Math.cos(t*54+j);
            var x2=jet.x-fx*length-c.vx*.018,z2=jet.z-fz*length-c.vz*.018;
            var y2=jet.y+.045+c.built.group.rotation.x*length;
            var w=c.boss?.5:.29;
            strip(jet.x,jet.y,jet.z,x2,y2,z2,fz*w,.01,-fx*w,1.9,shade.r*1.85,shade.g*1.85,shade.b*1.85,.82);
            strip(jet.x,jet.y,jet.z,x2,y2,z2,0,w*.81,0,.11,shade.r*3+.015,shade.g*3+.015,shade.b*3+.015,.92);
            strip(jet.x,jet.y,jet.z,x2,y2,z2,fz*.077,0,-fx*.077,.4,1.6,2,2,1);
          }
        }
        if(c.sawT>0){
          // Spin arc follows either Ortho driver, including the pickup.
          for(var j=0;j<24;j++){
            var a=t*7+j*Math.PI/12,b=a+.265;
            var radius=c.radius+.53;
            var height=c.built.group.position.y+.62;
            strip(c.x+Math.sin(a)*radius,height,c.z+Math.cos(a)*radius,
                  c.x+Math.sin(b)*radius,height,c.z+Math.cos(b)*radius,
                  .055*Math.sin(a),.085,.055*Math.cos(a),1.45,2.5,.41,.028,1.);
          }
        }
        if(!quality.level&&!c.isPlayer)continue;
        var wall=c.scrapeCd>.08, struck=c.wasHit>1.18;
        var spark=c.drifting||wall||struck;
        if(!spark&&c.speed<13)continue;
        var count=(spark?6:2)*(quality.level===0?.5:1)*(c.isPlayer?1:.5)*Math.min(2,dt*60);
        for(var b=0;b<count;b++){
          if(b+1>count&&rnd()>count-b)break;
          var sign=wall?Math.sign(c.lateral):(rnd()<.5?-1:1);
          spawn(c,sign,spark,wall,fx,fz);
        }
      }
      for(var p=0;p<capacity;p++){
        var s=pool[p];
        if(s.age>=s.life)continue;
        s.age+=dt;
        var fade=Math.max(0,1-s.age/s.life),time=s.spark?.052:.12;
        if(s.y<s.floor&&s.dy<0) {s.dy*=-.46;s.y=s.floor;}
        var x=s.x,y=s.y,z=s.z;
        strip(x,y,z,x-s.dx*time,y-s.dy*time,z-s.dz*time,s.w*.62,s.w,-s.w*.31,s.spark?.12:1.5,s.r,s.g,s.b,s.alpha*fade);
        s.x+=s.dx*dt;s.z+=s.dz*dt;s.y+=s.dy*dt;s.dy-=dt*(s.spark?17:4);
      }
      mesh.visible=used>0;
      if(used){
        geometry.setDrawRange(0,used*6);positions.needsUpdate=true;colors.needsUpdate=true;
      }
    };
  };
})(window.GR,window.THREE);
