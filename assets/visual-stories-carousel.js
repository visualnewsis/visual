(()=>{
  const script=document.currentScript;
  const current=script?.dataset.current||"";
  const stories=[
    {slug:"oil",num:"001",meta:"에너지 · 국제 · 데이터 스토리",title:"호르무즈가 멈추면",image:"/oil/images/visual-01.jpg",alt:"바다 위 대형 유조선"},
    {slug:"thief",num:"002",meta:"금리 · 가계경제 · 인터랙티브",title:"이자가 범인입니다",image:"/thief/images/visual-01.png",alt:"검은 복면을 쓴 인물"},
    {slug:"shelter",num:"003",meta:"민방위 · 재난대응 · 인터랙티브",title:"대한민국, 준비됐나요?",image:"/shelter/images/thumbnail-emergency-bg-v1.png",alt:"재난 경보를 표현한 도시"},
    {slug:"temperature",num:"004",meta:"폭염 · 열 노출 · 인터랙티브",title:"당신의 온도",image:"/temperature/images/thermometer.jpg",alt:"폭염 속 온도계"},
    {slug:"kangin",num:"005",meta:"축구 · 전술 · 인터랙티브",title:"120%의 이강인",image:"/kangin/images/hero.jpg",alt:"경기장에서 달리는 이강인"},
    {slug:"heat-rain",num:"006",meta:"폭염 · 폭우 · 기후재난",title:"폭염 사이 폭우, 중간이 없다",image:"/heat-rain/images/low-heat-thermal.jpg",alt:"열화상으로 촬영한 폭염 현장"},
    {slug:"children",num:"007",meta:"아이 · 생활권 · 인터랙티브",title:"아이가 자라는 동안",image:"/children/images/children-running.jpg",alt:"함께 달리는 아이들"},
    {slug:"buy-live",num:"008",meta:"주택 · 대출 · 생활비 · 인터랙티브",title:"이 집, 살 수 있겠습니까?",image:"/buy-live/images/hero.jpg",alt:"도시의 주택과 아파트"},
    {slug:"adult-missing",num:"009",meta:"성인 실종 · 경찰 초동대응 · 인터랙티브",title:"사람은 사라지고 확인도 실종됐다",image:"/adult-missing/images/chapter-hero.jpg",alt:"성인 실종자를 찾는 초동 대응 화면"},
    {slug:"battery",num:"010",meta:"리튬이온배터리 · 배터리 구조 · 인터랙티브",title:"알아볼지도 리튬이온 배터리편",image:"/battery/images/battery-model-v10.png",alt:"리튬이온배터리 내부 구조를 표현한 3D 렌더링"},
    {slug:"witness",num:"011",meta:"광복 · 증언 · 기억 · 인터랙티브",title:"내가 증인입니다.",image:"/witness/images/thumbnail-carousel-1600x948.jpg",alt:"태극기를 든 시민들의 3·1 만세운동 재현행사"},
    {slug:"aijob",num:"012",meta:"AI · 노동시장 · 인터랙티브",title:"삐빅— 지금부터 당신을 대체합니다",image:"/aijob/images/hero-newsroom-night-v7.png",alt:"남산타워가 보이는 야간 도심을 배경으로, 사람 없이 재킷만 걸쳐진 의자와 듀얼 모니터가 켜져 있는 편집부 자리"},
    {slug:"nepal-flood",num:"013",meta:"네팔 · 빙하 붕괴 · 기후재난",title:"마른 하늘 대홍수, 뒤집힌 재난 공식",image:"/nepal-flood/images/hero-aftermath.webp",alt:"진흙과 잔해로 뒤덮인 네팔 마을을 바라보는 주민"},
    {slug:"pension",num:"014",meta:"국민연금 · 노후 · 인터랙티브",title:"국민연금, 믿어도 돼?",image:"/pension/images/hero-payslip-final.jpg",alt:"어두운 여백 안에 놓인 실제 급여명세서 캡처, 국민연금 공제액 1,579,379원이 강조돼 있음"}
,
    {slug:"senior",num:"015",meta:"고령화 · 나이 기준 · 인터랙티브",title:"환갑이면 고령? 천만예요",image:"/senior/images/NISI20240905_0020511616.jpg",alt:"웨딩 의상을 입고 붉은 런웨이를 걷는 두 사람"},
    {slug:"moreno",num:"016",meta:"축구 · 국가대표 · 인터랙티브",title:"눈 앞의 기록, 눈 안의 열망",image:"/moreno/images/taegeukgi-crowd.jpg",alt:"대형 태극기가 펼쳐진 축구 경기장 관중석"},
    {slug:"atleti-2gang",num:"017",meta:"라리가 · 팀 전술 · 인터랙티브",title:"AT, 라리가 '2강 IN'",image:"/atleti-2gang/images/hero-derby-bellingham.jpg",alt:"레알 마드리드전에서 상대 선수와 몸싸움하며 공을 지키는 이강인"},
    {slug:"homecoming",num:"018",meta:"6·25 · 유해발굴 · 인터랙티브",title:"작은 뼈 조각으로, 가족 품에",image:"/homecoming/images/NISI20260831_0021417256.jpg",alt:"故 김하동 일병 귀환행사에서 신원확인 통지서가 담긴 함을 전달받는 동생 김하준 옹"},
    {slug:"bukang",num:"019",meta:"부산 북항 · 상어 · 지도 인터랙티브",title:"알아볼지도 부캉이편",image:"/bukang/images/02-crowd-shark.jpg",alt:"부산 북항 친수공원 수로에서 헤엄치는 상어 부캉이를 난간 너머로 촬영하는 시민들"},
    {slug:"dmz",num:"020",meta:"DMZ · 지뢰 폭발 · 3D 인터랙티브",title:"이곳은<br>悲무장지대입니다",image:"/dmz/images/dmz-cover-1200x800.jpg",alt:"비무장지대 너머 북한군 초소와 그 아래 우리 군 초소가 마주 보고 있는 모습"},
    {slug:"nuri5",num:"021",meta:"누리호 5차 · 위성 15기 · 비행 인터랙티브",title:"누리호 5차 비행기록",image:"/nuri5/og.jpg",alt:"한반도 남쪽에서 이륙해 우주로 솟아오르는 누리호를 위성 지도 위에 그린 그래픽"},
    {slug:"son7",num:"022",meta:"축구 · A매치 · 인터랙티브",title:"전설로 남은 자리, 마침내 손에 닿다",image:"/son7/assets/intro-59-2.webp",alt:"우즈베키스탄전에서 오른발 프리킥을 차는 손흥민"},
    {slug:"smartwatch",num:"023",meta:"신변보호 스마트워치 · 지급 이후의 점검",title:"방전된 안전",image:"/smartwatch/images/og-songpa-court-1200x630.jpg",alt:"송파 장모 살해·아내 납치 사건 피의자의 법원 출석 모습"},
    {slug:"spai",num:"024",meta:"AI 직원 감시 · 근무 기록 · 인터랙티브",title:"“쟤 지금 딴짓해요”<br>회사가 고용한 SPAI",image:"/spai/images/og-spai-1200x630.jpg",alt:"밤늦은 사무실에서 모니터 앞에 앉은 직원의 뒷모습과 천장의 감시 카메라"},
    {slug:"quit",num:"025",meta:"퇴사 후 생활비 · 통장 잔고 · 인터랙티브",title:"퇴사할게여 · 내 통장 몇 달 버틸 수 있을까",image:"/quit/images/site-thumbnail-360x240.jpg",alt:"사직서를 내미는 직장인과 퇴사 후 통장 잔고를 묻는 문구, 생성형 AI 이미지"},
    {slug:"running",num:"026",meta:"러닝 안전 · 응급대응 · 인터랙티브",title:"끝까지 달릴 준비, 도중에 멈출 대비",image:"/assets/landing/story-running.webp",alt:"강변 코스를 따라 달리는 뉴시스 바다마라톤 참가자들"},
    {slug:"braille-100",num:"027",meta:"훈맹정음 100년 · 한글 점자 · 인터랙티브",title:"점점⠿<br><span class='vns-braille-title-line'>문장이 손에 잡혔다</span>",image:"/braille-100/images/contact-720.jpg",alt:"점자책 위에 놓인 손끝. 사진 김종택 기자"},
    {"slug":"turn-toward-busan","num":"028","meta":"유엔참전용사 · 부산을 향한 묵념","title":"11월 11일 오전 11시<br>111명의 이름을 다시","image":"/turn-toward-busan/images/NISI20251111_0021053031-1600.jpg","alt":"부산 유엔기념공원에서 휠체어에 앉은 참석자들이 경례하는 모습"},
    {"slug":"admission-priority","num":"029","meta":"복직 · 어린이집 입소 대기 · 돌봄 공백","title":"돌봄? 내 멘탈은 누가 돌봄?","image":"/admission-priority/assets/daycare-parent-newsis.jpg","alt":"아이를 안고 있는 보호자의 등원 자료사진. 사진 속 인물은 본문 사례와 관계없다."},
    {"slug":"france2026","num":"030","meta":"프랑스 고교생 시위 · 교육 · 인터랙티브","title":"佛만의 문제일까?","image":"/france2026/assets/photos/paris-oct24-960.webp","alt":"2026년 10월 24일 프랑스 파리 도심에서 고물가 개선을 요구하며 모인 시위 참가자들. AP/뉴시스"},
    {"slug":"old-house-new-house","num":"031","meta":"재건축 · 일반분양 · 분담금","title":"초역세권 320층.<br>1층까지 단 20분","image":"/old-house-new-house/presale-hero.jpg","alt":"가상의 320층 아파트를 그린 분양 광고 이미지"},
    {"slug":"december-3","num":"032","meta":"12·3 비상계엄 · 첫 국민주권의 날","title":"대한민국 주권의 날","image":"/december-3/assets/thumbnail-360x240.jpg?v=photo","alt":"2024년 12월 3일 밤 서울 여의도 국회 정문 앞에 모인 시민들과 경찰"},
    {"slug":"lunch","num":"033","meta":"겨울방학 · 초등 돌봄 · 점심","title":"방학 첫날, 점심은 어디서 먹나요?","image":"/lunch/assets/landing-card.jpg?v=tray-photo","alt":"나무 식탁 위에 놓인 빈 식판"},
    {"slug":"privacy-traces","num":"034","meta":"개인정보 유출 · 공동현관 비밀번호 · 비회원","title":"<span style='display:block;container-type:inline-size'><span style='display:block;font-size:min(1em,9.8cqi)'>현관 비번·의료정보까지?<br>해커들의 '쇼핑' 목록</span></span>","image":"/privacy-traces/gate.jpg","alt":"비 내리는 밤 아파트 공동현관의 번호 입력기를 그린 삽화"}

  ];
  const mount=host=>{
    const visible=stories.filter(story=>story.slug!==current);
    const section=document.createElement("section");
    section.className="vns-carousel";
    section.setAttribute("aria-labelledby","vns-carousel-title");
    section.innerHTML=`<div class="vns-carousel-inner"><div class="vns-carousel-head"><div><div class="vns-carousel-kicker">VISUAL NEWSIS · MORE STORIES</div><h2 id="vns-carousel-title"><em>비주얼 뉴시스</em> <span>더 보기</span></h2></div><div class="vns-carousel-tools"><a class="vns-carousel-all" href="/#archive-title">ALL STORIES 보기 ↗</a><button class="vns-carousel-button vns-prev" type="button" aria-label="이전 비주얼 기사 보기">‹</button><button class="vns-carousel-button vns-next" type="button" aria-label="다음 비주얼 기사 보기">›</button></div></div><div class="vns-carousel-track">${visible.map(story=>`<a class="vns-carousel-card" href="/${story.slug}/"><img src="${story.image}" alt="${story.alt}" loading="lazy"><span class="vns-carousel-copy"><small>STORY ${story.num} · ${story.meta}</small><strong>${story.title}</strong><i>기사 보러가기 ↗</i></span></a>`).join("")}</div></div>`;
    host.append(section);
    const track=section.querySelector(".vns-carousel-track");
    const prev=section.querySelector(".vns-prev");
    const next=section.querySelector(".vns-next");
    const update=()=>{const max=track.scrollWidth-track.clientWidth;prev.disabled=track.scrollLeft<2;next.disabled=track.scrollLeft>max-2};
    const move=direction=>{const card=track.querySelector(".vns-carousel-card");const gap=parseFloat(getComputedStyle(track).columnGap)||0;track.scrollBy({left:direction*(card.getBoundingClientRect().width+gap),behavior:"smooth"})};
    prev.addEventListener("click",()=>move(-1));
    next.addEventListener("click",()=>move(1));
    track.addEventListener("scroll",update,{passive:true});
    addEventListener("resize",update,{passive:true});
    // 최신 기사가 기본 위치: 목록 끝(최신)에서 시작하고 ‹ 버튼으로 이전 기사로 이동한다.
    let touched=false;
    const toLatest=()=>{if(touched)return;track.scrollTo({left:track.scrollWidth,behavior:"instant"});update()};
    ["pointerdown","wheel","touchstart","keydown"].forEach(type=>track.addEventListener(type,()=>{touched=true},{passive:true,once:true}));
    prev.addEventListener("click",()=>{touched=true});
    next.addEventListener("click",()=>{touched=true});
    toLatest();
    requestAnimationFrame(toLatest);
    addEventListener("load",toLatest,{once:true});
    update();
  };
  const start=()=>{
    const existing=document.querySelector("main");
    if(existing){mount(existing);return}
    const observer=new MutationObserver(()=>{
      const host=document.querySelector("main");
      if(host){observer.disconnect();mount(host)}
    });
    observer.observe(document.body,{childList:true,subtree:true});
    setTimeout(()=>observer.disconnect(),10000);
  };
  document.readyState==="loading"?document.addEventListener("DOMContentLoaded",start):start();
})();
