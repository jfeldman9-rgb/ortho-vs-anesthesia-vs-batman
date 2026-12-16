/* Optional HDR pipeline. Reflections use a small camera mirrored at street level.
   The city is drawn just once on phones and at Medium / Low. */
(function(GR,T){
  'use strict';
  var screenVertex='varying vec2 p; void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}';
  var horizontal=`
    varying vec2 p;
    uniform sampler2D src;
    uniform vec2 stepUV;
    vec3 pick(vec2 at) {
      vec3 c=texture2D(src,at).rgb;
      float peak=max(max(c.r,c.g),c.b);
      return min(c,vec3(5.))*smoothstep(.44,1.48,peak);
    }
    void main(){
      vec2 o=stepUV;
      vec3 c=pick(p)*.24;
      c+=.21*(pick(p+o)+pick(p-o));
      c+=.115*(pick(p+o*2.4)+pick(p-o*2.4));
      c+=.055*(pick(p+o*4.)+pick(p-o*4.));
      gl_FragColor=vec4(c,1.);
    }`;
  var vertical=`
    varying vec2 p;
    uniform sampler2D src;
    uniform vec2 stepUV;
    void main(){
      vec2 d=stepUV;
      vec3 c=texture2D(src,p).rgb*.227027;
      c+=(texture2D(src,p+d*1.384615).rgb+texture2D(src,p-d*1.384615).rgb)*.316216;
      c+=(texture2D(src,p+d*3.23077).rgb+texture2D(src,p-d*3.23077).rgb)*.070270;
      gl_FragColor=vec4(c,1.);
    }`;
  var combine=`
    varying vec2 p;
    uniform sampler2D src, glow;
    uniform vec2 pixel;
    float y(vec3 c){return dot(c,vec3(.299,.587,.114));}
    void main(){
      vec3 c=texture2D(src,p).rgb;
      vec2 o=pixel*.56;
      vec3 a=texture2D(src,p+o).rgb, b=texture2D(src,p-o).rgb;
      vec3 e=texture2D(src,p+vec2(o.x,-o.y)).rgb, f=texture2D(src,p-vec2(o.x,-o.y)).rgb;
      float contrast=max(abs(y(a)-y(b)),abs(y(e)-y(f)));
      vec3 aa=abs(y(a)-y(b))<abs(y(e)-y(f))?(a+b)*.5:(e+f)*.5;
      c=mix(c,aa,.42*smoothstep(.015,.12,contrast));
      vec3 bloom=texture2D(glow,p).rgb;
      c+=bloom*.39;
      c*=1.03-.18*dot(p-.5,p-.5);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  function pass(shader,uniforms){
    return new T.ShaderMaterial({uniforms:uniforms,vertexShader:screenVertex,fragmentShader:shader,depthTest:false,depthWrite:false});
  }
  function hdr(depth) {
    return new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:depth,stencilBuffer:false,
      minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false});
  }
  GR.createLighting=function(renderer,mobile) {
    var canHDR=renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float');
    var screen=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial());
    screen.frustumCulled=false;
    var flat=new T.OrthographicCamera(-1,1,1,-1,0,1), reflection=new T.PerspectiveCamera();
    var size=new T.Vector2(), towards=new T.Vector3(), up=new T.Vector3();
    var buffer=hdr(true), a=hdr(false), b=hdr(false), mirror=hdr(true);
    var blurX=pass(horizontal,{src:{value:buffer.texture},stepUV:{value:new T.Vector2()}});
    var blurY=pass(vertical,{src:{value:a.texture},stepUV:{value:new T.Vector2()}});
    var finish=pass(combine,{src:{value:buffer.texture},glow:{value:b.texture},pixel:{value:new T.Vector2()}});
    var active=false, reflective=false;
    function free(){
      [buffer,a,b,mirror].forEach(function(target){target.dispose();});
    }
    function configure(q){
      var wasActive=active;
      active=!!(canHDR && q.level===2);
      reflective=active && !mobile;
      if(wasActive&&!active) free();
      if(!active)return;
      renderer.getDrawingBufferSize(size);
      var w=size.x, h=size.y, smallW=Math.max(1,Math.ceil(w/4)),smallH=Math.max(1,Math.ceil(h/4));
      buffer.setSize(w,h);
      a.setSize(smallW,smallH); b.setSize(smallW,smallH);
      if(reflective)mirror.setSize(Math.ceil(w*.36),Math.ceil(h*.36));
      blurX.uniforms.stepUV.value.set(.91/smallW,0);
      blurY.uniforms.stepUV.value.set(0,1.44/smallH);
      finish.uniforms.pixel.value.set(1/w,1/h);
    }
    function draw(world,cam){
      var road=world.road, u=road.uniforms;
      u.uWet.value=0;
      if(!active){
        u.uMirror.value=null;
        renderer.render(world.scene,cam);
        return;
      }
      // Fade into the analytic wet surface as the bridge leaves the street plane.
      var strength=reflective ? 1-T.MathUtils.smoothstep(world.floor,0,1.1):0;
      if(strength>0) {
        cam.getWorldDirection(towards);
        reflection.position.copy(cam.position);reflection.position.y*=-1;
        towards.y*=-1; towards.add(reflection.position);
        up.set(0,1,0).applyQuaternion(cam.quaternion);up.y*=-1;reflection.up.copy(up);
        reflection.lookAt(towards);
        reflection.projectionMatrix.copy(cam.projectionMatrix);
        reflection.updateMatrixWorld();
        u.uReflection.value.multiplyMatrices(reflection.projectionMatrix,reflection.matrixWorldInverse);
        road.mesh.visible=false; world.ground.visible=false;
        renderer.setRenderTarget(mirror);
        renderer.render(world.scene,reflection);
        world.ground.visible=true; road.mesh.visible=true;
        u.uMirror.value=mirror.texture;u.uWet.value=strength;
      }
      renderer.setRenderTarget(buffer); renderer.render(world.scene,cam);
      screen.material=blurX;renderer.setRenderTarget(a);renderer.render(screen,flat);
      screen.material=blurY;renderer.setRenderTarget(b);renderer.render(screen,flat);
      screen.material=finish;renderer.setRenderTarget(null);renderer.render(screen,flat);
    }
    return {configure:configure,draw:draw};
  };
})(window.GR,window.THREE);
