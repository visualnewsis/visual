import assert from 'node:assert/strict';
import * as T from './piano/vendor/three.module.min.js';
// Texture-only canvas stand-in for geometric checks; this does not test WebGL or audio.
const context=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),measureText:()=>({width:100}),createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
globalThis.document={createElement:()=>({width:1,height:1,getContext:()=>context,style:{}})};
const {watchBuilders}=await import('./assets/research-watch.js');
const {otherBuilders}=await import('./assets/research-other.js');
const {createAction}=await import('./piano/scene.js');
let meshes=0,models=0;
for(const [name,build] of Object.entries({...watchBuilders,...otherBuilders})){
 const m=build(),s={time:0,charge:50,explode:0,angle:0,phase:0,inertia:100,stiffness:100,seconds:0,rate:1,running:false,open:.8,...m.defaults};
 for(const t of [0,.2,.5,.65,.8,1]){Object.assign(s,{time:t,explode:t,phase:t,cycle:t,angle:t,travel:t*4,seconds:t*3600});m.update(s);m.group.updateMatrixWorld(true);m.group.traverse(o=>{assert.ok(o.position.toArray().every(Number.isFinite),name+' transform');if(!o.geometry)return;const a=o.geometry.attributes.position;if(!a)return;for(let i=0;i<a.array.length;i++)assert.ok(Number.isFinite(a.array[i]),name+' finite mesh');});}
 m.group.traverse(o=>{if(o.isMesh)meshes++;});models++;
}
const assembly=watchBuilders.assembly();
const component=id=>assembly.components.find(c=>c.id===id).object;
const motion=component('motion'),center=component('wheel-1'),fourth=component('wheel-3');
const gear=teeth=>{
 const matches=motion.children.filter(o=>o.isMesh&&o.userData.teeth===teeth);
 assert.equal(matches.length,1,`one ${teeth}-tooth motion-work gear`);
 return matches[0];
};
const cannon=gear(12),intermediate=gear(48),pinion=gear(15),hour=gear(45);
const staff=motion.getObjectByName('Compound minute wheel staff');
assert.ok(staff,'compound minute wheel has a supporting staff');
const planarDistance=(a,b)=>{
 const A=a.getWorldPosition(new T.Vector3()),B=b.getWorldPosition(new T.Vector3());
 return Math.hypot(A.x-B.x,A.z-B.z);
};
const close=(actual,expected,message)=>assert.ok(Math.abs(actual-expected)<1e-8,message);

assembly.update({time:0,charge:50});
close(planarDistance(intermediate,staff),0,'minute wheel and staff share an axis');
close(planarDistance(pinion,staff),0,'minute pinion and staff share an axis');
close(planarDistance(cannon,hour),0,'cannon pinion and hour wheel are concentric');
for(const [a,b] of [[cannon,intermediate],[pinion,hour]]){
 close(planarDistance(a,b),a.userData.pitchRadius+b.userData.pitchRadius,'working pitch circles are tangent');
}

const wheels=[center,fourth,cannon,intermediate,pinion,hour];
const restingAngles=wheels.map(w=>w.rotation.y);
for(const time of [60,3600]){
 assembly.update({time,charge:50});
 const [centerTurn,fourthTurn,minuteTurn,intermediateTurn,pinionTurn,hourTurn]=
  wheels.map((w,i)=>w.rotation.y-restingAngles[i]);
 close(minuteTurn,-time/3600*2*Math.PI,'the minute gear advances with the running movement');
 close(fourthTurn,centerTurn*60,'fourth wheel advances 60 times per center-wheel turn');
 close(minuteTurn,centerTurn,'cannon pinion follows the center wheel');
 close(intermediateTurn,-minuteTurn/4,'12-tooth cannon pinion drives the 48-tooth minute wheel');
 close(pinionTurn,intermediateTurn,'minute wheel and its pinion rotate together');
 close(hourTurn,-pinionTurn/3,'15-tooth minute pinion drives the 45-tooth hour wheel');
}
const root=new T.Group(),action=createAction(root);action.update({key:1,hammer:1,jack:1,damper:1,vibration:0},0,0);root.updateMatrixWorld(true);const head=action.anchors.hammer.object;let maxY=-Infinity;head.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++)maxY=Math.max(maxY,new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).y);});
assert.ok(Math.abs(maxY-3.66)<1e-5,'felt crown meets the string at strike without penetrating');
console.log('PIANO hammer peak at strike:',maxY.toFixed(6),'string plane:',3.66,'difference:',(maxY-3.66).toFixed(6));
console.log(`PASS ${models} builders, ${meshes} meshes through six geometry states, actual motionwork and center/fourth rotations. Texture stubs are not a visual quality test.`);

const {buildCamera,buildWatch}=await import('./assets/quality-machines.js');
const camera=buildCamera();camera.update({aperture:1.4});camera.group.updateMatrixWorld(true);const iris=camera.parts.aperture;
const probe=new T.Raycaster(new T.Vector3(.15,1.45,5),new T.Vector3(0,0,-1));assert.equal(probe.intersectObject(iris,true).length,0,'large aperture clears off-axis ray');camera.update({aperture:8});camera.group.updateMatrixWorld(true);assert.ok(probe.intersectObject(iris,true).length>0,'small aperture blocks the same ray');
const watch=buildWatch();watch.update({elapsed:60});const visibleWheels=watch.parts.gears.children.filter(o=>o.geometry?.type==='CylinderGeometry');console.log('PASS actual camera aperture ray occlusion at f/1.4 and f/8; watch first-view builder loaded');

// A shared pressure must produce equal flows for equal grinds; changing only
// the right grind changes only the right flow and makes its grains smaller.
const coffeeComparison=otherBuilders.puck(),coffeeState={...coffeeComparison.defaults,grind:30};
coffeeComparison.update(coffeeState);assert.deepEqual(coffeeState.comparison,[100,100]);
const referenceBed=coffeeComparison.group.children[0],selectedBed=coffeeComparison.group.children[1];
coffeeState.grind=70;coffeeComparison.update(coffeeState);
assert.equal(coffeeState.comparison[0],100);assert.ok(coffeeState.comparison[1]<100);
const grains=bed=>{let found;bed.traverse(o=>{if(o.isInstancedMesh&&o.name==='irregular coffee particles')found=o;});return found;};
const coarseGrains=grains(referenceBed),fineGrains=grains(selectedBed);assert.ok(coarseGrains&&fineGrains);assert.ok(fineGrains.userData.grainRadius<coarseGrains.userData.grainRadius,'finer grind uses smaller visual particles');assert.ok(fineGrains.count>coarseGrains.count,'more fine particles fill the same section');
coffeeState.pressure=6;coffeeComparison.update(coffeeState);assert.ok(coffeeState.comparison[0]<100);
const beforeChannel=[...coffeeState.comparison];coffeeState.channel=1;coffeeComparison.update(coffeeState);assert.deepEqual(coffeeState.comparison,beforeChannel,'channel view does not invent a total-flow change');
const waterPath=otherBuilders['water-path'](),waterState={phase:0,running:true};
for(let i=0;i<5;i++){waterState.phase=(i+.5)/5;waterPath.update(waterState);assert.equal(waterState.activePart,i);}
waterState.phase=.99;waterPath.advance(waterState,1);assert.equal(waterState.phase,1);assert.equal(waterState.running,false);
console.log('PASS espresso comparisons: equal pressure and grinds, finer grain size and reduced relative flow, channel disclosure, five water stages and stop at cup.');
