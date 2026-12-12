import * as T from './vendor/three.module.min.js';
import {clay,createToyHead,oval,part,stroke} from './faces.js?v=20261212-toys';
import {tailoredLimb} from './tailoring.js?v=20261212-toys';

const uniforms={
  office:   {coat:'#2e937d',pants:'#254b54',accent:'#ffb644',skin:'#ffcca1'},
  hallway:  {coat:'#4177b4',pants:'#334464',accent:'#ffcc4a',skin:'#f3b588'},
  writer:   {coat:'#535395',pants:'#343653',accent:'#f5ae45',skin:'#ffbf94'},
  photo:    {coat:'#bc6b39',pants:'#494356',accent:'#80ddd0',skin:'#edac7f'},
  desk:     {coat:'#aa505d',pants:'#4e344c',accent:'#ffda81',skin:'#ffd1aa'},
  director: {coat:'#3b4863',pants:'#323b53',accent:'#db5446',skin:'#f3b386'}
};
const cream=clay('#fff2d9'),sole=clay('#292334'),leather=clay('#3c3140');

function lathe(parent,material,profile,depth){
  const geometry=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48);
  const item=part(parent,geometry,material);item.scale.z=depth;return item;
}

function jacket(body,coat,accent,boss){
  lathe(body,coat,[[0,.603],[.154,.603],[.191,.615],[.208,.643],[.212,.698],
    [.206,.896],[.198,.968],[.172,1.024],[.123,1.076],[.074,1.104],[0,1.104]],.79);
  lathe(body,cream,[[.116,1.054],[.132,1.07],[.128,1.104],[.094,1.132],[0,1.133]],.91);
  for(const side of [-1,1]){
    const collar=oval(body,cream,side*.055,1.035,.101,.047,.078,.021);
    collar.rotation.order='ZXY';collar.rotation.z=-side*.6;collar.rotation.x=-.44;
  }
  if(boss){
    oval(body,accent,0,1.008,.126,.033,.030,.023);
    oval(body,accent,0,.896,.162,.037,.109,.014);
    oval(body,cream,.119,.88,.135,.044,.008,.012);
  }else{
    for(const side of [-1,1]){
      stroke(body,accent,[[side*.093,1.073,.072],[side*.105,1.013,.112],[side*.105,.970,.139],
        [side*.067,.875,.166],[side*.013,.800,.183]],.008);
    }
    const card=new T.Group();card.position.set(0,.763,.182);card.rotation.z=-.09;body.add(card);
    const shape=new T.Shape();
    shape.moveTo(-.032,-.052);shape.lineTo(.032,-.052);shape.quadraticCurveTo(.043,-.052,.043,-.041);
    shape.lineTo(.043,.041);shape.quadraticCurveTo(.043,.052,.032,.052);
    shape.lineTo(-.032,.052);shape.quadraticCurveTo(-.043,.052,-.043,.041);
    shape.lineTo(-.043,-.041);shape.quadraticCurveTo(-.043,-.052,-.032,-.052);
    const geo=new T.ExtrudeGeometry(shape,{depth:.005,bevelSegments:3,bevelThickness:.002,bevelSize:.002});
    part(card,geo,cream);
    oval(card,accent,0,.044,.010,.012,.008,.004);
    oval(card,coat,0,.012,.008,.017,.017,.003);
    stroke(card,coat,[[-.022,-.022,.010],[0,-.022,.010],[.022,-.022,.010]],.004);
  }
}

function armRig(body,side,coat,skin,seated){
  const arm=new T.Group();arm.position.set(side*.197,.966,seated ? .042 : 0);
  arm.rotation.z=side*(seated ? -.07 : .125);body.add(arm);
  const elbow=tailoredLimb(arm,.219,[
    [-.074,.001,.001],[-.068,.037,.040],[-.052,.061,.070],[-.018,.077,.087],
    [.045,.081,.088],[.15,.078,.080],[.195,.077,.077],[.218,.076,.075],
    [.248,.075,.076],[.309,.072,.073],[.385,.067,.068],[.400,.060,.062],
    [.401,.001,.001]
  ],coat,side);
  elbow.rotation.x=seated ? -.79 : -.115;
  lathe(elbow,cream,[[.048,-.207],[.060,-.201],[.060,-.176],[.050,-.168]],1);
  const hand=new T.Group();hand.position.set(0,-.21,.002);elbow.add(hand);
  oval(hand,skin,0,-.040,.007,.058,.073,.047);
  oval(hand,skin,-side*.045,-.036,.036,.025,.036,.026).rotation.z=-side*.6;
  if(seated)arm.rotation.x=-.96;
  return {arm,elbow,hand};
}

function legRig(body,side,cloth,seated){
  const leg=new T.Group();leg.position.set(side*.099,.646,0);body.add(leg);
  const knee=tailoredLimb(leg,.285,[
    [-.055,.042,.061],[-.02,.095,.099],[.075,.097,.101],[.216,.093,.097],
    [.261,.092,.094],[.285,.091,.093],[.310,.090,.092],[.389,.088,.091],
    [.481,.084,.087],[.511,.083,.083],[.521,.067,.067],[.521,.001,.001]
  ],cloth,side);
  const ankle=new T.Group();ankle.position.y=-.282;knee.add(ankle);
  oval(ankle,leather,0,0,.042,.096,.076,.146);
  oval(ankle,sole,0,-.048,.045,.098,.031,.150);
  stroke(ankle,cream,[[-.039,.050,.119],[0,.057,.124],[.039,.050,.119]],.007);
  if(seated){leg.rotation.x=-Math.PI/2;knee.rotation.x=Math.PI/2;}
  return {leg,knee,ankle};
}

export function createPerson({female=false,boss=false,x,z,seated=false,dialogue='desk',id},scene){
  const group=new T.Group();group.position.set(x,0,z);scene.add(group);
  const body=new T.Group();group.add(body);
  const style=uniforms[id],skin=clay(style.skin),coat=clay(style.coat);
  const seatedY=seated ? -.045 : 0;
  body.position.y=seatedY;body.rotation.x=seated ? .068 : 0;
  jacket(body,coat,clay(style.accent),boss);
  const head=new T.Group();head.position.set(0,1.354,.015);body.add(head);
  const expression=createToyHead(head,id,skin);
  const arms=[],forearms=[],hands=[],legs=[],knees=[],ankles=[];
  for(const side of [-1,1]){
    const {arm,elbow,hand}=armRig(body,side,coat,skin,seated);
    const {leg,knee,ankle}=legRig(body,side,clay(style.pants),seated);
    arms.push(arm);forearms.push(elbow);hands.push(hand);legs.push(leg);knees.push(knee);ankles.push(ankle);
  }
  if(seated){
    // Heels sit beneath the desk, clear of the seat and keyboard.
    for(const leg of legs)leg.position.y-=.007;
  }
  const shadow=part(group,new T.CircleGeometry(.27,32),new T.MeshBasicMaterial({
    color:'#18211c',transparent:true,opacity:.13,depthWrite:false
  }),0,.004,0);
  shadow.castShadow=false;shadow.rotation.x=-Math.PI/2;shadow.scale.y=.68;
  return {group,body,head,...expression,arms,forearms,hands,legs,knees,ankles,base:{x,z},
    flinch:0,female,boss,seated,dialogue,id,talkIndex:0,seatedY};
}

// One cycle covers two steps. The supporting foot recedes at walking speed,
// while the other foot lifts and swings forward. Keep both soles level.
export function walkPose(npc,phase,step,weight){
  const thigh=.285,shin=.282;
  const stride=step*weight;
  const drop=.009*weight+stride*stride*.25*Math.cos(phase*Math.PI*2)**2;
  npc.body.position.y=-drop;
  for(let i=0;i<2;i++){
    const t=(2*phase+i)%2;
    const swing=Math.max(0,t-1);
    const lift=.066*weight*Math.sin(Math.PI*swing)**2;
    const reach=stride*(t<1 ? .5-t : -.5+T.MathUtils.smoothstep(swing,0,1));
    const down=thigh+shin-drop-lift;
    const bend=Math.acos(T.MathUtils.clamp((down*down+reach*reach-thigh*thigh-shin*shin)/(2*thigh*shin),-1,1));
    const hip=-Math.atan2(reach,down)-Math.atan2(shin*Math.sin(bend),thigh+shin*Math.cos(bend));
    npc.legs[i].rotation.x=hip;
    npc.knees[i].rotation.x=bend;
    npc.ankles[i].rotation.x=-hip-bend;
    npc.arms[i].rotation.x=.32*weight*Math.cos(Math.PI*t);
  }
}
