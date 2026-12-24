(() => {
  "use strict";
  const feature = document.querySelector(".world");
  const pin = feature.querySelector(".world-pin");
  const view = feature.querySelector(".zoom-view");
  const canvas = view.querySelector("canvas");
  const ctx = canvas.getContext("2d", {alpha:false});
  if (!ctx) return;
  const guide = feature.querySelector(".zoom-guide");
  const message = guide.querySelector(".zoom-message");
  const steps = [...guide.querySelectorAll("button")];
  const compact = matchMedia("(max-width:700px)");
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  const clamp = value => Math.min(1, Math.max(0, value));
  let width, height, dpr, span, origin, frame, position = -1;
  let lastPaint;

  function load(name, feather) {
    return new Promise((resolve,reject) => {
      const img = new Image();
      img.onload = () => {
        const tile = document.createElement("canvas");
        const size = tile.width = tile.height = img.naturalWidth;
        const layer = tile.getContext("2d");
        if (!layer) { reject(); return; }
        layer.drawImage(img,0,0,size,size);
        if (feather) {
          const shade = layer.createRadialGradient(size/2,size/2,size*.32,size/2,size/2,size*.50);
          for (let i=0;i<=10;i++) {
            const p = i/10;
            shade.addColorStop(p,"rgba(0,0,0," + (1-p*p*(3-2*p)) + ")");
          }
          layer.globalCompositeOperation = "destination-in";
          layer.fillStyle = shade;
          layer.fillRect(0,0,size,size);
        }
        resolve(tile);
      };
      img.onerror = reject;
      img.src = name === "house" ? "assets/universe-house.webp" : "my-universe/assets/" + name + ".webp";
    });
  }

  Promise.all([load("city",false),load("lane",true),load("house",true)]).then(([city,lane,house]) => {
    function paint(progress) {
      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.fillStyle="#0a1323";
      ctx.fillRect(0,0,width,height);
      const x = width * (compact.matches ? .5 : .58);
      const y = height * .49;
      const source = Math.max(height*(compact.matches?1.15:1.44),width*(compact.matches?1.1:.84));
      // Keep the lit house legible even when the hero is unusually wide or short.
      const alleySize = Math.max(source * Math.sqrt(.038), width * .25);
      const size = source * Math.pow(alleySize / source, progress);
      function stamp(tile,scale,alpha=1) {
        if (alpha<=0) return;
        ctx.globalAlpha=alpha;
        ctx.drawImage(tile,x-scale/2,y-scale/2,scale,scale);
      }
      stamp(city,size*11.05,clamp((progress-.12)*1.55));
      stamp(lane,size*3.32);
      stamp(house,size,1);
      ctx.globalAlpha=1;
    }
    function update() {
      frame=0;
      if (!span) return;
      const distance=window.scrollY-origin;
      const next=Number(distance>=span-1);
      const progress=next ? 1 : clamp(distance/span);
      if (next!==position) {
        position=next;
        message.textContent=next ? "계속 내리면 편집자 주" : "스크롤해서 골목까지";
        steps.forEach((b,i) => {
          if (i===next) b.setAttribute("aria-current","step");
          else b.removeAttribute("aria-current");
        });
      }
      const zoom=reduced.matches ? next : progress;
      if (zoom!==lastPaint) {
        paint(zoom);
        lastPaint=zoom;
      }
    }
    function schedule() { if (!frame) frame=requestAnimationFrame(update); }
    function measure() {
      width=view.clientWidth; height=view.clientHeight;
      if (!width || !height) return;
      dpr=Math.min(devicePixelRatio||1,2,2100/Math.max(width,height));
      canvas.width=Math.round(width*dpr); canvas.height=Math.round(height*dpr);
      lastPaint=undefined;
      span=Math.max(1,feature.offsetHeight-pin.offsetHeight);
      const inset=parseFloat(getComputedStyle(pin).top)||0;
      origin=Math.max(0,feature.getBoundingClientRect().top+window.scrollY-inset);
      if (frame) cancelAnimationFrame(frame);
      update();
    }
    feature.classList.add("is-ready");
    guide.hidden=false;
    steps.forEach((b,i)=>b.addEventListener("click",() => {
      window.scrollTo({top:Math.ceil(origin+span*i),behavior:"instant"});
      if (frame) cancelAnimationFrame(frame);
      update();
    }));
    new ResizeObserver(measure).observe(view);
    window.addEventListener("scroll",schedule,{passive:true});
    reduced.addEventListener("change",schedule);
    measure();
  }).catch(() => {
    feature.classList.remove("is-ready");
    guide.hidden=true;
  });
})();
