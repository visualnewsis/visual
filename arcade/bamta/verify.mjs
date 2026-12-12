// Logic verification with real geometry; GPU rendering is checked separately in browser.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import * as Three from './vendor/three.module.min.js';
import {Mission,ROOMS,SPAWN,SEAT,CALL,onFloor} from './mission.js';
import {buildScene} from './scene.js';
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

Object.assign(sandbox,{art,buildScene,OfficeAudio,Dispatch,drawRoute,nextCoworkerLine,newspaperReaction,ResizeObserver:class{observe(){}}});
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
tick();g.interact();tick(40);
assert.equal(element('#toast').textContent,'동료: 갈려고? 조심히 들어가~~');
assert.ok(greeter.forearms[1].rotation.z>1);
tick(100);
assert.equal(greeter.forearms[1].rotation.z,0);
g.reset();
walk(1.8,6);walk(1.8,-4.6);walk(11.5,-4.6);walk(11.5,-19);walk(22.5,-19);walk(24.5,-26.7);
g.prompt();g.interact();assert.equal(g.mission.phase,'calling');tick(130);assert.equal(g.mission.phase,'boarding');walk(22.5,-26.7);walk(22.5,-29.1);tick(5);assert.equal(g.mission.phase,'closing');tick(180);assert.equal(g.mission.phase,'director');assert.equal(g.world.boss.group.visible,true);tick(270);assert.equal(g.mission.phase,'choice');g.mission.act('shoot');tick(210);assert.equal(g.mission.phase,'escaped');assert.equal(element('#ending-title').textContent,'회사 탈출 성공');g.mission.set('choice');g.mission.act('obey');assert.equal(g.mission.phase,'return');g.reset();g.mission.door=1;g.mission.set('return');g.player.x=22.5;g.player.z=-29.1;
walk(22.5,-25);walk(22.5,-19);walk(11.5,-19);walk(11.5,-4.6);walk(1.8,-4.6);walk(1.8,6);walk(0,6);g.prompt();g.interact();tick();assert.equal(g.mission.phase,'finished');assert.equal(element('#ending').hidden,false);
g.reset();g.keys.add('KeyW');events.blur();const before=g.player.z;tick(100);assert.equal(g.player.z,before);
assert.equal(g.free(50,50),false);assert.equal(g.free(0,4.65),false);assert.equal(g.free(7,3),false);
const html=read('./index.html');for(const [,json]of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))JSON.parse(json);assert.equal((html.match(/gtag\('config'/g)||[]).length,1);
const game=read('./game.js');for(const [,path]of game.matchAll(/'([^']+\.jpg)'/g))assert.ok(fs.existsSync(new URL('../'+path,import.meta.url)),path);
console.log('PASS: actual collision-aware outward and return route, elevator call/boarding/door reversal/director/ending, pause, furniture/bounds/glass collisions, JSON-LD, analytics, 12 thumbnails.');





