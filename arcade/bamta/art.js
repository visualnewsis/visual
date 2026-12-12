import * as T from './vendor/three.module.min.js';

export const art={};
const sources={leaves:'foliage.webp',materials:'materials.webp',screen:'newsroom-screen.webp',evening:'evening-photo.webp',city:'chungmuro-dusk.webp'};

// Load and share a small set of generated textures instead of duplicating large assets.
export async function prepareArt(){
  const loader=new T.TextureLoader();let complete=0;
  const markLoaded=()=>{
    const button=document.querySelector('#start');complete++;
    if(button)button.textContent=`시각 자산 불러오는 중 · ${complete}/${Object.keys(sources).length}`;
  };
  await Promise.all(Object.entries(sources).map(async([name,file])=>{
    let texture;
    try {
      texture=await loader.loadAsync(new URL(`./assets/art-v2/${file}`,import.meta.url).href);
    } catch(error) {
      if(name==='evening'){markLoaded();return;}
      throw error;
    }
    texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
    art[name]=texture;markLoaded();
  }));
  // The atlas is sampled into four independent, repeatable albedo surfaces.
  for(const [i,name]of ['stone','steel','wood','plastic'].entries()){
    const image=art.materials.image,w=image.width/2,h=image.height/2;
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
    canvas.getContext('2d').drawImage(image,(i%2)*w,Math.floor(i/2)*h,w,h,0,0,512,512);
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=4;
    art[name]=texture;
  }
  // A photo desk and a copy desk share two cached screen textures.
  const screens=[art.screen];
  for(const mode of ['photo','copy']){
    const canvas=document.createElement('canvas');canvas.width=800;canvas.height=450;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=mode==='photo'?'#1e292e':'#e3ded0';ctx.fillRect(0,0,800,450);
    ctx.fillStyle='#334942';ctx.fillRect(0,0,800,46);
    ctx.fillStyle='#e2e9de';ctx.font='bold 23px sans-serif';
    ctx.fillText(mode==='photo'?'사진부  /  셀렉트':'편집국  /  저녁 교정지',24,31);
    if(mode==='photo'){
      ctx.drawImage((art.evening ?? art.screen).image,42,65,520,347);
      ctx.fillStyle='#b4c7bd';ctx.font='18px monospace';ctx.fillText('19:48   /   SEOUL',589,103);
      for(let i=0;i<6;i++){ctx.fillStyle=i===2?'#e0b984':'#587068';ctx.fillRect(590,137+30*i,140-i*9,5);}
    }else{
      ctx.fillStyle='#344137';ctx.font='bold 38px serif';ctx.fillText('도시의 저녁',58,112);
      ctx.fillRect(58,131,678,2);
      for(let col=0;col<3;col++)for(let row=0;row<14;row++){
        ctx.fillStyle=row%5===0?'#68756e':'#a0a69a';ctx.fillRect(58+col*229,157+row*17,188-(row%4)*8,4);
      }
      ctx.strokeStyle='#a45040';ctx.lineWidth=3;ctx.strokeRect(282,210,177,22);
    }
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
    screens.push(texture);
  }
  art.screens=screens;
  art.leafTextures=[];
  for(let i=0;i<4;i++){
    const source=art.leaves.image,w=source.width/2,h=source.height/2,canvas=document.createElement('canvas');canvas.width=384;canvas.height=384;
    canvas.getContext('2d').drawImage(source,(i%2)*w,Math.floor(i/2)*h,w,h,0,0,384,384);
    const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;art.leafTextures.push(texture);
  }
  return art;
}
