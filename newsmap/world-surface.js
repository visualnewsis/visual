// Decorative sky and Natural Earth shaded relief. Only the D3 overlay handles
// selection, article locations and borders. All dimensions below are CSS pixels.
window.NewsmapSurface=(wrap,redraw)=>{
  const sky=document.createElement('canvas'),earth=document.createElement('canvas');
  sky.className='world-sky';earth.className='world-relief';
  for(const c of [sky,earth])c.setAttribute('aria-hidden','true');
  wrap.prepend(sky,earth);
  let skySize='',paint,ready=false;
  const relief=new Image();
  relief.decoding='async';
  relief.onload=()=>{ready=true;redraw();};
  // The site already hosts this unlabeled equirectangular Natural Earth raster.
  relief.src='../france2026/assets/earth-relief-4096.webp';

  function stars(w,h,ratio,mobile){
    const key=[w,h,ratio,mobile].join('/');
    if(skySize===key)return;
    skySize=key;
    // Paint one repeat and copy it exactly once. This keeps the seam invisible
    // without redrawing stars or allocating new canvases on each frame.
    const tile=Math.round(w*ratio);
    sky.width=tile*2;sky.height=Math.round(h*ratio);
    const c=sky.getContext('2d');c.scale(tile/w,sky.height/h);
    let seed=712;
    const random=()=>((seed=seed*16807%2147483647)/2147483647);
    function glow(x,y,r,color){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,color);g.addColorStop(1,'#00000000');
      c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
    }
    function star(x,y,r,alpha){
      if(r>1.04)glow(x,y,5,'#8dd8ff88');
      c.fillStyle='rgba(211,235,255,'+alpha+')';
      c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
    }
    for(let i=0;i<w*h/760;i++){
      const x=random()*w,y=random()*h,r=.22+random()**5*.9,alpha=.16+random()*.65;
      star(x,y,r,alpha);
      if(x<5)star(x+w,y,r,alpha);
      if(x>w-5)star(x-w,y,r,alpha);
    }
    function planet(x,y,r,rings){
      c.save();c.translate(x,y);c.rotate(-.34);c.scale(r,r);
      glow(0,0,1.65,rings?'#c0ad8840':'#649dce44');
      function belt(start){
        for(const [size,width,color] of [[1.52,.15,'#b9ae9566'],[1.77,.23,'#dbc4a883'],[1.98,.06,'#e5dcc595'],[2.11,.025,'#ecd2ad77']]){
          c.beginPath();c.ellipse(0,0,size,size*.22,0,start,start+Math.PI);
          c.strokeStyle=color;c.lineWidth=width;c.stroke();
        }
      }
      if(rings)belt(Math.PI);
      const g=c.createRadialGradient(-.58,-.58,0,-.23,-.2,1.24);
      g.addColorStop(0,rings?'#eadbc2':'#a9d7ee');g.addColorStop(.42,rings?'#927d66':'#476889');
      g.addColorStop(.7,'#15243c');g.addColorStop(1,'#050e20');
      c.beginPath();c.arc(0,0,1,0,2*Math.PI);c.fillStyle=g;c.fill();
      if(rings){
        c.save();c.clip();
        for(let i=0;i<60;i++){
          c.strokeStyle=i%2?'#dfc9a618':'#20192a19';c.lineWidth=random()*.08;
          c.beginPath();c.ellipse(0,random()*2-1,1.5,.19,0,0,Math.PI);c.stroke();
        }
        c.restore();belt(0);
      }
      c.restore();
    }
    // Distant decorative motifs, not an ephemeris or a scale model.
    c.globalAlpha=.8;
    if(!mobile&&w>570)planet(w*.075,h*.67,Math.min(w*.004,4),false);
    if(!mobile&&w>640)planet(w*.925,Math.max(108,h*.185),Math.min(w*.009,10),true);
    else if(mobile&&w>350&&h>510)planet(w*.89,86,4.5,true);
    c.globalAlpha=1;c.resetTransform();
    c.clearRect(tile,0,tile,sky.height);
    c.drawImage(sky,0,0,tile,sky.height,tile,0,tile,sky.height);
  }

  // Inverse orthographic projection, using exactly the camera of d3.geoOrthographic.
  function prepare(){
    const gl=earth.getContext('webgl',{alpha:true,antialias:false,depth:false});
    if(!gl)return null;
    const limit=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),matchMedia('(max-width:700px)').matches?2048:4096);
    let texture=relief;
    if(limit<relief.width){
      texture=document.createElement('canvas');texture.width=limit;texture.height=limit/2;
      texture.getContext('2d').drawImage(relief,0,0,limit,limit/2);
    }
    const program=gl.createProgram();
    function shader(type,src){
      const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
      gl.attachShader(program,s);gl.deleteShader(s);
    }
    shader(gl.VERTEX_SHADER,'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}');
    shader(gl.FRAGMENT_SHADER,`
      precision highp float;
      uniform sampler2D relief;
      uniform vec3 disk;
      uniform vec2 angle;
      void main(){
        vec2 p=(gl_FragCoord.xy-disk.xy)/disk.z;
        float d=length(p);
        if(d>=1.)discard;
        float z=sqrt(max(0.,1.-d*d));
        float a=sin(angle.y),b=cos(angle.y);
        float lon=angle.x+atan(p.x,z*b-p.y*a);
        float lat=asin(clamp(p.y*b+z*a,-1.,1.));
        vec3 c=texture2D(relief,vec2(.5+lon/6.2831853,.5-lat/3.14159265)).rgb;
        float water=smoothstep(.025,.105,c.b-max(c.g,c.r));
        vec3 land=c*vec3(.69,.85,.85)+vec3(-.08,-.03,.0);
        vec3 sea=vec3(.025,.14,.29)+vec3(.14,.68,.95)*(c.b-.56);
        vec3 n=vec3(p,z);
        float light=max(0.,dot(n,normalize(vec3(-.45,.62,.87))));
        vec3 base=mix(land,sea,water)*(.33+.84*light);
        vec3 air=vec3(.16,.55,.95)*pow(1.-z,3.)*(.48+light);
        gl_FragColor=vec4(base+air,1.);
      }`);
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    const pos=gl.getAttribLocation(program,'p');
    gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,texture);gl.generateMipmap(gl.TEXTURE_2D);
    if(gl.getError()!==gl.NO_ERROR)return null;
    const disk=gl.getUniformLocation(program,'disk'),angle=gl.getUniformLocation(program,'angle');
    return (center,radius,rotation,ratio)=>{
      gl.viewport(0,0,earth.width,earth.height);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3f(disk,center[0]*ratio,earth.height-center[1]*ratio,radius*ratio);
      gl.uniform2f(angle,-rotation[0]*Math.PI/180,-rotation[1]*Math.PI/180);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
  }
  earth.addEventListener('webglcontextlost',event=>{event.preventDefault();paint=null;redraw();});
  earth.addEventListener('webglcontextrestored',()=>{paint=undefined;redraw();});
  function globe(w,h,ratio,{center,radius,mobile},rotation,skyPhase){
    stars(w,h,ratio,mobile);
    sky.style.transform='translateX('+(-skyPhase*w)+'px)';
    if(!ready)return false;
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(earth.width!==width||earth.height!==height){earth.width=width;earth.height=height;}
    if(paint===undefined){try{paint=prepare();}catch{paint=null;}}
    if(!paint)return false;
    paint(center,radius,rotation,ratio);return true;
  }
  function atlas(ctx,projection){
    if(!ready)return;
    const [x,y]=projection.translate(),r=projection.scale()*Math.PI;
    // Roll the equirectangular raster by the same longitude as D3. Clip
    // the two copies to one world so relief and country hit tests stay aligned.
    const shift=((-projection.rotate()[0]%360)+360)%360/360;
    const left=x-r,top=y-r/2,width=2*r;
    ctx.save();ctx.beginPath();ctx.rect(left,top,width,r);ctx.clip();
    ctx.drawImage(relief,left-width*shift,top,width,r);
    ctx.drawImage(relief,left+width*(1-shift),top,width,r);
    ctx.fillStyle='#d5f4ef59';ctx.fillRect(left,top,width,r);
    ctx.restore();
  }
  return {globe,atlas};
};
