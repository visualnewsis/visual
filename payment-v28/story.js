(() => {
'use strict';
const $ = id => document.getElementById(id);
const film=$('film'), scenes=[...film.querySelectorAll('.scene')], reduced=matchMedia('(prefers-reduced-motion:reduce)');
const marks=[...film.querySelectorAll('.meter i')];
let act=0, memo='', busy=false, active=true, touched=false;
const locations=['편집#　개인정보 유출','01　배송 요청사항','02　운송장','03　선물하기','04　결제 화면','05　결제 기록','06　유출 항목','07　배송지 주소록'];
// One original score. The first 20 seconds loop beneath the story.
// A separate 7.44-second passage at 21s follows the replay timeline.
const loopEnd=20,replayOffset=21,replaySeconds=7.44;
let audio,score,track,loading,sound=true,started=false;
// Fetch ahead, but unlock the audio context only in the user's click handler.
function loadScore(){
 return fetch('score.mp3').then(response=>{
  if(!response.ok)throw new Error('Score unavailable');
  return response.arrayBuffer();
 });
}
const preload=loadScore().catch(()=>null);
function setSound(on){
 sound=on;
 film.querySelector('.instruction').textContent=on?'알림을 누르면 소리가 납니다.':'알림을 눌러 시작하세요.';
 $('sound').setAttribute('aria-pressed',String(on));
 $('volume').textContent=on?'소리 끄기':'소리 켜기';
 if(!on&&audio)setTimeout(()=>{if(!sound)audio.suspend().catch(()=>{})},80);
}
function fadeOut(){
 if(!track)return;
 const {source,gain}=track,now=audio.currentTime;
 gain.gain.cancelScheduledValues(now);
 gain.gain.setTargetAtTime(0,now,.009);
 source.stop(now+.055);
 track=null;
}
function syncSound(){
 if(!score)return;
 const timed=replaying&&!reduced.matches;
 if(!started||!sound||!active||document.hidden||notice.open||(act===7&&!replaying)||(timed&&dragging)){
  fadeOut();
  return;
 }
 const level=timed||flightStart ? 1 : replaying ? .65 : [.55,.57,.65,.59,.75,.24,.83,0][act];
 if(track&&track.timed===timed){
  track.gain.gain.setTargetAtTime(level,audio.currentTime,act===5 ? .05 : .3);
  return;
 }
 fadeOut();
 const source=audio.createBufferSource(),gain=audio.createGain();
 source.buffer=score;
 source.loop=!timed;
 source.loopEnd=loopEnd;
 gain.gain.value=0;
 gain.gain.setTargetAtTime(level,audio.currentTime,timed ? .025 : .16);
 source.connect(gain).connect(audio.destination);
 source.onended=()=>{source.disconnect();gain.disconnect()};
 track={source,gain,timed};
 if(timed){
  // A skipped label shortens the replay. Keep the final silence on the cut.
  source.playbackRate.value=replaySeconds*1000/duration;
  source.start(0,replayOffset+replaySeconds*clamp((performance.now()-timeBase)/duration));
 }else source.start();
}
async function startSound(){
 try{
  if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();
  const ready=audio.resume();
  if(!loading)loading=preload.then(bytes=>bytes||loadScore()).then(bytes=>audio.decodeAudioData(bytes.slice(0)));
  [score]=await Promise.all([loading,ready]);
  syncSound();
 }catch{
  loading=null;
  setSound(false);
  fadeOut();
  $('volume').textContent='소리 다시 켜기';
 }
}
$('sound').onclick=()=>{
 setSound(!sound);
 if(!sound)fadeOut();
 else if(started)startSound();
};
const notice=$('notice'), noticeMode=$('notice-mode');
function displayNotice(asText){
 $('notice-photo').hidden=asText;
 noticeMode.textContent=asText?'그림 보기':'글자로 읽기';
 notice.querySelector('.notice-scroll').scrollTop=0;
}
document.querySelectorAll('[data-notice]').forEach(button=>{
 button.onclick=()=>{
  if(replaying)endPlayback(true);
  displayNotice(matchMedia('(max-width: 940px)').matches);
  notice.showModal();syncSound();
 };
});
notice.addEventListener('close',syncSound);
noticeMode.onclick=()=>displayNotice(!$('notice-photo').hidden);
notice.onclick=e=>{if(e.target===notice)notice.close()};
function enter(n,keepReading=false){
 cancelCountdown();
 autoReplay=n===6&&act===5;
 act=n;busy=false;
 film.dataset.act=act;
 film.classList.remove('flying','flash');
 scenes.forEach((el,i)=>{el.hidden=i!==act});
 $('back').hidden=act===0;
 marks.forEach((el,i)=>el.classList.toggle('done',i<act));
 $('location').lastChild.textContent=' '+locations[act];
 if(act===0){memo='';paths.clear();sequence=[];touched=false}
 if(act===1)$('pin').classList.remove('removed');
 if(act===2){
  seal();
 }
 if(act===4)$('pull').style.transform='';
 if(act===6)$('replay').firstChild.textContent=autoReplay?'다음 ':'체험 다시 보기 ';
 if(!keepReading){
  if(film.getBoundingClientRect().top<55)film.scrollIntoView();
  scenes[act].querySelector('h1,h2').focus({preventScroll:true});
 }
 void film.offsetWidth;film.classList.add('flash');
 if(autoReplay)scheduleReplay();
 syncSound();
 drawOnce();
}
film.addEventListener('click',e=>{
 if(busy)return;
 const btn=e.target.closest('button');if(!btn)return;
 if(btn.id==='back'){if(act===7&&!paths.size)return;return enter(Math.max(0,act-1))}

 if(btn.hasAttribute('data-next')){
  if(act===0){started=true;if(sound)startSound()}
  enter(act+1);
 }
 if(btn.dataset.memo){
  memo=btn.dataset.memo;
  if(memo==='erase'){
   busy=true;$('pin').classList.add('removed');
   setTimeout(()=>enter(2),reduced.matches?0:460);
  }else enter(2);
 }
});
const ink=$('ink'), brush=ink.getContext('2d',{willReadFrequently:true}),peel=$('peel');
const more=film.querySelector('.label-next'),skipRub=$('skip-rub');
const inkWidth=600,step=8,required=Math.ceil(2.3*inkWidth/step);
let scratch=null,rubbed=0,coating;
function seal(){
 $('parcel-note').hidden=true;more.hidden=true;touched=false;peel.disabled=false;scratch=null;
 skipRub.hidden=false;rubbed=0;peel.style.removeProperty('--rub');peel.classList.remove('rubbing');
 ink.width=inkWidth;ink.height=126;ink.style.opacity=1;
 brush.fillStyle='#202322';brush.fillRect(0,0,600,126);
 for(let i=0;i<2500;i++){
  brush.fillStyle='rgba(255,255,255,'+Math.random()*.2+')';brush.fillRect(Math.random()*600,Math.random()*126,3,1);
 }
 coating=brush.getImageData(0,0,ink.width,ink.height);
 paths.delete(2);
}
function reveal(){
 if(touched)return;
 $('request-copy').textContent='문 앞에 놓아 주세요.'+(memo==='keep'?' 공동현관 ●●●●':'');
 scratch=null;skipRub.hidden=true;touched=true;ink.style.opacity=0;$('parcel-note').hidden=false;more.hidden=false;peel.disabled=true;
}
// Convert the rotated label back to canvas coordinates before measuring travel.
function inkPoint(e){
 const r=ink.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;
 const {a,b}=new DOMMatrix(getComputedStyle(peel).transform);
 return {x:ink.width*(.5+(a*dx+b*dy)/ink.offsetWidth),y:ink.height*(.5+(a*dy-b*dx)/ink.offsetHeight)};
}
function rubDot(x,y){
 brush.beginPath();brush.arc(x,y,31,0,Math.PI*2);brush.fill();
}
function wipe(e){
 if(!scratch||scratch.id!==e.pointerId)return;
 const {x,y}=inkPoint(e),dx=x-scratch.x,dy=y-scratch.y;
 const distance=Math.hypot(dx,dy);
 // Fixed spacing keeps fast and slow swipes equally effective, even on high-refresh screens.
 for(let d=step;d<=distance;d+=step){
  scratch.x+=step*dx/distance;
  scratch.y+=step*dy/distance;
  const {x:px,y:py}=scratch;
  if(px<0||px>ink.width||py<0||py>ink.height)continue;
  rubDot(px,py);
  if(!rubbed){peel.classList.add('rubbing');paths.set(2,{el:peel,points:[]})}
  paths.get(2).points.push([px,py]);
  if(++rubbed>=required)return reveal();
 }
 peel.style.setProperty('--rub',rubbed/required);
}
peel.onpointerdown=e=>{
 if(touched||!e.isPrimary||e.button!==0)return;
 peel.setPointerCapture(e.pointerId);
 scratch={id:e.pointerId,...inkPoint(e)};
 brush.globalCompositeOperation='destination-out';
 brush.fillStyle='rgba(0,0,0,.075)';
};
peel.onpointermove=wipe;
peel.onpointerup=peel.onpointercancel=peel.onlostpointercapture=e=>{
 if(scratch?.id===e.pointerId)scratch=null;
};
function revealAndFocus(){
 reveal();
 more.focus({preventScroll:true});
}
peel.onclick=e=>{if(e.detail===0)revealAndFocus()};
skipRub.onclick=revealAndFocus;
const pull=$('pull');
let startY=null;
pull.onpointerdown=e=>{if(!busy){pull.setPointerCapture(e.pointerId);startY=e.clientY}};
pull.onpointermove=e=>{
 if(startY===null||busy)return;
 const dy=Math.max(0,startY-e.clientY);
 pull.style.transform='translateY(-'+dy+'px) rotate('+Math.min(12,2+dy/15)+'deg)';
 if(dy>76)depart();
};
pull.onpointercancel=()=>{startY=null;pull.style.transform=''};
pull.onpointerup=()=>{startY=null;pull.style.transform=''};
pull.onclick=depart;
let flightStart=0;
function depart(){
 startY=null;
 if(busy||act!==4)return;
 if(reduced.matches)return enter(5);
 busy=true;flightStart=performance.now();
 film.classList.add('flying');
 syncSound();
 setTimeout(()=>{flightStart=0;fx.clearRect(0,0,w,h);enter(5)},2150);
}
const sky=$('weather'), air=sky.getContext('2d'), fx=$('flight').getContext('2d');
let w,h,id=0,last=0;
const drops=Array.from({length:720},()=>[Math.random(),Math.random(),Math.random()]);
function resize(){
 if(replaying)resetShot();
 w=film.clientWidth;h=film.clientHeight;
 const ratio=Math.min(devicePixelRatio,1.5);
 for(const ctx of [air,fx]){
  ctx.canvas.width=w*ratio;ctx.canvas.height=h*ratio;ctx.setTransform(ratio,0,0,ratio,0,0);
 }
 if(replaying&&(dragging||reduced.matches))seek();
 drawOnce();
}
function drawOnce(){
 air.clearRect(0,0,w,h);
 if(!reduced.matches&&active&&!id&&!document.hidden)id=requestAnimationFrame(frame);
}
function frame(time){
 id=0;if(!active||reduced.matches||document.hidden)return;
 id=requestAnimationFrame(frame);
 if(time-last<27&&!flightStart)return;
 last=time;
 air.clearRect(0,0,w,h);
 if(act===0||act===1||act===6){
  air.lineWidth=.8;
  for(let i=0;i<Math.min(w*.52,720);i++){
   const [a,b,c]=drops[i],y=((b*(h+60)+time*(.47+c*.79))%(h+60))-28,x=(a*w-y*.26+w*3)%w;
   air.strokeStyle='rgba(185,221,233,'+(.04+c*c*.32)+')';
   air.beginPath();air.moveTo(x,y);air.lineTo(x-6*c,y+24*c);air.stroke();
  }
  const light=air.createRadialGradient(.88*w,.21*h,0,.88*w,.21*h,w*.24);
  light.addColorStop(0,'rgba(255,18,0,'+(.095+.08*Math.sin(time*.003))+')');light.addColorStop(1,'transparent');
  air.fillStyle=light;air.fillRect(0,0,w,h);
 }else if(act===5){
  air.font='13px monospace';
  for(let i=0;i<88;i++){
   const [a,b,c]=drops[i];
   air.fillStyle=i%4?'rgba(207,247,245,.21)':'rgba(255,70,60,.65)';
   air.fillText(i%4?'●●●●●●':'●●●●●●●',a*w,((b*h+time*(c+.2)*.05)%h));
  }
 }
 if(flightStart)tunnel((time-flightStart)/2150);
}
// Project rows of transaction records toward the viewer along the axis of the receipt.
function tunnel(t){
 fx.clearRect(0,0,w,h);
 fx.save();fx.globalAlpha=Math.max(0,Math.min(1,t*6,(1-t)*9));
 fx.fillStyle='#040d10';fx.fillRect(0,0,w,h);
 fx.translate(w/2,h*.46);fx.rotate(.25*Math.sin(t*6));
 fx.font='bold 14px monospace';fx.textAlign='center';
 const speed=t*t*3.6, size=Math.max(w,h);
 for(let i=0;i<240;i++){
  const [a,b,c]=drops[i],angle=a*Math.PI*2,z=1-((b+speed)%1)+.02;
  const x=Math.cos(angle),y=Math.sin(angle),dist=(.045+c*.12)*size/z;
  fx.strokeStyle=i%6?'#77d2d550':'#ff3935';
  fx.beginPath();fx.moveTo(x*dist,y*dist);fx.lineTo(x*dist*(1+.15/z),y*dist*(1+.15/z));fx.stroke();
 }
 for(let i=0;i<52;i++){
  const z=1-(i/52+speed)%1+.015,k=size*.00033/z;
  fx.save();fx.rotate(i*2.4);fx.translate(0,-470*k);fx.scale(k,k);
  fx.fillStyle=i%3?'#e3f2ed':'#ed3028';
  fx.fillRect(-140,-25,280,50);fx.fillStyle='#0c1616';
  fx.fillText(['승인　36,000원','카드 끝자리　0000','온라인 간편결제','결제 기록　●●●●●●'][i%4],0,6);
  fx.restore();
 }
 fx.rotate(-.25*Math.sin(t*6));fx.fillStyle='white';
 fx.font='800 '+Math.min(54,w*.071)+'px Traces,sans-serif';
 const caption=t<.48?'가상 결제 완료':'한 카드사의 간편결제 기록';
 const half=fx.measureText(caption).width/2+12;
 fx.fillStyle='#040d10ed';
 fx.fillRect(-half,-Math.min(54,w*.071)*.92,half*2,Math.min(54,w*.071)*1.84);
 fx.fillStyle='white';fx.textBaseline='middle';
 fx.fillText(caption,0,0);
 fx.restore();
}
film.onpointermove=e=>{
 if(e.pointerType!=='mouse'||reduced.matches)return;
 const r=film.getBoundingClientRect();
 film.style.setProperty('--x',(0.5-(e.clientX-r.left)/w)*14+'px');
 film.style.setProperty('--y',(0.5-(e.clientY-r.top)/h)*10+'px');
};
// Coordinates stay relative to story controls in this page's memory.
const paths=new Map(),echo=film.querySelector('.echo'),light=echo.querySelector('.exposure');
const traceTitle=$('trace-title').innerHTML;
let replaying=false,sequence=[],segment=-1,raf=0,timeBase=0,dragging=false,duration=0;
let shot=null,printed=0;
function mark(e){
 if(busy||replaying||act>5||!e.isPrimary)return;
 const el=e.target.closest('.scene button:not(.label-next,[data-notice])');
 if(!el||el.disabled||el===peel)return;
 const first=e.type==='pointerdown';
 if(!first&&(!e.buttons||el!==pull))return;
 if(first)paths.set(act,{el,points:[],rect:el.getBoundingClientRect()});
 const row=paths.get(act);
 if(!row||row.el!==el)return;
 const r=row.rect;
 if(row.points.length<180)row.points.push([(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]);
}
film.addEventListener('pointerdown',mark,true);
film.addEventListener('pointermove',mark,true);
film.addEventListener('click',e=>{
 if(busy||replaying||act>5)return;
 const el=e.target.closest('.scene button:not(.label-next,[data-notice])');
 if(el&&e.detail===0)paths.set(act,{el,points:[]});
},true);

const clamp=v=>Math.max(0,Math.min(1,v));
function frameShot(n,row){
 const script=scenes[n].querySelector('.script');
 script.style.transform='';
 if(n===4)pull.style.transform='';
 const bounds=film.getBoundingClientRect(),base=script.getBoundingClientRect();
 const target=row.el===peel?ink:row.el,r=target.getBoundingClientRect();
 const cx=r.left+r.width/2,cy=r.top+r.height/2;
 return {script,r,x:cx-bounds.left,y:cy-bounds.top,ox:cx-base.left,oy:cy-base.top,
  scale:Math.min(n===2?1.95:1.42,Math.max(1,bounds.width*.85/r.width))};
}
function resetShot(){
 if(shot)shot.script.style.transform='';
 shot=null;
 pull.style.transform='';
 film.querySelector('.picked')?.classList.remove('picked');
}
// A seek backwards starts from the intact coating, not from the last revealed frame.
function printRub(points,count){
 if(printed<0||count<printed){
  brush.putImageData(coating,0,0);printed=0;
  brush.globalCompositeOperation='destination-out';brush.fillStyle='rgba(0,0,0,.075)';
 }
 while(printed<count)rubDot(...points[printed++]);
}
function paint(pos){
 if(!sequence.length)return;
 const ms=pos*duration;
 const index=sequence.findIndex(s=>ms<s.end||s.end===duration);
 const {n,row,start,end}=sequence[index],u=clamp((ms-start)/(end-start));
 const still=reduced.matches,points=row.points;
 const scrubbing=n===2&&row.el===peel&&points.length>0;
 if(segment!==index){
  resetShot();segment=index;film.dataset.act=n;
  scenes.forEach((scene,i)=>scene.hidden=n!==i);
  $('pin').classList.remove('removed');
  if(n===2){
   skipRub.hidden=row.el!==skipRub;
   more.hidden=true;$('parcel-note').hidden=true;printed=-1;
   if(!scrubbing)printRub([],0);
  }
  const label=['알림 열기',memo==='erase'?'비밀번호 빼고 주문':'그대로 주문',
    row.el===skipRub?'문지르기 건너뛰기':'받는 분 확인','선물하기','결제하기','간편결제 기록'][n];
  $('event').textContent=label;
  scrub.setAttribute('aria-valuetext', (index+1)+'번째 장면, 전체 '+sequence.length+'개, '+label);
 }
 if(!shot)shot=frameShot(n,row);
 const {r,x,y,ox,oy,scale,script}=shot;
 const t=clamp((u-.12)/.65);
 const count=Math.floor(t*points.length);
 const [px,py]=points[Math.min(count,points.length-1)]||[.5,.5];
 const closeup=n===2&&row.el===peel;
 const push=still?0:(closeup?1:(n===1||n===4) ? .56 : 0)*(1-Math.pow(1-clamp(u/.78),3));
 script.style.setProperty('--context',1-clamp(push*3));
 const z=1+(scale-1)*push;
 const dx=(w*.5-x)*push,dy=(h*.55-y)*push;
 script.style.transform='translate('+(dx+ox*(1-z))+'px,'+(dy+oy*(1-z))+'px) scale('+z+')';
 let lx=x+dx+(px-.5)*r.width*z,ly=y+dy+(py-.5)*r.height*z;
 if(n===1){
  row.el.classList.toggle('picked',still||u>.2);
  $('pin').classList.toggle('removed',memo==='erase'&&(still||u>.36));
 }
 if(n===2){
  if(scrubbing){
   printRub(points,count);
   // Map the mask's pixel coordinates onto the tilted label.
   const a=-Math.PI/60,sx=(px/ink.width-.5)*ink.offsetWidth,sy=(py/ink.height-.5)*ink.offsetHeight;
   lx=x+dx+z*(sx*Math.cos(a)-sy*Math.sin(a));
   ly=y+dy+z*(sx*Math.sin(a)+sy*Math.cos(a));
  }
  ink.style.opacity=1-clamp((u-(scrubbing ? .76 : .33))/.12);
 }
 if(n===4&&!still&&points.length>1){
  const lift=Math.max(0,(points[0][1]-py)*r.height);
  pull.style.transform='translateY(-'+lift+'px) rotate('+Math.min(12,2+lift/15)+'deg)';
 }
 const pulse=clamp((u-.08)/.42);
 const brightness=clamp(u*11)*clamp(((scrubbing ? .78 : .42)-u)*7);
 light.style.setProperty('--px',lx+'px');
 light.style.setProperty('--py',ly+'px');
 light.style.setProperty('--radius',Math.max(n===3||n===5?Math.min(440,w*.8):190,r.width*z*.75)+'px');
 light.style.setProperty('--light',!points.length?0:still ? .6 : brightness);
 light.style.setProperty('--wave',still?1:1+2.5*pulse);
 light.style.setProperty('--rim',still?1:scrubbing?0:1-pulse);
 $('scrub').style.setProperty('--played',pos*100+'%');
}
const report=$('report'), scrub=$('scrub'), previousScene=$('previous-scene'), nextScene=$('next-scene');
function endPlayback(keepReading=false){
 const top=report.getBoundingClientRect().top;
 cancelAnimationFrame(raf);resetShot();
 replaying=false;echo.hidden=true;film.classList.remove('replaying');
 scenes.forEach(s=>s.inert=false);
 $('privacy-note').hidden=$('case-detail').hidden=false;
 $('echo-request').textContent=$('request-copy').textContent;
 $('echo-choice').textContent='가상 주문 · '+(memo==='keep'?'그대로 주문':'비밀번호 빼고 주문');
 $('order-echo').hidden=false;
 enter(7,keepReading);
 // A taller result on short screens must not move the line being read.
 if(keepReading&&top<innerHeight){
  const shift=report.getBoundingClientRect().top-top;
  if(shift)window.scrollBy(0,shift);
 }
}
function animate(now){
 if(!replaying||dragging)return;
 const pos=clamp((now-timeBase)/duration);
 $('scrub').value=Math.round(pos*1000);
 paint(pos);
 if(pos===1){
  const outside=report.getBoundingClientRect().top<innerHeight-1||!film.contains(document.activeElement);
  return endPlayback(outside);
 }
 raf=requestAnimationFrame(animate);
}
// Leave the summary in place when revisiting it from the result.
let autoReplay=false,summaryVisible=false,countdown;
function cancelCountdown(){
 clearTimeout(countdown);
}
function scheduleReplay(){
 cancelCountdown();
 if(!autoReplay||!summaryVisible||document.hidden)return;
 countdown=setTimeout(()=>{
  if(autoReplay&&act===6&&summaryVisible&&!document.hidden&&!notice.open)playback();
 },6000);
}
new IntersectionObserver(([entry])=>{
 summaryVisible=entry.intersectionRatio>=.65;
 scheduleReplay();
},{threshold:.65}).observe(film.querySelector('.leaks'));
document.addEventListener('visibilitychange',scheduleReplay);
function playback(){
 if(replaying)return;
 autoReplay=false;cancelCountdown();
 duration=0;
 sequence=[...paths.entries()].sort((a,b)=>a[0]-b[0]).map(([n,row])=>{
  const start=duration;
  duration+=[850,1520,row.el===peel&&row.points.length?2240:1150,720,1260,850][n];
  return {n,row,start,end:duration};
 });
 if(!sequence.length)return;
 segment=-1;replaying=true;dragging=false;
 film.classList.add('replaying');echo.hidden=false;
 scenes.forEach(s=>s.inert=true);
 configureReplay(0);
}
function configureReplay(index,focusControls=true){
 cancelAnimationFrame(raf);
 const manual=reduced.matches;
 dragging=false;
 scrub.parentElement.classList.toggle('manual',manual);
 previousScene.hidden=nextScene.hidden=!manual;
 $('event').setAttribute('aria-live',manual?'polite':'off');
 $('finish').textContent=manual?'결과 보기':'건너뛰기 →';
 scrub.max=manual?sequence.length-1:1000;
 scrub.value=manual?index:Math.ceil(sequence[index].start/duration*1000);
 seek();
 if(manual){
  syncSound();
  if(focusControls&&index===0)nextScene.focus({preventScroll:true});
 }else{
  if(focusControls)$('finish').focus({preventScroll:true});
  resumeReplay();
 }
}
function seek(){
 if(!reduced.matches)return paint(scrub.value/1000);
 const index=Number(scrub.value),step=sequence[index];
 // Show the completed action, including the uncovered label, in each still.
 paint((step.end-1)/duration);
 scrub.style.setProperty('--played',index/Math.max(1,sequence.length-1)*100+'%');
 previousScene.disabled=index===0;
 nextScene.disabled=index===sequence.length-1;
}
function stepReplay(delta){
 scrub.value=Number(scrub.value)+delta;
 seek();
 if(nextScene.disabled)$('finish').focus({preventScroll:true});
 else if(previousScene.disabled)nextScene.focus({preventScroll:true});
}
function resumeReplay(){
 if(reduced.matches)return;
 dragging=false;timeBase=performance.now()-scrub.value*duration/1000;
 syncSound();
 cancelAnimationFrame(raf);raf=requestAnimationFrame(animate);
}
$('replay').onclick=$('again').onclick=playback;
previousScene.onclick=()=>stepReplay(-1);
nextScene.onclick=()=>stepReplay(1);
scrub.oninput=()=>{dragging=true;syncSound();cancelAnimationFrame(raf);seek()};
scrub.onchange=resumeReplay;
$('finish').onclick=()=>endPlayback();
document.addEventListener('keydown',e=>{
 if(!replaying)return;
 if(e.key==='Escape')endPlayback(!film.contains(document.activeElement));
 if(reduced.matches&&echo.contains(e.target)&&e.target!==scrub&&['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();
  stepReplay(e.key==='ArrowLeft'?-1:1);
 }
});
function resetEcho(){
 paths.clear();sequence=[];memo='';scratch=null;startY=null;
 $('request-copy').textContent=$('echo-request').textContent='';
 $('order-echo').hidden=true;
 $('echo-choice').textContent='가상 주문';
 $('case-detail').hidden=true;ink.width=inkWidth;coating=null;
 $('scrub').value=0;$('event').textContent='';$('parcel-note').hidden=true;
 $('pin').classList.remove('removed');pull.style.transform='';
 $('wipe').hidden=$('again').hidden=$('back').hidden=true;$('restart').hidden=false;
 $('trace-title').textContent='기록을 지웠습니다.';
 scenes[7].querySelector('.slug').hidden=true;
 $('privacy-note').hidden=true;
 $('trace-title').focus({preventScroll:true});
}
$('wipe').onclick=resetEcho;
function restart(keepReading=false){
 $('wipe').hidden=$('again').hidden=false;$('restart').hidden=true;scenes[7].querySelector('.slug').hidden=false;
 $('trace-title').innerHTML=traceTitle;
 $('privacy-note').hidden=false;
 const wasInFilm=film.contains(document.activeElement);
 enter(0,keepReading);
 if(keepReading&&wasInFilm)scenes[0].querySelector('h1').focus({preventScroll:true});
}
$('restart').onclick=()=>restart();

window.addEventListener('pagehide',()=>{
 autoReplay=false;cancelCountdown();
 started=false;fadeOut();
 if(audio)audio.suspend().catch(()=>{});
 paths.clear();sequence=[];cancelAnimationFrame(raf);
 if(replaying){resetShot();replaying=false;echo.hidden=true;scenes.forEach(s=>s.inert=false);film.classList.remove('replaying')}
});
window.addEventListener('pageshow',e=>{if(e.persisted)restart(true)});
new ResizeObserver(resize).observe(film);
new IntersectionObserver(([v])=>{active=v.isIntersecting;syncSound();drawOnce()}).observe(film);
document.addEventListener('visibilitychange',()=>{syncSound();drawOnce()});
reduced.addEventListener('change',()=>{
 if(replaying)configureReplay(segment,echo.contains(document.activeElement));
 drawOnce();
});
resize();
if(!location.hash||location.hash==='#payment')enter(4);
})();
