import * as T from './vendor/three.module.min.js';

const inks=new Map();
export function clay(hex){
  if(!inks.has(hex)){
    const color=new T.Color(hex);
    inks.set(hex,new T.MeshStandardMaterial({
      color,emissive:color,emissiveIntensity:.36,roughness:.76,envMapIntensity:.08
    }));
  }
  return inks.get(hex);
}

const sphere=new T.SphereGeometry(1,32,22);
export function part(parent,geometry,material,x=0,y=0,z=0){
  const item=new T.Mesh(geometry,material);
  item.position.set(x,y,z);
  item.castShadow=true;
  parent.add(item);
  return item;
}
export function oval(parent,material,x,y,z,w,h,d){
  const item=part(parent,sphere,material,x,y,z);
  item.scale.set(w,h,d);
  return item;
}
export function stroke(parent,material,points,radius){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const geometry=new T.TubeGeometry(curve,Math.max(12,points.length*2),radius,8,false);
  return part(parent,geometry,material);
}

const roundPower=(v,k)=>Math.sign(v)*Math.pow(Math.abs(v),k);
const width=.274,height=.246,depth=.235,power=.83;
function roundHead(){
  const geo=new T.SphereGeometry(1,64,48),pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    pos.setXYZ(i,roundPower(pos.getX(i),power)*width,roundPower(pos.getY(i),power)*height,roundPower(pos.getZ(i),power)*depth);
  }
  geo.computeVertexNormals();
  return geo;
}
const faceShape=roundHead();
function faceZ(x,y){
  const k=2/power;
  return depth*Math.pow(Math.max(.001,1-(Math.abs(x)/width)**k-(Math.abs(y)/height)**k),1/k);
}

// Sweep a soft, tapered oval along each parting. The cross section has
// thickness even at the temples when seen in profile.
function curl(head,material,points,span,thickness){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const verts=[],indices=[],n=24;
  for(let row=0;row<=n;row++){
    const t=row/n,p=curve.getPoint(t),along=curve.getTangent(t);
    const normal=p.clone().normalize();
    const across=new T.Vector3().crossVectors(along,normal).normalize();
    normal.crossVectors(across,along).normalize();
    const taper=Math.pow(Math.sin(Math.PI*t),.55)*(1.17-.37*t);
    for(let i=0;i<16;i++){
      const angle=i*Math.PI/8;
      const v=p.clone().addScaledVector(across,span*taper*Math.sin(angle))
        .addScaledVector(normal,thickness*taper*Math.cos(angle));
      verts.push(v.x,v.y,v.z);
      if(row){
        const a=(row-1)*16+i,b=(row-1)*16+(i+1)%16;
        indices.push(a,b,a+16,b,b+16,a+16);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return part(head,geo,material);
}

function hairstyle(head,hair,id){
  const bob=id==='office',parted=bob||id==='writer',director=id==='director';
  const cap=faceShape.clone(),pos=cap.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const fringe=T.MathUtils.smoothstep(z,.02,.16);
    // Draw the front hem upwards, leaving a continuous back and crown.
    const hem=.13+.06*fringe+(bob ? .050 : 0)*Math.exp(-((x/.085)**2));
    const low=T.MathUtils.smoothstep(-y,-.14,height);
    pos.setXYZ(i,x*1.096,y*1.09+.021+low*hem*fringe,z*1.10-.045-low*.12*fringe);
  }
  cap.computeVertexNormals();
  part(head,cap,hair);
  if(bob){
    oval(head,hair,0,-.060,-.150,.305,.272,.144);
    for(const s of [-1,1]){
      const lock=oval(head,hair,s*.250,-.037,-.023,.069,.252,.158);
      lock.rotation.z=s*.086;
    }
  }
  if(parted){
    for(const s of [-1,1]){
      const drop=bob ? .018 : .052;
      curl(head,hair,[
        [-.016,.269,-.045],[s*.071,.248,.101],[s*.117,.172,.196],
        [s*.204,.109-drop,.175],[s*.269,-.022,.068]
      ],bob ? .091 : .098,.050);
      if(!bob)curl(head,hair,[[s*.064,.251,.055],[s*.047,.177,.191],[s*.092,.104,.233],[s*.145,.044,.208]],.055,.032);
    }
  }else{
    const count=director?3:5;
    for(let i=0;i<count;i++){
      const x=(i/(count-1)-.5)*.390;
      const end=director ? .113 : .059+.016*Math.cos(i*2.4);
      const sweep=id==='desk' ? -.038 : .044;
      curl(head,hair,[
        [x*.50-sweep,.252,.011],[x*.80-sweep,.211,faceZ(x*.8,.18)],
        [x,.131,faceZ(x,.131)+.008],[x+sweep,end,faceZ(x+sweep,end)-.008]
      ],director ? .100 : .073,.046);
    }
  }
  if(bob){
    // The pin sits on the outer curl, clear of the curved fringe.
    const pin=new T.Group();
    pin.position.set(.205,.123,.218);
    pin.rotation.set(-.34,.61,-.22,'YXZ');
    head.add(pin);
    const petal=clay('#fff2ca');
    for(let i=0;i<5;i++){
      const a=i*Math.PI*2/5;
      oval(pin,petal,.026*Math.sin(a),.026*Math.cos(a),0,.016,.022,.012).rotation.z=-a;
    }
    oval(pin,clay('#ffab32'),0,0,.010,.020,.020,.013);
  }else if(id==='writer'||id==='hallway'){
    curl(head,hair,[[-.054,.243,0],[-.022,.293,.014],[.033,.313,.021],[.078,.311,.02]],.029,.024);
  }
}

const ink=clay('#302432'),shine=new T.MeshBasicMaterial({color:'#fff7de'});
function glasses(head,material,boss){
  const r=boss ? .076 : .068;
  for(const side of [-1,1]){
    const rim=part(head,new T.TorusGeometry(r,.008,10,44),material,side*.098,-.035,.244);
    rim.scale.y=boss ? .78 : .96;
    rim.rotation.y=side*.20;
    stroke(head,material,[[side*(.098+r),-.033,.231],[side*.23,-.025,.174],[side*.277,-.016,.052]],.006);
  }
  stroke(head,material,[[-(.098-r),-.03,.258],[0,-.023,.262],[.098-r,-.03,.258]],.006);
}

export function createToyHead(head,id,skin){
  const boss=id==='director',bob=id==='office';
  const hair=clay({office:'#392c3b',hallway:'#663f32',writer:'#303047',photo:'#603729',desk:'#392333',director:'#595466'}[id]);
  part(head,faceShape,skin).name='face';
  hairstyle(head,hair,id);
  const eyes=[],smilingEyes=[];
  for(const side of [-1,1]){
    oval(head,skin,side*.274,-.041,.025,.039,.053,.041);
    const x=side*.099,y=-.033;
    const eye=new T.Group();eye.position.set(x,y,faceZ(x,y));eye.rotation.y=side*.26;
    head.add(eye);eyes.push(eye);
    oval(eye,ink,0,0,0,.020,.029,.009);
    oval(eye,shine,-.005,.010,.009,.0048,.0048,.0016);
    const arc=stroke(head,ink,[[-.020,0],[-.013,.009],[0,.014],[.013,.009],[.020,0]].map(([dx,dy])=>
      [x+dx,y+dy,faceZ(x+dx,y+dy)+.002]),.0055);
    arc.visible=false;smilingEyes.push(arc);
    const cheekX=side*.155,cheekY=-.084;
    const cheek=oval(head,clay(boss?'#d99171':'#ff9076'),cheekX,cheekY,faceZ(cheekX,cheekY)-.001,.037,.015,.005);
    cheek.rotation.order='YXZ';cheek.rotation.y=side*.52;cheek.rotation.x=.26;
    if(bob)oval(head,clay('#ffc554'),side*.276,-.089,.062,.014,.015,.015);
    if(boss||id==='hallway'){
      const tilt=boss ? .012 : -.007;
      const arc=[[-.028,-tilt],[0,.006],[.029,tilt]].map(([dx,dy])=>{
        const bx=x+side*dx,by=.041+dy;
        return [bx,by,faceZ(bx,by)+.003];
      });
      stroke(head,hair,arc,.007);
    }
  }
  if(boss||id==='photo')glasses(head,ink,boss);
  const smile=new T.Group();head.add(smile);
  smile.position.set(0,-.096,faceZ(0,-.096)+.002);
  smile.rotation.x=.29;
  const lift=boss ? -.005 : .012;
  stroke(smile,ink,[[-.032,lift,-.002],[-.017,0,0],[0,-.003,0],[.017,0,0],[.032,lift,-.002]],.005);
  for(const side of [-1,1])oval(smile,ink,side*.032,lift,-.002,.005,.005,.005);
  const open=oval(smile,ink,0,.002,-.001,.023,.015,.005);
  const tongue=oval(smile,clay('#ff9784'),0,-.005,.003,.012,.005,.002);
  open.visible=tongue.visible=false;
  return {
    setBlink(amount){for(const eye of eyes)eye.scale.y=Math.max(.08,1-amount);},
    setSpeaking(value,smiling){
      for(const eye of eyes)eye.visible=!smiling;
      for(const arc of smilingEyes)arc.visible=smiling;
      open.visible=tongue.visible=value>.18;
      open.scale.y=.006+.012*value;
      tongue.position.y=-.009*value;
    }
  };
}
