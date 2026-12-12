// 식생: 절차적 수목 모델(여러 수종·형태 변형) + 관목. 모두 인스턴싱.
// 공 하나짜리 나무 대신, 불규칙한 수관 덩어리·줄기·높이별 음영(가짜 AO)으로 저고도에서도 자연스럽게 보이게 한다.
import * as THREE from './three.js?v=20261001-12';
import { W, forestMask, riverZ, roadX, wallZ, rng, smooth, noise } from './terrain.js?v=20261027-forest3';
import { createTreeDetail } from './tree-detail.js?v=20261212-understory';

const V = new THREE.Vector3();

// 비색인(non-indexed) 지오메트리를 하나로 합친다 (position·normal·color)
function merge(list) {
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), U = new Float32Array(n * 2), K = new Float32Array(n * 2);
  let o = 0;
  for (const g of list) {
    P.set(g.attributes.position.array, o * 3);
    N.set(g.attributes.normal.array, o * 3);
    C.set(g.attributes.color.array, o * 3);
    if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2);
    if (g.attributes.corner) K.set(g.attributes.corner.array, o * 2);
    o += g.attributes.position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  g.setAttribute('corner', new THREE.BufferAttribute(K, 2));
  g.computeBoundingSphere();
  return g;
}
const flat = g => (g.index ? g.toNonIndexed() : g);

// 칠하기: 높이에 따라 아래는 어둡게(수관 속 그늘), 위는 밝게
function paint(g, base, y0, y1, lo = 0.5, hi = 1.06) {
  const p = g.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color(base);
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0)));
    const k = lo + (hi - lo) * t * t * (3 - 2 * t);
    c[i * 3] = col.r * k; c[i * 3 + 1] = col.g * k; c[i * 3 + 2] = col.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

// 울퉁불퉁한 수관 덩어리. 같은 위치의 정점은 같은 변위를 받아 틈이 생기지 않는다.
function blob(detail, seed, amp = 0.2) {
  const g = flat(new THREE.IcosahedronGeometry(1, detail));
  const p = g.attributes.position, nrm = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    V.fromBufferAttribute(p, i).normalize();
    const d = noise(V.x * 2.1 + seed, V.y * 2.1 - seed) * 0.6 + noise(V.z * 2.7 - seed * 2, V.x * 2.7 + V.y) * 0.4;
    const r = 1 + amp * d;
    p.setXYZ(i, V.x * r, V.y * r, V.z * r);
    nrm[i * 3] = V.x; nrm[i * 3 + 1] = V.y; nrm[i * 3 + 2] = V.z;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  return g;
}
function place(g, x, y, z, sx, sy, sz, ry = 0) {
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz)));
  return g;
}
const trunk = (h, r, segs) => paint(place(flat(new THREE.CylinderGeometry(r * 0.7, r, h, segs, 1, true)), 0, h / 2, 0, 1, 1, 1), '#6b5a46', 0, h, 0.55, 0.8);

// 활엽수: 줄기 + 3~5개의 수관 덩어리
function broadleaf(seed, low, fine = false) {
  const R = rng(seed), parts = [trunk(1.1, 0.11, low ? 4 : 5)];
  const n = 3 + Math.floor(R() * (fine ? 4 : 2));
  parts.push(place(blob(low && !fine ? 0 : 1, seed, 0.27), 0, 1.55, 0, 1.0, 0.82, 1.0, R() * 6));
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + R(), d = 0.42 + R() * 0.25, s = 0.5 + R() * 0.25;
    parts.push(place(blob(fine && !low ? 1 : 0, seed + i * 7, 0.18), Math.cos(a) * d, 1.15 + R() * 0.75, Math.sin(a) * d, s, s * 0.85, s, R() * 6));
  }
  // 근경 수관 가장자리의 작은 가지 덩어리: 둥근 덩어리의 매끈한 외곽을 끊는다.
  if (fine) for (let i = 0; i < (low ? 4 : 7); i++) {
    const a = R() * Math.PI * 2, s = 0.16 + R() * 0.16;
    parts.push(place(blob(0, seed + 71 + i, 0.32), Math.cos(a) * 0.93, 1.25 + R() * 0.7, Math.sin(a) * 0.93, s, s * 0.75, s * 1.3, a));
  }
  parts.slice(1).forEach(g => paint(g, '#ffffff', 0.7, 2.35, 0.52, 1.08));
  return merge(parts);
}
// 침엽수: 줄기 + 층층이 쌓인 원뿔
function conifer(seed, low) {
  const R = rng(seed), segs = low ? 6 : 8, parts = [trunk(0.9, 0.08, 4)];
  const tiers = [[0.78, 1.35, 0.35], [0.6, 1.15, 1.0], [0.42, 1.0, 1.6], [0.24, 0.8, 2.1]];
  tiers.forEach(([r, h, y], i) => {
    const g = flat(new THREE.ConeGeometry(r * (0.92 + R() * 0.16), h, segs, 1, true));
    place(g, (R() - 0.5) * 0.16, y + h / 2, (R() - 0.5) * 0.16, 0.85 + R() * 0.3, 1, 0.85 + R() * 0.3, R() * 6);
    parts.push(paint(g, '#ffffff', 0.3, 2.9, 0.48, 1.04));
  });
  return merge(parts);
}
function shrub(seed) {
  return merge([paint(place(blob(1, seed, 0.24), 0, 0.36, 0, 1, 0.8, 1), '#ffffff', 0, 0.8, 0.55, 0.95)]);
}

// 근경: 잎 사이 빈 공간이 있는 교차 카드. 구형 수관·원뿔 윤곽을 대체한다.
function foliageTexture() {
  const c = document.createElement('canvas');c.width=c.height=256;
  const g=c.getContext('2d'),R=rng(831);
  // 가는 가지를 먼저 그린 뒤 작은 잎 묶음이 겹쳐지게 한다.
  g.strokeStyle='rgba(94,91,77,.7)';g.lineWidth=1.3;
  for(let k=0;k<12;k++){const a=k*2.4,d=48+R()*45;g.beginPath();g.moveTo(128,142);g.quadraticCurveTo(128+Math.cos(a)*d*0.4,120+Math.sin(a)*d*0.3,128+Math.cos(a)*d,128+Math.sin(a)*d);g.stroke();}
  for(let i=0;i<1400;i++){
    const a=R()*Math.PI*2,r=Math.sqrt(R())*(66+16*Math.sin(a*5+0.7)+8*Math.sin(a*9));
    const x=128+Math.cos(a)*r,y=128+Math.sin(a)*r*0.88;
    const shade=Math.floor(205+R()*45-(y-80)*0.07);
    g.fillStyle=`rgba(${shade},${shade},${Math.max(80,shade-12)},${0.65+R()*0.35})`;
    g.beginPath();g.ellipse(x,y,2+R()*3.8,1.2+R()*2.2,R()*6,0,Math.PI*2);g.fill();
  }
  g.fillStyle='#ffffff';g.fillRect(0,0,16,16); // 내부 수관용 불투명 UV 영역
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=2;return t;
}
// 잎 카드 = 카메라를 정면으로 바라보는 빌보드. 정점은 카드 중심에 두고 corner(화면 평면 오프셋)만 다르게 준다.
// 고정 평면 카드는 비스듬히·옆에서 보면 칼날·줄무늬·판으로 드러난다. 빌보드는 어느 시점에서도 잎 묶음 정면만 보인다.
function card(cx, cy, cz, w, h, rot) {
  const P=[],K=[],U=[],N=[],c=Math.cos(rot),s=Math.sin(rot);
  for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
    const ax=x*w/2,ay=y*h/2;P.push(cx,cy,cz);K.push(ax*c-ay*s,ax*s+ay*c);U.push(.04+(x+1)/2*.92,.04+(y+1)/2*.92);N.push(0,1,0);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('corner',new THREE.Float32BufferAttribute(K,2));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));
  return g;
}
function foliageCards(seed, low, con, solid, sparse = false) {
  const R=rng(seed),parts=[],count=low?9:14;
  const baseCards=new Set([0,Math.floor((count-1)*.25),Math.floor((count-1)*.5),Math.floor((count-1)*.75),count-1]);
  for(let i=0;i<count;i++){
    // 수관 부피 안에 중심을 흩고, 침엽수는 위로 갈수록 작게 해 원뿔 실루엣을 유지한다.
    const a=i*2.4+R()*0.4,level=(i+R())/count;
    const y=con?.68+level*1.90:.95+level*.98;
    const radius=con?.34*(1-level*.74)*Math.sqrt(R()):.69*Math.sqrt(R())*(1-Math.abs(level-.45)*.56);
    const size=con?1.22*(1-level*.66):.88+R()*.51;
    const rotation=R()*6.283;
    // 원경도 동일 나무의 하·중·상부 카드를 그대로 쓴다. 별도 군집으로 교체하지 않는다.
    if(!sparse||baseCards.has(i))parts.push(paint(card(Math.cos(a)*radius,y,Math.sin(a)*radius,size,size*(con?1.05:0.92),rotation),'#ffffff',0.4,2.7,0.78+level*0.06,1.08));
  }
  // 잎 카드만 남으면 위에서 나뭇가지처럼 보인다. 내부는 작은 불규칙 수관으로 채운다.
  for(let i=0;solid && i<(low?3:4);i++){
    const a=i*2.4,level=i/(low?3:4);
    const core=blob(low?0:1,seed+i*11,0.3);
    if(con) place(core,Math.cos(a)*0.08,0.95+level*1.35,Math.sin(a)*0.08,0.48*(1-level*0.55),0.48,0.48*(1-level*0.55));
    else place(core,Math.cos(a)*0.35,1.4+R()*0.32,Math.sin(a)*0.35,0.62,0.48+R()*0.12,0.62);
    core.setAttribute('uv',new THREE.Float32BufferAttribute(Array.from({length:core.attributes.position.count*2},(_,j)=>j%2?0.97:0.03),2));
    parts.push(paint(core,'#ffffff',0.4,2.7,0.58,1.03));
  }
  return merge(parts);
}

// 원경도 잎으로 읽히되, 수관당 네 장만 사용해 전체 숲의 삼각형 수를 줄인다.
function distantCrown(seed, con) {
  const R=rng(seed),stem=trunk(1.1,.055,3);
  stem.setAttribute('uv',new THREE.Float32BufferAttribute(Array.from({length:stem.attributes.position.count*2},()=>.5),2));
  const parts=[stem];
  // 원경도 빌보드 3장. 고정 판(수직 3 + 수평 1)은 저고도에서 판처럼 드러난다.
  const spec=con?[[0,1.25,0,1.35],[0,1.85,0,1.0],[0,2.35,0,0.62]]:[[0,1.75,0,1.75],[0.32,1.45,0.18,1.15],[-0.3,1.5,-0.2,1.1]];
  spec.forEach(([x,y,z,w],i)=>parts.push(paint(card(x+(R()-.5)*.1,y,z+(R()-.5)*.1,w,w*(con?1.1:0.9),R()*6.283),'#ffffff',.5,2.7,.62+i*.08,1.02)));
  return merge(parts);
}

// Narrow, tapered blades follow an outward arc from a shared base.
export function grassTuft(bladeCount) {
  const positions=[], colors=[], indices=[];
  const base=new THREE.Color('#646b36'), tip=new THREE.Color('#8f925e');
  const color=new THREE.Color();
  for(let blade=0;blade<bladeCount;blade++){
    const angle=blade*2.39996, spread=.27+(blade%4)*.09;
    const height=.36+(blade%5)*.075, width=.021+(blade%3)*.009;
    const dx=Math.cos(angle), dz=Math.sin(angle), first=positions.length/3;
    for(let segment=0;segment<=3;segment++){
      const t=segment/3, bend=.025+spread*t*t, y=height*(t-.26*t*t);
      const half=width*(1-.985*t);
      color.copy(base).lerp(tip,t*.75+(blade%4)*.07);
      positions.push(dx*bend-dz*half,y,dz*bend+dx*half,dx*bend+dz*half,y,dz*bend-dx*half);
      colors.push(color.r,color.g,color.b,color.r,color.g,color.b);
      if(segment>0){
        const i=first+segment*2;
        indices.push(i-2,i-1,i,i-1,i+1,i);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Each leaf has a curved midrib and two folded sides, rooted at ground level.
function leafyClump(seed, leafCount) {
  const random=rng(seed), positions=[], colors=[], indices=[];
  const stem=new THREE.Color('#404d30'), leaf=new THREE.Color('#737b4f');
  const tint=new THREE.Color();
  for(let i=0;i<leafCount;i++){
    const angle=i*2.4+random()*.7, dx=Math.cos(angle), dz=Math.sin(angle);
    const length=.23+random()*.39, height=.23+random()*.24, width=.023+random()*.032;
    const first=positions.length/3, rootX=(random()-.5)*.16, rootZ=(random()-.5)*.16;
    for(let j=0;j<=10;j++){
      const t=j/10, spread=length*t**1.35, half=width*Math.sin(t*Math.PI)**.82;
      const y=height*(Math.sin(t*Math.PI*.81)+.12*t);
      for(const side of [-1,0,1]){
        positions.push(rootX+dx*spread-dz*side*half,y-Math.abs(side)*half*.35,rootZ+dz*spread+dx*side*half);
        tint.copy(stem).lerp(leaf,t*.80).multiplyScalar(side===1?.86:1);
        colors.push(tint.r,tint.g,tint.b);
      }
      if(j>0){
        const k=first+j*3;
        indices.push(k-3,k,k-2,k-2,k,k+1,k-2,k+1,k-1,k-1,k+1,k+2);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  return geo;
}

function fernPatch(seed) {
  const random=rng(seed), positions=[], colors=[], indices=[];
  const dark=new THREE.Color('#526139'), light=new THREE.Color('#838b56'), tint=new THREE.Color();
  function vertex(x,y,z,brightness){
    positions.push(x,y,z);tint.copy(dark).lerp(light,brightness);
    colors.push(tint.r,tint.g,tint.b);
    return positions.length/3-1;
  }
  for(let frond=0;frond<8;frond++){
    const angle=frond*2.4+random()*.45, dx=Math.cos(angle), dz=Math.sin(angle);
    const length=.30+random()*.36, height=.28+random()*.22;
    let previous;
    for(let j=0;j<=10;j++){
      const t=j/10, x=dx*length*t, z=dz*length*t, y=height*Math.sin(t*2.25);
      const edge=.008*(1-.9*t),left=vertex(x-dz*edge,y,z+dx*edge,.25+t*.4);
      const right=vertex(x+dz*edge,y,z-dx*edge,.25+t*.4);
      if(j)indices.push(previous,left,previous+1,previous+1,left,right);
      previous=left;
      if(j<2||j===10)continue;
      const span=.12*Math.sin(Math.PI*t)**.75*(.9+random()*.2);
      for(const side of [-1,1]){
        const tipX=x+dx*.074-dz*side*span, tipZ=z+dz*.074+dx*side*span;
        const midX=(x+tipX)*.5,midZ=(z+tipZ)*.5;
        const base=side>0?left:right;
        const a=vertex(midX-dx*.017,y+.024,midZ-dz*.017,.30+t*.32);
        const crest=vertex(midX,y+.034,midZ,.44+t*.35);
        const b=vertex(midX+dx*.017,y+.020,midZ+dz*.017,.26+t*.31);
        const tip=vertex(tipX,y+.016+.024*t,tipZ,.40+t*.31);
        indices.push(base,a,crest,a,tip,crest,base,crest,b,crest,tip,b);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return geometry;
}

export function buildVegetation(terrain, { low, cutPlanes, foliageImage }) {
  const R = rng(27);
  const target = low ? 11000 : 22000;
  const items = [];
  let tries = 0;
  while (items.length < target && tries < target * 30) {
    tries++;
    const x = W.xMin + 4 + R() * (W.xMax - W.xMin - 8);
    const z = W.zMin + 4 + R() * (W.zMax - W.zMin - 8);
    const m = forestMask(x, z);
    if (m < 0.04) continue;
    const center = Math.exp(-(x * x) / (2 * 180 * 180));
    if (R() > m * (0.3 + 0.7 * center) * (0.35 + 0.65 * smooth(-0.5, 0.6, noise(x * 0.028, z * 0.028)))) continue;
    const y = terrain.heightAt(x, z);
    // 비탈에서 줄기 아래쪽이 뜨지 않도록 주변 최저 지표 차이만큼 내린다.
    const sink = Math.max(0, y - Math.min(terrain.heightAt(x + 0.45, z), terrain.heightAt(x - 0.45, z), terrain.heightAt(x, z + 0.45), terrain.heightAt(x, z - 0.45)));
    const isCon = R() < 0.2 + smooth(14, 32, y) * 0.5;
    items.push({ x, y, z, sink, con: isCon, a: R(), b: R(), c: R() });
  }
  // 관목: 숲 가장자리·초지에 낮게
  const shrubs = [];
  const sTarget = low ? 70 : 220;
  tries = 0;
  while (shrubs.length < sTarget && tries < sTarget * 20) {
    tries++;
    const x = -50 + R() * 100;
    const z = -210 + R() * 430;
    const m = forestMask(x, z);
    const edge = 1 - Math.abs(m - 0.35) * 2.2;
    if (Math.abs(z - riverZ(x)) < 8 || Math.abs(x - roadX(z)) < 4 || Math.abs(z - wallZ(x)) < 5) continue;
    const center = Math.exp(-(x * x) / (2 * 150 * 150));
    if (m < 0.12 || m > 0.75 || R() > edge * (0.25 + 0.75 * center)) continue;   // 숲 가장자리에만
    shrubs.push({ x, y: terrain.heightAt(x, z), z, a: R(), b: R(), c: R() });
  }

  const nB = low ? 2 : 3, nC = 2;
  const geoB = Array.from({ length: nB }, (_, i) => broadleaf(101 + i * 31, low));
  // 카메라 경로 주변만 잎 카드로 바꾸고 원거리 모델은 유지한다.
  // 상세 수목도 고정 배치한다. 경로 가장자리는 개체별로 섞어 직선 밀도 경계를 없앤다.
  const near = t => {
    const dx=Math.max(0,Math.abs(t.x)-(low?70:115)),dz=Math.max(0,-230-t.z,t.z-245);
    const coverage=1-smooth(0,60,Math.hypot(dx,dz));
    return (t.a*691)%1<coverage;
  };
  // 가지가 읽히는 이동로 주변에만 상세 줄기를 둔다. 수관은 전 거리에서 고정된다.
  const stemNear = t => Math.abs(t.x)<(low?50:80)&&t.z>-230&&t.z<245;
  const geoC = Array.from({ length: nC }, (_, i) => conifer(203 + i * 17, low));
  const broadCols = ['#5a7741', '#64793f', '#4f6b3c', '#6f7f46', '#58723f', '#617448', '#7c8247', '#4c6639'].map(h => new THREE.Color(h));
  const conCols = ['#3c5739', '#43603d', '#375036', '#4a5f3f'].map(h => new THREE.Color(h));

  const meshes = [];
  const treeDetail=createTreeDetail({low,cutPlanes});
  const white=[new THREE.Color('#ffffff')];
  const leafMap = foliageImage ? new THREE.Texture(foliageImage) : foliageTexture();
  leafMap.colorSpace=THREE.SRGBColorSpace;leafMap.anisotropy=2;leafMap.needsUpdate=true;
  const leafMat = new THREE.MeshPhongMaterial({map:leafMap,vertexColors:true,side:THREE.DoubleSide,alphaTest:0.35,shininess:5,specular:'#35442d',emissive:'#ffffff',emissiveMap:leafMap,emissiveIntensity:.18,clippingPlanes:cutPlanes,clipIntersection:true});
  // corner가 0이 아닌 정점은 카메라 평면으로 펼친다(인스턴스 배율 반영). 줄기(corner 0)는 그대로.
  leafMat.onBeforeCompile=sh=>{
    // 사진 잎의 깊은 음영을 약하게 들어 올려 수종별 색 차이가 그늘에도 남게 한다.
    sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb += .32 * diffuseColor.rgb * (vec3(1.0) - diffuseColor.rgb);');
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 corner;')
      .replace('#include <project_vertex>',['vec4 mvPosition = vec4( transformed, 1.0 );','float bbScale = 1.0;',
        '#ifdef USE_INSTANCING','mvPosition = instanceMatrix * mvPosition;','bbScale = length( instanceMatrix[0].xyz );','#endif',
        'mvPosition = modelViewMatrix * mvPosition;','mvPosition.xy += corner * bbScale;','gl_Position = projectionMatrix * mvPosition;'].join('\n'));
  };
  leafMat.customProgramCacheKey=()=>'leaf-billboard';
  const leafColors=['#d6e4d6','#b2cabd','#f4e7b9','#cbdcb0','#dbcf9b','#b9d4bd','#d4e0bd','#eeebcb'].map(c=>new THREE.Color(c));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), col = new THREE.Color();
  const make = (geo, list, colors, scaleFn, material) => {
    if (!list.length) return;
    const mat = material || new THREE.MeshLambertMaterial({ vertexColors: true, clippingPlanes: cutPlanes, clipIntersection: true });
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((t, i) => {
      scaleFn(t, scl);
      e.set((t.b - 0.5) * 0.1, t.a * 6.283, (t.c - 0.5) * 0.1);
      q.setFromEuler(e);
      pos.set(t.x, t.y - 0.12 - (t.sink || 0), t.z);
      mesh.setMatrixAt(i, m4.compose(pos, q, scl));
      const patch=.5+.5*noise(t.x*.025+11,t.z*.025-7);
      const palette=Math.min(colors.length-1,Math.floor((.65*patch+.35*t.c)*colors.length));
      mesh.setColorAt(i, col.copy(colors[palette]).multiplyScalar(0.96 + t.b * 0.14));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    meshes.push(mesh);
    return mesh;
  };
  for (let v = 0; v < nB; v++) {
    const bs = (t, s) => { const growth=1+.9*smooth(20,100,Math.abs(t.x));const k = growth * (0.9 + t.b * 1.25) * (1.25 + 0.35 * noise(t.x*.021,t.z*.021)); s.set(k * (0.78 + t.c * 0.36), k * (0.8 + t.a * 0.55), k * (0.8 + t.a * 0.35)); };
    const mine = items.filter(t => !t.con && Math.floor(t.a * 997) % nB === v);
    make(foliageCards(401+v*19,low,false,!foliageImage,true), mine.filter(t => !near(t)), leafColors, bs, leafMat);
    make(foliageCards(401+v*19,low,false,!foliageImage),mine.filter(near),foliageImage?leafColors:broadCols,bs,leafMat);
    make(treeDetail.geometry,mine.filter(stemNear),white,bs,treeDetail.material);
  }
  for (let v = 0; v < nC; v++) {
    const mine=items.filter(t=>t.con&&Math.floor(t.a*991)%nC===v);
    const scale=(t,s)=>{const growth=1+.75*smooth(20,100,Math.abs(t.x));const k=growth*(1.0+t.b*0.9)*(1.1+0.25*noise(t.x*.021,t.z*.021));s.set(k,k*(1.0+t.c*0.6),k);};
    make(foliageCards(501+v*17,low,true,!foliageImage,true),mine.filter(t=>!near(t)),leafColors,scale,leafMat);
    make(foliageCards(501+v*17,low,true,!foliageImage),mine.filter(near),foliageImage?leafColors:conCols,scale,leafMat);
    make(treeDetail.geometry,mine.filter(stemNear),white,scale,treeDetail.material);
  }
  const lowGrowthPaint=new THREE.MeshLambertMaterial({
    vertexColors:true,side:THREE.DoubleSide,clippingPlanes:cutPlanes,clipIntersection:true,
  });
  const lowGrowthForms=[grassTuft(11),leafyClump(53,10),fernPatch(82)];
  lowGrowthForms.forEach((geometry,form)=>{
    const patch=shrubs.filter(t=>Math.floor(t.b*97)%lowGrowthForms.length===form);
    make(geometry,patch,white,(t,scale)=>{
      const width=.65+t.c*.7;
      scale.set(width,.86+t.a*.43,width*(.82+t.b*.32));
    },lowGrowthPaint);
  });
  // 수관 아래의 부드러운 접지 음영. 실시간 shadow map 없이 1개 draw call.
  const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d');
  const grad=ctx.createRadialGradient(32,32,3,32,32,30);grad.addColorStop(0,'rgba(64,74,53,.09)');grad.addColorStop(.5,'rgba(64,74,53,.035)');grad.addColorStop(1,'rgba(64,74,53,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
  // 항공 시점에서도 나무가 지형에 접지되도록 원경까지 같은 한 번의 인스턴스 draw call.
  const shadowMap=new THREE.CanvasTexture(c),treeShadows=items.filter((t,i)=>near(t)&&i%2===0);
  const shadowItems=treeShadows.concat(shrubs);
  // 평면 그림자가 굴곡진 지표를 관통하면 검은 삼각 조각이 생긴다. 각 꼭짓점을 지표에 붙인다.
  const shadowP=new Float32Array(shadowItems.length*27),shadowUV=new Float32Array(shadowItems.length*18),shadowI=new Uint32Array(shadowItems.length*24);
  shadowItems.forEach((t,i)=>{
    const r=i<treeShadows.length?2.1+t.b*1.6:1.1+t.b*.75;
    const cx=t.x+.18*r,cz=t.z-.22*r;
    for(let v=0;v<3;v++)for(let u=0;u<3;u++){
      const x=cx+(u-1)*r*.55,z=cz+(v-1)*r*.8,k=i*9+v*3+u;
      shadowP.set([x,terrain.heightAt(x,z)+.09,z],k*3);shadowUV.set([u/2,v/2],k*2);
    }
    for(let v=0;v<2;v++)for(let u=0;u<2;u++){
      const a=i*9+v*3+u,k=i*24+(v*2+u)*6;
      shadowI.set([a,a+3,a+1,a+1,a+3,a+4],k);
    }
  });
  const shadowGeo=new THREE.BufferGeometry();shadowGeo.setAttribute('position',new THREE.BufferAttribute(shadowP,3));shadowGeo.setAttribute('uv',new THREE.BufferAttribute(shadowUV,2));shadowGeo.setIndex(new THREE.BufferAttribute(shadowI,1));
  const contact=new THREE.Mesh(shadowGeo,new THREE.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,clippingPlanes:cutPlanes,clipIntersection:true}));
  contact.frustumCulled=false;meshes.push(contact);
  return meshes;
}
