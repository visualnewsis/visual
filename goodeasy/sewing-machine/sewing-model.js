import {stitchHolePositions,threadMechanismState} from './thread-path.js?v=20261214-studio1';
import {MM,NEEDLE_X,NEEDLE_Z} from './motion.js?v=20261029-release67';

const FABRIC_START_Z=.8;

export function buildSewingMachine(T, M = {}) {
  const group = new T.Group();
  group.name = "VISUAL NEWSIS / Sewing Machine";
  const PI2 = Math.PI * 2;
  const N = new T.Vector3(NEEDLE_X, 0, NEEDLE_Z);
  const H = new T.Vector3(-0.85, 0.66, -0.42);
  const mint = new T.MeshStandardMaterial({
    color: 0x00b4c9, roughness: 0.52
  });
  const gold = new T.MeshStandardMaterial({
    color: 0xffcd69, metalness: 0.08, roughness: 0.45, emissive:0x674100, emissiveIntensity:.18
  });
  const ivory = M.ivory?.clone() || new T.MeshStandardMaterial({
    color: 0xe9e3d6, metalness: 0.16, roughness: 0.36
  });
  const steel = M.steel?.clone() || new T.MeshStandardMaterial({
    color: 0xb8c2c2, metalness: 0.86, roughness: 0.27
  });
  const brass = M.brass?.clone() || new T.MeshStandardMaterial({
    color: 0xb79a60, metalness: 0.78, roughness: 0.32
  });
  const wood = M.wood?.clone() || new T.MeshStandardMaterial({
    color: 0x403025, roughness: 0.74
  });
  const black = M.black?.clone() || new T.MeshStandardMaterial({
    color: 0x202a2b, metalness: 0.3, roughness: 0.55
  });
  const felt = M.felt?.clone() || new T.MeshStandardMaterial({
    color: 0x344f4d, roughness: 0.94, side: T.DoubleSide
  });
  const red = M.red?.clone() || new T.MeshStandardMaterial({
    color: 0x88433b, roughness: 0.55
  });
  ivory.color.setHex(0xe5e0d2);ivory.roughness=.53;ivory.clearcoat=.12;
  wood.color.setHex(0x533820);wood.clearcoat=.12;wood.roughness=.55;
  black.metalness=.12;black.roughness=.6;
  const glass = steel.clone();
  glass.transparent = true;
  glass.opacity = 0.25;

  const parts = {};
  const anchors = {};
  const covers = new T.Group();
  const mechanism = new T.Group();
  const needle = new T.Group();
  const presser = new T.Group();
  const feed = new T.Group();
  const hook = new T.Group();
  const bobbinCase = new T.Group();
  const bobbin = new T.Group();
  const fabric = new T.Group();
  const takeup = new T.Group();
  const threads = new T.Group();

  function mesh(parent, geometry, material, name, x=0, y=0, z=0) {
    const o = new T.Mesh(geometry, material);
    o.name = name;
    o.position.set(x, y, z);
    o.castShadow = true;
    o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  function cylinder(parent, rt, rb, h, material, name, x, y, z, n=24) {
    return mesh(parent, new T.CylinderGeometry(rt, rb, h, n),
      material, name, x, y, z);
  }
  function sphere(parent, r, material, name, x, y, z) {
    return mesh(parent, new T.SphereGeometry(r, 12, 8),
      material, name, x, y, z);
  }
  function rod(parent, a, b, r, material, name) {
    const A = new T.Vector3(...a), B = new T.Vector3(...b);
    const d = new T.Vector3().subVectors(B, A);
    const o = cylinder(parent, r, r, d.length(), material, name,
      (A.x+B.x)/2, (A.y+B.y)/2, (A.z+B.z)/2, 12);
    o.quaternion.setFromUnitVectors(
      new T.Vector3(0,1,0), d.normalize()
    );
    return o;
  }
  function tube(parent, points, radius, material, name, closed=false) {
    const curve = new T.CatmullRomCurve3(
      points.map(v => new T.Vector3(...v)), closed, "centripetal"
    );
    return mesh(parent, new T.TubeGeometry(
      curve, Math.max(12, points.length*6), radius, 6, closed
    ), material, name);
  }
  function rounded(parent, w, h, d, radius, material, name, x, y, z) {
    const s = new T.Shape(), a=-w/2, b=-h/2;
    const r=Math.min(radius,w/2,h/2);
    s.moveTo(a+r,b);
    s.lineTo(a+w-r,b); s.quadraticCurveTo(a+w,b,a+w,b+r);
    s.lineTo(a+w,b+h-r); s.quadraticCurveTo(a+w,b+h,a+w-r,b+h);
    s.lineTo(a+r,b+h); s.quadraticCurveTo(a,b+h,a,b+h-r);
    s.lineTo(a,b+r); s.quadraticCurveTo(a,b,a+r,b);
    const g = new T.ExtrudeGeometry(s, {
      depth:d, bevelEnabled:true, bevelSegments:3,
      steps:1, bevelSize:Math.min(.025,r*.5), bevelThickness:Math.min(.025,r*.5),
      curveSegments:8
    });
    return mesh(parent,g,material,name,x,y,z-d/2);
  }
  function torus(parent, radius, thickness, material, name, x,y,z) {
    const o=mesh(parent,new T.TorusGeometry(
      radius,thickness,8,48
    ),material,name,x,y,z);
    o.rotation.x=Math.PI/2;
    return o;
  }
  function screw(parent,x,y,z) {
    const s=cylinder(parent,.038,.038,.012,steel,"Slotted screw",x,y,z,12);
    const slot=mesh(parent,new T.BoxGeometry(.055,.006,.009),
      black,"Screw slot",x,y+.009,z);
    return {s,slot};
  }
  function smooth(a,b,x) {
    const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
    return t*t*(3-2*t);
  }
  function pathLine(parent,material,name,radius=.009) {
    const obj=mesh(parent,new T.BufferGeometry(),material,name);
    obj.userData.radius=radius;
    return obj;
  }
  function setPath(obj,points) {
    if (points.length<2) return;
    const vec=points.map(p=>new T.Vector3(...p));
    const curve=new T.CatmullRomCurve3(vec,false,"centripetal");
    const geometry=new T.TubeGeometry(
      curve,Math.max(12,(vec.length-1)*6),
      obj.userData.radius,5,false
    );
    obj.geometry.dispose();
    obj.geometry=geometry;
  }

  // One continuous cast C-shaped arm/head/pillar shell.
  const bodyShape=new T.Shape();
  bodyShape.moveTo(-1.43,1.98);
  bodyShape.bezierCurveTo(-1.53,2.02,-1.55,2.30,-1.51,2.59);
  bodyShape.bezierCurveTo(-1.48,2.96,-1.21,3.17,-.88,3.20);
  bodyShape.lineTo(1.78,3.20);
  bodyShape.bezierCurveTo(2.07,3.19,2.23,3.02,2.23,2.72);
  bodyShape.lineTo(2.23,1.16);
  bodyShape.quadraticCurveTo(2.23,.98,2.04,.98);
  bodyShape.lineTo(1.43,.98);
  bodyShape.quadraticCurveTo(1.29,.98,1.29,1.15);
  bodyShape.lineTo(1.29,2.17);
  bodyShape.quadraticCurveTo(1.29,2.32,1.12,2.32);
  bodyShape.lineTo(-.89,2.32);
  bodyShape.quadraticCurveTo(-1.12,2.32,-1.16,2.10);
  bodyShape.quadraticCurveTo(-1.19,1.96,-1.43,1.98);
  const body=mesh(covers,new T.ExtrudeGeometry(bodyShape,{
    depth:.82,bevelEnabled:true,bevelSize:.075,
    bevelThickness:.07,bevelSegments:5,curveSegments:16
  }),ivory,"Continuous C-shaped cast body",0,0,-.42);
  rounded(covers,1.04,.43,.86,.15,ivory,
    "Needle head cover",-1.13,2.19,.02);
  rounded(covers,.83,1.35,.94,.16,ivory,
    "Right column casing",1.80,1.79,0);
  rounded(group,4.5,.31,2.6,.24,wood,
    "Wood plinth",.1,.13,0);
  // The bed and lower trim enclose the hook from the sides, with a
  // shared opening through both layers for the needle and rotary hook.
  function bedFrame(width, depth, height, material, name, y) {
    const outline=new T.Shape([
      new T.Vector2(.1-width/2,-depth/2),new T.Vector2(.1+width/2,-depth/2),
      new T.Vector2(.1+width/2,depth/2),new T.Vector2(.1-width/2,depth/2)
    ]);
    const opening=new T.Path([
      new T.Vector2(-1.54,-.91),new T.Vector2(-1.54,.60),
      new T.Vector2(-.20,.60),new T.Vector2(-.20,-.91)
    ]);
    outline.holes.push(opening);
    const geometry=new T.ExtrudeGeometry(outline,{
      depth:height,bevelEnabled:true,bevelSize:.012,bevelThickness:.009,bevelSegments:3
    });
    geometry.rotateX(Math.PI/2);
    return mesh(group,geometry,material,name,0,y,0);
  }
  bedFrame(4.32,2.42,.19,ivory,"Recessed machine bed",1.025);
  bedFrame(4.12,2.24,.16,black,"Bed inset around the hook cavity",.820);
  bedFrame(4.27,2.38,.26,ivory,"Lower hook housing",.675);
  // Removable cover over the rear of the bobbin cavity, flush with the plate.
  mesh(group,new T.BoxGeometry(1.40,.028,.44),steel,
    "Bobbin access slide plate",-.87,1.036,-.74);
  mesh(group,new T.BoxGeometry(.20,.005,.063),black,
    "Recessed slide plate grip",-.87,1.05,-.88);
  // The cavity floor sits below the rotating hook and loop.
  mesh(group,new T.BoxGeometry(4.10,.12,2.23),black,
    "Bottom of hook housing",.1,.365,0);

  // Plate: real openings cut from geometry, not painted markings.
  const plateShape=new T.Shape();
  plateShape.moveTo(-1.82,-.52);
  plateShape.lineTo(-.15,-.52);
  plateShape.quadraticCurveTo(-.10,-.52,-.10,-.47);
  plateShape.lineTo(-.10,.47);
  plateShape.quadraticCurveTo(-.10,.52,-.15,.52);
  plateShape.lineTo(-1.82,.52);
  plateShape.quadraticCurveTo(-1.88,.52,-1.88,.46);
  plateShape.lineTo(-1.88,-.46);
  plateShape.quadraticCurveTo(-1.88,-.52,-1.82,-.52);
  function hole(x,z,w,d) {
    const h=new T.Path();
    h.moveTo(x-w/2,z-d/2);
    h.lineTo(x+w/2,z-d/2);
    h.lineTo(x+w/2,z+d/2);
    h.lineTo(x-w/2,z+d/2);
    h.closePath();
    plateShape.holes.push(h);
  }
  hole(-.85,0,.095,.13);
  // Teeth move the full length of these two slots, including at 5 mm.
  for (const x of [-1.05,-.65]) hole(x,0,.102,.99);
  const plateGeometry=new T.ExtrudeGeometry(plateShape,{
    depth:.028,bevelEnabled:false,curveSegments:12
  });
  plateGeometry.rotateX(Math.PI/2);
  // After rotateX(+90), extrusion extends toward -Y.
  mesh(group,plateGeometry,steel,"Perforated needle plate",
    0,1.05,0);
  for (const x of [-1.72,-.22]) {
    for (const z of [-.42,.42]) screw(group,x,1.056,z);
  }

  // Visible service-cover seams and calibrated stitch-length control.
  const face=rounded(covers,.55,.60,.025,.065,steel,"Brushed needle-head service cover",-1.19,2.62,.487);
  for(const x of [-1.38,-1.00]) for(const y of [2.42,2.82]) {const screwHead=cylinder(covers,.022,.022,.014,steel,"Front service screw",x,y,.509,16);screwHead.rotation.x=Math.PI/2;mesh(covers,new T.BoxGeometry(.030,.005,.006),black,"Machined screw slot",x,y,.519);}
  const regulator=new T.Group();regulator.position.set(1.80,2.20,.55);covers.add(regulator);
  const dial=cylinder(regulator,.165,.165,.048,steel,"Stitch-length dial",0,0,0,64);dial.rotation.x=Math.PI/2;
  for(let i=0;i<40;i++){const a=i/40*PI2;rod(regulator,[Math.sin(a)*.153,Math.cos(a)*.153,.018],[Math.sin(a)*.153,Math.cos(a)*.153,.038],.005,black,"Dial knurl");}
  const dialPointer=new T.Group();regulator.add(dialPointer);rod(dialPointer,[0,.06,.032],[0,.13,.032],.010,mint,"Stitch-length pointer");
  for(let i=0;i<7;i++){const a=(i-3)*.34;rod(covers,[1.8+Math.sin(a)*.205,2.2+Math.cos(a)*.205,.558],[1.8+Math.sin(a)*.23,2.2+Math.cos(a)*.23,.558],.004,steel,"Length index");}
  for(const x of [-1.55,-1.43,-1.31])rod(group,[x,1.052,-.35],[x,1.052,.35],.0025,black,"Etched seam guide");

  // Needle: eye is local origin; all movement is applied to this group.
  needle.position.set(N.x,1.65,N.z);
  cylinder(needle,.025,.024,1.055,steel,
    "Needle shank",0,.908,0,24);
  cylinder(needle,.014,.011,.345,steel,
    "Needle blade",0,.225,0,20);
  cylinder(needle,.009,.005,.035,steel,
    "Needle eye neck",0,.043,0,16);
  const eyeRing=torus(needle,.025,.009,steel,
    "Actual needle eye rim",0,0,0);
  eyeRing.rotation.set(0,0,Math.PI/2);
  cylinder(needle,.011,0,.122,steel,"Needle point",0,-.099,0,16);
  // Scarf is behind the needle (-Z); thread enters from +Z.
  const scarf=mesh(needle,new T.SphereGeometry(
    .017,12,8,0,PI2,0,Math.PI
  ),black,"Rear needle scarf",0,.073,-.012);
  scarf.scale.set(.75,2.8,.4);
  needle.userData.eyeLocal=new T.Vector3(0,0,0);
  needle.userData.tipLocal=new T.Vector3(0,-.16,0);
  group.add(needle);
  const guideProfile=[[.036,-.275],[.069,-.275],[.082,-.24],[.082,.275],[.036,.275],[.036,-.275]];
  mesh(mechanism,new T.LatheGeometry(guideProfile.map(p=>new T.Vector2(...p)),32),
    steel,"Needle bar upper guide",N.x,2.205,N.z);

  // Presser-foot shank, fork, sole and lifted toe.
  rod(presser,[-.61,2.35,.12],[-.61,1.19,.12],
    .054,steel,"Presser bar");
  rod(presser,[-.61,1.25,.12],[-.77,1.16,.12],
    .065,steel,"Presser bracket");
  rod(presser,[-1.04,1.155,-.19],[-.66,1.155,-.19],.045,steel,"U-foot rear bridge");
  for (const x of [-1.04,-.66]) {
    rod(presser,[x,1.155,-.19],[x,1.155,.19],
      .045,steel,"Split presser sole");
  }
  rod(presser,[-1.05,1.155,.19],[-1.04,1.24,.36],
    .04,steel,"Presser foot raised toe");
  const presserScrew=cylinder(presser,.045,.045,.028,steel,"Presser screw",-.61,1.28,.26,24);presserScrew.rotation.x=Math.PI/2;mesh(presser,new T.BoxGeometry(.060,.008,.006),black,"Presser screw slot",-.61,1.28,.277);
  group.add(presser);

  // Four-motion feed dogs; slots remain stationary in the plate.
  for (const x of [-1.05,-.65]) {
    for (const z0 of [-.24,.24]) {
      const dog=rounded(feed,.066,.27,.055,.012,
        steel,"Feed dog tooth bar",x,0,z0);
      dog.rotation.x=-Math.PI/2;
      for(let k=0;k<5;k++) {
        const z=z0-.115+k*.057;
        rod(feed,[x-.03,.036,z],[x+.03,.036,z],
          .011,steel,"Feed tooth ridge");
      }
    }
  }
  feed.position.set(0,.995,0);
  group.add(feed);

  // Horizontal-axis-y rotary hook: body below Y=.82.
  hook.position.copy(H);
  torus(hook,.267,.052,steel,"Rotary hook race",0,.075,0);
  torus(hook,.337,.018,steel,"Rotary outer race",0,.064,0);
  const crescent=[];
  for(let i=0;i<=14;i++) {
    const a=-.45+i/14*1.25;
    crescent.push([.34*Math.sin(a),.073,.34*Math.cos(a)]);
  }
  tube(hook,crescent,.032,steel,"Rotary hook crescent");
  // A tapered crescent blade joins the race and ends tangentially at the needle.
  // Keep the contact anchor fixed; this replaces the misleading wire-like beak.
  const bladeRows=[],bladePositions=[];
  for(let i=0;i<=12;i++){const t=i/12,e=t*t*(3-2*t),a=-.48*(1-t),ri=.28+.10*e,ro=.38,lo=.065+.135*e,hi=.08+.13*e;
    bladeRows.push([[ri*Math.sin(a),lo,ri*Math.cos(a)],[ro*Math.sin(a),lo,ro*Math.cos(a)],[ri*Math.sin(a),hi,ri*Math.cos(a)],[ro*Math.sin(a),hi,ro*Math.cos(a)]]);}
  const bladeQuad=(a,b,c,d)=>bladePositions.push(...a,...b,...c,...a,...c,...d);
  for(let i=0;i<12;i++){const a=bladeRows[i],b=bladeRows[i+1];bladeQuad(a[2],a[3],b[3],b[2]);bladeQuad(a[0],b[0],b[1],a[1]);bladeQuad(a[1],b[1],b[3],a[3]);bladeQuad(a[0],a[2],b[2],b[0]);}
  bladeQuad(...[bladeRows[0][0],bladeRows[0][1],bladeRows[0][3],bladeRows[0][2]]);
  const bladeGeometry=new T.BufferGeometry();bladeGeometry.setAttribute('position',new T.Float32BufferAttribute(bladePositions,3));bladeGeometry.computeVertexNormals();
  mesh(hook,bladeGeometry,steel,"Hook beak",0,0,0);
  sphere(hook,.008,steel,"Hook actual tip",0,.21,.38);
  group.add(hook);

  // Stationary bobbin case, centred at Y=.66.
  bobbinCase.position.copy(H);
  mesh(bobbinCase,new T.CylinderGeometry(.205,.205,.155,48,1,true),black,"Fixed bobbin case",0,0,0);
  torus(bobbinCase,.181,.009,steel,"Bobbin case upper rim",0,.084,0);
  torus(bobbinCase,.218,.013,steel,
    "Case retaining race",0,.078,0);
  // Stop finger and the deliberately open thread passage.
  rod(bobbinCase,[.20,.10,-.10],[.29,.10,-.10],
    .017,steel,"Case rotation stop finger");
  rod(mechanism,[-.56,.76,-.52],[-.60,.76,-.52],
    .025,steel,"Stationary stop bracket");
  rod(bobbinCase,[.08,.11,.17],[.14,.13,.205],
    .013,brass,"Case tension spring");
  sphere(bobbinCase,.028,brass,
    "Case tension screw",.13,.132,.19);
  group.add(bobbinCase);

  bobbin.position.copy(H);
  cylinder(bobbin,.132,.132,.08,brass,
    "Bobbin wound thread core",0,.017,0,32);
  cylinder(bobbin,.165,.165,.012,steel,
    "Upper bobbin flange",0,.062,0,40);
  cylinder(bobbin,.165,.165,.012,steel,
    "Lower bobbin flange",0,-.033,0,40);
  for(let i=0;i<9;i++) {
    torus(bobbin,.14+i*.002,.0028,gold,
      "Gold thread winding",0,-.018+i*.009,0);
  }
  group.add(bobbin);

  // Handwheel, shaft, flywheel rim, hub and handle.
  // Keep the vertical wheel mount fixed; spin only around its local axle.
  const flyMount=new T.Group();
  flyMount.position.set(2.47,2.65,0);
  flyMount.rotation.z=Math.PI/2;
  const fly=new T.Group();
  flyMount.add(fly);
  torus(fly,.33,.047,black,"Handwheel rim",0,0,0);
  cylinder(fly,.095,.095,.13,brass,
    "Handwheel centre hub",0,0,0,32);
  for(let i=0;i<6;i++) {
    const a=i*PI2/6;
    rod(fly,[0,0,0],[Math.cos(a)*.31,0,Math.sin(a)*.31],
      .024,steel,"Handwheel spoke");
  }
  rod(fly,[.24,.025,0],[.24,.19,0],
    .035,wood,"Handwheel grip");
  mechanism.add(flyMount);
  rod(mechanism,[2.15,2.65,0],[2.47,2.65,0],
    .065,steel,"Handwheel shaft");

  // Spool spindle and wound upper thread.
  rod(mechanism,[.88,3.18,.04],[.88,3.67,.04],
    .027,brass,"Spool spindle");
  cylinder(mechanism,.17,.17,.35,black,
    "Thread spool",.88,3.44,.04,32);
  for(let i=0;i<18;i++) {
    torus(mechanism,.174,.004,mint,
      "Mint spool winding",.88,3.27+i*.019,.04);
  }
  cylinder(mechanism,.185,.185,.025,brass,
    "Spool upper flange",.88,3.64,.04);
  rod(mechanism,[.88,3.71,.04],[.88,3.73,.04],
    .065,brass,"Spool retaining cap");

  // Upper thread guides, twin tension discs and check spring.
  const guidePositions=[
    [.63,3.32,.58],[-1.08,3.08,.60],
    [-1.39,2.57,.64],[-1.14,1.94,.62],
    [-.85,1.84,.30]
  ];
  rod(mechanism,[.63,3.22,.36],[.63,3.275,.58],.014,steel,"Spool guide mounting stalk");
  rod(mechanism,[-1.08,3.035,.44],[-1.08,3.035,.60],.014,steel,"Head guide mounting stalk");
  for(let i=0;i<guidePositions.length;i++) {
    const [x,y,z]=guidePositions[i];
    const g=torus(mechanism,.045,.012,steel,
      "Upper thread guide "+i,x,y,z);
    g.rotation.set(0,0,Math.PI/2);
  }
  for(const z of [.59,.635]) {
    const disc=cylinder(mechanism,.115,.115,.018,steel,
      "Tension disc",-1.39,2.55,z,36);
    disc.rotation.x=Math.PI/2;
  }
  sphere(mechanism,.082,brass,"Tension knob",
    -1.39,2.55,.71);
  tube(mechanism,[
    [-1.39,2.46,.61],[-1.49,2.38,.65],
    [-1.41,2.32,.64],[-1.34,2.38,.62]
  ],.011,steel,"Check spring");
  screw(mechanism,-1.33,2.35,.62);

  // Take-up lever: its eye moves at the externally provided Y.
  rod(takeup,[-1.13,-.20,.53],[-1.31,0,.62],
    .038,steel,"Take-up lever");
  torus(takeup,.042,.012,steel,
    "Moving take-up eye",-1.31,0,.62);
  takeup.position.y=2.8;
  mechanism.add(takeup);

  // Stitching scrap: two distinct fabric layers.
  fabric.position.set(NEEDLE_X,1.08,FABRIC_START_Z);
  const clothTop=felt.clone();
  const clothBottom=felt.clone();
  clothBottom.color.multiplyScalar(.73);
  if(typeof document!=='undefined'){const canvas=document.createElement('canvas');canvas.width=canvas.height=128;const ctx=canvas.getContext('2d');ctx.fillStyle='#708a80';ctx.fillRect(0,0,128,128);for(let i=0;i<128;i+=3){ctx.strokeStyle=i%2?'#789389':'#577166';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,128);ctx.moveTo(0,i);ctx.lineTo(128,i);ctx.stroke();}const weave=new T.CanvasTexture(canvas);weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(2.2,4.4);weave.colorSpace=T.SRGBColorSpace;clothTop.map=weave;clothTop.bumpMap=weave;clothTop.bumpScale=.006;clothBottom.map=weave;}
  clothTop.color.setHex(0x9caaa5);clothBottom.color.setHex(0x667c73);clothTop.roughness=.98;clothTop.bumpScale=.012;
  const topSheet=mesh(fabric,new T.BoxGeometry(1.3,.030,4.4),clothTop,"Upper fabric layer",0,.015,0);
  const bottomSheet=mesh(fabric,new T.BoxGeometry(1.3,.030,4.4),clothBottom,"Lower fabric layer",0,-.015,0);

  // Inspection uses an explicit section cut, rather than a transparent sheet
  // hiding the mechanism with its shadow. Full fabric remains in the hero.
  const sectionTop=mesh(fabric,new T.BoxGeometry(.65,.030,4.4),clothTop.clone(),"Sectioned upper fabric",-.325,.015,0);
  const sectionBottom=mesh(fabric,new T.BoxGeometry(.65,.030,4.4),clothBottom.clone(),"Sectioned lower fabric",-.325,-.015,0);
  for(const sheet of [sectionTop,sectionBottom]){sheet.visible=false;sheet.material.transparent=false;sheet.material.opacity=1;sheet.castShadow=false;}

  // Local needle entry is z=-.8; the moving cloth translates below it.
  const seamTop=new T.Group(), seamBottom=new T.Group(),seamLocks=new T.Group();
  fabric.add(seamTop,seamBottom,seamLocks);
  group.add(fabric);

  const upper=pathLine(threads,mint,"Continuous upper thread",.011);
  const upperLoopA=pathLine(threads,mint.clone(),"Upper loop upper race",.009);
  const upperLoopB=pathLine(threads,mint.clone(),"Upper loop lower race",.009);
  const lower=pathLine(threads,gold,"Continuous bobbin thread",.010);
  const lockAnchor=new T.Object3D();lockAnchor.name="Current thread interlock";threads.add(lockAnchor);anchors.lock=lockAnchor;
  group.add(threads,mechanism,covers);

  const eyeAnchor=new T.Object3D(),tipAnchor=new T.Object3D(),hookAnchor=new T.Object3D();tipAnchor.position.set(0,-.16,0);hookAnchor.position.set(0,.21,.38);needle.add(eyeAnchor,tipAnchor);hook.add(hookAnchor);
  const eyePos=new T.Vector3();
  const tipPos=new T.Vector3();
  const hookPos=new T.Vector3();
  const localTip=new T.Vector3(0,.21,.38);
  anchors.needleEye=eyeAnchor;
  anchors.needleTip=tipAnchor;
  anchors.hookTip=hookAnchor;

  // Fixed maximum of twelve stitches, with reusable line buffers.
  const seamSegments=[];
  function seamGeometry(parent,material,name) {
    const geometry=new T.BufferGeometry();
    const arr=new Float32Array(6);
    geometry.setAttribute("position",
      new T.BufferAttribute(arr,3));
    const line=new T.Line(geometry,new T.LineBasicMaterial({
      color:material.color,linewidth:1
    }));
    line.name=name;
    parent.add(line);
    return line;
  }
  for(let i=0;i<12;i++) {
    seamSegments.push({
      top:seamGeometry(seamTop,mint,"Top lockstitch "+i),
      bottom:seamGeometry(seamBottom,gold,"Bottom lockstitch "+i)
    });
  }
  function segment(line,a,b,visible) {
    line.visible=visible;
    if(!visible)return;
    const p=line.geometry.attributes.position;
    p.setXYZ(0,...a); p.setXYZ(1,...b);
    p.needsUpdate=true;
    line.geometry.computeBoundingSphere();
  }
  const lockLines=Array.from({length:12},(_,i)=>{
    const make=(color,name)=>{const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(new Float32Array(21),3));const line=new T.Line(g,new T.LineBasicMaterial({color}));line.name=name;seamLocks.add(line);
 const coords=name.startsWith('Upper')?[[0,.031,0],[-.012,.015,0],[-.012,-.010,0],[0,-.014,0],[.012,-.010,0],[.012,.015,0],[0,.031,0]]:[[0,-.031,0],[-.025,-.030,0],[-.025,-.004,0],[0,.002,0],[.025,-.004,0],[.025,-.030,0],[0,-.031,0]];
 const curve=new T.CatmullRomCurve3(coords.map(p=>new T.Vector3(...p)),false,'centripetal');
 const tube=new T.Mesh(new T.TubeGeometry(curve,24,.0035,5,false),new T.MeshStandardMaterial({color,roughness:.8}));tube.name=name+' visible thread thickness';line.add(tube);
 return line;};
    return {upper:make(0x00b4c9,"Upper stitch loop "+i),lower:make(0xd8af58,"Lower stitch lock "+i)};
  });
  function updateLock(line,points,visible){line.visible=visible;if(!visible)return;const a=line.geometry.attributes.position;points.forEach((p,i)=>a.setXYZ(i,...p));a.needsUpdate=true;line.geometry.computeBoundingSphere();if(line.children[0])line.children[0].position.z=points[0][2];}
  function updateSeam(stitches) {
    let distance=0;
    for(let i=0;i<12;i++) {
      const length=Number(stitches[i]);
      const exists=Number.isFinite(length)&&length>0;
      const s=seamSegments[i];
      if(exists) {
        const a=NEEDLE_Z-FABRIC_START_Z+distance*MM;
        distance+=length;
        const b=NEEDLE_Z-FABRIC_START_Z+distance*MM;
        segment(s.top,[0,.031,a],[0,.031,b],true);
        segment(s.bottom,[0,-.031,a],[0,-.031,b],true);
        updateLock(lockLines[i].upper,[[0,.031,a],[-.012,.015,a],[-.012,-.010,a],[0,-.014,a],[.012,-.010,a],[.012,.015,a],[0,.031,a]],true);
        updateLock(lockLines[i].lower,[[0,-.031,a],[-.025,-.030,a],[-.025,-.004,a],[0,.002,a],[.025,-.004,a],[.025,-.030,a],[0,-.031,a]],true);
      } else {
        segment(s.top,[0,0,0],[0,0,0],false);
        segment(s.bottom,[0,0,0],[0,0,0],false);lockLines[i].upper.visible=false;lockLines[i].lower.visible=false;
      }
    }
  }

  function update(state={}) {
    const p=((Number(state.phase)||0)%1+1)%1;
    const length=Math.max(2,Math.min(5,Number(state.length)||2.5));
    const travel=Math.max(0,Number(state.travel)||0);
    const progress=smooth(.84,.96,p);
    const eyeY=Number.isFinite(state.eyeY)
      ? state.eyeY : 1.20+.45*Math.cos(PI2*p);
    const tipY=Number.isFinite(state.tipY)
      ? state.tipY : eyeY-.16;

    needle.position.set(N.x,eyeY,N.z);
    eyePos.set(N.x,eyeY,N.z);tipPos.set(N.x,tipY,N.z);
    // Contract requires tipY=eyeY-.16; anchor follows the physical mesh.
    if(Math.abs(tipY-(eyeY-.16))>1e-5) {
      needle.userData.tipYConflict=tipY;
    } else {
      delete needle.userData.tipYConflict;
    }

    const angle=Number.isFinite(state.hookAngle)
      ? state.hookAngle : 4*Math.PI*(p-.58);
    hook.rotation.y=angle;
    hookPos.copy(localTip).applyAxisAngle(new T.Vector3(0,1,0),angle).add(H);

    takeup.position.y=Number.isFinite(state.takeupY)
      ? state.takeupY : 2.64+.28*Math.cos(PI2*(p-.88));
    feed.position.y=Number.isFinite(state.feedY)
      ? state.feedY : .995+(.065*smooth(.81,.85,p)
        *(1-smooth(.96,1,p)));
    feed.position.z=Number.isFinite(state.feedZ)
      ? state.feedZ : progress*length*MM;

    const seamState={...state,phase:p,length};
    const {feedTravel}=stitchHolePositions(seamState);
    fabric.position.set(NEEDLE_X,1.08,
      FABRIC_START_Z-(travel+feedTravel)*MM);
    updateSeam(Array.isArray(state.stitches)?state.stitches:[]);

    // Finished case stays fixed; wound bobbin turns only on recovery.
    bobbin.rotation.y=-(travel+length*smooth(.83,.94,p))*.04;
    // One turn per stitch; the top of the rim travels toward the operator (+Z).
    fly.rotation.y=-PI2*p;dialPointer.rotation.z=-(length-3)*.34;

    const cut=Math.max(0,Math.min(1,Number(state.cutaway)||0));
    covers.visible=cut<.95;
    covers.traverse(o=>{
      if(o.isMesh) {
        o.material.transparent=cut>0;
        o.material.opacity=cut>0?1-cut:1;
        o.material.depthWrite=cut<.5;
      }
    });
    topSheet.visible=bottomSheet.visible=cut<.5;
    sectionTop.visible=sectionBottom.visible=cut>=.5;
    clothTop.opacity=clothBottom.opacity=1;
    topSheet.castShadow=bottomSheet.castShadow=cut<.5;

    // Spool -> guides -> tension discs -> check spring ->
    // take-up eye -> needle guide -> eye. Every joint is continuous.
    const loopAmount=Math.max(0,Math.min(1,
      Number.isFinite(state.loop)?state.loop:
      smooth(.50,.58,p)*(1-smooth(.80,.94,p))
    ));
    const carry=Math.max(0,Math.min(1,
      Number.isFinite(state.carry)?state.carry:
      smooth(.58,.82,p)
    ));
    const recover=Math.max(0,Math.min(1,
      Number.isFinite(state.recover)?state.recover:
      smooth(.83,.94,p)
    ));

    // A single continuous upper thread: no separate floating branch ends.
    const threadState=threadMechanismState({...seamState,eyeY,takeupY:takeup.position.y});
    setPath(upper,threadState.upper);
    upperLoopA.visible=false;upperLoopB.visible=false;
    setPath(lower,threadState.lower);lockAnchor.position.fromArray(threadState.lock);

    // A single model state drives all transforms and thread paths.
    group.userData.phase=p;
    group.userData.feedProgress=progress;
    group.userData.travel=travel;
    group.userData.stitchLength=length;
    group.userData.loop=loopAmount;
    group.userData.cutaway=cut;
    return group;
  }

  parts.handwheel=fly;
  parts.handwheelMount=flyMount;
  parts.needle=needle;
  parts.presser=presser;
  parts.feed=feed;
  parts.hook=hook;
  parts.bobbinCase=bobbinCase;
  parts.bobbin=bobbin;
  parts.fabric=fabric;
  parts.takeup=takeup;
  parts.covers=covers;
  parts.mechanism=mechanism;
  parts.threads=threads;

  // Cover fading must never change the shared steel/brass of the mechanism.
  covers.traverse(o=>{if(o.isMesh)o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();});
  update({
    phase:0,eyeY:1.65,tipY:1.49,
    hookAngle:4*Math.PI*(0-.58),
    takeupY:2.8,feedZ:0,feedY:.995,
    loop:0,carry:0,recover:0,
    length:2.5,travel:0,stitches:[],cutaway:0
  });

  return {
    group,
    eye:[5,3.7,7],
    parts,
    anchors,
    update
  };
}
