import {MM,NEEDLE_X,NEEDLE_Z,PIERCE_PHASE,smooth} from './motion.js?v=20261029-release67';

export function stitchHolePositions(state={}){
 const phase=state.phase||0,length=state.length||3;
 const feedTravel=length*smooth(.84,.96,phase);
 const currentZ=NEEDLE_Z-feedTravel*MM;
 const previousZ=currentZ-(state.stitches?.at(-1)??0)*MM;
 return {feedTravel,currentZ,previousZ};
}

// Expanded conceptual route, in machine-local coordinates. The release
// corridor moves around the outside of the case, never through its centre.
export function threadPath(state){
 const p=state.phase||0,eyeY=state.eyeY??1.65,takeupY=state.takeupY??2.17;
 const mix=(a,b,t)=>a+(b-a)*t,NX=NEEDLE_X,HZ=-.42;
 const path=[[.88,3.47,.22],[.63,3.32,.58],[-1.08,3.08,.60],[-1.39,2.57,.64],[-1.39,2.55,.613],[-1.41,2.35,.64],[-1.31,takeupY,.62],[-1.14,1.94,.62],[-.85,1.84,.30],[NX,Math.max(1.70,eyeY+.18)+.10,.14],[NX,Math.max(1.70,eyeY+.18)+.045,.065],[NX,Math.max(1.70,eyeY+.18),.045],[NX,Math.max(1.45,eyeY+.12),.045],[NX,eyeY+.08,.048],[NX,eyeY+.035,.034],[NX,eyeY,0]];
 const {currentZ,previousZ}=stitchHolePositions(state);
 const hole=[NX,1.11,currentZ];
 if(p<.5){
  const hasPrevious=previousZ!==currentZ;
  // The top thread stays attached to the old hole while the needle enters the new one.
  const entryZ=hasPrevious?mix(previousZ,currentZ,smooth(PIERCE_PHASE-.05,PIERCE_PHASE,p)):currentZ;
  if(entryZ!==previousZ||!hasPrevious)path.push([NX,1.11,entryZ]);
  if(hasPrevious)path.push([NX,1.11,previousZ]);
  return path;
 }
 if(p>=.94){path.push(hole);return path;}
 const grow=smooth(.50,.58,p),spread=smooth(.58,.64,p),recover=smooth(.83,.94,p),clear=smooth(.90,.94,p);
 const endPhi=p<=.82?Math.max(0,4*Math.PI*(p-.58)):mix(4*Math.PI*.24,2*Math.PI,smooth(.82,.94,p));
 const startPhi=2*Math.PI*smooth(.84,.94,p);
 const radius=mix(.42,.38,grow)+.04*clear;
 const upperY=mix(mix(eyeY+.09*grow,.865,spread),.988,clear);
 const lowerY=mix(mix(eyeY-.01*grow,.505,spread),.982,clear);
 // Finish contracting the loop below the steel plate, then draw the
 // thread through the needle opening. The raised eye follows the same slot.
 const polar=(a,y)=>[NX+(1-clear)*radius*Math.sin(a),y,(1-clear)*(HZ+radius*Math.cos(a))];
 if(eyeY>1.015)path.push([NX,Math.min(eyeY-.015,1.065),0],[NX,.99,0]);
 for(let i=0;i<=20;i++)path.push(polar(mix(startPhi,endPhi,i/20),upperY));
 for(let j=1;j<=8;j++){const q=j/8;path.push(polar(endPhi+.18*Math.sin(Math.PI*q),mix(upperY,lowerY,.5-.5*Math.cos(Math.PI*q))));}
 const lowerEnd=mix(endPhi,2*Math.PI,smooth(.66,.82,p));
 for(let i=0;i<=20;i++)path.push(polar(mix(endPhi,lowerEnd,i/20),lowerY));
 path.push(polar(2*Math.PI,lowerY));
 for(let j=1;j<=6;j++){
  const q=j/6;
  path.push([NX-.035*(1-clear)*Math.sin(Math.PI*q),mix(lowerY,.994,q),mix((1-clear)*(HZ+radius),0,q)]);
 }
 path.push([NX,1.068,0],hole);
 return path.filter((point,i,all)=>i===0||Math.hypot(...point.map((v,j)=>v-all[i-1][j]))>1e-5);
}


// The model and the unfolded inspection share these exact two routes.
export function lowerThreadPath(state={}){
 const p=state.phase||0;
 const {currentZ,previousZ}=stitchHolePositions(state);
 // The old interlock travels with the fabric. Take-up draws the live loop to the new hole.
 const rise=smooth(.88,.94,p),holeZ=previousZ+(currentZ-previousZ)*rise;
 return [[NEEDLE_X,.72,-.42],[-.71,.79,-.24],[-.67,.80,-.17],[NEEDLE_X,.95,-.035],
  [NEEDLE_X,1.008,0],[NEEDLE_X,1.067,0],[NEEDLE_X,1.068,holeZ],[NEEDLE_X,1.078,holeZ],
  [NEEDLE_X,1.061,holeZ]];
}
export function threadMechanismState(state={}){
 const p=state.phase||0,q=Math.max(0,Math.min(1,(p-.83)/.11)),tightening=q*q*(3-2*q);
 const lower=lowerThreadPath(state);
 return {upper:threadPath(state),lower,phase:p,tightening,lock:[-.85,1.078,lower[7][2]]};
}
