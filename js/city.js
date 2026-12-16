/* Gotham's masonry, skyline and docks. One locally painted, mipmapped atlas.
   The geometry is assembled in blocks so Three can cull whole streets at once. */
(function(root) {
  'use strict';
  var T = root.THREE, GR = root.GR, PI = Math.PI, TAU = PI * 2;
  var CELL = 204, TEX = 1024, WHITE = 24;
  var stone = 0x364b6f, shale = 0x1d2b48, iron = 0x101d34, lead = 0x576583;
  var copper = 0x986252, gilt = 0xffbb65, aqua = 0x69f8ff, ruby = 0xff395e;

  function seeded(n) {
    return function() {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return n / 4294967296;
    };
  }

  // Draw glass, masonry, lancets and the rose window directly into the atlas.
  function paintAtlas() {
    var rand = seeded(517), canvas = document.createElement('canvas');
    canvas.width = canvas.height = TEX;
    var c = canvas.getContext('2d', {alpha:false});
    function rect(x,y,w,h,colour) {
      c.fillStyle = colour;
      c.fillRect(x,y,w,h);
    }
    function gradient(x,y,w,h,colours,horiz) {
      var g = c.createLinearGradient(x,y,horiz ? x+w : x,horiz ? y : y+h);
      colours.forEach(function(col,i){ g.addColorStop(i/(colours.length-1),col); });
      rect(x,y,w,h,g);
    }
    function light(x,y,r,colour) {
      var g = c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,colour);
      g.addColorStop(1,'transparent');
      c.save(); c.globalCompositeOperation = 'lighter';
      rect(x-r,y-r,r*2,r*2,g);
      c.restore();
    }
    function circle(x,y,r,col,thickness) {
      c.beginPath(); c.arc(x,y,r,0,TAU);
      if (thickness) { c.lineWidth = thickness; c.strokeStyle = col; c.stroke(); }
      else { c.fillStyle = col; c.fill(); }
    }
    function arch(x,y,w,h,color) {
      c.fillStyle = color;
      c.beginPath(); c.moveTo(x,y+h); c.lineTo(x,y+w*0.93);
      c.bezierCurveTo(x,y+w*0.64,x+w*0.12,y+w*0.34,x+w*0.5,y);
      c.bezierCurveTo(x+w*0.88,y+w*0.34,x+w,y+w*0.64,x+w,y+w*0.93);
      c.lineTo(x+w,y+h); c.closePath(); c.fill();
    }
    function tile(i, fn) {
      c.save();
      c.translate((i%5)*CELL,Math.floor(i/5)*CELL);
      c.scale(CELL/200,CELL/200);
      c.beginPath(); c.rect(0,0,200,200); c.clip();
      fn();
      c.restore();
    }
    var glow = ['#ffb05a','#fc729d','#78f4ff','#ffc575'];
    var glass = [['#ffdda1','#cf7955','#ffb669','#e9d4b3'],
                 ['#ffdbaa','#e17971','#dfb59a','#ffc378'],
                 ['#95dbff','#608ab5','#66d5d8','#fce2b8'],
                 ['#d0bcff','#80bfff','#78d6f0','#e0a6a0']];
    for (var t=0;t<12;t++) tile(t,function() {
      var style = t%4, n = style===0 ? 5 : 4, w = 200/n;
      var wall = ['#2c3a5a','#2e3853','#172d49','#272f47'][style];
      rect(0,0,200,200,wall);
      for (var j=0;j<4;j++) {
        var y = j*50, lamps = glass[(t+1)%4];
        var lit = 0.08 + rand()*0.58;
        gradient(0,y,200,50,['#141f37',wall,wall,'#293b58']);
        rect(0,y+48,200,1,'#536785');
        for (var i=0;i<n;i++) {
          var x = i*w, on = rand()<lit;
          var colour = lamps[Math.floor(rand()*lamps.length)];
          var inset = style===1 ? 6 : 9;
          var w0 = w - inset*2;
          rect(x+inset-2,y+5,w0+4,36,'#101a2d');
          rect(x+inset-2,y+41,w0+4,2,'#495a74');
          if(on) light(x+w*0.5,y+19,w*0.75,colour+'65');
          var dark = rand()<0.4 ? '#30405b' : '#1b2841';
          gradient(x+inset,y+8,w0,31,on ? [colour,colour,colour+'80'] : [dark,'#111b2e']);
          if (on && rand()<0.55) rect(x+inset,y+8,w0,rand()*20,'#26173295');
          if (on && rand()<0.5) rect(x+inset+rand()*(w0-7),y+31,6,8,'#44232b7e');
          rect(x+inset,y+16,w0,2,'#101a30ac');
          if (style!==2) rect(x+w/2-1,y+7,2,32,'#101a30cb');
          if (style===1) rect(x+inset,y+28,w0,2,'#101a30b8');
          if (style===3 && j===0) {
            rect(x+inset-3,y,w0+6,7,'#0f1e31');
            rect(x+inset-2,y+1,w0+4,2,'#a28e62');
          }
        }
      }
      if (style!==1) for(var k=0;k<=n;k++) {
        gradient(k*w-5,0,10,200,['#101b2f','#465472','#18243b','#141b30'],true);
      }
    });

    // Street level arcades and the tall lancets in the cathedral.
    for (var ar=0;ar<4;ar++) tile(ar+12,function() {
      var col = glow[ar];
      gradient(0,0,200,200,['#344365','#202944','#364562','#101627']);
      for (var y=18;y<200;y+=11) {
        rect(0,y,200,1,'#0b112a88');
        for(var x=(y%2)*17;x<200;x+=34) rect(x,y,1,11,'#0b112a66');
      }
      for(var i=0;i<2;i++) {
        var a = i*100;
        arch(a+5,10,90,190,'#0e1630');
        arch(a+9,16,82,184,'#51607b');
        arch(a+13,24,74,176,'#171d36');
        arch(a+18,33,64,167,'#79616a');
        arch(a+20,37,60,161,'#141d32');
        arch(a+24,43,52,155,col);
        circle(a+50,84,13,'#211b37');
        circle(a+50,84,9,col);
        for(var n=0;n<5;n++) {
          c.save(); c.translate(a+50,84); c.rotate(n*TAU/5);
          rect(-1,-10,2,10,'#293248'); c.restore();
        }
        rect(a+22,98,56,4,'#151b34');
        for(var p=0;p<3;p++){
          var u = a+24+p*18;
          rect(u,102,16,96,'#15213a');
          gradient(u,103,15,94,[col+'ce',col+'60','#311d30']);
          for(var r=0;r<5;r++) {
            if (rand()<0.5) rect(u,103+r*18,14,16,'#30275180');
          }
          rect(u+15,99,3,100,'#181832');
        }
        for(var s=0;s<5;s++) rect(a+23,119+s*18,56,2,'#23243a');
        gradient(a-6,0,12,200,['#121a28','#4b5272','#161b34'],true);
        light(a+54,95,80,col+'53');
      }
      rect(0,0,200,7,'#10192d'); rect(0,6,200,2,'#60566a');
    });
    tile(16,function(){
      gradient(0,0,200,200,['#314467','#273753','#151d31']);
      circle(100,100,94,'#111a2c');
      circle(100,100,90,'#5a6988',4);
      circle(100,100,80,'#b68b66',3);
      var colours=['#fe6279','#64d8ff','#ffd595','#b879f6'];
      c.translate(100,100);
      for(var l=0;l<16;l++){
        c.rotate(TAU/16);
        c.beginPath(); c.moveTo(0,-18); c.quadraticCurveTo(-20,-50,0,-76);
        c.quadraticCurveTo(20,-50,0,-18); c.fillStyle=colours[l%4]; c.fill();
        circle(0,-61,6,'#2f2850',2);
        circle(0,-42,3,'#fff7ac');
        circle(0,-85,2,'#ffdb88');
      }
      circle(0,0,19,'#fdcb70',3); circle(0,0,13,'#9ee7ff');
      light(0,0,102,'#ff497954');
    });
    tile(17,function() {
      gradient(0,0,200,200,['#152338','#364c72','#101b31']);
      for(var x=0;x<200;x+=12) rect(x,0,3,200,'#0c1629');
      rect(78,25,44,150,'#37d7e6'); rect(25,78,150,44,'#37d7e6');
      rect(83,30,34,140,'#bcffef'); rect(30,83,140,34,'#bcffef');
      light(100,100,128,'#22ffbfce');
    });
    tile(18,function(){
      gradient(0,0,200,200,['#152436','#546978','#122437','#273246','#0b1a25'],true);
      for (var j=0;j<200;j+=10) {
        rect(0,j,200,7,'#0714238a');
        rect(0,j,200,1,'#8a978949');
      }
      for(var i=0;i<200;i+=50) rect(i,0,2,200,'#1a1e2f');
    });
    tile(19,function() {
      gradient(0,0,200,200,['#18283f','#4c6872','#182c45']);
      for (var h=0;h<200;h+=24) {
        rect(0,h,200,3,'#142334');
        rect(0,h+3,200,2,'#698289');
        for(var j=0;j<200;j+=18) {
          rect(j,h+6,2,18,'#1b3545');
          if(rand()<0.3) rect(j+2,h+7,15,14,'#111e337a');
        }
      }
      rect(0,92,200,7,'#e79a46');
      rect(0,101,200,4,'#23182a');
    });
    tile(20,function(){
      rect(0,0,200,200,'#223752');
      circle(100,100,95,'#0c1224');
      circle(100,100,86,'#d18b59',5);
      circle(100,100,73,'#ffdc89');
      c.translate(100,100);
      for(var n=0;n<60;n++) {
        c.rotate(TAU/60);
        rect(-2,-71,4,n%5 ? 6 : 15,'#20182c');
      }
      c.rotate(-0.51); rect(-3,-56,6,60,'#20182c');
      c.rotate(1.6); rect(-4,-41,8,45,'#20182c');
      circle(0,0,7,'#20182c');
      light(0,0,100,'#ffd87658');
    });
    tile(21,function(){
      gradient(0,0,200,200,['#0b1623','#064d50','#132645']);
      for(var j=0;j<200;j+=25) rect(j,0,4,200,'#16273f');
      rect(0,51,200,94,'#0e2030');
      rect(0,54,200,3,'#39dbea'); rect(0,141,200,3,'#39dbea');
      c.font='900 34px Arial,sans-serif'; c.textAlign='center'; c.fillStyle='#affff2';
      c.fillText('GOTHAM',100,94,175);
      c.font='bold 22px Arial,sans-serif'; c.fillText('G E N E R A L',100,126,177);
      light(100,85,111,'#38e8cd60');
    });
    tile(22,function(){
      gradient(0,0,200,200,['#101d33','#313f59','#1e2542','#171e30']);
      for(var j=0;j<200;j+=25) {
        rect(j,0,4,200,'#182134');
        rect(j+4,0,2,200,'#46526b');
      }
    });
    tile(23,function(){
      rect(0,0,200,200,'#132339');
      for(var j=0;j<200;j+=30) rect(0,j,200,3,'#3c4b68');
      for(var x=0;x<200;x+=50){
        rect(x,0,6,200,'#122031');
        rect(x+8,5,34,173,'#224856');
        gradient(x+10,18,30,165,['#8dfff6','#379fac','#17394e']);
        rect(x+10,44,30,5,'#16314a'); rect(x+10,121,30,5,'#16314a');
        rect(x+23,16,3,163,'#16314a');
      }
      light(100,50,88,'#21dbcd4a');
    });
    tile(WHITE,function(){rect(0,0,200,200,'#ffffff');});
    var tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 2;
    return tex;
  }

  // Every opaque surface shares one material. Directional tints, occlusion and
  // the coloured pool at the street are baked into its vertices.
  function Block() {
    this.pos=[]; this.uv=[]; this.rgb=[];
    this.base=[]; this.trim=[];
  }
  function bake(block, mat) {
    var g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(block.pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(block.uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(block.rgb,3));
    g.setIndex(block.base.concat(block.trim));
    var mesh = new T.Mesh(g,mat);
    mesh.userData.simpleCount = block.base.length;
    mesh.name='City block';
    mesh.matrixAutoUpdate=false;
    return mesh;
  }

  GR.buildCity = function(scene,track) {
    var rng = seeded(track.seed + 552), industrial = track.id==='halogen';
    var atlas = paintAtlas();
    var mat = new T.MeshBasicMaterial({map:atlas,vertexColors:true,side:T.DoubleSide});
    var blocks = [], active, fine=false, tintCache={}, placed=[];
    var ox=0, oz=0, cos=1, sin=0;
    function origin(x,z,yaw) {
      ox=x; oz=z; cos=Math.cos(yaw); sin=Math.sin(yaw);
    }
    function point(x,y,z) {
      return [ox+x*cos+z*sin,y<=-1 ? y-0.35 : y,oz-x*sin+z*cos];
    }
    function vertex(p,u,v,col,k) {
      active.pos.push(p[0],p[1],p[2]);
      active.uv.push(u,v);
      active.rgb.push(k*col.r,k*col.g,k*col.b);
    }
    function face(a,b,c,d,col,tile,light,top) {
      var t=tile==null ? WHITE : tile;
      var u=((t%5)*CELL+2)/TEX, v=1-(Math.floor(t/5)*CELL+2)/TEX;
      var s=(CELL-4)/TEX;
      if(t===WHITE) { u+=s*0.5; v-=s*0.5; s=0; }
      var tint=tintCache[col] || (tintCache[col]=new T.Color(col));
      var k=light==null ? 1 : light, k2=top==null ? k : top;
      var i=active.pos.length/3, indices=fine?active.trim:active.base;
      vertex(a,u,v-s,tint,k);
      vertex(b,u+s,v-s,tint,k);
      vertex(c,u+s,v,tint,k2);
      indices.push(i,i+1,i+2);
      if(d) {
        vertex(d,u,v,tint,k2);
        indices.push(i,i+2,i+3);
      }
    }
    function panel(x,y,z,w,h,id,color,amount) {
      face(point(x-w/2,y,z),point(x+w/2,y,z),point(x+w/2,y+h,z),point(x-w/2,y+h,z),color||0xffffff,id,amount);
    }
    // Section with optional taper, used for piers, setbacks and slate roofs.
    function box(x,y,z,w,h,d,col,tw,td) {
      var a=w*0.5,b=d*0.5, u=tw==null ? a : tw*0.5,v=td==null ? b : td*0.5;
      var p=point(x-a,y,z+b),q=point(x+a,y,z+b),r=point(x+a,y,z-b),s=point(x-a,y,z-b);
      var e=point(x-u,y+h,z+v),f=point(x+u,y+h,z+v),g=point(x+u,y+h,z-v),l=point(x-u,y+h,z-v);
      face(p,q,f,e,col,null,0.83,1);
      face(q,r,g,f,col,null,0.43,0.61);
      face(r,s,l,g,col,null,0.68,0.82);
      face(s,p,e,l,col,null,0.52,0.7);
      if(u*v>0) face(e,f,g,l,col,null,1.27);
      if(y>1 && h<2) face(p,q,r,s,col,null,0.3);
    }
    function drum(x,y,z,r,h,rt,sides,col,tile) {
      var prev=point(x+r,y,z), up=point(x+rt,y+h,z);
      var center=point(x,y+h,z);
      for(var i=1;i<=sides;i++) {
        var theta=TAU*i/sides, c=Math.cos(theta), s=Math.sin(theta);
        var p=point(x+r*c,y,z+r*s), t=point(x+rt*c,y+h,z+rt*s);
        var shade=0.82+0.46*Math.cos(theta-0.9);
        face(prev,p,t,rt ? up : null,col,tile,shade*0.72,shade);
        if(rt && tile==null) face(up,t,center,null,col,null,1.2);
        prev=p; up=t;
      }
    }
    function facade(x,y,z,w,h,d,style,backdrop) {
      // Face-local spans preserve the ratio of window height to floor width.
      var nx=Math.max(1,Math.round(w/11)),nz=Math.max(1,Math.round(d/11));
      var ny=Math.max(1,Math.round(h/(backdrop?17:12)));
      var width=[w,d,w,d], n=[nx,nz,nx,nz], tint=[1,0.71,0.82,0.65];
      for(var j=0;j<4;j++) {
        var dx=[1,0,-1,0][j], dz=[0,-1,0,1][j];
        var x0=x+[-w/2,w/2,w/2,-w/2][j], z0=z+[d/2,d/2,-d/2,-d/2][j];
        var count=backdrop ? 1 : n[j];
        for(var col=0;col<count;col++){
          var len=width[j]/count;
          var ax=x0+col*len*dx, az=z0+col*len*dz, bx=ax+dx*len, bz=az+dz*len;
          for(var r=0;r<ny;r++) {
            var lo=y+r*h/ny, hi=y+(r+1)*h/ny;
            var tile=style<12 ? style+4*Math.floor(rng()*3) : style;
            var l=tint[j]*(backdrop ? 0.68 : 1.05);
            face(point(ax,lo,az),point(bx,lo,bz),point(bx,hi,bz),point(ax,hi,az),0xffffff,tile,l*(r?1:0.65),l);
          }
        }
      }
    }

    // Stone guardians turn into the oncoming view. The scalloped wing membranes,
    // haunches, ears, brows and muzzle are separate facets of the same batch.
    function guardian(x,y,z,side) {
      var base=point(x,y,z), prev=[ox,oz,cos,sin];
      origin(base[0],base[2],Math.atan2(sin,cos)-side*0.62);
      var scale=1.42;
      function at(a,b,c){return point(scale*a,y+scale*b,scale*c);}
      function rock(x0,y0,z0,a,b,c,col){
        var top=at(x0,y0+b,z0), bot=at(x0,y0-b,z0), p=at(x0+a,y0,z0);
        for(var i=1;i<=6;i++){
          var theta=i*TAU/6, next=at(x0+a*Math.cos(theta),y0,z0+c*Math.sin(theta));
          var k=1+0.48*Math.cos(theta-1.1);
          face(p,next,top,null,col,null,k,1.52);
          face(p,next,bot,null,col,null,k,0.33);
          p=next;
        }
      }
      box(0,y-1,0,1.55,1,1.7,stone,2.7,2.9);
      box(0,y-0.24,0,2.9,0.28,3.1,lead);
      box(0,y-0.46,0,2.69,0.12,2.94,copper);
      rock(0,0.83,-0.05,0.59,1.13,0.49,stone);
      rock(0,1.45,0.31,0.65,0.55,0.5,lead);
      rock(0,1.11,0.49,0.34,0.23,0.53,stone);
      rock(0,1.32,0.69,0.4,0.3,0.45,lead);
      [-1,1].forEach(function(s){
        var base=at(s*0.26,1.16,-0.32), elbow=at(s*1.36,2.4,-0.14);
        var upper=at(s*1.7,3.18,-0.4), tip=at(s*2.3,3.72,-0.73);
        var arc=at(s*1.83,2.62,-0.63), barb=at(s*2.21,1.55,-0.83);
        var inner=at(s*1.39,1.79,-0.42), claw=at(s*1.67,0.72,-0.7);
        var heel=at(s*1,1.17,-0.45), tail=at(s*1.05,0.35,-0.5);
        face(base,elbow,upper,null,lead);
        face(upper,tip,arc,elbow,stone);
        face(arc,barb,inner,elbow,stone,null,0.44,1);
        face(elbow,inner,base,null,stone);
        face(inner,claw,heel,base,stone,null,0.49,1);
        face(heel,tail,base,null,lead,null,0.38,0.72);
        face(base,at(s*1.29,2.5,-0.06),elbow,null,0x9dabbd);
        face(elbow,at(s*1.29,2.5,-0.06),upper,null,0x91a4c3);
        face(upper,at(s*1.6,3.13,-0.2),tip,null,0xa5b7d3);
        // Feet, ears and two luminous eyes recessed behind a brow.
        rock(s*0.57,0.52,-0.06,0.4,0.58,0.55,stone);
        rock(s*0.37,0.54,0.44,0.18,0.63,0.2,lead);
        rock(s*0.39,0.14,0.61,0.32,0.19,0.42,lead);
        var ear=at(s*0.72,2.41,0.08);
        face(at(s*0.13,1.8,0.36),at(s*0.55,1.37,0.48),ear,null,lead);
        face(at(s*0.55,1.37,0.48),at(s*0.45,1.51,0),ear,null,stone);
        face(at(s*0.07,1.51,0.85),at(s*0.46,1.63,0.61),at(s*0.23,1.42,0.81),null,0xff5e17,null,3.2);
        face(at(s*0.09,1.55,0.88),at(s*0.56,1.72,0.54),at(s*0.07,1.82,0.55),null,0x758dab);
        face(at(s*0.32,1.26,0.95),at(s*0.21,1.27,1.04),at(s*0.27,1.05,0.95),null,0xc4ccd4);
      });
      ox=prev[0]; oz=prev[1]; cos=prev[2]; sin=prev[3];
    }

    function pinnacle(x,y,z,w,h) {
      box(x,y,z,w,h*0.24,w,lead,w*0.89,w*0.89);
      box(x,y+h*0.23,z,w*1.1,0.22,w*1.1,copper);
      box(x,y+h*0.24,z,w*0.95,h*0.76,w*0.95,stone,0,0);
    }
    function cathedral(side) {
      var front=7.3;
      facade(0,-1,0,30,18,14,13);
      box(0,17,0,30.4,0.52,14.4,lead);
      box(0,17.5,0,30,9,14,shale,29,0);
      box(0,4,front,12,17,2,stone);
      box(0,21,front,13,7,2.4,stone,0.15,2.4);
      panel(0,1,front+1.05,10,10,12);
      panel(0,10,front+1.08,10.6,10.6,16,0xffffff,1.33);
      pinnacle(0,26.4,front,1.2,6);
      [-1,1].forEach(function(s) {
        var x=s*10.8, z=front-0.15;
        facade(x,-1,z-1.1,8.7,22,8,13);
        box(x,21,z-1.1,9.2,0.65,8.8,lead);
        facade(x,21.65,z-1.1,7.5,9,7.2,12);
        box(x,30.65,z-1.1,8,0.55,8,lead);
        box(x,31.2,z-1.1,7.5,19,7.5,stone,0.3,0.3);
        box(x,50.2,z-1.1,0.24,2.2,0.24,gilt);
        panel(x,11.2,z+2.95,7.2,7.2,16);
        for(var a=-1;a<=1;a+=2) {
          var px=x+a*4.1;
          box(px,-1,z+3,1.4,23.6,1.65,lead,0.74,0.88);
          pinnacle(px,22,z+3,1.35,6.1);
          pinnacle(x+a*3.2,31,z+2.2,1.15,7.6);
          pinnacle(x+a*3.2,31,z-4,1.15,7.6);
          box(px+a*0.18,0,z+3.64,0.18,18,0.16,copper);
        }
        box(x,6.8,z+2.3,9.4,0.62,3.6,stone);
        guardian(x,7.5,z+4,side);
      });
    }

    function hospital() {
      facade(0,-1,0,30,22,14,2);
      box(0,20.8,0,30.5,0.45,14.5,stone);
      box(0,21.25,0,30.7,0.13,14.6,aqua);
      facade(0,21.4,0,19,8.6,12,2);
      box(0,30,0,19.6,0.5,12.5,stone);
      facade(0,30.5,0,12,10.2,10,23);
      box(0,40.7,0,12.5,0.7,10.5,stone);
      box(0,41.4,0,11,5,9,copper,3.6,3.6);
      drum(0,46,0,0.5,9,0.1,6,lead);
      box(0,55,0,0.27,0.75,0.27,ruby);
      for(var a=-1;a<=1;a+=2) {
        for(var j=0;j<3;j++){
          var x=a*(13-j*2.1);
          box(x,-0.5,7.2,0.84,22.5,1.2,lead);
          box(x,3,7.86,0.13,18.5,0.08,aqua);
        }
        box(a*5.6,0,8.6,1.2,30.6,2,stone);
        box(a*5.6,0,9.68,0.24,30.6,0.16,aqua);
        // A square cross on the flank reads from either direction.
        var u=a*15.1;
        face(point(u,11,-4),point(u,11,4),point(u,19,4),point(u,19,-4),0xffffff,17,1.16);
      }
      panel(0,0,9,10,8.4,23);
      panel(0,8.2,9,10,8,21);
      panel(0,16.2,9,10,10,17,0xffffff,1.2);
      panel(0,26.2,9,10,4.3,22);
      box(0,7.2,9,25,0.88,5.8,stone);
      box(0,7.86,9,25.3,0.16,6,aqua);
      box(0,30.3,7.6,12.6,0.68,4.2,stone);
      box(0,30.8,7.6,12.65,0.16,4.3,aqua);
    }

    function tower(w,d,h,style,zone,side,guard,skinny) {
      var far=zone==='far', deco=style===0, spire=style===3, top=h;
      var faceId=industrial ? (style+1)%4 : style;
      var accent=industrial ? [0x89ffd3,0xffaf51,0x72cdff,0xfd7549][style] :
        [0xffbf60,0xff689e,0x71ecff,0xc0afff][style];
      var arcade=industrial ? 18 : zone==='plaza' && style===2 ? 23 : 12+style;
      var y=-1, front=d/2;
      if(!far) {
        var base=h>23 ? 10 : 8;
        facade(0,-1,0,w,base,d,arcade);
        box(0,base-1,0,w+0.7,0.51,d+0.7,stone);
        box(0,base-0.49,0,w+0.72,0.15,d+0.72,style===3 ? copper : accent);
        y=base-0.34;
        if(guard) {
          var pos=-side*(w*0.32);
          box(pos,0,front,2.4,5.8,3.5,shale);
          guardian(pos,6.2,front+1.7,side);
        }
        fine=true;
        for(var sx=-1;sx<=1;sx+=2) {
          box(sx*(w*0.5-0.58),-0.8,front,1.4,base-0.2,1.6,stone,0.8,0.9);
          box(sx*(w*0.5-0.58),1.3,front+0.82,0.18,base-2.4,0.18,accent);
        }
        if(!industrial && arcade!==23) {
          // Ribbed masonry separates adjacent windows along the street.
          var ribs=Math.max(1,Math.round(w/11))*2;
          for(var ri=1;ri<ribs;ri++) {
            var x=w*(ri/ribs-0.5);
            box(x,-0.7,front+0.11,0.54,base-0.54,0.7,stone,0.38,0.6);
            box(x,base-2.1,front+0.19,0.84,0.29,0.92,copper);
          }
        }
        fine=false;
      }
      facade(0,y,0,w,h-y,d,faceId,far);
      box(0,h,0,w+0.56,0.5,d+0.56,stone);
      if(!far && !skinny) {
        fine=true;
        var count=deco ? 4 : 2;
        for(var j=0;j<count;j++) {
          var rx=(j/(count-1)-0.5)*(w-0.74);
          box(rx,y,front,0.63,h-y+0.65,0.85,stone);
          box(rx,h-1,front+0.15,0.42,2.5,0.68,copper,0.16,0.45);
          if(deco) box(rx,y,front+0.44,0.13,h-y,0.06,accent);
        }
        fine=false;
      }
      if(!industrial && !far && (!skinny || ox > 80)) {
          for(var cap=-1;cap<=1;cap+=2) {
            var px=cap*(w/2-0.48);
            pinnacle(px,h+0.4,front-0.52,1.42,5.8);
            box(px,h+1.1,front+0.21,0.27,0.86,0.18,gilt);
          }
      }
      if(!skinny && h>18) {
        var a=w*0.74,b=d*0.75;
        if(style===1 || spire) {
          box(0,h+0.5,0,w,spire?6:3,d,shale,a*0.66,b*0.66);
          if(spire) {
            drum(0,h+5,0,a*0.3,4,a*0.27,8,0xffffff,12);
            drum(0,h+9,0,a*0.32,13,0,8,stone);
            fine=true;
            if(far || industrial) for(var i=-1;i<=1;i+=2) pinnacle(i*(w/2-0.75),h+0.3,front-0.75,1.5,6.4);
            fine=false;
          }
        } else {
          facade(0,h+0.5,0,a,9,b,faceId,far);
          box(0,h+9.5,0,a+0.6,0.38,b+0.6,accent);
          box(0,h+9.88,0,a,3,b,stone,a*0.67,b*0.67);
          top=h+12.88;
          if(deco) {
            facade(0,top,0,a*0.66,6,b*0.66,23,far);
            box(0,top+6,0,a*0.68,7,b*0.68,copper,0.84,0.84);
            box(0,top+13,0,0.56,10,0.56,lead,0.1,0.1);
            box(0,top+23,0,0.38,0.54,0.38,ruby);
          }
        }
      }
      if(!far && style===1 && h>24 && !skinny) panel(0,h-7,front+0.08,6.7,6.7,20);
    }

    function refinery(w,h,stack) {
      var a=w*0.22;
      [-1,1].forEach(function(s) {
        var x=s*w*0.245, height=h*(s>0 ? 1 : 0.78);
        drum(x,-1,0,a,height+1,a,10,0xffffff,19);
        drum(x,height,0,a,2.7,a*0.24,10,stone);
        drum(x,height-0.9,0,a+0.12,0.41,a+0.12,10,0x43ffb8);
        fine=true;
        drum(x,height*0.32,0,a+0.11,0.3,a+0.11,10,copper);
        box(x,height+2.7,0,0.9,0.6,0.9,lead);
        for(var i=0;i<2;i++) box(x+i*0.4,0,a,0.15,height,0.15,gilt);
        fine=false;
      });
      if(stack) {
        var peak=h+13+rng()*16;
        drum(0,0,-3.5,2.7,peak,1.4,10,stone);
        drum(0,peak-1.4,-3.5,1.6,1.6,1.6,10,ruby);
        drum(0,peak-5.6,-3.5,1.81,2.4,1.68,10,lead);
        drum(0,peak-2,-3.5,1.82,0.39,1.82,10,iron);
      }
    }
    function crane(height,dir) {
      var metal=0xbb7142;
      function beam(x0,y0,x1,y1,z,r,color){
        var d=Math.hypot(x1-x0,y1-y0), u=(y1-y0)/d*r, v=(x0-x1)/d*r;
        var a=point(x0-u,y0-v,z+r),b=point(x1-u,y1-v,z+r);
        var c=point(x1+u,y1+v,z+r),e=point(x0+u,y0+v,z+r);
        face(a,b,c,e,color);
        face(a,b,point(x1-u,y1-v,z-r),point(x0-u,y0-v,z-r),color,null,0.63);
        face(c,e,point(x0+u,y0+v,z-r),point(x1+u,y1+v,z-r),color,null,0.4);
      }
      var top=height;
      for(var s=-1;s<=1;s+=2) {
        for(var l=-1;l<=1;l+=2) beam(s*5,0,s*1.3,top,l*1.4,0.55,metal);
        box(s*5,-1,0,3,2,7,iron);
      }
      box(0,top-8,0,6,0.47,4.1,gilt);
      box(0,top-4,0,3.8,3.6,5,stone);
      panel(0,top-3.5,2.55,3,2,23);
      box(dir*5,top,0,26,0.75,2,metal);
      box(dir*5,top+2,0,26,0.25,1.1,gilt);
      box(-dir*6,top+0.5,0,3.4,3.5,3.5,shale);
      beam(-1,top,0,top+7,0,0.3,metal);
      beam(1,top,0,top+7,0,0.3,metal);
      beam(-dir*7,top+2,0,top+7,0,0.12,lead);
      beam(dir*16,top+2,0,top+7,0,0.12,lead);
      box(0,top+7,0,0.51,0.49,0.51,ruby);
      box(dir*17,top-8,0,0.11,8,0.11,lead);
      box(dir*17,top-9,0,0.92,1.1,0.92,gilt);
      fine=true;
      for(var j=0;j<13;j++) {
        var x=dir*(j*2-8);
        beam(x,top+(j%2?2:0.5),x+dir*2,top+(j%2?0.5:2),0.29,0.19,metal);
      }
      fine=false;
    }

    // A parcel must clear the track at every sampled section, not just the
    // centre. Wide aprons under the bridge and the sightline to the signal stay open.
    var south=track.samples[0].z+3;
    function parcel(x,z,yaw,w,d,gap) {
      var cs=Math.cos(yaw), sn=Math.sin(yaw), radius=Math.hypot(w,d)*0.5;
      for(var i=0;i<track.samples.length;i++){
        var p=track.samples[i], dx=p.x-x, dz=p.z-z;
        var limit=p.width/2+(p.zone==='bridge' ? Math.max(gap,25) : gap);
        if(dx*dx+dz*dz>(radius+limit)*(radius+limit)) continue;
        var u=Math.max(0,Math.abs(dx*cs-dz*sn)-w/2);
        var v=Math.max(0,Math.abs(dx*sn+dz*cs)-d/2);
        if (u*u+v*v<limit*limit) return false;
      }
      for(var j=0;j<placed.length;j++){
        var prev=placed[j], ax=x-prev.x, az=z-prev.z;
        var needed=(prev.radius+radius)*0.79;
        if(ax*ax+az*az<needed*needed) return false;
      }
      placed.push({x:x,z:z,radius:radius});
      origin(x,z,yaw);
      return true;
    }
    function sightline(x,z,w) {
      return x>8 && z+w>south-3 && z-w<south+0.21*(x+28)+5;
    }
    function chunk(id) {
      active=blocks[id] || (blocks[id]=new Block());
    }
    function roadside(s,side,offset,w,d) {
      var p=GR.pointAt(track,s);
      var h=side*(p.width/2+offset+d/2);
      var x=p.x+h*p.rx, z=p.z+h*p.rz;
      var yaw=Math.atan2(-side*p.rx,-side*p.rz);
      chunk(Math.floor(p.dist/100));
      return parcel(x,z,yaw,w,d,5.45);
    }

    if(!industrial) {
      if(roadside(77,1,10,30,14)) hospital();
      if(roadside(235,1,13,31,15)) cathedral(1);
      if(roadside(651,-1,13,31,15)) cathedral(-1);
      // Approach-side sentinels, including a visible pair on the starting straight.
      if(roadside(-5,-1,8,17,12)) tower(17,12,26,0,'plaza',-1,true,false);
      if(roadside(45,-1,12.8,18,12)) tower(18,12,12,2,'plaza',-1,true,true);
      if(roadside(-5,1,8,17,12)) tower(17,12,28,2,'plaza',1,true,false);
    } else {
      [32,101,882].forEach(function(d) {
        if(roadside(d,1,12,23,12)) crane(17+rng()*8,1);
      });
    }
    for(var side=-1;side<=1;side+=2) {
      for(var s=3;s<track.total;s+=18+rng()*6) {
        var p=GR.pointAt(track,s);
        if(p.zone==='bridge') continue;
        var w=15+rng()*5,d=11+rng()*4;
        var offset=(p.zone==='alley'?6:7)+rng()*3;
        if(!roadside(s,side,offset,w,d)) continue;
        var low=sightline(ox,oz,w*0.6);
        var style=Math.floor(rng()*4);
        if(industrial && p.zone==='plant' && rng()<0.72) {
          refinery(w,low?11:11+rng()*12,!low);
        } else if(industrial && p.zone==='docks' && rng()<0.62) {
          if(!low && rng()<0.35) crane(16+rng()*10,side);
          else refinery(w,low?9:13+rng()*5,false);
        } else {
          var h=low ? Math.max(12,(ox-15)*0.17) :
            16+rng()*(p.zone==='downtown' ? 36 : p.zone==='alley' ? 14 : 22);
          var guardianHere=rng()<(industrial ? 0.09 : 0.22);
          tower(w,d,h,style,p.zone,side,guardianHere,low);
        }
      }
    }

    // Smaller urban blocks on the skyline. Their upper floors and silhouettes
    // are retained on Low, while minor roof and masonry trim disappear first.
    var b=track.bounds;
    for(var x=b.minX-98;x<b.maxX+100;x+=26) {
      for(var z=b.minZ-100;z<b.maxZ+106;z+=26) {
        var bx=x+rng()*7,bz=z+rng()*7;
        var width=12+rng()*9,depth=13+rng()*7;
        if(rng()<0.16 || !parcel(bx,bz,0,width,depth,25)) continue;
        chunk(10+Math.min(3,Math.max(0,Math.floor((bx+260)/130)))+(bz<0?0:4));
        var open=sightline(bx,bz,width*0.65);
        var height=open ? Math.max(12,(bx-17)*0.15) : 20+rng()*50;
        if(industrial && bx>28 && !open && rng()<0.19) {
          refinery(width,14+rng()*20,true);
        } else {
          tower(width,depth,height,Math.floor(rng()*4),'far',1,false,open || rng()<0.42);
        }
      }
    }

    var meshes=[];
    blocks.forEach(function(block){
      if(!block.pos.length) return;
      var mesh=bake(block,mat);
      meshes.push(mesh); scene.add(mesh);
    });
    blocks=null; placed=null; active=null;
    return {
      setQuality:function(q) {
        for(var i=0;i<meshes.length;i++){
          var mesh=meshes[i];
          mesh.geometry.setDrawRange(0,q.level===0 ? mesh.userData.simpleCount : Infinity);
        }
      },
      // World owns disposal of scene geometry, materials and texture maps.
      dispose:function(){ meshes.length=0; }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
