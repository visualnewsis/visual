(() => {
  const figure = document.querySelector('.tongi');
  const canvas = figure.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const art = new Image();
  const pose = { card:0, finger:1, down:2, wrist:3, front:4, left:5, visor:6, offer:7, smileBody:8, smileHead:9 };
  const durations = { fingers:3.1, tilt:3.4, glance:3.0, goggles:3.8, yoyo:4.8 };
  const toggle = figure.querySelector('.tongi-toggle');
  const toggleIcon = toggle.querySelector('span');
  let paused = false;
  let gesture = 'fingers', duration = durations.fingers, pause = .7;
  let remaining = Object.keys(durations).filter(name => name !== gesture);
  let elapsed = 0, previous = null, lastDraw = -Infinity, animation, visible = false;

  function draw(part) {
    ctx.drawImage(art, part%5*size, Math.floor(part/5)*size, size,size, 0,0,size,size);
  }
  function turn(part, x, y, angle) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.translate(-x,-y);
    draw(part);
    ctx.restore();
  }
  function point(angle = 0) {
    draw(pose.card);
    turn(pose.finger,183,111,angle);
  }
  function playYoyo(p) {
    if (p < .14 || p > .92) { point(); return; }
    // Look down before releasing the toy, pause after catching it, then look up.
    const travel = Math.min(1,Math.max(0,(p-.25)/.54));
    const angle = -.09*Math.sin(4*Math.PI*travel);
    draw(pose.down);
    turn(pose.wrist,178,143,angle);
    if (p < .21 || p > .85) return;
    const drop = Math.sin(2*Math.PI*travel)**2;
    const swing = drop*Math.sin(4*Math.PI*travel);
    const x = 178 + 27*Math.cos(angle)-18*Math.sin(angle);
    const y = 143 + 27*Math.sin(angle)+18*Math.cos(angle);
    const toyX = x + 4 + 12*swing, toyY = y + 8 + 45*drop;
    ctx.save();
    ctx.globalAlpha = Math.min(1,(p-.21)/.04,(.85-p)/.06);
    ctx.strokeStyle = '#d3e9df'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(toyX,toyY); ctx.stroke();
    ctx.translate(toyX,toyY); ctx.rotate(-.18+.35*swing);
    ctx.fillStyle = '#08756e'; ctx.beginPath(); ctx.ellipse(3,1,13,11,0,0,2*Math.PI); ctx.fill();
    ctx.fillStyle = '#62dfc7'; ctx.strokeStyle = '#254d50'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0,0,11,0,2*Math.PI); ctx.fill(); ctx.stroke();
    ctx.rotate(travel*8*Math.PI); ctx.fillStyle = '#eaffd9';
    ctx.beginPath(); ctx.arc(4,0,2.5,0,2*Math.PI); ctx.fill(); ctx.restore();
  }
  function render() {
    ctx.clearRect(0,0,size,size);
    if (figure.dataset.pose === 'present') { draw(pose.offer); return; }
    if (reduced.matches) { point(); return; }
    const p = Math.min(1, elapsed/duration);
    const envelope = Math.sin(Math.PI*p)**2;
    switch (gesture) {
      case 'fingers':
        point(-.13*envelope*(.65+.35*Math.cos(5*Math.PI*p)));
        break;
      case 'tilt':
        if (p < .2 || p > .86) { point(); break; }
        draw(pose.smileBody);
        turn(pose.smileHead,115,115,-.05*Math.sin(Math.PI*(p-.2)/.66)**2);
        break;
      case 'glance':
        if (p < .22 || p > .82) point();
        else if (p < .29 || p > .75) draw(pose.front);
        else draw(pose.left);
        break;
      case 'goggles':
        if (p < .12 || p > .9) point();
        else if (p < .25 || p > .77) draw(pose.offer);
        else draw(pose.visor);
        break;
      case 'yoyo':
        playYoyo(p);
        break;
    }
  }
  function next() {
    if (!remaining.length) remaining = Object.keys(durations);
    const quiet = name => name === 'fingers' || name === 'tilt';
    let choices = remaining.filter(name => name !== gesture);
    if (!quiet(gesture) && choices.some(quiet)) choices = choices.filter(quiet);
    gesture = choices[Math.floor(Math.random()*choices.length)];
    remaining.splice(remaining.indexOf(gesture),1);
    elapsed = 0;
    duration = durations[gesture]+Math.random()*.7;
    pause = .55+Math.random()*.85;
  }
  function tick(now) {
    if (previous !== null) elapsed += (now-previous)/1000;
    previous = now;
    if (elapsed >= duration+pause) next();
    if (now-lastDraw >= 1000/25) { render(); lastDraw = now; }
    animation = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(animation);
    previous = null;
    if (!canvas.classList.contains('ready')) return;
    const presenting = figure.dataset.pose === 'present';
    toggle.hidden = reduced.matches || presenting;
    render();
    if (visible && !document.hidden && !paused && !reduced.matches && !presenting) {
      animation = requestAnimationFrame(tick);
    }
  }
  toggle.addEventListener('click', () => {
    paused = !paused;
    const label = paused ? '통이 움직임 다시 재생' : '통이 움직임 멈추기';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    toggleIcon.textContent = paused ? '▶' : 'Ⅱ';
    sync();
  });
  document.querySelector('.cm-random').addEventListener('click', () => {
    figure.dataset.pose = 'present';
    sync();
  });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(figure);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  art.onload = () => { canvas.classList.add('ready'); sync(); };
  art.src = new URL('tongi-cels.webp', document.currentScript.src).href;
})();
