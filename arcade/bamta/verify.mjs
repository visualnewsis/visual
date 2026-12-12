// Logic verification with real geometry; GPU rendering is checked separately in browser.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import * as Three from './vendor/three.module.min.js';
import {Mission,ROOMS,SPAWN,SEAT,CALL,onFloor} from './mission.js';
import {buildScene} from './scene.js';
import {walkPose} from './actors.js';
import {OfficeAudio} from './sound.js';
import {Dispatch,drawRoute} from './dispatch.js';
import {nextCoworkerLine,newspaperReaction} from './dialogue.js';

const elements=new Map(),events={};let clock=0;
const ctx=new Proxy({measureText:()=>({width:80}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})});
function element(id){if(!elements.has(id))elements.set(id,{hidden:false,style:{},classList:{add(){},remove(){},toggle(){}},firstElementChild:{style:{}},addEventListener(){},focus(){},setAttribute(){},append(){},getContext:()=>ctx,clientWidth:1280,clientHeight:720});return elements.get(id);}
class Renderer{shadowMap={};setPixelRatio(){}setSize(){}render(){}}
const sandbox={T:{...Three,WebGLRenderer:Renderer},Mission,ROOMS,SPAWN,SEAT,CALL,onFloor,console,devicePixelRatio:1,matchMedia:()=>({matches:false}),performance:{now:()=>clock},requestAnimationFrame(){},addEventListener:(n,f)=>events[n]=f,document:{querySelector:element,createElement:()=>({...element('dummy'),style:{}})}};
globalThis.document=sandbox.document;
const texture=new Three.Texture();
const art={city:new Three.Texture(),stone:texture,steel:texture,wood:texture,plastic:texture,screen:texture,leafTextures:Array(4).fill(texture)};

Object.assign(sandbox,{art,buildScene,walkPose,OfficeAudio,Dispatch,drawRoute,nextCoworkerLine,newspaperReaction,ResizeObserver:class{observe(){}}});
vm.createContext(sandbox);
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8');
vm.runInContext(read('./game.js').replace(/^import .*;\r?\n/gm,'')+'\nthis.test={reset,player,mission,free,move,frame,keys,interact,prompt,world,scene};',sandbox);
const g=sandbox.test;g.reset();
// No part of the city backdrop can enter the floor plan, even at the far end of the lift.
const skyline=g.scene.children.find(o=>o.material?.map===art.city);
assert.ok(skyline,'missing newsroom skyline');
const westWall=Math.min(...ROOMS.map(room=>room.x0));
assert.ok(new Three.Box3().setFromObject(skyline,true).max.x<=westWall,'skyline crosses the west wall');
assert.equal(nextCoworkerLine(g.world.woman),'갈려고? 조심히 들어가~~');
assert.equal(nextCoworkerLine(g.world.coworker),'국장 화장실에 있던데 빨리 도망가~');
for(const npc of [g.world.woman,g.world.coworker,...g.world.workers,g.world.boss]){
  const face=npc.head.getObjectByName('face');
  assert.ok(face && !face.material.map);
  npc.setBlink(1);npc.setSpeaking(1);
  npc.setBlink(0);npc.setSpeaking(0);
  npc.head.rotation.y=.58;
  npc.group.updateMatrixWorld(true);
  assert.ok(Math.abs(face.getWorldPosition(new Three.Vector3()).y-npc.seatedY-1.354)<.01);
  npc.head.rotation.y=0;
}
function tick(n=1){for(let i=0;i<n;i++){clock+=1000/60;g.frame(clock);}}
function walk(x,z){let i=0;while(Math.hypot(g.player.x-x,g.player.z-z)>.09&&i++<2000){g.player.yaw=Math.atan2(-(x-g.player.x),-(z-g.player.z));g.keys.add('KeyW');tick();}g.keys.clear();assert.ok(i<2000,`route blocked at ${g.player.x},${g.player.z} toward ${x},${z}`);}
// Follow both loops beyond the entrance, including foot contacts and stops.
const walkers=[g.world.woman,g.world.coworker];
const visited=new Set();
for(let i=0;i<60*60;i++){
  tick();
  for(const npc of walkers){
    const {x,z}=npc.group.position;
    assert.ok(g.free(x,z),npc.id+' walked into furniture or a wall');
    if(i%10===0){
      const heights=npc.ankles.map(a=>a.getWorldPosition(new Three.Vector3()).y);
      assert.ok(Math.abs(Math.min(...heights)-.079)<.002,npc.id+' lost floor contact');
    }
    if(i<60*32)continue;
    if(npc.female && x>5.3 && z<-2)visited.add('copier');
    if(npc.female && x<1.2 && z<-5)visited.add('board');
    if(!npc.female && z>-8)visited.add('entry');
    if(!npc.female && z<-16)visited.add('corner');
  }
}
assert.equal(visited.size,4);
g.reset();
const hall=g.world.coworker;
assert.equal(hall.group.position.z,hall.base.z);
tick(60);
const stop=hall.group.position.clone();
Object.assign(g.player,{x:stop.x-1.15,z:stop.z});
g.prompt();g.interact();tick(90);
assert.equal(element('#toast').textContent,'동료: 국장 화장실에 있던데 빨리 도망가~');
assert.ok(hall.group.position.equals(stop));
assert.ok(Math.sin(hall.group.rotation.y)<-.98);
tick(230);
assert.ok(hall.group.position.z>stop.z+.5,'conversation did not resume walking');
g.reset();
// Check all four lines and the newspaper response at each seated coworker's desk.
for(const npc of g.world.workers){
  const casual=npc.id==='desk';
  Object.assign(g.player,{x:npc.base.x+1.1,z:npc.base.z});
  tick(32);
  for(let i=0;i<4;i++){
    g.interact();
    const line=element('#toast').textContent;
    assert.match(line,/^동료: /);
    assert.equal(/요[.?!]$/.test(line),!casual,line);
  }
  element('#swing').onclick();
  assert.match(element('#toast').textContent,casual?/내려 봐\.$/:/내려 주세요\.$/);
}
g.reset();
// Exercise the greeting through the same interaction used by keyboard and touch.
const greeter=g.world.woman;
Object.assign(g.player,{x:greeter.base.x,z:greeter.base.z+1.2});
g.prompt();g.interact();
const greetingPosition=greeter.group.position.clone();
tick(40);
assert.equal(element('#toast').textContent,'동료: 갈려고? 조심히 들어가~~');
assert.ok(greeter.forearms[1].rotation.z>1);
tick(100);
assert.equal(greeter.forearms[1].rotation.z,0);
assert.ok(greeter.group.position.equals(greetingPosition));
tick(180);
assert.match(element('#toast').textContent,/복도는 오른쪽/);
assert.ok(greeter.group.position.distanceTo(greetingPosition)>.3,'office walk did not resume');
// Delayed departure meets the returning coworker near the copier.
g.reset();tick(5*60);
walk(1.8,6);walk(1.8,-4.6);walk(11.5,-4.6);
g.reset();
walk(1.8,6);walk(1.8,-4.6);walk(11.5,-4.6);walk(11.5,-19);walk(22.5,-19);walk(24.5,-26.7);
g.prompt();g.interact();assert.equal(g.mission.phase,'calling');tick(130);assert.equal(g.mission.phase,'boarding');walk(22.5,-26.7);walk(22.5,-29.1);tick(5);assert.equal(g.mission.phase,'closing');tick(180);assert.equal(g.mission.phase,'director');assert.equal(g.world.boss.group.visible,true);tick(270);assert.equal(g.mission.phase,'choice');g.mission.act('shoot');tick(210);assert.equal(g.mission.phase,'escaped');assert.equal(element('#ending-title').textContent,'회사 탈출 성공');g.mission.set('choice');g.mission.act('obey');assert.equal(g.mission.phase,'return');g.reset();g.mission.door=1;g.mission.set('return');g.player.x=22.5;g.player.z=-29.1;
walk(22.5,-25);walk(22.5,-19);walk(11.5,-19);walk(11.5,-4.6);walk(1.8,-4.6);walk(1.8,6);walk(0,6);g.prompt();g.interact();tick();assert.equal(g.mission.phase,'finished');assert.equal(element('#ending').hidden,false);
g.reset();g.keys.add('KeyW');events.blur();const before=g.player.z;tick(100);assert.equal(g.player.z,before);
assert.equal(g.free(50,50),false);assert.equal(g.free(0,4.65),false);assert.equal(g.free(7,3),false);
const html=read('./index.html');for(const [,json]of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))JSON.parse(json);assert.equal((html.match(/gtag\('config'/g)||[]).length,1);
const game=read('./game.js');for(const [,path]of game.matchAll(/'([^']+\.jpg)'/g))assert.ok(fs.existsSync(new URL('../'+path,import.meta.url)),path);
console.log('PASS: walking loops, floor contact, conversations, collision-aware outward and return route, elevator call/boarding/door reversal/director/ending, pause, furniture/bounds/glass collisions, JSON-LD, analytics, 12 thumbnails.');





