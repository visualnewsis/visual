import * as THREE from '../dmz/js/lib/three.module.min.js';

const smooth=(x,low,high)=>THREE.MathUtils.smoothstep(x,low,high);
const mix=THREE.MathUtils.lerp;

// Tileable fractal noise. Its broad features determine the cloud silhouette,
// and the smaller octaves break up the edges. Both banks share one texture.
function weatherMap() {
  const size=256, grid=new Float32Array(size*size);
  let state=8213;
  for (let i=0;i<grid.length;i++) {
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    grid[i]=state/4294967296;
  }
  const get=(x,y)=>grid[(y&255)*size+(x&255)];
  const bytes=new Uint8Array(size*size*4);
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    let value=0,amplitude=.51;
    for (let period=4;period<=128;period*=2) {
      const sx=x*period/size,sy=y*period/size;
      const ix=Math.floor(sx),iy=Math.floor(sy);
      const a=smooth(sx-ix,0,1),b=smooth(sy-iy,0,1);
      const nextX=(ix+1)%period,nextY=(iy+1)%period;
      value+=amplitude*mix(mix(get(ix,iy),get(nextX,iy),a),mix(get(ix,nextY),get(nextX,nextY),a),b);
      amplitude*=.5;
    }
    const offset=(y*size+x)*4;
    bytes[offset]=bytes[offset+1]=bytes[offset+2]=Math.round(value*255);
    bytes[offset+3]=255;
  }
  const map=new THREE.DataTexture(bytes,size,size);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

function makeCloudBank(scene,map,tuftMap,y,depth,seed,mobile) {
  const subdivisions=mobile?44:72;
  const geo=new THREE.PlaneGeometry(2800,2800,subdivisions,subdivisions);
  geo.rotateX(-Math.PI/2);
  const sheets=[];
  const layers=mobile?2:3;
  for (let i=0;i<layers;i++) {
    const slice=i/(layers-1);
    const mat=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
      uniforms:{
        weather:{value:map}, phase:{value:seed}, slice:{value:slice},
        drift:{value:0}, visibility:{value:0}
      },
      vertexShader:`
        uniform float phase, slice, drift;
        uniform sampler2D weather;
        varying vec3 point;
        void main() {
          point=(modelMatrix*vec4(position,1.)).xyz;
          vec2 p=point.xz*.0017+vec2(phase+drift,-phase);
          float hill=texture2D(weather,p).r;
          point.y+=(hill-.5)*(48.+slice*26.);
          gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
        }`,
      fragmentShader:`
        uniform sampler2D weather;
        uniform float phase, slice, drift, visibility;
        varying vec3 point;
        void main() {
          vec2 p=point.xz*.0017+vec2(phase+drift,-phase);
          float broad=texture2D(weather,p).r;
          float billow=texture2D(weather,p*3.7+vec2(.36,.58)+slice*.050).r;
          float wisps=texture2D(weather,p*10.3+slice*.10).r;
          float field=.59*broad+.32*billow+.09*wisps;
          float density=smoothstep(.34+.06*abs(slice*2.-1.),.65,field);
          float edge=1.-smoothstep(850.,1370.,length(point.xz));
          float opening=mix(.44,1.,smoothstep(25.,295.,length(point.xz)));
          float alpha=density*edge*visibility*opening*(.42+.24*slice);
          if(alpha<.008) discard;
          float light=smoothstep(.32,.71,field)*.46+.46*slice+
            .75*(billow-texture2D(weather,p*3.7+vec2(.36,.58)+slice*.05+vec2(-.02,.012)).r);
          vec3 color=mix(vec3(.36,.48,.60),vec3(.94,.96,.97),clamp(light,0.,1.));
          gl_FragColor=vec4(color,alpha);
          #include <colorspace_fragment>
        }`
    });
    const sheet=new THREE.Mesh(geo,mat);
    sheet.position.y=y+(slice-.5)*depth;
    scene.add(sheet);
    sheets.push(sheet);
  }
  // Offset banks of cumulus break up the continuous deck at the horizon
  // and put individual, translucent edges between the viewer and the site.
  const mirrored=tuftMap.clone();
  mirrored.repeat.x=-1;
  mirrored.offset.x=1;
  const tufts=[];
  for (let i=0;i<(mobile?10:15);i++) {
    const angle=i*2.39996+seed*13;
    const far=i>=5;
    const radius=far?198+(i%5)*32:53+(i%3)*16;
    const span=far?143+(i%4)*36:32+(i%4)*12;
    const paint=new THREE.SpriteMaterial({map:i%3===0?mirrored:tuftMap,transparent:true,depthWrite:false,
      fog:true,toneMapped:false,color:i%4===0?0xe7eff3:0xffffff});
    paint.rotation=.03*Math.sin(angle);
    paint.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.71,.81,.90),.22);
        diffuseColor.a*=smoothstep(0.,.12,vMapUv.y)*(1.-smoothstep(.88,1.,vMapUv.y));`);
    };
    const puff=new THREE.Sprite(paint);
    const x=Math.cos(angle)*radius, z=Math.sin(angle)*radius;
    puff.position.set(x,y+depth*(.18+.18*Math.sin(angle*3)),z);
    puff.scale.set(span,span*(.46+.07*Math.sin(angle)),1);
    puff.center.y=.36;
    scene.add(puff);
    tufts.push({puff,x,angle});
  }
  return {y,depth,sheets,tufts};
}

function artPlane(loader, name, height, columns=1, rows=1) {
  const map=loader.load(new URL(`./sky-${name}-v2.webp`,import.meta.url).href);
  map.colorSpace=THREE.SRGBColorSpace;
  const paint=new THREE.MeshBasicMaterial({map,alphaTest:.10,side:THREE.DoubleSide,toneMapped:false,fog:false});
  const sprite=new THREE.Mesh(new THREE.PlaneGeometry(1,height,columns,rows),paint);
  sprite.name=name;
  return sprite;
}

// The building mesh has open gaps between floors. Mask only rear flyers
// against its full outline, so no part of a distant flyer shows in those gaps.
function maskRearFlight(material, tower) {
  material.onBeforeCompile=shader=>{
    shader.uniforms.flightTower=tower;
    shader.vertexShader='varying vec3 flyerPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      flyerPosition=(modelMatrix*vec4(transformed,1.)).xyz;`);
    shader.fragmentShader='uniform vec3 flightTower;\nvarying vec3 flyerPosition;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      vec3 ray=flyerPosition-cameraPosition;
      vec3 inv=(step(vec3(0.),ray)*2.-1.)/max(abs(ray),vec3(.00001));
      vec3 p=(vec3(-flightTower.x,0.,-flightTower.z)-cameraPosition)*inv;
      vec3 q=(flightTower-cameraPosition)*inv;
      vec3 a=min(p,q);
      vec3 b=max(p,q);
      float entry=max(a.x,max(a.y,a.z));
      float leaveDepth=min(b.x,min(b.y,b.z));
      if (leaveDepth>max(0.,entry) && entry<1.) discard;`);
  };
}

function addJetTrail(jet) {
  const canvas=document.createElement('canvas');
  canvas.width=128;
  canvas.height=32;
  const brush=canvas.getContext('2d');
  const fade=brush.createLinearGradient(0,0,128,0);
  fade.addColorStop(0,'rgba(223,238,247,0)');
  fade.addColorStop(.80,'rgba(223,238,247,.48)');
  fade.addColorStop(1,'rgba(223,238,247,.12)');
  brush.fillStyle=fade;
  brush.filter='blur(2px)';
  brush.fillRect(0,9,128,3);
  brush.fillRect(14,19,114,3);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const plume=new THREE.Mesh(new THREE.PlaneGeometry(.86,.16),
    new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}));
  plume.position.set(-.71,-.055,-.012);
  plume.rotation.z=.12;
  jet.add(plume);
}

export function createSky(scene,cloudMaps,flocks,mobile,riseScale) {
  const map=weatherMap();
  const banks=[makeCloudBank(scene,map,cloudMaps[1],310*riseScale,64*riseScale,.14,mobile),
    makeCloudBank(scene,map,cloudMaps[2],708*riseScale,70*riseScale,.73,mobile)];
  const loader=new THREE.TextureLoader();
  const raptor=artPlane(loader,'eagle',.6667,24,12);
  const featherFlex={value:0};
  raptor.material.onBeforeCompile=shader=>{
    shader.uniforms.featherFlex=featherFlex;
    shader.vertexShader='uniform float featherFlex;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float wingTip=smoothstep(.13,.48,abs(uv.x-.46));
      transformed.y+=wingTip*featherFlex;
      transformed.z+=wingTip*featherFlex*(uv.x-.5)*2.;`);
  };

  const serpent=artPlane(loader,'dragon',.3333,72,12);
  const wave={value:0},notice={value:0};
  serpent.material.onBeforeCompile=shader=>{
    shader.uniforms.wave=wave;
    shader.uniforms.notice=notice;
    shader.vertexShader='uniform float wave, notice;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float tail=pow(1.-uv.x,1.15);
      float head=smoothstep(.73,.95,uv.x);
      transformed.y+=(sin(wave-tail*8.)*.031+sin(wave*.6-tail*12.)*.009)*tail+notice*head*.024;
      transformed.z+=sin(wave-tail*6.5)*tail*.040+notice*head*.058;
      transformed.x-=notice*head*.035;`);
    shader.fragmentShader='uniform float notice;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 pearlDelta=(vMapUv-vec2(.911,.479))*vec2(3.,1.);
      float pearl=exp(-470.*dot(pearlDelta,pearlDelta));
      diffuseColor.rgb+=vec3(.22,.16,.07)*notice*pearl;`);
  };

  const jet=artPlane(loader,'jet',.625);
  const shuttle=artPlane(loader,'shuttle',.83);
  const satellite=artPlane(loader,'satellite',.58);
  addJetTrail(jet);
  const flightDeck=new THREE.Group();
  flightDeck.name='하늘 비행 경로';
  flightDeck.add(raptor,serpent,jet,shuttle,satellite,...flocks.map(flock=>flock.formation));
  scene.add(flightDeck);
  const flightTower={value:new THREE.Vector3(11.04,0,8.92)};
  const rearPaints=new Set([shuttle.material,satellite.material]);
  for (const {formation} of flocks) formation.traverse(object=>{
    if (object.isMesh) rearPaints.add(object.material);
  });
  for (const paint of rearPaints) maskRearFlight(paint,flightTower);
  const clearFog=new THREE.Color(0xc6d5de),mist=new THREE.Color(0xdce7ed);
  const blue=new THREE.Color(0x719bb7),upperBlue=new THREE.Color(0x345d86),horizon=new THREE.Color(0xa8c8de);
  const atmosphere=new THREE.ShaderMaterial({
    depthTest:false,depthWrite:false,toneMapped:false,
    uniforms:{topColor:{value:new THREE.Color()}, horizonColor:{value:new THREE.Color()}, opacity:{value:0}},
    vertexShader:`
      varying float screenHeight;
      void main() {
        screenHeight=uv.y;
        gl_Position=vec4(position.xy,1.,1.);
      }`,
    fragmentShader:`
      uniform vec3 topColor, horizonColor;
      uniform float opacity;
      varying float screenHeight;
      void main() {
        vec3 color=mix(horizonColor,topColor,smoothstep(.09,1.,screenHeight));
        gl_FragColor=vec4(color,opacity);
        #include <colorspace_fragment>
        gl_FragColor.rgb*=opacity;
      }`
  });
  // Draw under the opaque geometry and the existing translucent clouds.
  // Transparent pixels still reveal the street-level backdrop in the page.
  const sky=new THREE.Mesh(new THREE.PlaneGeometry(2,2),atmosphere);
  sky.frustumCulled=false;
  sky.renderOrder=-100;
  scene.add(sky);

  return function update(camera,level,time,riding,wingTime,idleTime,towerHeight) {
    flightDeck.position.copy(camera.position);
    flightDeck.quaternion.copy(camera.quaternion);
    flightTower.value.y=towerHeight;
    const focalSlope=Math.tan(THREE.MathUtils.degToRad(camera.fov*.5));
    const towerDepth=Math.hypot(camera.position.x,camera.position.z);
    // Front and rear lanes never interpolate through the building's depth.
    const front=Math.max(8,towerDepth-25);
    const rear=towerDepth+33;

    // Flight positions are rebuilt from the floor. Depth is in camera units,
    // so the tower and clouds can occlude the art even while scrolling back.
    function inBand(object,start,end) {
      object.visible=riding && level>=start && level<=end;
      return (level-start)/(end-start);
    }

    function place(object,depth,x,y,width) {
      const halfHeight=depth*focalSlope;
      const halfWidth=halfHeight*camera.aspect;
      object.position.set(x*halfWidth,y*halfHeight,-depth);
      object.scale.setScalar(2*halfWidth*width);
      object.quaternion.identity();
    }

    let immersion=0;
    for (const bank of banks) {
      const dy=camera.position.y-bank.y;
      const fade=riding?smooth(dy/riseScale,-136,-66)*smooth(level,66,94):0;
      for (const sheet of bank.sheets) {
        sheet.visible=fade>.001;
        if (!sheet.visible) continue;
        sheet.material.uniforms.visibility.value=fade;
        sheet.material.uniforms.drift.value=time*.0000007;
        sheet.renderOrder=4-Math.abs(camera.position.y-sheet.position.y)*.0005;
      }
      for (const {puff,x,angle} of bank.tufts) {
        puff.visible=fade>.001;
        if (!puff.visible) continue;
        puff.position.x=x+11*Math.sin(time*.00010+angle);
        puff.renderOrder=4.002-Math.abs(camera.position.y-puff.position.y)*.0005;
        puff.material.opacity=fade*.77;
      }
      immersion=Math.max(immersion,fade*(1-smooth(Math.abs(dy),bank.depth*.24,bank.depth*.64)));
    }
    scene.fog.color.copy(clearFog).lerp(mist,immersion);
    scene.fog.density=mix(.0014,.0185,immersion);
    const upper=riding?smooth(level,32,185):0;
    const summit=riding?smooth(level,205,320):0;
    atmosphere.uniforms.topColor.value.copy(blue).lerp(upperBlue,summit).lerp(mist,immersion*.43);
    atmosphere.uniforms.horizonColor.value.copy(horizon).lerp(mist,immersion*.64);
    atmosphere.uniforms.opacity.value=mix(upper,1,immersion);
    sky.visible=atmosphere.uniforms.opacity.value>.001;

    for (const {formation,birds,index} of flocks) {
      const pass=inBand(formation,index?29:22,index?65:56);
      if (!formation.visible) continue;
      const depth=rear+(index?13:0);
      place(formation,depth,mix(1.23,-1.35,pass),mix(-.38,.48,pass),index?.018:.022);
      formation.rotateY(-.37);
      birds.forEach(([left,right],i)=>{
        const beat=wingTime*.0033+i*1.47+index*.45;
        const flap=.18+.43*Math.sin(beat)*(.58+.42*Math.cos(beat*.24));
        left.rotation.z=-flap;
        right.rotation.z=flap;
      });
    }

    const bank=inBand(raptor,106,158);
    if (raptor.visible) {
      const turn=smooth(bank,.27,.58);
      const x=mix(1.25,-1.27,smooth(bank,0,1));
      const depth=mix(front,front*.70,turn);
      place(raptor,depth,x,.16+.18*Math.sin(bank*Math.PI),mix(.10,mobile?.35:.265,turn));
      raptor.rotateZ(mix(-.12,.19,turn)-.22*Math.sin(bank*2*Math.PI));
      raptor.rotateY(.13*Math.cos(bank*Math.PI));
      featherFlex.value=.023*Math.sin(wingTime*.004)+.10*Math.sin(smooth(bank,.44,.67)*2*Math.PI);
    }

    const crossing=inBand(jet,159,205);
    if (jet.visible) {
      const depth=front*(.91+.09*Math.cos(crossing*Math.PI));
      place(jet,depth,mix(-1.22,1.35,crossing),mix(-.29,.40,crossing),mobile?.26:.19);
      jet.rotateZ(.03+.07*Math.sin(crossing*Math.PI));
    }

    const passage=inBand(serpent,206,265);
    if (serpent.visible) {
      const emerge=smooth(passage,.19,.53);
      const depth=mix(front,front*.67,emerge);
      const y=mix(-.34,.29,passage)+.14*Math.sin(passage*Math.PI);
      const path=mix(-1.27,1.30,smooth(passage,0,1))-.15*Math.sin(passage*Math.PI);
      place(serpent,depth,path,y,mix(.37,mobile?.72:.62,emerge));
      const watching=smooth(level,233,237)*(1-smooth(level,247,251));
      notice.value=watching*smooth(idleTime,700,1350)*(1-smooth(idleTime,2850,3700));
      wave.value=wingTime*.00175;
      serpent.rotateZ(.10+.06*Math.sin(passage*2*Math.PI));
      serpent.rotateY(-.19*(1-emerge));
    }

    const climb=inBand(shuttle,266,302);
    if (shuttle.visible) {
      place(shuttle,rear,mix(-1.26,1.28,climb),mix(-.46,.55,climb),mobile?.28:.192);
      shuttle.rotateZ(-.10+.05*Math.sin(climb*Math.PI));
    }

    const arrival=inBand(satellite,303,320);
    if (satellite.visible) {
      place(satellite,rear,mix(1.27,.70,arrival),mix(.52,.38,arrival),mobile?.24:.176);
      satellite.rotateZ(.06*Math.sin(arrival*Math.PI));
    }
  };
}
