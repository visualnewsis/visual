/* D3 owns the map projection and all hit testing, with optional shaded relief.
 * D3 clips countries at the horizon; the same data supports a flat world map.
 */
window.NewsmapGlobe=(root,geography,onSelect)=>{
  'use strict';
  const d3=window.d3,canvas=root.querySelector('#world-canvas'),ctx=canvas.getContext('2d');
  if(!ctx)throw new Error('Canvas unavailable');
  const wrap=root.querySelector('#world-canvas-wrap'),pins=root.querySelector('#world-pins');
  const spinButton=root.querySelector('#world-spin'),chooser=root.querySelector('#world-nearby');
  const media=matchMedia('(prefers-reduced-motion:reduce)');
  let w=0,h=0,ratio=1,projection,groups=[],selected='',flat=false,scale=1,rotation=[-115,-18,0],pan=[0,0],active=true,spinning=false,frame=0,last=0,dirty=true;
  // A seam at 30°W keeps South America intact and Korea near the middle.
  const atlasMeridian=150,rad=Math.PI/180;
  const graticule=d3.geoGraticule10(),flatGrid=d3.geoGraticule().step([30,30])(),sphere={type:'Sphere'},elements=new Map(),pointers=new Map(),pulsed=new Map();
  let gesture=null,dragged=false,drawnPoints=[],reserved=[],introDone=false,guideReady=false,guideFailed=false,lastScope=null,viewTouched=false;
  let skyPhase=0,surface,introEnd=0,allowIntro=false,mobile=false,compact=false,peek=0;
  function addSurface(){surface=window.NewsmapSurface(wrap,request);request();}
  const stars=Array.from({length:115},(_,i)=>({x:((i*73.213+17)%997)/997,y:((i*137.9+53)%991)/991,r:i%19===0?1.5:i%3===0?.9:.5,a:i%7===0?.65:.25}));
  function circle(x,y,r){ctx.beginPath();ctx.arc(x,y,Math.max(0,r),0,Math.PI*2);}
  function stop(){introEnd=0;spinning=false;spinButton.setAttribute('aria-pressed','false');spinButton.setAttribute('aria-label','지구본 회전 시작');spinButton.querySelector('span').textContent='회전 시작';if(!active&&frame){cancelAnimationFrame(frame);frame=0;}last=0;}
  function request(){dirty=true;if(active&&!frame)frame=requestAnimationFrame(draw);}
  function cancelGuide(){pulsed.clear();request();}
  function interact(){viewTouched=true;cancelGuide();}
  function visiblePoint(g,view){
    const point=projection(g.center),centerCoords=projection.invert(flat?[w/2,h/2]:view.center);
    if(flat&&point&&!inAtlas(...point,view.usable))return false;
    return (flat||d3.geoDistance(g.center,centerCoords)<Math.PI/2-.025)&&point&&point[0]>=8&&point[0]<=w-8&&point[1]>=95&&point[1]<=view.usable-55&&!reserved.some(b=>point[0]>=b[0]&&point[0]<=b[0]+b[2]&&point[1]>=b[1]&&point[1]<=b[1]+b[3]);
  }
  function beginGuide(view){
    introDone=true;
    const candidates=[...groups].sort((a,b)=>(b.country===selected)-(a.country===selected)||(b.latest||0)-(a.latest||0)||b.count-a.count);
    if(!viewTouched&&!selected&&!flat&&candidates.length&&!candidates.some(g=>visiblePoint(g,view))){
      rotation=[-candidates[0].center[0],-candidates[0].center[1],0];view=configure();
    }
    if(!guideFailed&&!media.matches)candidates.filter(g=>g.pulse&&visiblePoint(g,view)).slice(0,3).forEach((g,i)=>pulsed.set(g.country,performance.now()+i*220));
    if(allowIntro&&!viewTouched&&!guideFailed&&!media.matches&&!flat&&!selected){
      startSpin();last=performance.now();introEnd=last+12000;
    }
    return view;
  }
  function atlasBounds(usable){
    const top=mobile?(compact?112:94):122;
    const bottom=Math.max(top+65,usable-(mobile?(compact?62:134):w<660?136:94));
    return {top,bottom,margin:mobile?10:24};
  }
  function inAtlas(x,y,usable){
    const {top,bottom,margin}=atlasBounds(usable);
    return x>=margin&&x<=w-margin&&y>=top&&y<=bottom;
  }
  function configure(){
    const usable=h-peek;
    const globeTop=100,globeBottom=Math.max(globeTop+80,usable-56);
    const narrow=!mobile&&w<815;
    const center=compact?[w*.5,(globeTop+globeBottom)/2]:mobile?[w*.5,(102+usable-128)/2]:narrow?[w*.54,h*.49]:[w*.52,h*.50];
    const radius=compact?Math.min(w*.43,(globeBottom-globeTop)/2):mobile?Math.max(52,Math.min(w*.43,(usable-232)/2)):Math.max(60,Math.min(w*.41,(h-(narrow?195:140))/2,370));
    if(flat){
      const {top,bottom,margin}=atlasBounds(usable);
      projection=d3.geoEquirectangular().rotate([pan[0]-atlasMeridian,0])
        .fitExtent([[margin,top],[w-margin,bottom]],sphere);
      const size=projection.scale()*scale;
      // Keep both poles visible at full-world scale. As zoom increases,
      // bring the target latitude to the middle without exposing blank space.
      const maxShift=Math.max(0,(size*Math.PI-(bottom-top))/2);
      const shift=Math.max(-maxShift,Math.min(maxShift,pan[1]*rad*size));
      projection.scale(size).translate([w/2,(top+bottom)/2+shift]);
    }else projection=d3.geoOrthographic().translate(center).scale(radius*scale).rotate(rotation).clipAngle(90).precision(.5);
    return {mobile,center,radius:radius*scale,usable};
  }
  // A full repeat has the same pixels at either end. Keep the sky still
  // during country centering, zoom, and reduced-motion navigation.
  function turn(degrees){
    rotation[0]+=degrees;
    if(!media.matches){
      skyPhase=(skyPhase+degrees/(mobile?200:360))%1;
      if(skyPhase<0)skyPhase+=1;
    }
  }
  function draw(time){
    frame=0;if(!active)return;
    let delta=0;
    if(spinning){
      delta=last?Math.max(0,Math.min(time-last,500)):0;
      last=time;dirty=true;
      if(introEnd){
        const remaining=Math.max(0,introEnd-time);
        turn(delta*(mobile ? .0008 : .0012)*Math.min(1,remaining/900));
        if(!remaining)stop();
      }else turn(delta*.0028);
    }
    if(!dirty&&!spinning)return;dirty=false;
    if(!w||!h)return;
    let view=configure();if(!introDone&&guideReady)view=beginGuide(view);
    const {center,radius,usable}=view;
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
    const relief=!flat&&surface?.globe(w,h,ratio,view,rotation,skyPhase);
    if(!flat&&!surface)for(const s of stars){ctx.fillStyle='rgba(180,225,235,'+s.a+')';circle(((s.x-skyPhase+1)%1)*w,s.y*h,s.r);ctx.fill();}
    const path=d3.geoPath(projection,ctx);
    if(!flat){
      const halo=ctx.createRadialGradient(center[0],center[1],radius*.98,center[0],center[1],radius*1.15);
      halo.addColorStop(0,'#58bdff00');halo.addColorStop(.12,'#58bdff60');halo.addColorStop(.38,'#2688ed2a');halo.addColorStop(1,'#24678700');ctx.fillStyle=halo;circle(...center,radius*1.15);ctx.fill();
    }
    if(flat){
      const {top,bottom,margin}=atlasBounds(usable);
      ctx.save();ctx.beginPath();ctx.rect(margin,top,w-margin*2,bottom-top);ctx.clip();
      ctx.beginPath();path(sphere);
      ctx.fillStyle='#b6d7df';ctx.fill();
      surface?.atlas(ctx,projection);
    }
    else if(!relief){
      ctx.beginPath();path(sphere);
      const ocean=ctx.createLinearGradient(0,center[1]-radius,w,h);ocean.addColorStop(0,'#1b475b');ocean.addColorStop(.55,'#102e44');ocean.addColorStop(1,'#081d30');ctx.fillStyle=ocean;ctx.fill();
      ctx.strokeStyle='#467c8b88';ctx.lineWidth=.8;ctx.stroke();
    }
    const mapGroups=new Map(groups.map(g=>[g.country,g]));
    for(const f of geography.features){
      ctx.beginPath();path(f);
      const g=mapGroups.get(f.id);
      const chosen=f.id===selected;
      ctx.fillStyle=flat?(chosen?'#14a48f9e':g?'#d7f3df55':'#fff5de70'):
        relief?(chosen?'#42d7ac85':g?.placeCount?'#23bba438':g?'#2f95c124':'#09182815'):
        (chosen?'#4e9585':g?(g.placeCount?'#306f71':'#244d60'):'#1b3b4f');
      ctx.fill();ctx.strokeStyle=flat?(chosen?'#00695e':'#526f78ad'):(chosen?'#bdffdd':relief?'#d3f5ff85':'#4b75877a');
      ctx.lineWidth=chosen?1.3:flat?.65:.55;ctx.stroke();
    }
    ctx.beginPath();path(flat?flatGrid:graticule);ctx.lineWidth=.5;ctx.strokeStyle=flat?'#3659684a':'#c8e6ff22';ctx.stroke();
    if(!flat){
      ctx.save();circle(...center,radius);ctx.clip();
      const shade=ctx.createRadialGradient(...center,radius*.66,...center,radius);
      shade.addColorStop(0,'#05162b00');shade.addColorStop(.78,'#02132730');shade.addColorStop(.98,'#6fc8ff40');shade.addColorStop(1,'#aee3ff99');
      ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);ctx.restore();
      circle(...center,radius);ctx.strokeStyle='#9ad4ffc4';ctx.lineWidth=1;ctx.stroke();
    }
    if(flat){
      const [cx,cy]=projection.translate(),r=projection.scale()*Math.PI;
      const {top,bottom,margin}=atlasBounds(usable);
      const left=Math.max(cx-r,margin),right=w-left;
      const north=Math.max(top,cy-r/2),south=Math.min(bottom,cy+r/2);
      ctx.strokeStyle='#31617280';ctx.lineWidth=1;
      ctx.strokeRect(left,north,right-left,south-north);
      if(!mobile&&right-left>550){
        ctx.beginPath();
        for(let lon=-180;lon<180;lon+=5){
          const x=projection([lon,0])[0],length=lon%30===0?6:2.5;
          ctx.moveTo(x,north);ctx.lineTo(x,north+length);
          ctx.moveTo(x,south);ctx.lineTo(x,south-length);
        }
        ctx.stroke();
        if(south===cy+r/2){
          ctx.fillStyle='#335a65';ctx.font='10px system-ui';ctx.textAlign='center';
          for(let lon=-180;lon<180;lon+=30){
            const x=projection([lon,0])[0];
            if(x>left+22&&x<right-22)ctx.fillText(Math.abs(lon)+'°'+(lon===0||lon===-180?'':lon<0?'W':'E'),x,south-10);
          }
        }
      }
      ctx.restore();
    }
    drawnPoints=[];
    const placed=reserved.map(box=>[...box]);
    const centerCoords=projection.invert(flat?[w/2,h/2]:center);
    let animatingPulse=false;
    const sorted=[...groups].sort((a,b)=>(b.country===selected)-(a.country===selected)||
      (flat?(b.country==='KR')-(a.country==='KR'):0)||b.count-a.count||(b.latest||0)-(a.latest||0));
    for(const g of sorted){
      const el=elements.get(g.country);if(!el)continue;
      const front=flat||d3.geoDistance(g.center,centerCoords)<Math.PI/2-.025;
      const point=projection(g.center);
      if(!front||!point||(flat&&!inAtlas(...point,usable))||point[0]<8||point[0]>w-8||point[1]<95||point[1]>usable-55){el.hidden=true;continue;}
      const [x,y]=point;
      const started=pulsed.get(g.country);
      if(g.pulse&&started!==undefined&&!guideFailed&&!media.matches){
        const elapsed=performance.now()-started;
        for(const delay of [0,1100]){
          const age=elapsed-delay;
          if(age>=0&&age<4400){
            const phase=(age%2200)/2200;
            ctx.strokeStyle=flat?'rgba(8,123,121,'+(.65*(1-phase))+')':'rgba(101,224,188,'+(.7*(1-phase))+')';
            ctx.lineWidth=1.5;circle(x,y,4+phase*18);ctx.stroke();
          }
        }
        if(elapsed<5500)animatingPulse=true;
      }
      drawnPoints.push({country:g.country,x,y});
      const dot=g.country===selected?5:3.5;
      ctx.strokeStyle=flat?'#ffffff':'#07182b';ctx.lineWidth=3.6;
      circle(x,y,dot);ctx.stroke();
      ctx.fillStyle=flat?(g.placeCount?'#087B79':'#fff'):(g.placeCount?'#63f7c6':'#11293b');
      ctx.strokeStyle=flat?'#087B79':'#a1ffe4';ctx.lineWidth=1.4;
      ctx.fill();ctx.stroke();
    }
    // Keep a fixed touch target and try the opposite side before losing a label.
    // No label may sit over a neighbouring country's selectable dot.
    const limit=flat?(mobile?(scale>=1.5?8:4):(scale>=1.5?16:10)):(mobile?7:18);
    const anchors=[];
    const korea=flat&&geography.countries?.KR?.center;
    if(korea){
      // Keep the peninsula legible even when the reporting period has no KR pin.
      const [kx,ky]=projection(korea);
      if(inAtlas(kx,ky,usable))placed.push([kx-5,ky-8,10,12]);
    }
    for(const {country,x,y} of drawnPoints){
      const el=elements.get(country);
      if(anchors.length>=limit||anchors.some(p=>Math.hypot(x-p.x,y-p.y)<10)){el.hidden=true;continue;}
      const width=el.labelWidth;
      const candidates=[[x+10,y-22],[x-10-width,y-22]];
      if(flat&&country==='KR')candidates.unshift([x-width/2,y-61]);
      if(flat){
        // Dense East Asian and European dots can use a short callout.
        for(const dy of [-39,39])for(const shift of [0,24,-24])candidates.push([x-width/2+shift,y+dy-22]);
      }
      const box=candidates.map(([left,top])=>[left,top,width,44]).find(([l,t])=>
        l>=4&&l+width<=w-4&&t>=0&&t+44<=usable&&
        !placed.some(([bx,by,bw,bh])=>l<bx+bw+3&&l+width+3>bx&&t<by+bh+1&&t+45>by)&&
        !drawnPoints.some(p=>Math.abs(p.y-t-22)<(flat?26:20)&&p.x>l-6&&p.x<l+width+6));
      if(!box){el.hidden=true;continue;}
      placed.push(box);anchors.push({x,y});el.hidden=false;
      const labelY=box[1]+22;
      if(flat&&labelY!==y){
        ctx.save();ctx.beginPath();ctx.moveTo(x,y+Math.sign(labelY-y)*6);
        ctx.lineTo(box[0]+width/2,labelY);
        ctx.lineWidth=2.5;ctx.strokeStyle='#ffffffce';ctx.stroke();
        ctx.lineWidth=1;ctx.strokeStyle='#13635f';ctx.stroke();ctx.restore();
      }
      el.style.left=box[0]+'px';el.style.top=labelY+'px';
    }
    if(flat)atlasText(placed,usable,korea);
    if(spinning||animatingPulse){dirty=true;frame=requestAnimationFrame(draw);}
  }
  function atlasText(placed,usable,korea){
    const mapWidth=projection.scale()*2*Math.PI;
    if(mapWidth<320)return;
    ctx.save();
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='600 '+(mapWidth>850?13:mapWidth>500?11:10)+'px '+(getComputedStyle(wrap).fontFamily||'sans-serif');
    // A plain geographic name (no marker or count) when Korea has no articles.
    if(korea&&!elements.has('KR')&&mapWidth>=530){
      const [x,y]=projection(korea);
      const clear=!placed.some(([l,t,b,h])=>x+33>l&&x-33<l+b&&y-45>t&&y-67<t+h)
        &&!drawnPoints.some(p=>Math.abs(x-p.x)<33&&Math.abs(p.y-y+56)<16);
      if(clear&&inAtlas(x-33,y-66,usable)&&inAtlas(x+33,y,usable)){
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-45);
        ctx.strokeStyle='#284e54';ctx.lineWidth=1;ctx.stroke();
        ctx.lineWidth=3;ctx.strokeStyle='#f8fcf5e8';ctx.strokeText('대한민국',x,y-56);
        ctx.fillStyle='#24484a';ctx.fillText('대한민국',x,y-56);
      }
    }
    ctx.fillStyle='#224f63bd';
    for(const [lon,lat,text] of [[-151,-8,'태  평  양'],[80,-20,'인  도  양'],[-30,22,'대  서  양'],[162,39,'북 태 평 양']]){
      if((lon===162&&scale<1.7)||(mapWidth<470&&lon!==-151))continue;
      const [x,y]=projection([lon,lat]),half=(ctx.measureText(text)?.width||64)/2+7;
      if(!inAtlas(x-half,y-10,usable)||!inAtlas(x+half,y+10,usable)||Math.abs(x-w/2)>mapWidth/2-half)continue;
      if(placed.some(([l,t,b,h])=>x+half>l&&x-half<l+b&&y+12>t&&y-12<t+h))continue;
      if(drawnPoints.some(p=>Math.abs(x-p.x)<half&&Math.abs(y-p.y)<15))continue;
      ctx.fillText(text,x,y);
    }
    ctx.restore();
  }
  function measureLabels(){
    ctx.font='600 '+(mobile?11:12)+'px '+(getComputedStyle(wrap).fontFamily||'sans-serif');
    for(const el of elements.values()){
      const label=el.querySelector('span').textContent;
      el.labelWidth=Math.max(44,Math.ceil(ctx.measureText(label)?.width||label.length*12)+(flat?27:18));
      el.style.width=el.labelWidth+'px';
    }
  }
  function measureReserved(){
    mobile=matchMedia('(max-width:700px)').matches;
    compact=mobile&&matchMedia('(max-height:620px)').matches;
    peek=mobile?parseFloat(getComputedStyle(root.querySelector('.world-stage'),'::before').height)||210:0;
    measureLabels();
    const rect=wrap.getBoundingClientRect();
    reserved=[...root.querySelectorAll('.world-space-heading,.world-map-switch,.world-controls,.world-map-legend,.world-map-note,#world-key')].map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height).map(r=>[r.left-rect.left,r.top-rect.top,r.width,r.height]);
  }
  function resize(){
    const rect=wrap.getBoundingClientRect();if(!rect.width||!rect.height)return;
    w=rect.width;h=rect.height;ratio=Math.min(window.devicePixelRatio||1,1.5);
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);measureReserved();request();
  }
  function update(next,id,mode,guide={}){
    allowIntro=guide.intro===true;guideReady=guide.ready!==false;guideFailed=guide.failed===true;
    const scope=guide.scope??id+':'+mode;
    if(guideFailed||(lastScope!==null&&scope!==lastScope)){cancelGuide();pauseIntro();}
    lastScope=scope;
    const oldFlat=flat;groups=next;selected=id;flat=mode;if(oldFlat!==flat){scale=1;pan=[0,0];stop();}
    const keep=new Set(next.map(g=>g.country));for(const [key,el] of elements)if(!keep.has(key)){el.remove();elements.delete(key);}
    for(const g of groups){
      let el=elements.get(g.country);
      if(!el){el=document.createElement('button');el.className='world-pin';el.type='button';el.hidden=true;const dot=document.createElement('i');dot.setAttribute('aria-hidden','true');const label=document.createElement('span');el.append(dot,label);el.addEventListener('click',()=>{stop();onSelect(g.country);});pins.append(el);elements.set(g.country,el);}
      const label=el.querySelector('span');
      if(flat){
        const count=document.createElement('b');count.textContent=String(g.count);
        label.textContent=g.name+' ';label.append(count);
      }else label.textContent=g.name+' '+g.count;
      el.classList.toggle('related',!g.placeCount);
      el.classList.remove('new-pulse');
      el.setAttribute('aria-label',g.name+' 기사 '+g.count+'건'+(g.placeCount?' · 기사 속 장소 '+g.placeCount+'건':' · 관련 국가'));
      el.setAttribute('aria-pressed',String(g.country===selected));
    }
    canvas.setAttribute('aria-label',flat?'세계 뉴스 평면지도. 방향키로 이동하고 더하기 빼기로 확대합니다.':'세계 뉴스 지구본. 드래그 또는 방향키로 회전하고 더하기 빼기로 확대합니다. 나라 선택과 기사 목록으로도 탐색할 수 있습니다.');
    measureReserved();request();
  }
  // Keep the view in degrees so zooming or opening the drawer preserves focus.
  function moveAtlas(start,dx,dy){
    const unit=projection.scale()*rad;
    const {top,bottom}=atlasBounds(h-peek);
    const maxLat=Math.max(0,90-(bottom-top)/(2*unit));
    const originY=Math.max(-maxLat,Math.min(maxLat,start[1]));
    pan=[(start[0]+dx/unit)%360,Math.max(-maxLat,Math.min(maxLat,originY+dy/unit))];
  }
  function clampScale(value){return Math.max(flat?1:.8,Math.min(flat?(mobile?6:4):3,value));}
  function zoom(factor){stop();interact();scale=clampScale(scale*factor);request();}
  function home(){stop();interact();rotation=[-115,-18,0];scale=1;pan=[0,0];request();}
  function focus(coords){
    stop();interact();
    if(flat)pan=[atlasMeridian-coords[0],coords[1]];
    else rotation=[-coords[0],-coords[1],0];
    request();
  }
  function setActive(value){active=value;if(!value){if(chooser?.open)chooser.close();cancelGuide();stop();}else resize();}
  function startSpin(){spinning=true;spinButton.setAttribute('aria-pressed','true');spinButton.setAttribute('aria-label','지구본 회전 정지');spinButton.querySelector('span').textContent='회전 정지';last=0;}
  function spin(){if(media.matches||flat)return;interact();if(spinning)stop();else startSpin();}
  function pauseIntro(){if(introEnd){stop();interact();}}
  pins.addEventListener('focusin',pauseIntro);
  pins.addEventListener('pointermove',e=>{if(e.movementX||e.movementY)pauseIntro();});
  pins.addEventListener('pointerdown',stop);
  canvas.addEventListener('focus',pauseIntro);
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.001));},{passive:false});
  canvas.addEventListener('keydown',e=>{
    if(['+','=','-'].includes(e.key)){e.preventDefault();zoom(e.key==='-'?1/1.2:1.2);return;}
    if(e.key==='Home'){e.preventDefault();home();return;}
    const steps={ArrowLeft:[12,0],ArrowRight:[-12,0],ArrowUp:[0,-10],ArrowDown:[0,10]};
    if(!steps[e.key])return;e.preventDefault();stop();interact();const [dx,dy]=steps[e.key];if(flat){moveAtlas(pan,dx*3,-dy*3);}else{turn(dx);rotation[1]=Math.max(-85,Math.min(85,rotation[1]+dy));}request();
  });
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;stop();interact();pointers.set(e.pointerId,[e.clientX,e.clientY]);canvas.setPointerCapture(e.pointerId);
    const points=[...pointers.values()];gesture={points:points.map(p=>[...p]),rotation:[...rotation],pan:[...pan],scale,start:[e.clientX,e.clientY],id:e.pointerId};if(points.length===1)dragged=false;else dragged=true;
  });
  canvas.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId)||!gesture)return;
    pointers.set(e.pointerId,[e.clientX,e.clientY]);const points=[...pointers.values()];
    if(points.length===2&&gesture.points.length===2){const distance=p=>Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1]);scale=clampScale(gesture.scale*distance(points)/Math.max(1,distance(gesture.points)));dragged=true;}
    else if(points.length===1&&gesture.points.length===1){const dx=e.clientX-gesture.points[0][0],dy=e.clientY-gesture.points[0][1];if(Math.hypot(dx,dy)>6)dragged=true;if(flat)moveAtlas(gesture.pan,dx,dy);else{
        turn(gesture.rotation[0]+dx*.3-rotation[0]);
        rotation[1]=Math.max(-85,Math.min(85,gesture.rotation[1]-dy*.3));
      }}
    request();
  });
  function chooseNearby(point){
    if(!chooser)return false;
    const distance=p=>Math.hypot(p.x-point[0],p.y-point[1]);
    const nearby=drawnPoints.filter(p=>distance(p)<22).sort((a,b)=>distance(a)-distance(b));
    if(nearby.length<2)return false;
    chooser.querySelector('div').replaceChildren(...nearby.map(({country})=>{
      const button=document.createElement('button');
      button.textContent=elements.get(country).querySelector('span').textContent+'건';
      button.addEventListener('click',()=>{chooser.close();onSelect(country);});
      return button;
    }));
    chooser.showModal();
    return true;
  }
  function release(e){
    if(!pointers.has(e.pointerId))return;
    if(e.type==='pointerup'&&!dragged&&pointers.size===1&&projection){
      const rect=canvas.getBoundingClientRect(),point=[e.clientX-rect.left,e.clientY-rect.top];
      const near=window.NewsmapWorldRules.nearestCountry(drawnPoints,point,mobile?22:12);
      if(near){
        if(!(mobile&&chooseNearby(point)))onSelect(near);
      }else if(!flat||inAtlas(...point,h-peek)){
        const coords=projection.invert(point),projected=coords&&projection(coords);
        if(coords&&projected&&Math.hypot(projected[0]-point[0],projected[1]-point[1])<3){const f=geography.features.find(f=>d3.geoContains(f,coords));if(f)onSelect(f.id);}
      }
    }
    pointers.delete(e.pointerId);if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
    if(pointers.size){const points=[...pointers.values()];gesture={points:points.map(p=>[...p]),rotation:[...rotation],pan:[...pan],scale};dragged=true;}else gesture=null;
  }
  canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',e=>pointers.delete(e.pointerId));
  media.addEventListener('change',()=>{cancelGuide();stop();request();});
  new ResizeObserver(resize).observe(wrap);resize();
  document.fonts?.ready.then(()=>{measureReserved();request();});
  return {update,zoom,home,focus,resize,setActive,spin,stop,pauseIntro,cancelGuide,addSurface};
};
