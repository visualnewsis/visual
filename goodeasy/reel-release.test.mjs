import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './piano/vendor/three.module.min.js';
const context=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),measureText:()=>({width:100}),createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
globalThis.document={createElement:()=>({width:1,height:1,getContext:()=>context,style:{}})};
const {buildReel}=await import('./assets/reel-hero.js');
const {createReelExperience}=await import('./assets/reel-experience.js');
const {buildReelRetrieve,buildReelOscillation,buildReelDrag}=await import('./assets/reel-lessons.js');
const close=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,String(a)+' != '+String(b));
const base=()=>({turns:0,rotor:0,distance:20,drag:50,pull:35,payout:0,slipping:false});
function bench(initial={}){let state={...base(),...initial},samples=[],messages=[];const api=createReelExperience({getState:()=>state,setState:s=>state=s,render:()=>samples.push({...state}),announce:t=>messages.push(t),wake(){}});return {api,get state(){return state;},samples,messages,finish(){for(let i=0;i<1000;i++)if(!api.tick(1/60))return;throw Error('did not finish');}};}
test('single click turns continuously through complete handle revolution and 5.2 rotor revolutions',()=>{const b=bench();b.api.turn();assert.equal(b.state.turns,0);for(let i=0;i<30;i++)b.api.tick(1/60);assert.ok(b.state.turns>0&&b.state.turns<1);b.finish();close(b.state.turns,1);close(b.state.rotor,5.2);close(b.state.distance,20-2*Math.PI*.022*5.2);assert.ok(b.samples.length>100);for(let i=1;i<b.samples.length;i++)assert.ok(Math.abs(b.samples[i].turns-b.samples[i-1].turns)<.02);});
test('pull above drag releases line through spool without moving handle or rotor',()=>{const b=bench({pull:85});b.api.pull();for(let i=0;i<20;i++)b.api.tick(1/60);assert.ok(b.state.payout>0);assert.equal(b.state.turns,0);assert.equal(b.state.rotor,0);b.finish();close(b.state.distance,20.35);assert.ok(b.state.slipping);const weak=bench({pull:35});weak.api.pull();weak.finish();assert.equal(weak.state.payout,0);assert.equal(weak.state.distance,20);});
test('open bail pays out without spool rotation, and winding closes bail before recovery',()=>{const b=bench({bailOpen:true,bailProgress:1,pull:85});b.api.pull();b.finish();assert.equal(b.state.payout,0);assert.ok(b.state.freePayout>0);close(b.state.distance,20.55);const old=b.samples.length;b.api.turn();for(let i=0;i<10;i++)b.api.tick(1/60);assert.equal(b.state.turns,0);assert.ok(b.state.bailProgress<1&&b.state.bailProgress>0);b.finish();assert.equal(b.state.bailOpen,false);close(b.state.bailProgress,0);close(b.state.turns,1);for(const s of b.samples.slice(old))if(s.turns>0)assert.equal(s.bailProgress,0);});
test('pause and reset discard queued actions without replacing current experiment state',()=>{const b=bench();b.api.turn();b.api.turn();for(let i=0;i<20;i++)b.api.tick(1/60);const before={...b.state};b.api.pause();b.finish();close(b.state.turns,before.turns);close(b.state.distance,before.distance);b.api.reset();close(b.state.turns,before.turns);});
test('closed bail leads meet the roller groove and clear the spool flanges',()=>{
 const m=buildReel();
 for(const radius of [15,22,26])for(let i=0;i<=80;i++){
  m.update({turns:i/20,ratio:5.2,radius,payout:0});
  m.group.updateMatrixWorld(true);
  const point=(line,vertex)=>new T.Vector3().fromBufferAttribute(line.geometry.attributes.position,vertex);
  const {line,windingLine,rollerWrap,roller,spool}=m.parts;
  const incoming=point(line,0),winding=point(windingLine,0);
  assert.ok(incoming.distanceTo(point(rollerWrap,0))<1e-6);
  assert.ok(winding.distanceTo(point(rollerWrap,rollerWrap.geometry.attributes.position.count-1))<1e-6);
  for(const end of [incoming,winding]){
   const local=roller.worldToLocal(end.clone());
   close(local.z,0,1e-5);
   close(Math.hypot(local.x,local.y),.064,1e-5);
  }
  for(const [start,end] of [[incoming,point(line,1)],[winding,point(windingLine,1)]]){
   for(const offset of [-.35,.35]){
    const t=(spool.position.x+offset-start.x)/(end.x-start.x);
    if(t>=0&&t<=1){
     const pointOnLead=start.clone().lerp(end,t);
     assert.ok(Math.hypot(pointOnLead.y-1.8,pointOnLead.z)>.83,'lead clears spool lip');
    }
   }
  }
 }
});
test('line pack stays circular and grounded under every selected radius',()=>{const m=buildReel();for(const radius of [15,22,26]){m.update({radius});m.group.updateMatrixWorld(true);const coil=m.parts.coils[10],p=coil.geometry.attributes.position,points=[];for(let i=0;i<p.count;i++)points.push(new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(coil.matrixWorld));const ys=points.map(v=>v.y-1.8),zs=points.map(v=>v.z),ry=(Math.max(...ys)-Math.min(...ys))/2,rz=(Math.max(...zs)-Math.min(...zs))/2;close(ry,rz,.0001);assert.ok(ry>.39&&ry<.83);}});
test('drag cap stays fixed while spool itself slips',()=>{const m=buildReel();for(const payout of [0,.13,.5,1.4]){m.update({turns:.3,payout});m.group.updateMatrixWorld(true);const q=m.parts.dragCap.getWorldQuaternion(new T.Quaternion()),e=new T.Euler().setFromQuaternion(q);close(e.x,0);close(m.parts.spool.rotation.x,-payout*Math.PI*2);}});
test('study single-turn button animates rather than jumping to endpoint',()=>{const m=buildReelRetrieve(),s={...m.defaults,running:false};m.action('turn',s);assert.equal(s.turns,0);assert.equal(s.running,true);m.advance(s,.05);assert.ok(s.turns>0&&s.turns<1);for(let i=0;i<100;i++)if(s.running)m.advance(s,.05);close(s.turns,1);assert.equal(s.running,false);});
test('oscillating spool distributes new line while contact stays at one axial station',()=>{const m=buildReelOscillation();for(let i=0;i<=90;i++){const angle=i/90*Math.PI*2;m.update({angle});m.group.updateMatrixWorld(true);const c=m.parts.contact.getWorldPosition(new T.Vector3());close(c.x,1.75);const p=m.parts.incoming.geometry.attributes.position,contact=new T.Vector3().fromBufferAttribute(p,1);assert.ok(contact.distanceTo(c)<1e-6);const laid=m.parts.laidLine.geometry.attributes.position;for(let j=0;j<laid.count;j++){const v=new T.Vector3().fromBufferAttribute(laid,j);assert.ok(Math.abs(v.x-m.parts.spool.getWorldPosition(new T.Vector3()).x)<=.60001);}}});
test('drag study holds released angle without springing back when force drops',()=>{const m=buildReelDrag(),s={...m.defaults,load:80};for(let i=0;i<40;i++){m.advance(s,.05);m.update(s);}const a=m.parts.moving[0].rotation.y;assert.ok(a>0);s.load=10;for(let i=0;i<20;i++){m.advance(s,.05);m.update(s);}close(m.parts.moving[0].rotation.y,a);});
test('bail opens forward without passing through wound line or spool flanges',()=>{const m=buildReel();for(const turns of [0,Math.PI/4,3*Math.PI/4])for(let step=0;step<=20;step++){m.update({turns,bailOpen:step>10,bailProgress:step/20,radius:26});m.group.updateMatrixWorld(true);m.parts.bail.traverse(o=>{if(!o.geometry)return;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld),x=v.x-m.parts.spool.position.x,r=Math.hypot(v.y-1.8,v.z);if(Math.abs(x)<.325)assert.ok(r>.80,'bail clears full line package');if(Math.abs(Math.abs(x)-.35)<.020)assert.ok(r>.835,'bail clears flange');}});}});
