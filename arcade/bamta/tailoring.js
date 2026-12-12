import * as T from './vendor/three.module.min.js';

export function tailoredLimb(root, joint, rings, material, side) {
  const upper=new T.Bone(),lower=new T.Bone();
  lower.position.y=-joint;upper.add(lower);root.add(upper);
  const vertices=[],indices=[],skinIndices=[],weights=[],n=24;
  for(const [row,[down,rx,rz,offset=0,crease=0]] of rings.entries()){
    const w=T.MathUtils.smoothstep(down,joint-.075,joint+.075);
    for(let i=0;i<n;i++){
      const a=i/n*Math.PI*2,fold=1+crease*Math.cos(a*3+row*.42)+.018*Math.cos(a*5);
      vertices.push(side*rx*Math.sin(a)*fold,-down,offset+rz*Math.cos(a)*fold);
      skinIndices.push(0,1,0,0);weights.push(1-w,w,0,0);
      if(row){const a0=(row-1)*n+i,b0=(row-1)*n+(i+1)%n;
        if(side===1)indices.push(a0,a0+n,b0,b0,a0+n,b0+n);
        else indices.push(a0,b0,a0+n,b0,b0+n,a0+n);}
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndices,4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  g.setIndex(indices);g.computeVertexNormals();
  const mesh=new T.SkinnedMesh(g,material);mesh.castShadow=true;mesh.receiveShadow=true;
  mesh.frustumCulled=false;root.add(mesh);
  mesh.bind(new T.Skeleton([upper,lower],[new T.Matrix4(),new T.Matrix4().makeTranslation(0,joint,0)]),new T.Matrix4());
  return lower;
}
