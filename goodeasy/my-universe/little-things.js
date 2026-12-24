// A separate overlay follows the coordinates used by the scale renderer.
// Changing scenes cancels all callbacks belonging to the previous shot.
window.universeTales = function ({stage,reduced,last,korea,moonStop,earth,sun,refresh,returnHome,finishStory}) {
  const $=id=>document.getElementById(id)
  const root=document.createElement('div')
  root.id='tales'
  stage.querySelector('.shade').after(root)
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
  const ease=t=>t*t*(3-2*t)
  const html=(tag,attrs,body)=>'<'+tag+' '+attrs+'>'+body+'</'+tag+'>'
  const svg=(box,body,attr='')=>html('svg','viewBox="'+box+'" aria-hidden="true" '+attr,body)
  const actor=(id,body,label='')=>html(label?'button':'div','class="prop" id="'+id+'" '+(label?'aria-label="'+label+'" type="button"':'aria-hidden="true"'),body)
  function friend(pose){
    return '<i class="tiny-bot" style="background-position:'+((pose%5)*25)+'% '+(pose>=5?100:0)+'%"></i>'
  }
  const balloon=svg('0 0 48 118',`
    <defs><radialGradient id="redSilk" cx=".3" cy=".21" r=".88">
      <stop stop-color="#ffae91"/><stop offset=".32" stop-color="#ff4738"/><stop offset=".8" stop-color="#d71522"/><stop offset="1" stop-color="#861825"/>
    </radialGradient></defs>
    <path d="M24 53 C45 79 4 91 23 115" fill="none" stroke="#ffe4ba" stroke-width="1.6"/>
    <path d="M24 54C6 48 -4 24 6 10C16 -5 42 -1 46 19C49 32 38 50 24 54L29 59H19Z" fill="url(#redSilk)" stroke="#ff9677"/>
    <path d="M9 21Q10 13 17 10" fill="none" stroke="#fff9e8" stroke-width="3.6" stroke-linecap="round"/>`)
  const flower=svg('0 0 64 100',`<path d="M30 31Q39 71 16 96M33 73Q56 65 58 47Q37 50 33 73" stroke="#96bb83" stroke-width="4" fill="#86d099"/>
    <path d="M32 1L41 19L61 20L46 35L51 55L32 45L13 55L17 34L2 20L23 19Z" fill="#fff5bc" stroke="#fac967" stroke-width="3"/><circle cx="32" cy="29" r="7" fill="#f1a948"/>`)
  const telescope=svg('0 0 90 75',`
    <path d="M55 28L44 71M55 28L68 67" stroke="#baa383" stroke-width="3"/>
    <g transform="rotate(-28 50 25)"><path d="M24 21H77V30H24Z" fill="#ecbb70"/><path d="M48 19H79V32H48Z" fill="#a5b9c9"/><path d="M76 17V34" stroke="#ffdc8a" stroke-width="6"/></g>`)
  const plane=svg('0 0 90 60','<path d="M1 31L89 1L29 57L27 38Z" fill="#ffe6b4"/><path d="M89 1L26 39L29 57L47 38Z" fill="#aa8161"/><path d="M89 1L34 41L71 53Z" fill="#fffaf2"/>')
  const rod=svg('0 0 100 115','<path d="M37 37Q76 3 85 20" stroke="#ffce80" stroke-width="3" fill="none"/><path d="M85 20L82 100" stroke="#e7ebe6" stroke-width="1.4"/><ellipse cx="82" cy="100" rx="3" ry="5" fill="#ff8064"/>')
  // The bicycle stays in profile. Only the gaze, the face and the feelers turn.
  const wheel=x=>`<g transform="translate(${x} 135)">
    <circle r="30" fill="#172841" fill-opacity=".23" stroke="#142133" stroke-width="7"/>
    <circle r="31" fill="none" stroke="url(#alloy)" stroke-width="2.7"/>
    <circle r="27.5" fill="none" stroke="#eebc78" stroke-width="1.6"/>
    <g class="spokes">${Array.from({length:8},(_,i)=>'<path d="M-27 0H27" transform="rotate('+i*22.5+')" stroke="#eee1ba" opacity=".67" stroke-width=".85"/>').join('')}
      <path d="M-19 -22A29 29 0 0 1 4 -29" stroke="#fff8db" stroke-width="2" fill="none"/>
      <circle cx="25" r="2.1" fill="#ffcc69"/></g>
    <circle r="5" fill="url(#alloy)"/></g>`
  const leg=near=>`<g class="pedalling" fill="none" stroke-linejoin="round" stroke-linecap="round">
    <path stroke="#142234" stroke-width="14"/><path stroke="${near?'#408499':'#244e65'}" stroke-width="10"/>
    <path stroke="${near?'#9fdedc':'#6193a3'}" stroke-width="2"/>
    <g><path d="M-7 4H12" stroke="#ffe1a8" stroke-width="4"/>
    <path d="M-6 -8H4L6 -4Q14 -4 13 1H-6Z" fill="url(#leather)" stroke="#62322b" stroke-width="2"/>
    <path d="M-5 -7H3" stroke="#ffedbb" stroke-width="3"/></g></g>`
  const eye=()=>`<g class="iris"><ellipse rx="9" ry="11.3" fill="url(#deepEye)" stroke="#174755" stroke-width="1.2"/>
    <path d="M-5 6Q0 11 5 6" stroke="#52bde0" stroke-width="1.7" fill="none"/>
    <circle cx="-3.2" cy="-4.5" r="3.15" fill="#fffef2"/><circle cx="3" cy="-1" r="1.35" fill="#bbebff"/></g>`
  const bike=svg('0 0 190 172',`
    <defs>
      <radialGradient id="dew" cx=".36" cy=".22" r=".82"><stop stop-color="#efffc9"/><stop offset=".42" stop-color="#86f1ce"/><stop offset=".81" stop-color="#38b5ae"/><stop offset="1" stop-color="#155472"/></radialGradient>
      <radialGradient id="deepEye" cx=".4" cy=".18" r=".85"><stop stop-color="#32507c"/><stop offset=".5" stop-color="#07132d"/><stop offset=".84" stop-color="#111936"/><stop offset="1" stop-color="#3d8fad"/></radialGradient>
      <linearGradient id="alloy" x2=".3" y2="1"><stop stop-color="#f8feff"/><stop offset=".31" stop-color="#829dbe"/><stop offset=".65" stop-color="#e2f7ff"/><stop offset="1" stop-color="#6585ad"/></linearGradient>
      <linearGradient id="leather" x2=".24" y2="1"><stop stop-color="#ffda81"/><stop offset=".32" stop-color="#ff8037"/><stop offset="1" stop-color="#b12b20"/></linearGradient>
      <radialGradient id="visor" cx=".45" cy=".55" r=".55"><stop offset=".64" stop-color="#97edff" stop-opacity="0"/><stop offset=".9" stop-color="#84d3ff" stop-opacity=".13"/><stop offset="1" stop-color="#aee5ff" stop-opacity=".69"/></radialGradient>
      <radialGradient id="torch"><stop stop-color="#fff"/><stop offset=".24" stop-color="#ffeb9a" stop-opacity=".94"/><stop offset="1" stop-color="#ffa441" stop-opacity="0"/></radialGradient>
    </defs>
    ${wheel(40)+wheel(148)}
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 116A34 34 0 0 1 65 111M118 119A34 34 0 0 1 169 108" stroke="url(#leather)" stroke-width="4"/>
      <path d="M89 144L40 140A5 5 0 0 1 40 130L89 126" stroke="#d6bd94" stroke-width="2"/>
      ${leg(false)}
      <path d="M40 135L66 105L89 135H40M89 135L131 103L66 105M148 135L127 92" stroke="#8d3625" stroke-width="7"/>
      <path d="M40 134L66 104L89 134H40M89 134L131 102L66 104M148 134L127 91" stroke="#ffad41" stroke-width="4.5"/>
      <path d="M65 103L59 94M147 132L122 84H112" stroke="url(#alloy)" stroke-width="4"/>
      <path d="M48 99Q56 97 71 99" stroke="#613633" stroke-width="8"/>
      <path d="M49 97H69" stroke="#df9061" stroke-width="3"/>
      <path d="M112 83H126" stroke="#cf7535" stroke-width="5"/>
      <path d="M124 83Q153 84 141 111" stroke="#b7d0e7" stroke-width="1.7"/>
    </g>
    <circle cx="89" cy="135" r="10" stroke="url(#alloy)" stroke-width="3" fill="#234164"/>
    <path class="crank" stroke="#ffebb4" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M134 91Q143 83 149 91V102Q139 105 134 97Z" fill="url(#leather)"/>
    <ellipse cx="149" cy="96" rx="4" ry="6" fill="#fff9dd"/><circle cx="151" cy="96" r="20" fill="url(#torch)"/>
    <path d="M46 70Q27 59 25 80L26 92L48 95" fill="#3c637f" stroke="#9bc8d8" stroke-width="2.5"/>
    <path d="M32 75V86" stroke="#ffce75" stroke-width="5" stroke-linecap="round"/>
    <path d="M67 67Q45 73 49 94Q59 106 78 96L89 74Z" fill="url(#alloy)" stroke="#254665" stroke-width="3"/>
    ${leg(true)}
    <path d="M74 79Q87 98 111 83" stroke="#315574" stroke-width="14" fill="none" stroke-linecap="round"/>
    <path d="M74 77Q87 96 111 82" stroke="#ffe7bc" stroke-width="10" fill="none" stroke-linecap="round"/>
    <path d="M101 82L104 90" stroke="#e75b28" stroke-width="5"/>
    <ellipse cx="113" cy="82" rx="7.5" ry="6.5" fill="url(#dew)"/>
    <path class="scarf" fill="url(#leather)" stroke="#ffaf52" stroke-width="1.5"/>
    <circle cx="74" cy="42" r="41" fill="#315c82" fill-opacity=".44" stroke="#89b8db" stroke-width="2"/>
    <g class="pilot">
      <g class="stalks" fill="#ffdf80" stroke-linecap="round">
        <path stroke="#a7e0b1" stroke-width="3" fill="none"/>
        <circle r="4"/><circle r="4"/>
      </g>
      <path d="M42 44C42 12 106 12 106 44C106 58 91 73 74 73C57 73 42 58 42 44Z" fill="url(#dew)" stroke="#b1f6dd" stroke-width="1.6"/>
      <g fill="#ffac8b" opacity=".76"><ellipse class="blush" rx="6.1" ry="3"/><ellipse class="blush" rx="6.1" ry="3"/></g>
      ${eye()+eye()}
      <path class="smile" d="M-4 0Q0 5 4 0" stroke="#174d56" stroke-width="2.4" stroke-linecap="round" fill="none"/>
    </g>
    <circle cx="74" cy="42" r="41" fill="url(#visor)" stroke="url(#alloy)" stroke-width="1.6"/>
    <path d="M40 33Q44 15 64 9" fill="none" stroke="#fff" stroke-opacity=".88" stroke-width="4" stroke-linecap="round"/>
    <path d="M108 36Q111 52 101 63" fill="none" stroke="#abecff" stroke-width="2" stroke-linecap="round"/>
    <path d="M46 72Q66 84 88 78L84 85Q62 91 44 78Z" fill="url(#leather)" stroke="#ffc670" stroke-width="1.6"/>`)
  const sleigh=svg('0 0 270 114',`
    <defs><linearGradient id="velvet" x2=".3" y2="1"><stop stop-color="#ff6850"/><stop offset="1" stop-color="#a4131b"/></linearGradient>
    <radialGradient id="nose"><stop stop-color="#ffeed8"/><stop offset=".28" stop-color="#ff382a"/><stop offset="1" stop-color="#ff2c20" stop-opacity="0"/></radialGradient></defs>
    <g class="twinkle" fill="#ffe295"><path d="M14 73l3 9 8 2-8 2-3 8-2-8-8-2 8-2zM31 50l2 6 6 2-6 2-2 7-2-7-6-2 6-2Z"/><circle cx="53" cy="100" r="2"/><circle cx="23" cy="97" r="2.5"/></g>
    <path d="M98 56Q162 84 211 54M100 52Q161 72 214 50" stroke="#ffe5a7" fill="none" stroke-width="2.3"/>
    <g class="runner">
    <g stroke="#ffe2b4" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M223 30L208 17V5M208 17L196 10M214 23L198 20M230 29L223 14L231 3M224 16L218 7"/></g>
    <path d="M191 56Q173 50 166 43Q165 62 184 65" fill="#fff0cf"/>
    <g fill="none" stroke="#ab653a" stroke-width="8" stroke-linecap="round"><path class="legs" d="M195 65L177 84L158 83M217 62L237 67L246 82"/><path class="legs back" d="M190 64L197 82L185 99M212 64L219 87L239 88"/></g>
    <path fill="#c37c44" stroke="#ffd794" stroke-width="2" d="M178 60Q182 49 200 53L211 37Q211 28 228 26L245 38L253 39Q253 49 232 48L222 65Q214 81 187 72Z"/>
    <path d="M220 41L211 67Q221 72 232 47" fill="#fff0cd"/><path d="M221 33Q202 19 202 34L214 40" fill="#c67e44"/><circle cx="235" cy="37" r="3" fill="#261e22"/>
    <path d="M209 46L229 55" stroke="#bd181c" stroke-width="6"/><circle cx="222" cy="57" r="4.6" fill="#ffdb6a"/>
    <circle class="beacon" cx="252" cy="40" r="20" fill="url(#nose)"/><circle cx="252" cy="40" r="5" fill="#ff4934"/>
    </g>
    <path d="M42 94H132Q154 94 152 81M72 82L66 94M122 82L131 94" stroke="#ffd372" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M45 75Q30 52 52 41L46 31L69 27L64 41Q83 46 76 72Z" fill="#a97039" stroke="#ffc663" stroke-width="2"/>
    <path d="M67 65Q67 40 91 41Q110 41 113 72" fill="url(#velvet)"/>
    <circle cx="96" cy="38" r="15" fill="#ffd4a4"/>
    <path d="M76 32Q73 23 64 26Q92 0 110 27" fill="url(#velvet)"/>
    <g fill="#fffbde"><circle cx="65" cy="26" r="5.5"/><path d="M80 34Q70 61 100 63L114 44L105 46L98 41L90 45Z"/></g>
    <path d="M77 32L110 27M85 55L110 63" stroke="#fff8dd" stroke-width="7" stroke-linecap="round"/><circle cx="103" cy="36" r="2.5" fill="#361e19"/>
    <path d="M43 62L54 86H124Q143 80 142 59Q130 72 106 69Z" fill="url(#velvet)" stroke="#ffce70" stroke-width="3"/>
    <path d="M78 72l6 5-6 5-6-5Z" fill="#fff29d"/>
    <g class="wave"><path d="M92 58L113 51L123 37" stroke="#d43328" stroke-width="10" stroke-linecap="round" fill="none"/><path d="M115 39L125 46" stroke="#fff4da" stroke-width="6"/><circle cx="126" cy="33" r="6" fill="#ffe6c6"/></g>
  `)
  root.innerHTML=actor('santa',sleigh)+actor('lost',balloon)+actor('starflower',flower)+
    actor('roof',friend(7)+telescope)+actor('paper',plane)+
    actor('serpent','<span class="wings"><canvas width="240" height="104"></canvas>'+friend(5)+'</span>')+actor('rider',bike)+
    actor('angler',friend(2)+rod)+
    actor('echo','<i></i>','엄마 목소리 다시 읽기')+
    '<span id="whisper"><svg width="1" height="1" aria-hidden="true"><path/></svg><span role="status" aria-live="polite"></span></span><span id="thought" role="status"></span>'+
    actor('lightWindow','', '저녁상 다시 보기')+
    '<button id="supper" type="button" aria-label="저녁상을 보고 마당으로 돌아가기" hidden><span class="room"><img alt="불 켜진 방에 차린 저녁상"><i class="doorstar" aria-hidden="true"></i><i class="steam"></i><i class="steam another"></i></span></button>'
  let homePin=null
  const rider=$('rider'), machine=rider.querySelector('svg')
  const parts=selector=>Array.from(machine.querySelectorAll(selector))
  const eyes=parts('.iris'),cheeks=parts('.blush'),wheels=parts('.spokes')
  const limbs=parts('.pedalling'),horns=parts('.stalks circle')
  const pilot=parts('.pilot')[0],smile=parts('.smile')[0],stems=parts('.stalks path')[0]
  const scarf=parts('.scarf')[0],crank=parts('.crank')[0]
  const set=(node,name,value)=>node.setAttribute(name,value)
  const pose=(node,value)=>set(node,'transform',value)
  let bicycleFrame=0
  function bikePose(t){
    const {sin,cos,PI}=Math
    const beat=t*PI*2*4, p=2*t-1
    const turn=u=>ease(clamp((u-.305)/.18,0,1))-ease(clamp((u-.63)/.165,0,1))
    const yaw=.83-1.92*turn(t), glance=turn(t+.043)
    // Project features on a round head; the far eye passes behind the cheek.
    const blink=1-.94*Math.exp(-(((t-.61)/.012)**2))
    pose(pilot,`rotate(${-4+10*glance} 74 46) translate(0 ${sin(beat)*.85})`)
    for(let i=0;i<2;i++){
      const side=2*i-1, a=yaw+side*.49
      const depth=cos(a), x=74+28*sin(a)+1.4*(turn(t)-glance)
      pose(eyes[i],`translate(${x} ${45-depth*2}) scale(${.55+.45*depth} ${blink})`)
      set(eyes[i],'opacity',ease(clamp((depth+.03)/.31,0,1)))
      set(cheeks[i],'cx',74+27*sin(a));set(cheeks[i],'cy',55)
      set(cheeks[i],'opacity',clamp(depth*2,0,1))
      set(horns[i],'cx',74+side*16*cos(.55*yaw)+10*sin(yaw))
      set(horns[i],'cy',13-side*2*sin(yaw)+sin(beat+side))
    }
    set(stems,'d',horns.map((el,i)=>`M${74+(i*2-1)*10+6*sin(yaw)} 27 L${el.getAttribute('cx')} ${el.getAttribute('cy')}`).join(' '))
    pose(smile,`translate(${74+22*sin(yaw)} 59) scale(${.56+.44*cos(yaw)} 1)`)
    set(scarf,'d',`M53 74Q35 ${67+sin(beat)*7} 23 76T-3 ${72+cos(beat)*6}L5 82L-1 90Q18 ${92+sin(beat)*6} 26 85T53 80Z`)
    // The two pedals are opposite. The forward knee is the intersection of two circles.
    const theta=beat*1.5+.45
    limbs.forEach((leg,i)=>{
      const angle=theta+i*PI, footX=89+11*cos(angle), footY=135+11*sin(angle)
      const dx=footX-66,dy=footY-95,alt=Math.sqrt(31**2/(dx*dx+dy*dy)-.25)
      const kneeX=66+dx/2+dy*alt,kneeY=95+dy/2-dx*alt
      const path=`M66 95L${kneeX} ${kneeY}L${footX} ${footY-3}`
      for(let j=0;j<3;j++)set(leg.children[j],'d',path)
      pose(leg.lastElementChild,`translate(${footX} ${footY}) rotate(${10*sin(angle)})`)
    })
    set(crank,'d',`M${89+11*cos(theta)} ${139+11*sin(theta)}L${89-11*cos(theta)} ${139-11*sin(theta)}`)
    wheels.forEach(el=>pose(el,'rotate('+t*360*7+')'))
    const dx=(.93*p**3+.078*p)*innerWidth
    const dy=-innerHeight*(.078*p+.055*p**3)+3.6*sin(beat*.5)
    machine.style.transform=`translate3d(${dx}px,${dy}px,0) rotate(${-5*p+1.8*sin(beat*.5)-4}deg)`
  }
  function cycle(){
    if(reduced){
      bikePose(.5);classes('rider','ride')
      later(4250,()=>rider.classList.remove('ride'))
      return
    }
    const born=performance.now()
    const advance=now=>{
      if(current!==earth)return
      const t=clamp((now-born)/4250,0,1)
      if(t>=1){bicycleFrame=0;rider.classList.remove('ride');return}
      bikePose(t)
      bicycleFrame=requestAnimationFrame(advance)
    }
    advance(born)
    classes('rider','ride')
  }
  // The local origin is the very same projected point as the solar-system marker.
  const voice=$('whisper'),words=voice.querySelector('span'),tail=voice.querySelector('path')
  function pinpoint(){
    const a=homePin
    if(!a)return
    voice.style.left=a.x+'px';voice.style.top=a.y+'px'
    const half=words.offsetWidth/2, margin=half+12
    const shift=clamp(a.x+(a.w<620?-32:42),margin,a.w-margin)-a.x
    const lift=clamp(a.h*.052,20,46)
    words.style.left=shift+'px';words.style.bottom=lift+'px'
    const base=shift+clamp(-shift*.55,24-half,half-24)
    set(tail,'d',`M${base-10} ${-lift-2} Q${base-5} ${-lift*.48} 0 -6 Q${base+8} ${-lift*.51} ${base+10} ${-lift-2}`)
  }
  const end=$('ending'), meal=$('supper'), room=meal.querySelector('img'), reply='네~ 금방 가요'
  const timers=new Set(), played=new Set()
  let current=-1, coming=false, arrived=false, walking=false, autoReturn=null
  let seenHome=false, mealTimer=null
  function later(t,fn){
    const id=setTimeout(()=>{timers.delete(id);fn()},t)
    timers.add(id)
    return id
  }
  function classes(id,name){$(id).classList.add(name)}
  function place(id,x,y,w){
    const e=$(id)
    e.style.width=w+'px'
    e.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)'
    e.classList.add('placed')
  }
  function closeMeal(){
    if(mealTimer){clearTimeout(mealTimer);timers.delete(mealTimer);mealTimer=null}
    meal.hidden=true
    stage.classList.remove('inside','backyard')
  }
  function leave(){
    walking=false;autoReturn=null
    cancelAnimationFrame(bicycleFrame);bicycleFrame=0
    cancelAnimationFrame(rAF);rAF=0;dragon.onload=null
    if(beast.classList.contains('glide')){
      beast.classList.remove('glide')
      beast.firstChild.style.opacity=0
      ribbon.clearRect(0,0,240,104)
    }
    timers.forEach(clearTimeout);timers.clear()
    stage.classList.remove('backyard')
    room.onload=room.onerror=null
    closeMeal()
    for(const el of root.querySelectorAll('.prop'))el.className='prop'
    $('thought').className='';$('thought').textContent=''
    voice.className='';words.textContent='';homePin=null
    end.classList.remove('answer','listening')
    end.textContent='집으로 돌아가기'
    end.removeAttribute('aria-label')
    current=-1
  }
  function say(copy){
    const e=$('thought')
    e.textContent=copy;e.classList.add('speak')
    later(2050,()=>{e.classList.remove('speak');later(240,()=>e.textContent='')})
  }
  function pauseReturn(){
    if(autoReturn===null)return
    clearTimeout(autoReturn);timers.delete(autoReturn)
    autoReturn=null
    end.classList.remove('answer')
    end.textContent='집으로 돌아가기'
    end.removeAttribute('aria-label')
  }
  function call(){
    if(walking||current!==last)return
    walking=true
    end.classList.add('listening')
    const e=voice
    classes('echo','ring')
    words.textContent='어머, 얘가 어디 갔어~~?';pinpoint();e.className='speak'
    later(2000,()=>e.className='')
    later(2350,()=>{words.textContent='밥 먹어~~~';pinpoint();e.className='speak'})
    later(3970,()=>{
      end.textContent=reply
      end.classList.replace('listening','answer')
      end.setAttribute('aria-label',reply+' · 집으로 돌아가기')
      autoReturn=later(1930,()=>{
        autoReturn=null
        if(current===last&&!document.hidden&&!$('details').open)returnHome()
      })
    })
    later(4730,()=>{e.className='';$('echo').classList.remove('ring')})
    later(5930,()=>{walking=false;words.textContent=''})
  }
  function backToYard(){
    closeMeal()
    if(document.documentElement.classList.contains('returning'))finishStory()
    else $('lightWindow').focus({preventScroll:true})
  }
  function dinner(){
    if(!arrived||current!==0||!room.naturalWidth||!meal.hidden)return
    stage.classList.add('inside');meal.hidden=false
    if(document.activeElement===$('lightWindow'))meal.focus({preventScroll:true})
    // The first star peaks at .68s + 35% of its 2.65s animation.
    meal.disabled=true
    later(1900,()=>{meal.disabled=false})
    mealTimer=later(5600,backToYard)
  }
  meal.onclick=backToYard
  $('lightWindow').onclick=dinner
  $('echo').onclick=call
  // The same illustration as the dragon from 320 floors. Keep the head rigid
  // and pass a wave down the tail as it clears the stone wall.
  const dragon=new Image()
  dragon.src='assets/dragon.webp'
  const beast=$('serpent'), ribbon=beast.querySelector('canvas').getContext('2d')
  let rAF=0, flightWidth=0, flightHeight=0, crossing=0, departure=0
  function fly(){
    const scene=current, distant=scene===korea
    if(!dragon.naturalWidth||(!distant&&scene!==1))return
    const born=performance.now(), span=reduced?2050:clamp(3950+flightWidth*.95,4200,5950)
    const body=beast.firstChild, stowaway=body.lastChild
    const move=now=>{
      if(current!==scene)return
      const f=Math.max(clamp((now-born)/span,0,1),distant&&!reduced?crossing:0)
      if(f>=1){rAF=0;beast.classList.remove('glide');return}
      const t=reduced?.4:f
      if(!distant&&f>.25)played.add(scene)
      // Skim the wall, bank around the courtyard and recede beyond the roofs.
      const turn=Math.PI*t, rise=Math.sin(turn), phase=t*span*.007
      const dx=flightWidth*t
      const arc=distant?.22:-.09
      const dy=-flightHeight*(t+arc*rise+.058*Math.sin(2*turn))
      const slope=1+arc*Math.PI*Math.cos(turn)+.116*Math.PI*Math.cos(2*turn)
      const angle=Math.atan2(-flightHeight*slope,flightWidth)*180/Math.PI
      const size=.75+.25*ease(clamp(t/.22,0,1))-.43*ease(clamp((t-.43)/.57,0,1))
      const wave=u=>Math.pow(1-u,1.4)*(Math.sin(phase-7*u)*9+Math.sin(phase*.6-10*u)*2.4)
      ribbon.clearRect(0,0,240,104)
      for(let x=0;x<240;x+=2){
        const u=1-x/240
        ribbon.drawImage(dragon,x*4.5,0,9,360,x,12+wave(u),2.22,80)
      }
      stowaway.style.translate='0 '+(wave(.9)*.96)+'%'
      body.style.opacity=reduced?'.9':.95*clamp(f*13,0,1)
      body.style.transform=`translate3d(${dx}px,${dy}px,0) rotate(${angle}deg) scale(${size})`
      rAF=requestAnimationFrame(move)
    }
    // Set the new pose before revealing the shared canvas.
    move(born);classes('serpent','glide')
  }
  function start(n){
    if(n===0&&coming){
      coming=false;arrived=true;refresh()
      stage.classList.add('backyard')
      $('lightWindow').disabled=true
      later(500,()=>classes('santa','pass'))
      later(5100,()=>{
        // A missing or stalled image must never trap the visitor.
        const ready=()=>{
          room.onload=room.onerror=null
          $('lightWindow').disabled=!room.naturalWidth
          if(room.naturalWidth)dinner()
          else backToYard()
        }
        if(room.complete)ready()
        else {
          room.onload=room.onerror=ready
          later(2400,()=>{if(room.onload===ready)ready()})
        }
      })
    }
    if(n===1&&!played.has(n)){
      later(220,()=>{if(dragon.naturalWidth)fly();else dragon.onload=fly})
    }
    if(n===2&&!played.has(n)){
      later(1250,()=>{classes('paper','fly');played.add(n);later(2600,()=>$('paper').classList.remove('fly'))})
    }
    if(n===earth&&!played.has(n)){
      later(360,cycle)
      later(1920,()=>{say('앗, 내 자전거!');played.add(n)})
    }
    if(n===moonStop)later(260,()=>say('우와 달에 토끼가 정말 살잖아~?!'))
    if(n===sun&&!played.has(n)){say('아 뜨뜨…');played.add(n)}
    if(n===last)later(280,call)
  }
  function enter(n){
    leave();walking=false;current=n
    if(n===0&&seenHome&&!coming){played.clear();arrived=false}
    if(n>0){seenHome=true;arrived=false}
    if(n===last)end.classList.add('listening')
    if(n===last&&!room.hasAttribute('src'))room.src='assets/dinner.webp'
    if(n!==korea)later(n===sun?90:200,()=>start(n))
  }
  function draw(info){
    const {z,j,k,W,H,C,Y,anchors,flight,target,jumping,end:limit}=info
    if(document.hidden&&document.documentElement.classList.contains('returning'))return
    if(document.hidden||$('details').open||flight||scrollY>limit+H*.43){
      if(current!==-1)leave()
      return
    }
    // Start on arrival, without a dwell timer. Keep the trajectory in screen
    // coordinates as the map slides away, even during the next keyboard step.
    const overKorea=j===korea&&z>=korea-.095&&z<=korea+.34&&
      (info.destination===korea||info.destination===null&&Math.abs(z-target)<=.33&&target>=korea-.12&&target<korea+.55)
    const continuing=current===korea&&z>=korea-.33&&z<korea+1.24
    if((overKorea||continuing)&&(!jumping||info.destination===korea||
       (continuing&&info.destination===korea+1))){
      const first=current!==korea
      if(first){enter(korea);crossing=0;departure=Math.max(z,korea+.24)}
      const w=clamp(Math.min(W*.122,H*.093),39,78)
      const x=W*.17,y=H*.474
      flightWidth=W-x+w*.65
      flightHeight=H*.151
      place('serpent',x,y,w)
      beast.style.opacity=ease(clamp((z-korea+.33)/.21,0,1))
      if(first){
        if(dragon.naturalWidth)fly()
        else dragon.onload=fly
      }
      crossing=Math.max(crossing,clamp((z-departure)/(korea+1.18-departure),0,1))
      return
    }
    if(jumping||Math.abs(z-target)>.33){
      if(current!==-1)leave()
      return
    }
    const sat=earth+3
    let n=j
    if(n===0&&z>=.5)n=-1
    if(n>0&&Math.abs(z-n)>(n===last?.26:n===sun?.2:n===earth?.19:n<3?.32:.22))n=-1
    if(![0,1,2,earth,moonStop,sat,sun,last].includes(n))n=-1
    if(n!==current){if(n<0)leave();else enter(n)}
    if(n===-1)return
    const u=clamp(Math.min(W/390,H/740),.80,1.5)
    const a=anchors[n]
    $('thought').classList.toggle('east',n===earth&&W<H*.8)
    if(n===0){
      const lift=ease(clamp((z-.035)/.46,0,1))
      if(arrived)place('santa',C,clamp(Y-9.85*k,H*.23,H*.38),clamp(W*.365,125,224))
      if(!arrived&&!coming){
        place('lost',C+4.6*k+lift*W*.26,Y+.08*k-lift*H*.66,clamp(.48*k,7,15))
        $('lost').style.opacity=1-ease(clamp((z-.22)/.22,0,1))
      }else if(arrived){
        place('starflower',C-3.48*k,Y+1.16*k,clamp(.62*k,9,23))
        place('lightWindow',C+.4*k,Y,clamp(2.2*k,48,140))
      }
    }else if(n===1){
      const w=clamp(9*k,35,Math.min(W*.125,76))
      const x=C-15.85*k, y=Y+18.9*k
      flightWidth=W-x+w*.65
      flightHeight=Math.min(41*k,y-H*.282)
      beast.style.opacity=1
      place('serpent',x,y,w)
    }else if(n===2){
      place('roof',clamp(C+63*k,45,W-48),Y-40*k,clamp(9.5*k,14,27))
      place('paper',C,Y,21*u)
    }else if(n===earth&&a){
      place('rider',clamp(a.x-a.d*.54-50*u,W*.205,W*.65),clamp(a.y+.29*a.d,H*.38,H*.595),clamp(111*u,89,150))
    }else if(n===sat&&a){
      place('angler',a.x-.91*a.d,a.y+.25*a.d,clamp(a.d*.19,29,52))
    }else if(n===last&&a){
      place('echo',a.x,a.y,44)
      homePin={x:a.x,y:a.y,w:W,h:H}
      if(words.textContent)pinpoint()
    }
  }
  function jump(n){
    if(current===korea&&n===korea+1)return
    leave();coming=false
    if(n===0||!$('replay').hidden){arrived=false;seenHome=false;played.clear()}
  }
  function home(){
    leave();coming=true;arrived=false
    if(!room.hasAttribute('src'))room.src='assets/dinner.webp'
  }
  function cancelReturn(){coming=false;leave();refresh()}
  $('details').addEventListener('close',refresh)
  $('info').addEventListener('click',leave)
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)refresh()
    else if(!document.documentElement.classList.contains('returning'))leave()
  })
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!e.defaultPrevented&&!$('details').open){
      if(!meal.hidden)meal.click()
      else if(current!==-1){leave();walking=false}
    }
  })
  return {draw,jump,home,cancelReturn,pauseReturn}
}
