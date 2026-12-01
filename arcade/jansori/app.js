/* 명절 잔소리 대작전 — 충무로딩
 * 구조: 설정값·데이터 → 픽셀 그리기 → 캐릭터 설정 → 공통(게이지·대화·소리) → 장면1 마을 → 장면2 큰상 → 엔딩
 * 개인 설정은 메모리에서만 쓰며 서버·분석 도구로 보내지 않는다. (음소거 여부만 localStorage에 저장)
 */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ================= 조정 가능한 설정 ================= */
// 엔딩 판정 순서. 앞에 있을수록 우선한다. 특별 엔딩 순서를 바꾸려면 이 배열만 고치면 된다.
const ENDING_PRIORITY = ['hwabyeong', 'rude', 'full', 'together', 'peace'];
const PIG_KG = 10;                                     // 부침개 1장 = 1kg, 10kg 찌면 돼지 엔딩
const DANGER = { hp: 30, rep: 20, wt: 7 };           // 위험 안내 기준(몸무게는 kg)
const SPECIAL = { togetherHelp: 1, togetherSupport: 3 };
const QUESTION_COUNT = 7;
const REST_LIMIT = 2;                                  // 큰상에서 "잠깐 쉬기"를 쓸 수 있는 횟수
// 배우자 성향: 고구마(속 터지게 상대편을 든다) / 보통(대부분 가만히 있다) / 사이다(속 시원하게 내 편을 든다)
const SPOUSE_CHANCE = { goguma: .75, normal: .2, cider: .7 };
const START = { hp: 100, rep: 60, wt: 0, stress: 0, cheer: 0 };

const SOURCES = [
  ['“지긋지긋 잔소리”…추석때 듣기싫은 말 1위는?', 'https://www.newsis.com/view/NISX20260923_0003802486'],
  ['“취업했니” “결혼은” 요즘도 묻는 사람이 있나….추석 연휴 ‘금기어’', 'https://www.newsis.com/view/NISX20260921_0003798239'],
  ['“37세면 노산인데 괜찮아?”…아내, 임신 축하 대신 쏟아진 잔소리에 눈물', 'https://www.newsis.com/view/NISX20261003_0003813381'],
  ['시부모 잔소리보다 서운한 배우자의 방관…‘명절 파경’ 부르는 결정적 한방', 'https://www.newsis.com/view/NISX20260922_0003799674'],
  ['함익병, 추석 앞두고 “젊은 사람이 어른 비위 맞추는 게 이치” 직설 발언', 'https://www.newsis.com/view/NISX20260925_0003803455'],
];

/* ================= 외형 ================= */
const SKIN = '#f6d3b0';
const LOOKS = {
  female: { hair: '#3b2618', style: 'long', top: '#e8692a', bottom: '#6b4fa0', hanbok: true, ribbon: true },
  male: { hair: '#2b1d14', style: 'short', top: '#3a7bd5', bottom: '#4a3b2a', hanbok: true },
  neutral: { hair: '#4a3020', style: 'cap', cap: '#2f9e6b', top: '#e9b53f', bottom: '#4a5568', hanbok: true },
  spouse: { hair: '#2b1d14', style: 'bob', top: '#6c8ebf', bottom: '#3d3d52', hanbok: true },
  daughter: { hair: '#3b2618', style: 'pigtails', top: '#f28fb0', bottom: '#7a5ca8', scale: .7 },
  son: { hair: '#2b1d14', style: 'short', top: '#5fb88d', bottom: '#3a5a8a', scale: .7 },
  kid: { hair: '#4a3020', style: 'bob', top: '#ffd166', bottom: '#4a6fa5', scale: .7 },
  ijang: { hair: '#c9c9c9', style: 'short', top: '#8a6a43', bottom: '#4a4a4a', glasses: true },
  granny: { hair: '#d8d8d8', style: 'bun', top: '#8e5ba8', bottom: '#5a3d6e', hanbok: true },
  shop: { hair: '#3a2a20', style: 'perm', top: '#d9534f', bottom: '#4a4a4a', apron: true },
  grandpa: { hair: '#bdbdbd', style: 'flatcap', cap: '#6b5a45', top: '#5a7a5a', bottom: '#3d3d3d' },
  bigdad: { hair: '#9a9a9a', style: 'short', top: '#2f3e66', bottom: '#2a2a2a', glasses: true },
  bigmom: { hair: '#2e1f18', style: 'perm', top: '#9b2d3a', bottom: '#4a2a30', hanbok: true },
  aunt: { hair: '#4a2f22', style: 'bob', top: '#3f8f6b', bottom: '#2f4a3f' },
  uncle: { hair: '#1f1712', style: 'short', top: '#c9a03a', bottom: '#4a3b2a' },
  cousin: { hair: '#1f1712', style: 'bob', top: '#1a9aa8', bottom: '#2f3a4a' },
};

/* ================= 인물 ================= */
const NPC = {
  ijang: { name: '이장님', role: '마을 어귀', look: LOOKS.ijang },
  granny: { name: '정자 할머니', role: '정자 그늘', look: LOOKS.granny },
  shop: { name: '구멍가게 사장님', role: '가게 앞', look: LOOKS.shop },
  grandpa: { name: '옆집 할아버지', role: '감나무 집', look: LOOKS.grandpa },
  bigdad: { name: '큰아버지', role: '큰상 가운데', look: LOOKS.bigdad },
  bigmom: { name: '큰어머니', role: '큰상', look: LOOKS.bigmom },
  aunt: { name: '고모', role: '큰상', look: LOOKS.aunt },
  uncle: { name: '작은아버지', role: '큰상', look: LOOKS.uncle },
  cousin: { name: '다온', role: '사촌 · 믿을 만한 친척', look: LOOKS.cousin },
  spouse: { name: '우정', role: '배우자', look: LOOKS.spouse },
};

/* ================= 대사: 장면 1 마을 ================= */
// 카테고리: minor / jobseeker / worker / nokids / pregnant / kid1 / kids
const VILLAGE = {
  ijang: {
    minor: '어이구, 많이 컸네! 근데 키는 아직 쪼끄맣다? 공부는 잘하고?',
    jobseeker: '왔구나! 그래, 요새 뭐 하고 지내? 아직 취직 전이지?',
    worker: '회사 다닌다며? 이제 국수는 언제 먹여 줄 거여?',
    nokids: '둘이 왔네, 좋을 때다~ 근데 소식은 아직이여?',
    pregnant: '아이고 경사네! 근데 몸은 괜찮어? 나이 있으면 조심해야 혀.',
    kid1: '하나 데리고 왔구먼! 혼자 크면 외로울 텐디.',
    kids: '애들이 줄줄이네! 키우느라 등골 휘겠구먼.',
    deflect: '이장님, 마을 어귀 장승 새로 칠하셨네요? 멋져요!',
    ok: '장승? 아, 그거… 근데 내가 묻는 말엔 대답을 안 했다?',
  },
  granny: {
    minor: '아가, 이리 와 봐. 얼굴이 왜 이리 핼쑥해? 공부만 하지 말고 밥 좀 먹어.',
    jobseeker: '요즘 취직하기 어렵다며? 그래도 눈을 쪼매 낮추면 되지 않겄어?',
    worker: '좋은 사람 있으면 놓치지 말어. 다 때가 있는 법이여.',
    nokids: '아이는 빨리 가질수록 좋은 거여. 내가 다 겪어 봐서 알어.',
    pregnant: '배 모양이 딱 보니 알겠네~ 근데 그 나이에 첫애면 힘들 텐디.',
    kid1: '동생 하나 만들어 줘야지. 형제가 있어야 의지가 되지.',
    kids: { daughters: '딸만 있어서 어쩐댜. 그래도 딸이 살갑긴 하지.', sons: '아들만 있으면 집이 남아나질 않겄네!', mixed: '딸 아들 골고루네~ 그래도 하나 더 낳지 그랴?' },
    deflect: '할머니, 정자 그늘 너무 시원해요~ 무릎은 좀 괜찮으세요?',
    ok: '무릎이야 늘 아프지. 근데 말 돌리지 말고, 아까 그 얘기.',
  },
  shop: {
    minor: '학생 왔네? 군것질 말고 공부에 써야지~ 성적은 좀 올랐어?',
    jobseeker: '우리 조카는 이번에 공기업 붙었다던데, 자기는 어디 준비해?',
    worker: '연봉은 좀 올랐어? 요즘 월급쟁이들 다 힘들다더라.',
    nokids: '애 없을 때 실컷 놀아 둬! 근데 계획은 있는 거지?',
    pregnant: '예정일이 언제여? 어머, 임신하면 커피는 절대 안 돼.',
    kid1: '하나면 돈도 덜 들고 좋지~ 근데 둘째는?',
    kids: '애 키우는 데 돈 많이 들 텐데, 맞벌이는 하는 거지?',
    deflect: '사장님, 식혜 하나 주세요! 올해도 직접 담그셨어요?',
    ok: '식혜야 있지. (따르며) 근데 아까 묻는 말엔 왜 대답을 안 혀? (HP 회복)',
  },
  grandpa: {
    minor: '커서 뭐 될 거냐? 의사? 판사? 그런 걸 해야 효도하는 거다.',
    jobseeker: '공무원이 최고여. 시험 한 번 더 쳐 봐.',
    worker: '회사에서 승진은 했냐? 몇 년 차여?',
    nokids: '집은 샀냐? 집이 있어야 애도 낳지.',
    pregnant: '애 낳으면 회사는 그만둘 거지?',
    kid1: '애가 어째 좀 작다? 잘 먹여야지.',
    kids: '애들 학원은 몇 개씩 보내? 요즘은 다 보낸다던데.',
    deflect: '할아버지 감나무 올해 대풍이네요! 몇 개나 따셨어요?',
    ok: '감이야 잘 열었지. 그래서 아까 그 얘기는?',
  },
};
const VILLAGE_FOLLOW = {
  ijang: '근데 말이여, 다 너 잘되라고 하는 소리여. 어른 말 들어서 손해 볼 거 없어.',
  granny: '에휴, 내가 오래 살아 봐서 하는 말이여. 나중에 후회 말고.',
  shop: '아니 뭐, 난 걱정돼서 그러지~ 다른 집 애들은 다 잘만 하던데.',
  grandpa: '요즘 것들은 어른이 말하면 듣는 척도 안 혀. 쯧.',
};
const VILLAGE_SOFT ='왔구나! 오랜만이네. 요즘은 어떻게 지내?';
const VILLAGE_REPEAT = { ijang: '큰집은 저 개울 건너 골목 끝이여~', granny: '정자 마루에 앉아 쉬었다 가도 돼.', shop: '오가는 길에 또 들러~', grandpa: '대문은 저 위 오른쪽이여.' };

/* ================= 대사: 장면 2 큰상 ================= */
// sens: 임신·출산·자녀 관련 민감 주제(건너뛰기 설정 대상), soft: 강도 낮추기 버전
const Q = {
  minor: [
    { who: 'bigmom', text: '이번 시험은 몇 등 했니? 다온이는 네 나이 때 전교권이었는데.', soft: '요즘 공부는 할 만하니?', deflect: '큰어머니, 이 식혜 직접 만드신 거예요? 진짜 맛있어요!' },
    { who: 'bigdad', text: '커서 뭐 할 거냐? 공부 말고 딴 데 정신 팔면 큰일 난다.', soft: '장래 희망은 정했니?', deflect: '큰아버지, 요즘 등산 다니신다면서요? 어디가 제일 좋았어요?' },
    { who: 'aunt', text: '키가 아직 그것밖에 안 컸어? 우유 좀 많이 마셔라.', soft: '많이 컸네~ 밥은 잘 먹지?', deflect: '고모, 머리 바꾸셨어요? 잘 어울려요!' },
    { who: 'uncle', text: '휴대폰만 보지 말고 책 좀 읽어라. 학원은 몇 개 다니니?', soft: '요즘 학원 다니느라 바쁘지?' },
  ],
  jobseeker: [
    { who: 'bigdad', text: '그래서 취직은 언제 하는 거냐? 언제까지 준비만 할 거야?', soft: '요즘 준비는 잘 돼 가니?' },
    { who: 'bigmom', text: '지난번 시험은 붙었어? 결과는 언제 나와?', soft: '시험 준비하느라 고생 많지?' },
    { who: 'aunt', text: '옆 동네 누구네 애는 이번에 대기업 들어갔다더라. 너는?', soft: '친구들은 다들 어디 다니니?' },
    { who: 'uncle', text: '원서는 몇 군데나 넣었어? 눈을 좀 낮춰 봐라.', soft: '요즘 채용이 많이 어렵다며?' },
  ],
  worker: [
    { who: 'aunt', text: '만나는 사람은 있어? 결혼은 언제 할 거야?', soft: '요즘 좋은 사람은 있니?' },
    { who: 'bigdad', text: '월급은 얼마나 받냐? 그 회사 괜찮은 데 맞아?', soft: '회사 다닐 만하니?' },
    { who: 'bigmom', text: '더 늦기 전에 가야지. 내가 소개 한번 해 줄까?', soft: '혹시 소개받을 생각은 있니?' },
    { who: 'uncle', text: '그 회사 오래 다닐 수 있는 데야? 승진은 했고?', soft: '요즘 회사 일은 바쁘니?' },
  ],
  nokids: [
    { who: 'bigmom', sens: true, text: '애는 언제 가질 거야? 아직 소식 없어?', soft: '요즘 둘이 어떻게 지내?' },
    { who: 'aunt', sens: true, text: '더 늦기 전에 하나는 있어야지. 나이 생각해야 한다.', soft: '둘이 보기 좋다~ 계획은… 아, 내가 괜히 묻나?' },
    { who: 'bigdad', sens: true, text: '둘이 사는 것도 좋지만, 그래도 애가 있어야 집이 시끌벅적하지.', soft: '둘이 사는 재미는 어떠냐?' },
  ],
  pregnant: [
    { who: 'bigmom', sens: true, text: '예정일이 언제야? 나이가 있어서 걱정이다. 노산이면 힘들 텐데.', soft: '예정일이 언제니? 몸은 괜찮고?' },
    { who: 'aunt', sens: true, text: '배 모양 보니까 딱 알겠다. 아들이지? 그렇지?', soft: '벌써 태명은 지었어?' },
    { who: 'bigdad', sens: true, text: '임신했으면 가려 먹어야 해. 커피는 절대 안 되고, 그것도 먹지 말고….', soft: '몸조심해라. 먹고 싶은 건 없니?' },
    { who: 'uncle', sens: true, text: '애 낳으면 회사는 그만두는 거지?', soft: '출산 휴가는 잘 쓸 수 있대?' },
  ],
  kid1: [
    { who: 'bigmom', sens: true, text: '둘째는 언제 낳을 거야? 터울 너무 지면 안 좋다.', soft: '애 키우느라 정신없지?' },
    { who: 'aunt', sens: true, text: '외동이면 애가 외로워. 형제는 하나 있어야지.', soft: '아이가 많이 컸네~' },
    { who: 'bigdad', text: '애가 좀 작은 거 아니냐? 잘 먹여야지.', soft: '애가 밥은 잘 먹니?' },
  ],
  kids: [
    { who: 'bigdad', sens: true, text: '애가 몇이라고? 요즘 세상에 대단하다. 돈 많이 들겠어.', soft: '애들 키우느라 고생이 많다.' },
    { who: 'bigmom', text: '애들 데리고 오느라 늦었구나. 다음엔 일찍 와서 전 좀 부쳐라.', soft: '애들 챙겨 오느라 힘들었지?' },
  ],
  kidsMix: {
    daughters: { who: 'aunt', sens: true, text: '딸만 있으니 아들 하나 더 낳아 보지 그래?', soft: '애들이 다 야무지네~' },
    sons: { who: 'bigmom', sens: true, text: '아들만 있으면 나중에 서운하대. 딸 하나 더 있어야지.', soft: '아이들 기운이 넘치네~' },
    mixed: { who: 'uncle', sens: true, text: '딸 아들 다 있으니 금메달이네! 이제 더는 안 낳지?', soft: '애들 사이좋게 잘 지내지?' },
  },
  kid3: { who: 'uncle', sens: true, text: '셋이나? 계획한 거야, 어쩌다 그런 거야?', soft: '셋이면 집이 늘 북적이겠다.' },
  married: [
    { who: 'uncle', text: '집은 장만했냐? 요즘 집값이 장난이 아니던데.', soft: '이사 간 데는 살 만하니?' },
  ],
  general: [
    { who: 'aunt', text: '얼굴이 좀 상했다? 살이 빠졌나? 아니, 쪘나?', soft: '요즘 많이 바빴지? 얼굴 보니 반갑다.', deflect: '고모, 이 송편 모양 고모가 빚으신 거죠? 예술이에요!' },
    { who: 'bigdad', adult: true, text: '요즘 돈은 좀 모으고 있냐? 재테크는 하고?', soft: '요즘 사는 건 괜찮니?' },
    // 10대 학생에게는 재테크 대신 이 질문을 묻는다
    { who: 'bigdad', minorOnly: true, text: '방학 때는 뭐 하냐? 놀기만 하면 금방 뒤처진다.', soft: '방학 계획은 좀 세웠니?' },
    { who: 'bigmom', text: '올해도 일 다 끝나고 오는구나. 다음엔 일찍 와서 좀 거들어라.', soft: '먼 길 오느라 고생했다.' },
    { who: 'uncle', text: '다온이 좀 봐라. 얼마나 야무지냐. 너도 보고 좀 배워.', soft: '다온이랑은 자주 연락하니?' },
  ],
};
const LINES = {
  deflect: ['그나저나 올해 송편은 누가 빚었어요? 모양이 예술이네요!', '아 맞다, 다온아! 요즘 키우는 고양이 사진 있어?', '이 부침개 진짜 맛있다~ 반죽에 뭐 넣으셨어요?', '다들 이번 연휴에 어디 다녀오세요? 날씨가 진짜 좋대요.'],
  boundary: ['그 이야기는 오늘은 하지 않을게요. 맛있게 먹고 싶어서요.', '걱정해 주시는 마음은 알아요. 그 일은 제가 알아서 정할게요.', '그건 제가 편하게 말하기 어려운 이야기라서요. 다른 얘기 해요.'],
  askback: ['혹시 걱정돼서 하시는 말씀이에요? 저는 지금 제 속도로 잘 지내고 있어요.', '그 질문을 들으면 저는 조금 부담이 돼요. 어떤 게 궁금하셨어요?', '“그렇게 해야 한다”는 말씀이시죠? 저는 생각이 조금 달라요.'],
  rest: '잠깐 바람 좀 쐬고 올게요.',
  snap: ['그걸 왜 자꾸 물어보세요? 제 일은 제가 알아서 한다고요!', '아, 진짜 그만 좀 하세요! 명절마다 똑같잖아요!', '그런 건 본인 일이나 신경 쓰세요!'],
  // 반응은 '알았다' 대신 티 안 나게 서운하고 언짢은 말투로
  r_deflect: ['어? 아, 그거? (잠깐 신이 났다가) …근데 말 돌리는 솜씨는 여전하다?', '그래, 그 얘기도 좋지. (젓가락을 탁 내려놓으며) 내 얘긴 듣기 싫은가 보네.', '하하, 그렇지. 근데 너는 꼭 중요한 얘기만 나오면 딴 데로 새더라.'],
  r_deflect_meh: ['응? 아… 그래. (입꼬리만 웃는다) 대답하기 싫으면 싫다고 하지.', '그래, 뭐… 먹자, 먹어. (한숨을 길게 쉰다)'],
  r_boundary: ['그래, 그래. 이제 걱정도 마음대로 못 하는 세상이구나.', '알았다~ 네가 다 알아서 잘하겠지. 잘하겠지 뭐.'],
  r_boundary_meh: ['아니 뭐, 걱정돼서 그러지… 누가 들으면 내가 못된 소리 한 줄 알겠다.', '흠… (물을 벌컥 마신다) 그래, 하지 말자 하지 마.'],
  r_askback: ['음… 듣고 보니 내가 좀 그랬나? 근데 틀린 말은 아니잖아.', '그렇게 들렸으면 할 수 없고. 다 응원하는 뜻이었는데 서운하네.'],
  r_askback_meh: ['아니, 그냥 물어본 거지 뭐…. 요새는 묻지도 못하겠네.', '요즘 애들은 말도 참… (혀를 찬다) 아니다, 됐다.'],
  // 대답이 끝나도 한 번 더 이어지는 잔소리
  jab: ['아니 내가 뭐 틀린 말 했나? 다 너 잘되라고 하는 소리지.', '요즘 애들은 어른 말을 잔소리로만 들어요, 아주.', '(혼잣말처럼) 우리 땐 그런 건 상상도 못 했는데….', '말이 나와서 말인데, 그러니까 내 말은 말이다….', '서운하다, 서운해. 걱정해 주는 사람한테.', '그래도 명절에 이런 얘기 아니면 언제 하니?'],
  r_snap: ['…뭐, 뭐라고? (큰상 위에 정적이 흐른다)', '아니, 얘가 오늘 왜 이래? (모두 젓가락을 멈춘다)', '(고모가 들고 있던 송편이 데구루루 굴러간다)'],
  r_rest: ['어, 그래. 천천히 다녀와라. (얘기하다 말고 가네…)', '그래, 바람 좀 쐬고 와. 다녀와서 마저 하자.'],
  ally_spouse: ['(우정이 당신을 한번 보고) 그 이야기는 저희 둘이 함께 정할 일이라서요. 대신 저희 지난달 여행 사진 보실래요?', '(우정이 당신 손을 잡는다) 저희는 지금 충분히 잘 지내고 있어요. 걱정은 감사히 받을게요.', '(우정) 그 얘기는 저희가 이미 같이 정했어요. 오늘은 맛있게 먹고 싶어요.'],
  ally_cousin: ['(다온이 끼어든다) 에이~ 그런 건 본인이 제일 잘 알죠! 대신 제 얘기 들어 보실래요? 저 요즘 수영 배워요!', '(다온) 큰상에서 그런 얘기하면 소화 안 돼요~ 이 전이나 드세요!', '(다온) 저도 그 질문 받으면 진짜 싫던데요? 우리 다른 얘기해요.'],
  r_ally: ['하하, 그래 그래. (웃는데 눈은 안 웃는다) 둘이 아주 한편이네.', '아이고, 알았다 알았다. 나만 나쁜 사람이지 뭐.', '그래, 내가 괜한 소리 했나 보다. 다들 나만 보고 그래.'],
  // 대답 대신 부침개를 먹을 때 친척 반응. 잔소리는 끝나지 않는다
  jeon: ['(대답 대신 부침개를 한 입 크게 문다)', '(말없이 부침개를 하나 더 집는다)', '(우물우물… 입이 꽉 차서 대답을 못 한다)', '(부침개를 간장에 콕 찍어 입에 넣는다)'],
  r_jeon: ['(빤히 보며) 그래, 먹어라 먹어. 근데 내 말은 듣고 있니?', '입에 넣느라 대답도 못 하는구나. 천천히 먹어, 체할라. 그래서?', '(접시를 밀어 주며) 많이 먹어라. 그래서 아까 그 얘기 말이다…', '살 좀 붙겠다~ 근데 대답은 언제 하니?', '부침개는 도망 안 간다. 내 질문도 안 가고.'],
  // 고구마 배우자: 내 대답을 뒤집고 친척 편을 든다
  sp_goguma: ['(우정) 에이~ 말씀이 맞지 뭐. 얘가 원래 고집이 좀 세요. 호호.', '(우정) 저도 맨날 그 얘기 하는데 들은 척도 안 해요. 어르신이 좀 따끔하게 말씀해 주세요.', '(우정) 아유, 얘가 말을 저렇게 해도 속은 안 그래요~ 내년엔 꼭 좋은 소식 들려드릴게요!', '(우정) 너는 왜 어른들 말씀을 그렇게 받아? 걱정돼서 그러시는 거잖아.', '(우정) 사실 저희도 그 문제로 요즘 좀 싸워요~ (당신만 빼고 모두 웃는다)'],
  r_goguma: ['봐라, 우정이도 그러잖니. 역시 배우자가 사람 보는 눈이 있어.', '그렇지? 우정이는 말이 통하네. 너도 좀 보고 배워라.', '아이고, 우정이밖에 없다. 네가 복 받은 줄 알아.'],
  // 보통 배우자: 대부분 가만히 있다
  sp_normal: ['(우정은 조용히 식혜만 마신다)', '(우정이 슬쩍 시선을 피하며 나물을 집는다)', '(우정) …아, 이 잡채 맛있네요.'],
  // 사이다 배우자: 속 시원하게 내 편을 든다
  sp_cider: ['(우정이 젓가락을 탁 내려놓는다) 그 얘긴 저희 둘이 알아서 할게요. 명절에 그런 말씀은 서로 속상하잖아요.', '(우정) 저희 지금 충분히 잘 지내고 있어요. 걱정은 감사히 받을게요. 대신 저희 여행 사진 보실래요?', '(우정) 그런 질문은 이제 그만하셔도 돼요. 저는 이 사람 선택 다 믿어요.', '(우정) 어르신 때랑 지금은 많이 달라요~ 저희 속도대로 갈게요. 자, 부침개 드세요!'],
};

/* ================= 상태 ================= */
const setup = { gender: null, marital: null, spouse: null, status: null, mix: null, soft: false, skipFamily: false };
const opts = { caption: true, defense: true };
let state = null;
let muted = false;
let bgmOn = true;
try { muted = localStorage.getItem('jansori-muted') === '1'; bgmOn = localStorage.getItem('jansori-bgm') !== '0'; } catch (e) { /* 저장소 차단 시 기본값 */ }

function category() {
  if (setup.marital === 'single') return setup.status || 'worker';
  if (setup.status === 'nokids' || setup.status === 'pregnant' || setup.status === 'kid1') return setup.status;
  return 'kids';
}
const isMarried = () => setup.marital === 'married';
const kidCount = () => ({ kid1: 1, kid2: 2, kid3: 3 }[setup.status] || 0);
function playerLook() {
  const base = setup.gender === 'female' ? LOOKS.female : setup.gender === 'male' ? LOOKS.male : LOOKS.neutral;
  return Object.assign({}, base, setup.status === 'minor' ? { scale: .86 } : {});
}
function kidLooks() {
  const n = kidCount();
  if (n === 1) return [LOOKS.kid];
  const out = [];
  for (let i = 0; i < n; i++) {
    if (setup.mix === 'daughters') out.push(LOOKS.daughter);
    else if (setup.mix === 'sons') out.push(LOOKS.son);
    else out.push(i % 2 ? LOOKS.son : LOOKS.daughter);
  }
  return out;
}
const ally = () => (isMarried() ? NPC.spouse : NPC.cousin);
const PLAYER = () => ({ name: '나', role: '플레이어', look: playerLook() });

/* ================= 픽셀 그리기 ================= */
// 12×16 픽셀 인물. (cx, by) = 발밑 중앙
function drawPerson(c, cx, by, L, o = {}) {
  const dir = o.dir || 'down', f = o.frame || 0, s = (o.scale || 1) * (L.scale || 1);
  c.save();
  c.translate(Math.round(cx), Math.round(by));
  c.scale(s, s);
  c.translate(-6, -16);
  const P = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(6, 15.6, 5, 1.6, 0, 0, Math.PI * 2); c.fill();
  const shoe = '#3a2a22';
  if (!o.seated) {
    const l = f === 1 ? -1 : 0, r = f === 2 ? -1 : 0;
    P(3, 12 + l, 2, 3, L.bottom); P(7, 12 + r, 2, 3, L.bottom);
    P(3, 15 + l, 2, 1, shoe); P(7, 15 + r, 2, 1, shoe);
  } else {
    P(2, 13, 8, 2, L.bottom);
  }
  const bw = o.belly ? 10 : 8, bx = o.belly ? 1 : 2;
  P(bx, 8, bw, 5, L.top);
  if (o.belly) P(3, 10, 6, 2, shade(L.top, .15));
  P(bx - 1, 8, 1, 4, L.top); P(bx + bw, 8, 1, 4, L.top);
  const handY = o.wave ? 6 : 12;
  P(bx - 1, handY, 1, 1, SKIN); P(bx + bw, o.waveR ? 6 : 12, 1, 1, SKIN);
  if (L.hanbok && dir !== 'up') { P(4, 8, 4, 1, '#fffaf0'); P(6, 9, 1, 2, '#c0392b'); }
  if (L.apron && dir !== 'up') P(3, 9, 6, 4, '#f4f1ea');
  // 머리
  P(3, 2, 6, 6, SKIN); P(2, 3, 8, 4, SKIN);
  const h = L.hair;
  if (dir === 'up') {
    if (L.style === 'bald') { P(2, 3, 8, 3, SKIN); P(2, 4, 8, 2, h); }
    else if (L.style === 'cap' || L.style === 'flatcap') { P(2, 1, 8, 3, L.cap); P(2, 4, 8, 3, h); }
    else P(2, 1, 8, 6, h);
    if (L.style === 'long') P(2, 7, 8, 3, h);
    if (L.style === 'bun') P(4, -1, 4, 2, h);
    if (L.style === 'pigtails') { P(0, 3, 2, 3, h); P(10, 3, 2, 3, h); }
  } else {
    let ex1 = 4, ex2 = 7;
    if (dir === 'left') { ex1 = 3; ex2 = 6; } else if (dir === 'right') { ex1 = 5; ex2 = 8; }
    P(ex1, 5, 1, 1, '#2a1a12'); P(ex2, 5, 1, 1, '#2a1a12');
    if (dir === 'down') { P(3, 6, 1, 1, '#f4a3a3'); P(8, 6, 1, 1, '#f4a3a3'); P(5, 7, 2, 1, o.mouth || '#c0605a'); }
    switch (L.style) {
      case 'long': P(2, 1, 8, 2, h); P(3, 3, 6, 1, h); P(2, 3, 1, 7, h); P(9, 3, 1, 7, h); break;
      case 'bob': P(2, 1, 8, 2, h); P(3, 3, 6, 1, h); P(2, 3, 1, 4, h); P(9, 3, 1, 4, h); break;
      case 'bun': P(2, 1, 8, 2, h); P(2, 3, 1, 2, h); P(9, 3, 1, 2, h); P(4, -1, 4, 2, h); break;
      case 'perm': P(2, 1, 8, 2, h); P(1, 2, 1, 3, h); P(10, 2, 1, 3, h); P(3, 0, 2, 1, h); P(7, 0, 2, 1, h); P(2, 3, 8, 1, h); break;
      case 'cap': P(2, 1, 8, 2, L.cap); P(2, 3, 9, 1, shade(L.cap, .3)); P(2, 4, 1, 2, h); P(9, 4, 1, 2, h); break;
      case 'flatcap': P(2, 1, 8, 2, L.cap); P(1, 3, 10, 1, shade(L.cap, .3)); P(2, 4, 1, 2, h); P(9, 4, 1, 2, h); break;
      case 'bald': P(2, 4, 1, 2, h); P(9, 4, 1, 2, h); break;
      case 'pigtails': P(2, 1, 8, 2, h); P(3, 3, 6, 1, h); P(0, 3, 2, 3, h); P(10, 3, 2, 3, h); break;
      default: P(2, 1, 8, 2, h); P(3, 3, 6, 1, h); P(2, 3, 1, 2, h); P(9, 3, 1, 2, h);
    }
    if (L.glasses) { P(3, 5, 2, 1, 'rgba(30,30,40,.75)'); P(7, 5, 2, 1, 'rgba(30,30,40,.75)'); P(5, 5, 2, 1, '#333'); }
    if (L.ribbon) { P(8, 0, 3, 1, '#e74c3c'); P(9, 1, 1, 1, '#e74c3c'); }
  }
  c.restore();
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = v => Math.round(v * (1 - k));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function blob(c, cx, cy, r, col) {
  c.fillStyle = col;
  for (let dy = -r; dy <= r; dy++) { const w = Math.round(Math.sqrt(r * r - dy * dy)); c.fillRect(Math.round(cx - w), Math.round(cy + dy), w * 2, 1); }
}
function drawFace(canvas, L) {
  const c = canvas.getContext('2d');
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.save(); c.scale(2.6, 2.6); drawPerson(c, 6.2, 16, Object.assign({}, L, { scale: 1 }), { dir: 'down' }); c.restore();
}

/* ================= 공통 UI ================= */
function renderSources() {
  document.querySelectorAll('.source-list').forEach(ul => {
    ul.innerHTML = '';
    SOURCES.forEach(([t, u]) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.textContent = t;
      li.appendChild(a); ul.appendChild(li);
    });
  });
}
const screens = ['scrTitle', 'scrSetup', 'scrGame', 'scrEnd'];
function show(id) {
  screens.forEach(s => { $('#' + s).hidden = s !== id; });
  const top = $('#app').getBoundingClientRect().top + window.scrollY - 8;
  if (window.scrollY > top) window.scrollTo({ top, behavior: 'auto' });
}

/* 소리: Web Audio 짧은 신호음 + 자막 */
let actx = null;
const SFX = {
  talk: [[660, .04]], select: [[523, .05], [784, .07]], eat: [[392, .06], [523, .06], [659, .09]],
  warn: [[330, .12], [262, .18]], door: [[130, .2], [98, .3]], good: [[523, .07], [659, .07], [784, .12]],
  bad: [[300, .1], [220, .16]], water: [[880, .05], [660, .08]], breath: [[262, .4], [196, .5]], dish: [[1200, .03], [900, .04]],
};
const CAP = {
  select: '띠링', eat: '냠냠 · 부침개 먹는 소리', warn: '삐삐 · 경고음', door: '끼이익 · 대문 여는 소리', good: '짠! · 성공 효과음',
  bad: '뿌우 · 아쉬운 효과음', water: '꿀꺽 · 물 마시는 소리', breath: '후우 · 숨 고르는 소리', dish: '달그락 · 그릇 소리',
  flip: '와장창 · 큰상 엎어지는 소리', whoosh: '휘이잉 · 큰상이 천천히 들리는 소리',
};
let capTimer = 0;
let audioUnlocked = false;
function audio() {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended' && !document.hidden) actx.resume();
    return actx;
  } catch (e) { return null; }
}
function sfx(kind) {
  if (opts.caption && CAP[kind]) {
    const el = $('#caption');
    el.textContent = '🔈 ' + CAP[kind]; el.hidden = false;
    clearTimeout(capTimer); capTimer = setTimeout(() => { el.hidden = true; }, 1600);
  }
  if (muted || !audioUnlocked) return;
  const c = audio(); if (!c) return;
  try {
    let t = c.currentTime;
    if (kind === 'flip') { crash(t); return; }
    if (kind === 'whoosh') { whoosh(t); return; }
    SFX[kind].forEach(([f, d]) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = kind === 'breath' ? 'sine' : 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(.06, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + .02); t += d;
    });
  } catch (e) { /* 오디오 미지원 */ }
}
function setMuted(v) {
  muted = v;
  const b = $('#btnMute');
  b.textContent = v ? '🔇' : '🔊';
  b.setAttribute('aria-pressed', String(v));
  b.setAttribute('aria-label', v ? '소리 켜기' : '소리 끄기');
  try { localStorage.setItem('jansori-muted', v ? '1' : '0'); } catch (e) { /* 무시 */ }
  syncMusic();
}
function setBgm(v) {
  bgmOn = v;
  const t = $('#btnBgm'), h = $('#btnBgmHud');
  t.textContent = v ? '🎵 배경음악 끄기' : '🎵 배경음악 켜기';
  t.setAttribute('aria-pressed', String(v));
  h.textContent = v ? '🎵' : '🎶';
  h.classList.toggle('off', !v);
  h.setAttribute('aria-pressed', String(v));
  h.setAttribute('aria-label', v ? '배경음악 끄기' : '배경음악 켜기');
  try { localStorage.setItem('jansori-bgm', v ? '1' : '0'); } catch (e) { /* 무시 */ }
  syncMusic();
}

/* 배경음악: 저작권 걱정 없도록 이 게임을 위해 새로 만든 곡을 Web Audio로 직접 연주한다(음원 파일 없음)
 * main  = 경쾌한 명절 마을 테마(F장조, 132BPM)
 * ballad = 밥상 엔딩용 90년대 발라드풍 테마(C장조, 68BPM, 캐논 진행) */
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
const music = { want: 'main', track: null, gain: null, wet: null, timer: 0, next: 0, step: 0 };
let noiseBuf = null;
function voice(t, note, dur, type, vol, o = {}) {
  const c = actx, osc = c.createOscillator(), g = c.createGain();
  osc.type = type; osc.frequency.setValueAtTime(midi(note), t);
  if (o.vib) {
    const l = c.createOscillator(), lg = c.createGain();
    l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(o.vib, t + Math.min(dur, .5));
    l.connect(lg); lg.connect(osc.frequency); l.start(t); l.stop(t + dur + .1);
  }
  const a = o.a || .006, r = Math.min(o.r || .04, dur * .6);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a);
  g.gain.setValueAtTime(vol, Math.max(t + a, t + dur - r)); g.gain.linearRampToValueAtTime(.0001, t + dur);
  osc.connect(g); g.connect(o.wet && music.wet ? music.wet : music.gain);
  osc.start(t); osc.stop(t + dur + .05);
}
function noise(t, dur, vol, hp, dest) {
  const c = actx;
  if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = hp;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest || music.gain); s.start(t); s.stop(t + dur + .02);
}
function kick(t, vol) {
  const c = actx, o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + .12);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .16);
  o.connect(g); g.connect(music.gain); o.start(t); o.stop(t + .2);
}
function crash(t) {
  // 슬로모션처럼 낮고 길게 늘어진 '쿵' + 그릇이 흩어지는 소리
  const c = actx, o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(24, t + 1.4);
  g.gain.setValueAtTime(.55, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.6);
  o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + 1.7);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.connect(c.destination);
  noise(t, 2.2, .3, 120, lp);
  for (let i = 0; i < 7; i++) noise(t + .25 + i * .22 + Math.random() * .08, .3, .07, 1800 + i * 250, lp);
}
function whoosh(t) {
  // 큰상이 천천히 들리는 바람 소리(대역 필터를 쓸어 올린다)
  const c = actx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  if (!noiseBuf) noise(t, .001, .0001, 100, c.destination);
  s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.2;
  f.frequency.setValueAtTime(200, t); f.frequency.exponentialRampToValueAtTime(900, t + 2.5); f.frequency.exponentialRampToValueAtTime(260, t + 5);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + 1.6); g.gain.linearRampToValueAtTime(0, t + 5);
  s.connect(f); f.connect(g); g.connect(c.destination); s.start(t); s.stop(t + 5.1);
}
// 피아노 비슷한 소리(배음 몇 개 + 자연 감쇠)
function piano(t, note, vol, dur, wet) {
  const c = actx;
  [[1, 'sine', 1], [2, 'triangle', .22], [3, 'sine', .07]].forEach(([m, type, a]) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = midi(note) * m;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * a, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur / m);
    o.connect(g); g.connect(wet && music.wet ? music.wet : music.gain); o.start(t); o.stop(t + dur / m + .05);
  });
}
// 현악 패드(톱니파 두 개를 살짝 어긋나게 + 저역 필터, 천천히 차오르고 사라진다)
function strings(t, notes, dur, vol) {
  const c = actx;
  notes.forEach(n => [-8, 8].forEach(det => {
    const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = midi(n); o.detune.value = det;
    f.type = 'lowpass'; f.frequency.value = 850;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 1.6); g.gain.setValueAtTime(vol, t + dur - .4); g.gain.linearRampToValueAtTime(.0001, t + dur + 1.2);
    o.connect(f); f.connect(g); g.connect(music.wet || music.gain); o.start(t); o.stop(t + dur + 1.3);
  }));
}
let irBuf = null;
function impulse(c) {
  // 넓은 홀 잔향(합성 임펄스 응답)
  if (irBuf) return irBuf;
  const len = Math.round(c.sampleRate * 3.8), b = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8); }
  return (irBuf = b);
}
const TRACKS = {
  main: {
    bpm: 132,
    chords: [[41, [65, 69, 72]], [48, [64, 67, 72]], [50, [65, 69, 74]], [46, [65, 70, 74]], [41, [65, 69, 72]], [48, [64, 67, 72]], [46, [65, 70, 74]], [48, [64, 67, 70]]],
    mel: [[72, 0, 69, 72, 74, 72, 69, 0], [67, 0, 64, 67, 69, 67, 64, 0], [69, 0, 65, 69, 72, 0, 74, 72], [70, 69, 67, 65, 67, 0, 0, 0],
      [72, 0, 69, 72, 77, 0, 76, 74], [72, 0, 67, 0, 76, 74, 72, 0], [74, 72, 70, 69, 70, 72, 74, 0], [72, 0, 0, 76, 77, 0, 0, 0]],
    play(i, t, sd) {
      const bar = Math.floor(i / 8) % 8, s = i % 8, [root, ch] = this.chords[bar], n = this.mel[bar][s];
      if (n) { voice(t, n, sd * .8, 'square', .04); voice(t, n + 12, sd * .5, 'triangle', .02); }
      if (s % 2 === 0) voice(t, s % 4 === 0 ? root : root + 7, sd * .9, 'triangle', .13);
      else ch.forEach(m => voice(t, m - 12, sd * .45, 'square', .012));
      if (s === 0 || s === 4) kick(t, .35);
      if (s === 2 || s === 6) noise(t, .1, .09, 1800);
      noise(t, .03, s % 2 ? .02 : .035, 7000);
    },
  },
  // 아련한 단조 발라드: Am–F–C–G–Am–F–G–E7, 피아노 아르페지오 + 현악 패드 + 긴 잔향
  ballad: {
    bpm: 56,
    chords: [[45, [57, 60, 64]], [41, [57, 60, 65]], [48, [55, 60, 64]], [43, [55, 59, 62]], [45, [57, 60, 64]], [41, [53, 57, 60]], [43, [55, 59, 62]], [40, [56, 59, 62]]],
    // [음, 길이(8분음표 개수)]
    mel: [[[76, 4], [74, 2], [72, 2]], [[72, 3], [69, 1], [69, 4]], [[67, 2], [72, 2], [76, 4]], [[74, 6], [0, 2]],
      [[76, 2], [77, 2], [79, 4]], [[81, 3], [79, 1], [77, 4]], [[76, 2], [74, 2], [71, 4]], [[68, 4], [71, 2], [74, 2]]],
    play(i, t, sd) {
      const bar = Math.floor(i / 8) % 8, s = i % 8, [root, ch] = this.chords[bar];
      const intro = i < 16 && !music.looped;        // 처음 두 마디는 피아노만
      let at = 0;
      if (!intro) this.mel[bar].forEach(([n, len]) => {
        if (at === s && n) { voice(t, n, len * sd, 'sine', .085, { a: .12, r: .6, vib: 4, wet: true }); voice(t, n + 12, len * sd * .8, 'sine', .012, { a: .3, r: .6, wet: true }); }
        at += len;
      });
      const arp = [ch[0] - 12, ch[0], ch[1], ch[2], ch[0] + 12, ch[2], ch[1], ch[0]];
      piano(t, arp[s], .07, sd * 6, true);
      if (s === 0) { piano(t, root, .13, sd * 9); strings(t, ch, sd * 8, intro ? .004 : .009); }
      if (i === 63) music.looped = true;
    },
  },
};
function tick() {
  if (!music.track || !actx) return;
  const T = TRACKS[music.track], sd = 60 / T.bpm / 2;
  // 탭이 잠시 멈췄다 돌아오면 밀린 박자를 몰아서 치지 않도록 건너뛴다
  if (music.next < actx.currentTime - .2) music.next = actx.currentTime + .05;
  while (music.next < actx.currentTime + .15) {
    try { T.play(music.step, music.next, sd); } catch (e) { /* 무시 */ }
    music.next += sd; music.step = (music.step + 1) % 64;
  }
}
function setTrack(name) { music.want = name; syncMusic(); }
function syncMusic() {
  const should = audioUnlocked && bgmOn && !muted ? music.want : null;
  if (should === music.track) return;
  clearInterval(music.timer);
  if (music.gain && actx) {
    const g = music.gain; g.gain.setTargetAtTime(0, actx.currentTime, .12);
    setTimeout(() => { try { g.disconnect(); } catch (e) { /* 무시 */ } }, 1500);
  }
  music.gain = null; music.wet = null; music.track = null;
  if (!should) return;
  const c = audio(); if (!c) return;
  const g = c.createGain(), ballad = should === 'ballad';
  g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(ballad ? 1 : .6, c.currentTime + (ballad ? 2.5 : .6));
  if (ballad) {
    // 발라드는 고음을 살짝 깎아 따뜻하고 먹먹하게
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000; g.connect(lp); lp.connect(c.destination);
  } else g.connect(c.destination);
  const wet = c.createGain();
  if (ballad) {
    // 넓은 홀 잔향 + 은은한 메아리
    const cv = c.createConvolver(), wg = c.createGain(), dl = c.createDelay(1), fb = c.createGain();
    cv.buffer = impulse(c); wg.gain.value = .85; dl.delayTime.value = .52; fb.gain.value = .25;
    wet.connect(g); wet.connect(cv); cv.connect(wg); wg.connect(g); wet.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(cv);
  } else {
    const dl = c.createDelay(1), fb = c.createGain();
    dl.delayTime.value = .33; fb.gain.value = .32;
    wet.connect(g); wet.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(g);
  }
  music.gain = g; music.wet = wet; music.track = should; music.looped = false;
  music.step = 0; music.next = c.currentTime + .08;
  music.timer = setInterval(tick, 40);
  tick();
}
// 브라우저 자동 재생 정책 때문에 첫 클릭·터치·키 입력 때 소리를 켠다
function unlockAudio() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  audio();
  syncMusic();
}
['pointerdown', 'keydown', 'touchend'].forEach(ev => document.addEventListener(ev, unlockAudio, { capture: true, passive: true }));
document.addEventListener('visibilitychange', () => {
  if (!actx) return;
  if (document.hidden) actx.suspend(); else actx.resume();
});

/* ================= 캐릭터 설정 ================= */
let stepIdx = 0;
function stepsList() {
  const s = ['gender', 'marital'];
  if (isMarried()) s.push('spouse');
  s.push('status');
  if (setup.status === 'kid2' || setup.status === 'kid3') s.push('mix');
  s.push('comfort', 'summary');
  return s;
}
const LABEL = {
  gender: { female: '여성', male: '남성' },
  marital: { single: '미혼', married: '기혼' },
  spouse: { goguma: '고구마 배우자', normal: '보통 배우자', cider: '사이다 배우자' },
  status: { minor: '미성년자', jobseeker: '취업 준비 중', worker: '직장인', nokids: '자녀 없음', pregnant: '임신 중', kid1: '자녀 1명', kid2: '자녀 2명', kid3: '자녀 3명 이상' },
  mix: { daughters: '딸만', sons: '아들만', mixed: '딸과 아들' },
};
function optCard(key, value, label, sub, emoji, lookForPreview) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'opt-card';
  b.setAttribute('aria-pressed', String(setup[key] === value));
  if (lookForPreview) {
    const cv = document.createElement('canvas'); cv.width = 32; cv.height = 32; cv.setAttribute('aria-hidden', 'true');
    drawFace(cv, lookForPreview); b.appendChild(cv);
  } else if (emoji) {
    const e = document.createElement('span'); e.className = 'em'; e.textContent = emoji; e.setAttribute('aria-hidden', 'true'); b.appendChild(e);
  }
  b.appendChild(document.createTextNode(label));
  if (sub) { const s = document.createElement('small'); s.textContent = sub; b.appendChild(s); }
  b.addEventListener('click', () => {
    if (key === 'marital' && setup.marital !== value) { setup.status = null; setup.mix = null; setup.spouse = null; }
    if (key === 'status' && !/kid2|kid3/.test(value)) setup.mix = null;
    setup[key] = value;
    sfx('select');
    renderStep();
    setTimeout(() => { if (stepValid()) nextStep(); }, 220);
  });
  return b;
}
function stepValid() {
  const k = stepsList()[stepIdx];
  if (k === 'gender') return !!setup.gender;
  if (k === 'marital') return !!setup.marital;
  if (k === 'spouse') return !!setup.spouse;
  if (k === 'status') return !!setup.status;
  if (k === 'mix') return !!setup.mix;
  return true;
}
function renderStep() {
  const steps = stepsList();
  stepIdx = clamp(stepIdx, 0, steps.length - 1);
  const k = steps[stepIdx];
  const body = $('#setupBody');
  body.innerHTML = '';
  $('#stepCount').textContent = `${stepIdx + 1} / ${steps.length}`;
  $('#stepDots').innerHTML = steps.map((_, i) => `<i class="${i <= stepIdx ? 'on' : ''}"></i>`).join('');
  const grid = () => { const g = document.createElement('div'); g.className = 'opt-grid'; body.appendChild(g); return g; };
  const note = t => { const p = document.createElement('p'); p.className = 'privacy'; p.textContent = t; body.appendChild(p); };
  const H = $('#setupH');
  if (k === 'gender') {
    H.textContent = '캐릭터 외형을 골라 주세요';
    const g = grid();
    g.append(optCard('gender', 'male', '남성', null, null, LOOKS.male), optCard('gender', 'female', '여성', null, null, LOOKS.female));
    note('성별은 캐릭터 외형에만 쓰여요. 잔소리 강도나 능력치는 모두 똑같아요.');
  } else if (k === 'marital') {
    H.textContent = '결혼 여부는요?';
    const g = grid();
    g.append(optCard('marital', 'single', '미혼', null, '🙋'), optCard('marital', 'married', '기혼', '배우자와 함께 가요', '💑'));
  } else if (k === 'spouse') {
    H.textContent = '배우자 우정은 어떤 사람인가요?';
    const g = grid();
    g.append(optCard('spouse', 'goguma', '고구마 배우자', '옆에서 속 터지는 말로 뒤집어요 · 어려움', '🍠'),
      optCard('spouse', 'normal', '보통 배우자', '대부분 끼어들지 않아요 · 보통', '😶'),
      optCard('spouse', 'cider', '사이다 배우자', '속 시원하게 내 편을 들어요 · 쉬움', '🥤'));
    note('배우자 성향은 큰집 큰상에서의 난이도를 바꿔요.');
  } else if (k === 'status') {
    H.textContent = isMarried() ? '지금 우리 집은요?' : '요즘 나는요?';
    const g = grid();
    if (!isMarried()) g.append(optCard('status', 'minor', '미성년자', '학생', '🎒'), optCard('status', 'jobseeker', '취업 준비 중', null, '📚'), optCard('status', 'worker', '직장인', null, '💼'));
    else g.append(optCard('status', 'nokids', '자녀 없음', null, '🏡'), optCard('status', 'pregnant', '임신 중', null, '🤰'),
      optCard('status', 'kid1', '자녀 1명', null, '🧒'), optCard('status', 'kid2', '자녀 2명', null, '👧🧒'), optCard('status', 'kid3', '자녀 3명 이상', null, '👨‍👩‍👧‍👦'));
  } else if (k === 'mix') {
    H.textContent = '아이들은요?';
    const g = grid();
    g.append(optCard('mix', 'daughters', '딸만', null, '👧'), optCard('mix', 'sons', '아들만', null, '👦'), optCard('mix', 'mixed', '딸과 아들', null, '👧👦'));
  } else if (k === 'comfort') {
    H.textContent = '편하게 플레이하기';
    const box = document.createElement('div'); box.className = 'opt-box';
    box.innerHTML = `<label class="opt"><input type="checkbox" id="cSoft"> 잔소리 강도 낮추기 <small>(질문이 순해지고 스트레스가 덜 올라요)</small></label>` +
      (isMarried() ? `<label class="opt"><input type="checkbox" id="cSkip"> 임신·출산·자녀 관련 질문 건너뛰기</label>` : '') +
      `<label class="opt"><input type="checkbox" id="cDef"> 방어 액션(타이밍 막기) 사용 <small>(놓쳐도 불이익 없음)</small></label>`;
    body.appendChild(box);
    const cs = $('#cSoft', box), ck = $('#cSkip', box), cd = $('#cDef', box);
    cs.checked = setup.soft; cs.addEventListener('change', () => { setup.soft = cs.checked; });
    if (ck) { ck.checked = setup.skipFamily; ck.addEventListener('change', () => { setup.skipFamily = ck.checked; }); }
    cd.checked = opts.defense; cd.addEventListener('change', () => { opts.defense = cd.checked; });
    note('게임 중에도 ⚙️ 설정과 대화창의 “이 주제 건너뛰기”로 바꿀 수 있어요.');
  } else {
    H.textContent = '이렇게 출발할까요?';
    const wrap = document.createElement('div'); wrap.className = 'summary';
    const cv = document.createElement('canvas'); cv.width = 48; cv.height = 48; cv.setAttribute('aria-hidden', 'true');
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    c.save(); c.scale(2, 2);
    const kids = kidLooks();
    const people = [playerLook()].concat(isMarried() ? [LOOKS.spouse] : [], kids);
    const gap = 22 / people.length;
    people.forEach((L, i) => drawPerson(c, 2 + gap / 2 + i * gap, 21, L, { scale: people.length > 2 ? .75 : 1 }));
    c.restore();
    wrap.appendChild(cv);
    const dl = document.createElement('dl');
    const rows = [['외형', LABEL.gender[setup.gender]], ['결혼 여부', LABEL.marital[setup.marital]]];
    if (isMarried()) rows.push(['배우자 성향', LABEL.spouse[setup.spouse]]);
    rows.push(['상황', LABEL.status[setup.status]]);
    if (setup.mix) rows.push(['아이들', LABEL.mix[setup.mix]]);
    rows.push(['편의 설정', [setup.soft ? '강도 낮춤' : '보통 강도', setup.skipFamily ? '자녀 질문 건너뜀' : null, opts.defense ? '방어 액션 켬' : '방어 액션 끔'].filter(Boolean).join(' · ')]);
    if (isMarried()) rows.push(['함께 가는 사람', '배우자 우정' + (kidCount() ? ` · 아이 ${kidCount()}명` : '')]);
    else rows.push(['든든한 편', '사촌 다온 (큰집에 있어요)']);
    rows.forEach(([a, b]) => { const dt = document.createElement('dt'); dt.textContent = a; const dd = document.createElement('dd'); dd.textContent = b; dl.append(dt, dd); });
    wrap.appendChild(dl);
    body.appendChild(wrap);
    note('🔒 이 설정은 지금 브라우저 안에서만 쓰이고 저장하거나 전송하지 않아요.');
    const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'btn ghost'; edit.textContent = '✏️ 수정하기';
    edit.addEventListener('click', () => { stepIdx = 0; renderStep(); });
    body.appendChild(edit);
  }
  const next = $('#btnSetupNext');
  next.disabled = !stepValid();
  next.textContent = k === 'summary' ? '게임 시작 ▶' : '다음 →';
  $('#btnSetupBack').textContent = stepIdx === 0 ? '← 처음으로' : '← 이전';
}
function nextStep() {
  if (!stepValid()) return;
  const steps = stepsList();
  if (steps[stepIdx] === 'summary') { startGame(); return; }
  stepIdx++; renderStep();
  const first = $('#setupBody button, #setupBody input');
  if (first) first.focus({ preventScroll: true });
}

/* ================= 게임 상태 · 게이지 ================= */
function newState() {
  return {
    scene: 'village', st: Object.assign({}, START), ended: false, busy: false,
    soft: setup.soft, skipFamily: setup.skipFamily,
    count: { deflect: 0, boundary: 0, askback: 0, help: 0, rest: 0, snap: 0, short: 0, eat: 0 },
    support: 0, helpCount: 0, allyOffers: 0, combo: 0, restUsed: 0, breathers: 0, warned: {}, talked: {}, rested: false,
    qi: 0, qn: QUESTION_COUNT, speaker: null, eatAnim: 0, flip: null, flipArm: 0,
  };
}
const STAT_LABEL = { hp: 'HP', rep: '평판', wt: '몸무게', stress: '스트레스', cheer: '응원' };
// 받침 유무에 따라 '로/으로'를 붙인다(ㄹ 받침은 '로')
function ro(word) {
  const last = word[word.length - 1];
  // 숫자는 읽는 소리 기준: 영·삼·육은 받침이 있어 '으로'
  if (/[0-9]/.test(last)) return word + ('036'.includes(last) ? '으로' : '로');
  const c = word.charCodeAt(word.length - 1) - 0xAC00;
  if (c < 0 || c > 11171) return word + '로';
  const jong = c % 28;
  return word + (jong === 0 || jong === 8 ? '로' : '으로');
}
// HP 감소·평판 하락·몸무게 증가는 원인과 함께 알림창으로 알린다
const NOTICE_DEFAULT = { hp: '스트레스 증가', rep: '친척들의 반응', wt: '음식 섭취' };
function noticeFor(k, diff, cause) {
  // 스트레스는 원인을 따로 넘긴 경우(연속 잔소리 등)에만 알린다
  if (k === 'stress') { if (cause && diff > 0) notice(`😣 ${ro(cause)} 스트레스가 ${diff} 올랐다.`, 'stress'); return; }
  if (!NOTICE_DEFAULT[k]) return;
  const why = ro(cause || NOTICE_DEFAULT[k]), n = Math.abs(diff);
  if (k === 'hp' && diff < 0) notice(`❤️ ${why} HP가 ${n} 감소했다.`, 'hp');
  else if (k === 'rep' && diff < 0) notice(`⭐ ${why} 평판이 ${n} 떨어졌다.`, 'rep');
  else if (k === 'wt' && diff > 0) notice(`🍳 ${why} 몸무게가 ${n}kg 늘었다.`, 'wt');
}
function notice(msg, kind, ms) {
  const box = $('#notices');
  const el = document.createElement('p');
  el.className = 'notice ' + (kind || '');
  el.textContent = msg;
  box.appendChild(el);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, ms || 3200);
}
function apply(d, why, cause) {
  if (!state || state.ended || state.flip) return;
  const s = state.st;
  let slot = 0;
  ['hp', 'rep', 'wt', 'stress', 'cheer'].forEach(k => {
    if (!d[k]) return;
    const old = s[k];
    s[k] = clamp(old + d[k], 0, 100);
    const diff = s[k] - old;
    if (!diff) return;
    noticeFor(k, diff, cause && cause[k]);
    const good = (k === 'stress' || k === 'wt') ? diff < 0 : diff > 0;
    floatText(`${STAT_LABEL[k]} ${diff > 0 ? '+' : ''}${diff}${k === 'wt' ? 'kg' : ''}`, k === 'wt' ? '' : (good ? 'pos' : 'neg'), slot++);
    const hb = { hp: '.hb-hp', rep: '.hb-rep', wt: '.hb-wt' }[k];
    if (hb) { const el = $(hb); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  });
  if (why) floatText(why, '', slot++);
  updateHUD();
  checkDanger();
  if (checkLimits()) return;
  if (s.stress >= 100) breather(false);
}
// 잔소리가 끊기지 않고 이어질수록 스트레스가 점점 더 크게 오른다. 쉬기·물 마시기·숨 고르기로 끊긴다
function chainNag() {
  state.combo = Math.min((state.combo || 0) + 1, 5);
  apply({ stress: 2 + state.combo * 2 }, '', { stress: `연속 잔소리 ×${state.combo}` });
}
function expose(base) {
  const soft = state.soft;
  // 스트레스가 쌓인 채 질문을 받으면 '휴식 부족'으로 HP가 더 깎인다
  const s = state.st.stress;
  const extra = ((s >= 60 ? 3 : 0) + (s >= 85 ? 3 : 0)) / (soft ? 2 : 1);
  apply({ stress: soft ? Math.round(base * .6) : base, hp: -(soft ? Math.round(base * .4) : Math.round(base * .8)) }, '', { hp: '스트레스 증가' });
  if (extra && !state.ended) apply({ hp: -extra }, '휴식 부족', { hp: '휴식 부족' });
}
function floatText(txt, cls, slot) {
  const hb = $('#headbars');
  const el = document.createElement('span');
  el.className = 'floater ' + cls;
  el.textContent = txt;
  const x = parseFloat(hb.style.left) || 100, y = (parseFloat(hb.style.top) || 100) - hb.offsetHeight - 8;
  el.style.left = clamp(x + (slot % 2 ? 46 : -46) * Math.ceil(slot / 2) * (slot ? 1 : 0), 50, $('#stage').clientWidth - 50) + 'px';
  el.style.top = Math.max(4, y - (slot > 2 ? 22 : 0)) + 'px';
  el.style.animationDelay = (slot * 0.08) + 's';
  $('#floaters').appendChild(el);
  setTimeout(() => el.remove(), 1700);
}
function updateHUD() {
  const s = state.st;
  $('#gStress').style.width = s.stress + '%'; $('#gStressN').textContent = s.stress;
  $('#gHp').style.width = s.hp + '%'; $('#gHpN').textContent = s.hp;
  $('#gRep').style.width = s.rep + '%'; $('#gRepN').textContent = s.rep;
  $('.g-stress').classList.toggle('hot', s.stress >= 70);
  $('#hCheer').textContent = s.cheer; $('#hWt').textContent = '+' + s.wt + 'kg';
  $('#hbHp').style.width = s.hp + '%'; $('#hbHpN').textContent = s.hp;
  $('#hbRep').style.width = s.rep + '%'; $('#hbRepN').textContent = s.rep;
  $('#hbWt').style.width = Math.min(100, s.wt / PIG_KG * 100) + '%'; $('#hbWtN').textContent = '+' + s.wt + 'kg';
  const dHp = s.hp <= DANGER.hp, dRep = s.rep <= DANGER.rep, dWt = s.wt >= DANGER.wt;
  $('.hb-hp').classList.toggle('danger', dHp); $('.hb-rep').classList.toggle('danger', dRep); $('.hb-wt').classList.toggle('danger', dWt);
  $('.g-hp').classList.toggle('hot', dHp); $('.g-rep').classList.toggle('hot', dRep);
  $('#hudStats').children[1].classList.toggle('danger', dWt);
}
function warn(msg) {
  // 위험 안내도 같은 알림창 묶음에 더 오래 띄워 겹치지 않게 한다
  notice(msg, 'warn', 5000); sfx('warn');
}
function checkDanger() {
  const s = state.st, w = state.warned;
  // 어떤 엔딩이 가까운지는 알려 주지 않는다
  if (s.hp <= DANGER.hp && !w.hp) { w.hp = 1; warn('⚠ HP가 30 이하예요! 잠깐 쉬기·정자에서 쉬기로 회복할 수 있어요.'); }
  if (s.rep <= DANGER.rep && !w.rep) { w.rep = 1; warn('⚠ 평판이 20 이하예요! 말이 계속 뾰족하면 큰일 나요.'); }
  if (s.wt >= DANGER.wt && !w.wt) { w.wt = 1; warn(`⚠ 몸무게 +${s.wt}kg! 부침개는 이제 조금만…`); }
}
function checkLimits() {
  const s = state.st;
  let key = null;
  if (s.hp <= 0) key = 'hwabyeong'; else if (s.rep <= 0) key = 'rude'; else if (s.wt >= PIG_KG) key = 'full';
  if (!key) return false;
  const msg = { hwabyeong: 'HP 0 · 스트레스 과부하', rude: '평판 0 · 큰상에 정적이…', full: `몸무게 +${PIG_KG}kg · 꿀꿀!` }[key];
  endGame(key, msg);
  return true;
}

/* ================= 엔딩 ================= */
const ENDINGS = {
  hwabyeong: { title: '홧병 엔딩', eyebrow: 'ENDING · 스트레스 과부하', text: '질문이 너무 많이 쌓였어요. HP가 바닥나 “스트레스 과부하” 상태가 되었습니다.\n당신은 조용히 일어나 마루 끝에 앉아 달을 봅니다. 오늘은 여기까지 해도 괜찮아요.\n쌓일 땐 자리를 잠시 벗어나 쉬는 것도 나를 돌보는 방법이에요. (게임 속 표현이며 실제 질병을 뜻하지 않아요.)' },
  rude: { title: '버르장머리 엔딩', eyebrow: 'ENDING · 평판 0', text: '참다 참다 던진 말이 너무 뾰족했나 봐요. 큰아버지 안경이 콧등으로 스르륵, 고모 젓가락 사이 송편이 데구루루… 큰상에 정적이 흐릅니다.\n평판은 친척들의 반응을 보여 주는 게임 수치일 뿐, 당신의 가치를 뜻하지 않아요. 다음엔 “선 긋기”처럼 단단하지만 부드러운 말로도 충분히 마음을 전할 수 있어요.' },
  full: { title: '돼지 엔딩', eyebrow: `ENDING · 몸무게 +${PIG_KG}kg`, text: '대답 대신 부침개, 또 부침개… 잔소리 한 마디에 한 장씩 먹다 보니 어느새 10kg이 불었어요! 당신은 만족스럽게 배를 통통 두드립니다. 꿀꿀.\n잔소리는 귓등으로, 고소함은 입안으로. 몸무게는 게임 속 수치일 뿐, 실제 몸이나 외모와는 상관없어요.' },
  together: { title: '서로 편이 된 엔딩', eyebrow: 'SPECIAL ENDING', text: '혼자 버티지 않았어요. 도움을 청했고, {ally}는 당신 대신 싸우는 대신 당신의 뜻을 존중하며 옆에 섰습니다.\n“그 얘기는 저희가 정할게요.” 함께 정리한 대화 덕에 큰상 분위기도 한결 부드러워졌어요.' },
  flip: { title: '밥상 엔딩', eyebrow: 'ENDING · 상 엎기 · 평판 0', text: '더는 못 참겠다! 당신이 큰상 모서리를 잡고 일어나는 순간, 모든 것이 느리게 흘러갑니다.\n허공을 나는 부침개, 빙글빙글 도는 송편, 두 손을 번쩍 든 친척들… 그리고 마루에 내려앉는 정적.\n평판은 0이 되었지만, 올 추석은 아무도 잊지 못할 거예요. (게임 속 연출일 뿐, 실제로 따라 하지 마세요!)' },
  peace: { title: '평화로운 귀가 엔딩', eyebrow: 'ENDING', text: '때론 넘기고 때론 짧게 답하며 큰상을 무사히 마쳤어요. 보름달 아래, 자신에게 편한 방식으로 명절을 마무리하고 집으로 돌아갑니다.' },
};
const PEACE_VARIANTS = {
  deflect: ['화제 전환의 달인', '감나무, 송편, 여행 이야기… 당신이 꺼낸 화제마다 대화가 새 길로 흘렀어요. 평화롭게 식사를 마치고 보름달 아래 집으로 돌아갑니다.'],
  boundary: ['단단한 경계선', '“그 이야기는 오늘 하지 않을게요.” 정중하지만 분명한 말로 선을 지켰어요. 마음이 덜 흔들린 채 귀갓길에 오릅니다.'],
  askback: ['부드러운 되묻기', '“왜 궁금하셨어요?” 부드럽게 되짚자 어른들도 자기 말을 한 번 더 돌아봤어요. 조금 달라진 공기 속에 집으로 향합니다.'],
  rest: ['내 속도로', '물 한 잔, 바람 한 번. 중간중간 쉬어 가며 자신의 속도로 명절을 보냈어요. 지치지 않고 집으로 돌아갑니다.'],
};
const CONDITIONS = {
  hwabyeong: s => s.st.hp <= 0,
  rude: s => s.st.rep <= 0,
  full: s => s.st.wt >= PIG_KG,
  together: s => s.helpCount >= SPECIAL.togetherHelp && s.support >= SPECIAL.togetherSupport,
  peace: () => true,
};
function evaluateEnding() {
  return ENDING_PRIORITY.find(k => CONDITIONS[k](state)) || 'peace';
}
async function endGame(key, msg) {
  if (state.ended) return;
  state.ended = true;
  closeDialog();
  $('#ovBreath').hidden = true;
  $('#btnFlip').hidden = true;
  await fade(msg || '명절 마무리', key === 'flip' ? 2600 : 1300);
  hideFlipLayer();
  showEnding(key || evaluateEnding());
  unfade();
}
function showEnding(key) {
  const E = ENDINGS[key];
  let title = E.title, text = E.text.replace('{ally}', isMarried() ? '배우자 우정' : '사촌 다온');
  const c = state.count;
  const restN = c.rest + (state.st && state.rested ? 1 : 0);
  if (key === 'peace') {
    const best = [['deflect', c.deflect], ['boundary', c.boundary], ['askback', c.askback], ['rest', restN]].sort((a, b) => b[1] - a[1])[0];
    if (best[1] >= 2) { title += ' · ' + PEACE_VARIANTS[best[0]][0]; text = PEACE_VARIANTS[best[0]][1]; }
  }
  $('#endEyebrow').textContent = E.eyebrow;
  $('#endH').textContent = title;
  $('#endText').textContent = text;
  const s = state.st;
  $('#endStats').innerHTML = '';
  [['❤️ HP', s.hp], ['⭐ 평판', s.rep], ['🍳 몸무게', '+' + s.wt + 'kg'], ['📣 응원', s.cheer]].forEach(([a, b]) => {
    const d = document.createElement('div'); d.innerHTML = `<small>${a}</small><b>${b}</b>`; $('#endStats').appendChild(d);
  });
  const styles = [['🔀 화제 돌리기', c.deflect], ['🚧 선 긋기', c.boundary], ['🔁 되묻기', c.askback], ['🤝 도움 요청', c.help], ['🌿 쉬어 가기', restN],
    ['⏩ 짧게 답하기', c.short], ['🥞 부침개', c.eat], ['💥 쏘아붙이기', c.snap], ['🙃 상 엎기', key === 'flip' ? 1 : 0]].filter(x => x[1] > 0);
  const max = Math.max(0, ...styles.map(x => x[1]));
  $('#endStyle').innerHTML = '';
  if (!styles.length) styles.push(['🙂 조용히 지켜보기', 1]);
  styles.forEach(([n, v]) => { const sp = document.createElement('span'); sp.textContent = `${n} ${v}`; if (v === max && max > 0) sp.className = 'top'; $('#endStyle').appendChild(sp); });
  drawEndArt(key);
  state.scene = 'ending';
  show('scrEnd');
  // 밥상 엔딩은 아련한 발라드가 이어지고, 나머지 엔딩은 경쾌한 기본 음악으로 돌아간다
  if (key !== 'flip') { sfx(key === 'hwabyeong' || key === 'rude' ? 'bad' : 'good'); setTrack('main'); }
  loadComments();
  $('#btnRetry').focus({ preventScroll: true });
}
/* 라이브리 댓글: 뉴시스 기사와 같은 설치 코드로 엔딩 화면에서만 불러온다.
 * 사이트 보안 정책(CSP) 등으로 스크립트가 막히면 빈 칸이 보이지 않도록 댓글 영역은 숨긴 채 둔다 */
let commentsLoaded = false;
function loadComments() {
  if (commentsLoaded) return;
  commentsLoaded = true;
  window.livereOptions = { refer: 'visual.newsis.com/arcade/jansori/', site: 'https://visual.newsis.com/arcade/jansori/' };
  const add = (src, onload) => { const j = document.createElement('script'); j.src = src; j.async = true; if (onload) j.onload = onload; document.body.appendChild(j); };
  add('https://101.livere.co.kr/B/passport/livere8_passport.js');
  const reveal = () => { $('#comments').hidden = false; };
  if (typeof window.LivereTower !== 'function') add('https://cdn-city.livere.com/js/embed.dist.js', reveal);
  else reveal();
}

/* ================= 대화창 ================= */
const dlg = { open: false, typing: false, timer: 0, resolve: null, full: '', buttons: [], after: null };
function say(sp, text, choices, o = {}) {
  // 상을 엎는 중에는 남은 대화가 끼어들지 않도록 멈춰 둔다
  if (state && state.flip) return new Promise(() => {});
  return new Promise(resolve => {
    const box = $('#dialog');
    dlg.open = true; dlg.resolve = resolve; dlg.full = text; dlg.buttons = [];
    box.hidden = false;
    $('#dlgName').textContent = sp.name; $('#dlgRole').textContent = sp.role || '';
    drawFace($('#dlgFace'), sp.look);
    $('#btnSkipTopic').hidden = !o.skippable;
    $('#defense').hidden = true;
    const choicesEl = $('#dlgChoices'); choicesEl.innerHTML = '';
    const textEl = $('#dlgText'); textEl.textContent = '';
    state.speaker = o.speakerId || null;
    let i = 0;
    dlg.typing = true;
    clearInterval(dlg.timer);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finish = () => {
      clearInterval(dlg.timer); dlg.typing = false; textEl.textContent = text;
      if (o.defense && opts.defense) { runDefense().then(ok => done({ value: ok })); return; }
      renderChoices(choices && choices.length ? choices : [{ label: '다음 ▶', value: 'next', next: true }]);
    };
    dlg.after = finish;
    if (reduce) finish();
    else dlg.timer = setInterval(() => {
      i += 2; textEl.textContent = text.slice(0, i);
      if (i % 8 === 0) sfx('talk');
      if (i >= text.length) finish();
    }, 32);
    function renderChoices(list) {
      list.forEach((ch, n) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'choice' + (ch.rude ? ' rude' : '') + (ch.next ? ' next' : '');
        b.innerHTML = (ch.next ? '' : `<span class="k">${n + 1}</span>`) + '<span></span>';
        const inner = b.lastChild;
        if (ch.tag) { const t = document.createElement('span'); t.className = 'tag'; t.textContent = ch.tag; inner.appendChild(t); }
        inner.appendChild(document.createTextNode(ch.label));
        b.addEventListener('click', () => { sfx('select'); done(ch); });
        choicesEl.appendChild(b); dlg.buttons.push(b);
      });
      if (!isTouch()) dlg.buttons[0].focus({ preventScroll: true });
    }
    function done(v) {
      if (dlg.resolve !== resolve) return;
      dlg.resolve = null;
      choicesEl.innerHTML = ''; dlg.buttons = [];
      resolve(v);
    }
    dlg.skip = () => done({ value: 'skip' });
  });
}
function closeDialog() {
  clearInterval(dlg.timer);
  dlg.open = false; dlg.typing = false; dlg.resolve = null; dlg.buttons = [];
  $('#dialog').hidden = true;
  if (state) state.speaker = null;
}
function finishTyping() { if (dlg.typing && dlg.after) dlg.after(); }

/* 방어 액션: 초록 칸에서 누르면 성공. 놓치거나 시간이 지나도 벌점 없음 */
const defense = { active: false, press: null };
function runDefense() {
  if (!opts.defense) return Promise.resolve(null);
  return new Promise(resolve => {
    const wrap = $('#defense'), zone = $('#defZone'), mark = $('#defMark');
    wrap.hidden = false;
    const zw = 16, zx = 15 + Math.random() * (85 - zw - 15);
    zone.style.left = zx + '%'; zone.style.width = zw + '%';
    const t0 = performance.now();
    let pos = 0, raf = 0;
    defense.active = true;
    const loop = now => {
      const t = (now - t0) / 1000;
      pos = 50 - 50 * Math.cos(t * Math.PI / .8);
      mark.style.left = pos + '%';
      if (t > 9) return end(null);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const end = ok => {
      if (!defense.active) return;
      defense.active = false; cancelAnimationFrame(raf);
      defense.press = null;
      setTimeout(() => { wrap.hidden = true; resolve(ok); }, 350);
    };
    defense.press = () => {
      const ok = pos >= zx && pos <= zx + zw;
      sfx(ok ? 'good' : 'bad');
      floatText(ok ? '🛡️ 방어 성공!' : '괜찮아요, 말은 전해졌어요', ok ? 'pos' : '', 0);
      end(ok);
    };
    $('#btnDefend').focus({ preventScroll: true });
  });
}

/* 숨 고르기 */
let breathTimer = 0;
function breather(voluntary) {
  return new Promise(resolve => {
    const ov = $('#ovBreath');
    if (!ov.hidden) { resolve(); return; }
    ov.hidden = false;
    $('#breathH').textContent = voluntary ? '잠깐 쉬기' : '잠깐, 숨 고르기';
    $('#breathMsg').textContent = voluntary
      ? '마루 끝에 나와 숨을 고릅니다. 4초 들이쉬고, 4초 내쉬고.'
      : '스트레스 게이지가 가득 찼어요. 게임 오버가 아니에요. 잠시 마당에 나와 바람을 쐽니다.';
    const btn = $('#btnBreathDone'); btn.disabled = true;
    let n = 0;
    const word = $('#breathWord'); word.textContent = '들이쉬고';
    clearInterval(breathTimer);
    breathTimer = setInterval(() => { n++; word.textContent = n % 2 ? '내쉬고' : '들이쉬고'; if (n >= 1) btn.disabled = false; }, voluntary ? 1600 : 2400);
    sfx('breath');
    btn.onclick = () => {
      clearInterval(breathTimer); ov.hidden = true;
      if (!voluntary) {
        state.breathers++;
        state.st.stress = 40; state.combo = 0;
        apply({}, '숨 고르기 완료');
      }
      resolve();
      if (dlg.buttons[0] && !isTouch()) dlg.buttons[0].focus({ preventScroll: true });
    };
    setTimeout(() => btn.focus({ preventScroll: true }), 50);
  });
}

/* 장면 전환 */
function fade(text, ms) {
  const f = $('#fader'); $('#faderText').textContent = text || ''; f.classList.add('on');
  return wait(ms || 900);
}
function unfade() { $('#fader').classList.remove('on'); }

/* ================= 캔버스 · 입력 ================= */
const stage = $('#stage'), cv = $('#cv'), ctx = cv.getContext('2d');
let zoom = 3, LW = 320, LH = 200;
const isTouch = () => stage.classList.contains('is-touch');
function resize() {
  const r = stage.getBoundingClientRect();
  if (!r.width) return;
  zoom = r.width < 560 ? 2 : Math.max(2, Math.round(r.width / 330));
  // 큰상 장면은 인물이 많아 한 단계 작게 그린다
  if (state && state.scene === 'house') zoom = Math.max(2, zoom - 1);
  LW = Math.ceil(r.width / zoom); LH = Math.ceil(r.height / zoom);
  cv.width = LW; cv.height = LH;
  ctx.imageSmoothingEnabled = false;
}
const keys = new Set();
const input = { x: 0, y: 0 };
const WALK_SPEED = 7;                                  // 모든 플레이어는 항상 달리기 속도로 이동
const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

document.addEventListener('keydown', e => {
  if (!state || (state.scene !== 'village' && state.scene !== 'house')) return;
  if ($('#scrGame').hidden || state.flip) return;
  const k = e.key, tag = (e.target.tagName || '').toLowerCase();
  if (k === 'Escape') { e.preventDefault(); toggleSettings(); return; }
  if (!$('#ovSettings').hidden || !$('#ovBreath').hidden) return;
  if (defense.active) {
    if (k === ' ' || k === 'Enter' || k === 'e' || k === 'E') { e.preventDefault(); defense.press && defense.press(); }
    return;
  }
  if (dlg.open) {
    if (dlg.typing && (k === 'Enter' || k === ' ' || k === 'e' || k === 'E')) { e.preventDefault(); finishTyping(); return; }
    if (/^[1-9]$/.test(k) && dlg.buttons[+k - 1]) { e.preventDefault(); dlg.buttons[+k - 1].click(); return; }
    if (/^Arrow/.test(k) && dlg.buttons.length) {
      e.preventDefault();
      const i = dlg.buttons.indexOf(document.activeElement);
      const d = (k === 'ArrowDown' || k === 'ArrowRight') ? 1 : -1;
      dlg.buttons[(i + d + dlg.buttons.length) % dlg.buttons.length].focus({ preventScroll: true });
      return;
    }
    if ((k === 'e' || k === 'E' || (k === 'Enter' && tag !== 'button')) && dlg.buttons.length === 1) { e.preventDefault(); dlg.buttons[0].click(); }
    return;
  }
  if (MOVE[e.code]) { e.preventDefault(); keys.add(e.code); }
  if ((k === 'e' || k === 'E' || k === 'Enter') && tag !== 'button' && state.scene === 'village') { e.preventDefault(); interact(); }
});
document.addEventListener('keyup', e => { keys.delete(e.code); });
window.addEventListener('blur', () => { keys.clear(); });

/* 터치 패드 */
(function setupTouch() {
  const pad = $('#pad'), knob = $('#knob');
  let pid = null;
  const move = e => {
    const r = pad.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const m = Math.hypot(dx, dy), max = r.width / 2 - 10;
    if (m > max) { dx *= max / m; dy *= max / m; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    const mag = Math.min(1, m / max);
    input.x = mag < .2 ? 0 : dx / (Math.hypot(dx, dy) || 1) * mag;
    input.y = mag < .2 ? 0 : dy / (Math.hypot(dx, dy) || 1) * mag;
  };
  pad.addEventListener('pointerdown', e => { pid = e.pointerId; pad.setPointerCapture(pid); move(e); e.preventDefault(); });
  pad.addEventListener('pointermove', e => { if (e.pointerId === pid) move(e); });
  const up = e => { if (e.pointerId !== pid) return; pid = null; input.x = input.y = 0; knob.style.transform = ''; };
  pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  $('#tAct').addEventListener('click', () => {
    if (dlg.open) { if (dlg.typing) finishTyping(); else if (dlg.buttons.length === 1) dlg.buttons[0].click(); return; }
    interact();
  });
  const mark = () => stage.classList.add('is-touch');
  if (window.matchMedia('(hover: none) and (pointer: coarse)').matches) mark();
  window.addEventListener('touchstart', mark, { passive: true, once: true });
})();
$('#dlgText').addEventListener('click', finishTyping);

/* ================= 장면 1: 마을 ================= */
const T = 16, MW = 36, MH = 28;
const G = { GRASS: 0, PATH: 1, WATER: 2, BRIDGE: 3, PADDY: 4, YARD: 5 };
let ground, solid, objects, npcs, player, followers, trail;
function buildMap() {
  ground = new Uint8Array(MW * MH); solid = new Uint8Array(MW * MH); objects = [];
  const fill = (x, y, w, h, t) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < MW && j < MH) ground[j * MW + i] = t; };
  const block = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < MW && j < MH) solid[j * MW + i] = 1; };
  const obj = (type, x, y, w = 1, h = 1, extra = {}) => { objects.push(Object.assign({ type, x, y, w, h }, extra)); if (extra.walk !== true) block(x, y, w, h); };
  // 길과 물
  fill(15, 0, 2, MH, G.WATER); block(15, 0, 2, MH);
  fill(0, 23, 15, 2, G.PATH); fill(15, 23, 2, 2, G.BRIDGE); for (let i = 15; i < 17; i++) for (let j = 23; j < 25; j++) solid[j * MW + i] = 0;
  fill(17, 23, 6, 2, G.PATH); fill(21, 8, 2, 17, G.PATH); fill(21, 8, 11, 2, G.PATH); fill(29, 7, 2, 1, G.PATH);
  fill(2, 12, 11, 8, G.PADDY); block(2, 12, 11, 8);
  fill(3, 7, 6, 2, G.YARD); fill(26, 4, 8, 2, G.YARD);
  // 테두리 나무
  for (let x = 0; x < MW; x++) { obj(x % 3 ? 'tree' : 'atree', x, 0); obj(x % 4 ? 'tree' : 'atree', x, MH - 1); }
  for (let y = 1; y < MH - 1; y++) { if (y !== 23 && y !== 24) obj(y % 3 ? 'tree' : 'atree', 0, y); if (y > 6) obj(y % 2 ? 'tree' : 'atree', MW - 1, y); }
  block(0, 23, 1, 2);
  // 마을 어귀
  obj('jangseung', 3, 22); obj('jangseung', 3, 25, 1, 1, { female: true }); obj('stone', 6, 21);
  obj('hay', 4, 20); obj('hay', 11, 21); obj('scare', 7, 16, 1, 1, { walk: true });
  obj('atree', 13, 21); obj('ptree', 9, 26 - 1);
  // 북서쪽 초가집
  obj('house', 4, 4, 4, 3, { roof: 'thatch' }); obj('jangdok', 9, 6); obj('ptree', 11, 3); obj('ptree', 12, 9); obj('ptree', 2, 9); obj('tree', 6, 10); obj('atree', 13, 6);
  // 개울 동쪽 골목
  obj('bigtree', 17, 7); obj('pavilion', 17, 10, 3, 2); obj('house', 17, 15, 3, 3, { roof: 'thatch' }); obj('hay', 18, 20);
  obj('house', 24, 12, 4, 3, { roof: 'tile' }); obj('shop', 24, 18, 4, 3);
  obj('ptree', 30, 12); obj('ptree', 32, 15); obj('ptree', 30, 18); obj('ptree', 33, 20); obj('ptree', 31, 23); obj('atree', 28, 25); obj('jangdok', 29, 15);
  obj('lantern', 20, 21); obj('lantern', 23, 16); obj('lantern', 20, 16); obj('lantern', 23, 11); obj('lantern', 28, 7); obj('lantern', 31, 7);
  // 큰집
  for (let x = 25; x <= 34; x++) if (x !== 29 && x !== 30) obj('wall', x, 6);
  for (let y = 1; y < 6; y++) { obj('wall', 25, y, 1, 1, { side: true }); obj('wall', 34, y, 1, 1, { side: true }); }
  obj('mansion', 26, 1, 8, 3); obj('gate', 29, 6, 2, 1);
  // NPC
  // (x, y) = 평소 자리, (bx, by) = 플레이어가 다가오면 막아서는 길 위 지점
  npcs = [
    { id: 'ijang', x: 10.5, y: 22.6, dir: 'down', bx: 11, by: 24.2 },
    { id: 'granny', x: 20.5, y: 12.8, dir: 'right', bx: 21.9, by: 13.6 },
    { id: 'shop', x: 23.5, y: 21.8, dir: 'left', bx: 21.9, by: 20.6 },
    { id: 'grandpa', x: 25.5, y: 10.8, dir: 'down', bx: 25, by: 9.2 },
  ];
  npcs.forEach(n => { n.hx = n.x; n.hy = n.y; n.hdir = n.dir; });
}
// 길을 막아설 때 먼저 건네는 말
const CALL = { ijang: '어이, 거기! 잠깐 서 봐!', granny: '아가, 아가! 이리 좀 와 봐.', shop: '어머, 이게 누구야! 잠깐만~', grandpa: '어허, 인사도 없이 그냥 지나가려고?' };
const INTERCEPT_RANGE = 3.2;
function faceTo(a, x, y) {
  const dx = x - a.x, dy = y - a.y;
  a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
}
function walkNpc(n, x, y, done) { n.walking = true; n.target = { x, y }; n.onArrive = done; }
function updateNpcs(dt) {
  npcs.forEach(n => {
    if (!n.walking) return;
    const dx = n.target.x - n.x, dy = n.target.y - n.y, d = Math.hypot(dx, dy), step = 5.5 * dt;
    if (d <= step) {
      n.x = n.target.x; n.y = n.target.y; n.walking = false; n.anim = 0;
      const cb = n.onArrive; n.onArrive = null; if (cb) cb();
    } else {
      n.x += dx / d * step; n.y += dy / d * step; n.anim = (n.anim || 0) + dt * 10;
      faceTo(n, n.target.x, n.target.y);
    }
  });
}
// 아직 인사하지 않은 이웃 근처에 오면 이웃이 길 위로 나와 막아서고 말을 건다
function checkIntercept() {
  for (const n of npcs) {
    if (state.talked[n.id] || n.walking) continue;
    const d = Math.hypot(player.x - n.bx, player.y - n.by);
    if (d > INTERCEPT_RANGE) continue;
    let tx = n.bx, ty = n.by;
    if (d < 1.1) { const hx = n.hx - player.x, hy = n.hy - player.y, m = Math.hypot(hx, hy) || 1; tx = player.x + hx / m * 1.1; ty = player.y + hy / m * 1.1; }
    state.busy = true; state.intercept = n.id;
    player.anim = 0;
    faceTo(player, tx, ty);
    sfx('select');
    const hint = $('#hint'); hint.hidden = false; hint.textContent = `🚧 ${NPC[n.id].name}이(가) 길을 막아섰어요!`;
    walkNpc(n, tx, ty, () => { faceTo(n, player.x, player.y); talkVillage(n, true); });
    return true;
  }
  return false;
}
const isSolid = (tx, ty) => tx < 0 || ty < 0 || tx >= MW || ty >= MH || solid[ty * MW + tx] === 1;
function blocked(x, y) {
  const hw = .3;
  for (const [px, py] of [[x - hw, y - .3], [x + hw, y - .3], [x - hw, y - .02], [x + hw, y - .02]]) if (isSolid(Math.floor(px), Math.floor(py))) return true;
  // 이웃이 제자리로 돌아가다 플레이어와 겹쳐도 갇히지 않도록, 멀어지는 이동은 막지 않는다
  for (const n of npcs) {
    if (n.walking) continue;
    const dn = Math.hypot(n.x - x, (n.y - y) * 1.4);
    if (dn < .62 && Math.hypot(n.x - player.x, (n.y - player.y) * 1.4) >= .62) return true;
  }
  return false;
}
function updateVillage(dt) {
  let dx = 0, dy = 0;
  keys.forEach(c => { dx += MOVE[c][0]; dy += MOVE[c][1]; });
  if (dx || dy) { const m = Math.hypot(dx, dy); dx /= m; dy /= m; } else { dx = input.x; dy = input.y; }
  const moving = Math.hypot(dx, dy) > .05;
  const sp = WALK_SPEED * dt;
  if (moving) {
    if (Math.abs(dx) > Math.abs(dy)) player.dir = dx > 0 ? 'right' : 'left'; else player.dir = dy > 0 ? 'down' : 'up';
    const nx = player.x + dx * sp, ny = player.y + dy * sp;
    if (!blocked(nx, player.y)) player.x = clamp(nx, .35, MW - .35);
    if (!blocked(player.x, ny)) player.y = clamp(ny, .4, MH - .05);
    player.anim += dt * 12;
    const last = trail[0];
    if (!last || Math.hypot(last.x - player.x, last.y - player.y) > .12) { trail.unshift({ x: player.x, y: player.y, dir: player.dir }); if (trail.length > 80) trail.pop(); }
  } else player.anim = 0;
  followers.forEach((f, i) => {
    const t = trail[Math.min(trail.length - 1, 9 + i * 7)];
    if (t) { const moved = Math.hypot(f.x - t.x, f.y - t.y) > .01; f.x = t.x; f.y = t.y; f.dir = t.dir; f.anim = moved ? player.anim : 0; }
  });
  if (checkIntercept()) return;
  // 큰집 대문 앞에 닿으면 묻지 않고 바로 들어간다
  if (player.y < 7.95 && player.x > 28.6 && player.x < 31.4) { enterGate(); return; }
  // 상호작용 안내
  const tg = nearestTarget();
  const hint = $('#hint');
  if (tg && !dlg.open) { hint.hidden = false; hint.textContent = (isTouch() ? '대화 버튼 · ' : 'E · ') + tg.label; }
  else hint.hidden = true;
}
function targets() {
  const list = npcs.map(n => ({ x: n.x, y: n.y, r: 1.5, label: NPC[n.id].name + (state.talked[n.id] ? '' : ' 💬'), fn: () => talkVillage(n) }));
  list.push({ x: 18.5, y: 12.2, r: 1.7, label: state.rested ? '정자 (이미 쉬었어요)' : '정자 마루에 앉아 쉬기 🌿', fn: restPavilion });
  return list;
}
function nearestTarget() {
  let best = null, bd = 9;
  targets().forEach(t => { const d = Math.hypot(t.x - player.x, t.y - player.y); if (d < t.r && d < bd) { bd = d; best = t; } });
  return best;
}
function interact() {
  if (!state || state.scene !== 'village' || dlg.open || state.busy || state.ended) return;
  const t = nearestTarget();
  if (t) t.fn();
}
async function talkVillage(n, intercepted) {
  state.busy = true;
  state.intercept = null;
  $('#hint').hidden = true;
  const P = NPC[n.id];
  // NPC가 플레이어를 바라보게
  faceTo(n, player.x, player.y);
  if (state.talked[n.id]) {
    await say(P, VILLAGE_REPEAT[n.id]);
    closeDialog(); state.busy = false; return;
  }
  state.talked[n.id] = true;
  const cat = category();
  let line = VILLAGE[n.id][cat];
  if (typeof line === 'object') line = line[setup.mix] || line.mixed;
  if (state.soft) line = VILLAGE_SOFT;
  if (intercepted) line = CALL[n.id] + ' ' + line;
  expose(6);
  if (state.ended) return;
  const married = isMarried();
  const c = await say(P, line, [
    { tag: '🔀 화제 돌리기', label: VILLAGE[n.id].deflect, value: 'deflect' },
    { tag: '🚧 정중하게 선 긋기', label: '그 얘기는 제가 천천히 생각해 볼게요. 명절 잘 보내세요!', value: 'boundary' },
    { tag: '⏩ 짧게 답하고 이동', label: '네, 네~ 들어가 볼게요!', value: 'short' },
    { tag: '🤝 도움 요청', label: married ? '(우정에게 눈짓) 우리 큰집에서 기다리시지?' : '(사촌 다온에게 SOS 문자를 보낸다)', value: 'help' },
    { tag: '💥 쏘아붙이기', label: '제 인생은 제가 알아서 해요! 신경 끄세요!', value: 'snap', rude: true },
  ]);
  if (state.ended) return;
  const v = c.value;
  state.count[v]++;
  if (v === 'deflect') {
    apply({ stress: -2, rep: 3, cheer: 2 });
    await say(P, VILLAGE[n.id].ok);
    if (n.id === 'shop') { apply({ hp: 6 }, '식혜 한 잔'); sfx('water'); }
  } else if (v === 'boundary') {
    apply({ stress: -3, rep: -1, cheer: 8 }, '', { rep: '정중한 선 긋기' });
    await say(P, pick(['그려, 그려. 요즘은 어른이 말도 못 혀.', '아이고~ 무서워서 무슨 말을 못 하겄네.']));
  } else if (v === 'short') {
    apply({ stress: 2, hp: -1 }, '', { hp: '서두른 대답' });
    await say(P, '…대답이 왜 그렇게 짧어? 서운하게.');
  } else if (v === 'help' && married && setup.spouse === 'goguma') {
    // 고구마 배우자는 도와 달라는 눈짓을 못 알아듣고 오히려 거든다
    await say(NPC.spouse, '(우정) 아유, 어르신 말씀이 다 맞아요~ 제가 옆에서 잘 챙길게요. 호호.');
    if (state.ended) return;
    apply({ stress: 6, hp: -3, cheer: -2 }, '배우자의 맞장구', { hp: '배우자의 맞장구' });
    if (state.ended) return;
    await say(P, '그려, 배우자가 아주 똑똑하구먼! 너도 좀 보고 배워.');
  } else if (v === 'help') {
    state.helpCount++; state.support++;
    apply({ stress: -5, cheer: 6, rep: 1 });
    if (married) await say(NPC.spouse, '어르신, 저희 큰집에서 다들 기다리셔서요! 이따 또 인사드릴게요.');
    else await say(NPC.cousin, '📱 다온: “큰집에서 다들 너 찾아! 얼른 와~” (전화를 받는 척 자리를 뜬다)');
    if (state.ended) return;
    await say(P, '어이구, 혼자선 대답도 못 하나 보네. 그려, 가 봐라.');
  } else if (v === 'snap') {
    apply({ stress: -4, rep: -16, cheer: -2 }, '', { rep: '쏘아붙인 말' });
    if (state.ended) return;
    await say(P, '…아이고, 깜짝이야. 요즘 애들은 참….');
  }
  if (state.ended) return;
  // 한 번 답해도 끝나지 않는 잔소리 2탄. 도움을 청했거나 쏘아붙였으면 생략
  if (v === 'deflect' || v === 'boundary' || v === 'short') {
    chainNag();
    if (state.ended) return;
    const c2 = await say(P, VILLAGE_FOLLOW[n.id], [
      { tag: '🙂 웃으며 넘기기', label: '하하… 네, 명심할게요.', value: 'smile' },
      { tag: '🚧 한 번 더 선 긋기', label: '말씀은 감사해요. 그래도 그건 제가 정할게요.', value: 'boundary' },
      { tag: '🏃 인사하고 자리 뜨기', label: '큰집에서 기다리셔서요! 안녕히 계세요~', value: 'leave' },
    ]);
    if (state.ended) return;
    if (c2.value === 'smile') {
      apply({ hp: -2, rep: 1 }, '', { hp: '꾹 참은 웃음' });
      if (state.ended) return;
      await say(P, '그려, 명심혀. 다 너 잘되라고 하는 소리여. 다음에 또 얘기하자고.');
      if (state.ended) return;
      chainNag();
    } else if (c2.value === 'boundary') {
      state.count.boundary++;
      apply({ cheer: 6, rep: -1 }, '', { rep: '거듭된 선 긋기' });
      if (state.ended) return;
      await say(P, '(입을 삐죽이며) 그려, 잘났다 잘났어. 어여 가 봐.');
    } else {
      await say(P, '벌써 가? 얼굴 한 번 보기 힘드네, 참.');
    }
    if (state.ended) return;
  }
  closeDialog(); state.busy = false; updateGoal();
  // 대화가 끝나면 원래 자리로 비켜 준다
  if (n.x !== n.hx || n.y !== n.hy) walkNpc(n, n.hx, n.hy, () => { n.dir = n.hdir; });
}
async function restPavilion() {
  state.busy = true;
  if (state.rested) { await say({ name: '정자', role: '마을 쉼터', look: LOOKS.granny }, '이미 한 번 쉬었어요. 큰집이 기다리고 있어요!'); closeDialog(); state.busy = false; return; }
  state.rested = true;
  await breather(true);
  state.combo = 0;
  apply({ hp: 8, stress: -12, cheer: 3 }, '정자에서 쉼');
  state.busy = false;
}
async function enterGate() {
  if (state.busy || state.ended) return;
  state.busy = true;
  keys.clear(); input.x = input.y = 0;
  $('#hint').hidden = true;
  sfx('door');
  await fade('큰집 안방 · 큰상 앞', 1100);
  startHouse();
  unfade();
}
function updateGoal() {
  if (state.scene === 'village') {
    const n = Object.keys(state.talked).length;
    $('#goalText').textContent = `큰집 대문까지 가기 · 이웃 인사 ${n}/4`;
  } else if (state.scene === 'house') {
    $('#goalText').textContent = `큰상 질문에 대응하기 (${Math.min(state.qi + 1, state.qn)}/${state.qn})`;
  }
}

/* 마을 그리기 */
function hash(x, y) { let h = x * 374761393 + y * 668265263; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967295; }
function drawTile(c, tx, ty, t, time) {
  const x = tx * T, y = ty * T, r = hash(tx, ty);
  const P = (a, b, w, h, col) => { c.fillStyle = col; c.fillRect(x + a, y + b, w, h); };
  switch (ground[ty * MW + tx]) {
    case G.PATH: P(0, 0, T, T, '#dcbc80'); if (r > .5) P(r * 12 | 0, (r * 97 % 12) | 0, 2, 1, '#c4a265'); if (r < .3) P(3, 10, 1, 1, '#c4a265'); break;
    case G.WATER: {
      P(0, 0, T, T, '#5aa9d6');
      const o = ((time * 6 + ty * 5) % 16) | 0; P((o + tx * 3) % 14, 4, 3, 1, '#9fd8f2'); P((o + 8) % 14, 11, 4, 1, '#9fd8f2');
      break;
    }
    case G.BRIDGE: P(0, 0, T, T, '#a8703f'); for (let i = 0; i < T; i += 4) P(0, i, T, 1, '#7a4a24'); P(0, 0, T, 2, '#6b3d1c'); P(0, T - 2, T, 2, '#6b3d1c'); break;
    case G.PADDY: {
      P(0, 0, T, T, '#e3b84a');
      for (let i = 1; i < T; i += 3) P(i, (i * 7 + tx) % 5 + 3, 1, 4, '#c9962e');
      const isP = (i, j) => i >= 0 && j >= 0 && i < MW && j < MH && ground[j * MW + i] === G.PADDY;
      if (!isP(tx, ty - 1)) P(0, 0, T, 2, '#8b6b3a'); if (!isP(tx, ty + 1)) P(0, T - 2, T, 2, '#8b6b3a');
      if (!isP(tx - 1, ty)) P(0, 0, 2, T, '#8b6b3a'); if (!isP(tx + 1, ty)) P(T - 2, 0, 2, T, '#8b6b3a');
      break;
    }
    case G.YARD: P(0, 0, T, T, '#ead6a8'); if (r > .7) P(5, 7, 2, 1, '#d6bf8a'); break;
    default:
      P(0, 0, T, T, r > .82 ? '#a9c55a' : '#9cc45b');
      if (r > .55) P((r * 13) | 0, (r * 51 % 13) | 0, 1, 2, '#83ab48');
      if (r < .06) { P(6, 6, 2, 2, '#f5f0e5'); P(7, 7, 1, 1, '#e9b53f'); }
      else if (r < .12) { P(4, 9, 2, 1, '#e8692a'); P(10, 4, 2, 1, '#d9822b'); }
  }
}
function drawObject(c, o, time) {
  const x = o.x * T, y = o.y * T, w = o.w * T, h = o.h * T;
  const P = (a, b, ww, hh, col) => { c.fillStyle = col; c.fillRect(Math.round(x + a), Math.round(y + b), ww, hh); };
  switch (o.type) {
    case 'tree': case 'atree': case 'ptree': {
      P(6, 8, 4, 8, '#6b4226');
      const leaf = o.type === 'atree' ? ['#c8621f', '#e08a2e', '#f0b34a'] : ['#3f6e2e', '#55883a', '#6fa14a'];
      blob(c, x + 8, y + 2, 9, leaf[0]); blob(c, x + 7, y, 7, leaf[1]); blob(c, x + 5, y - 2, 3, leaf[2]);
      if (o.type === 'ptree') [[3, 1], [11, -1], [8, 5], [13, 4], [5, -4]].forEach(([a, b]) => { P(a, b, 2, 2, '#ff7a1a'); P(a, b, 1, 1, '#ffb066'); });
      break;
    }
    case 'bigtree':
      P(5, 4, 6, 12, '#5a3820');
      blob(c, x + 8, y - 8, 16, '#4b7a34'); blob(c, x + 4, y - 12, 10, '#5f9142'); blob(c, x + 14, y - 4, 8, '#d9822b'); blob(c, x + 2, y - 16, 4, '#7bab55');
      break;
    case 'house': {
      P(2, h * .45, w - 4, h * .55, '#efe2c4');
      P(2, h * .45, w - 4, 2, '#7a4a24'); P(2, h - 2, w - 4, 2, '#7a4a24');
      for (let i = 2; i < w - 2; i += 16) P(i, h * .45, 2, h * .55, '#7a4a24');
      P(w / 2 - 6, h - 15, 12, 13, '#8b5a2b'); P(w / 2 - 1, h - 15, 1, 13, '#5a3a1a');
      P(6, h * .55, 9, 7, '#fbf6e6'); P(10, h * .55, 1, 7, '#c9b48a'); P(w - 15, h * .55, 9, 7, '#fbf6e6'); P(w - 11, h * .55, 1, 7, '#c9b48a');
      if (o.roof === 'thatch') {
        P(-3, -3, w + 6, h * .5 + 5, '#c9a25a'); P(-1, -5, w + 2, 4, '#d9b56b'); P(0, h * .5 - 1, w, 3, '#9c7a3e');
        for (let i = 0; i < w; i += 5) P(i, 2 + (i % 3), 1, h * .35, '#b08a45');
      } else {
        P(-5, h * .2, w + 10, h * .28, '#4a5568'); P(-6, h * .2 - 2, 3, 3, '#4a5568'); P(w + 3, h * .2 - 2, 3, 3, '#4a5568');
        P(1, -3, w - 2, h * .25, '#5a6578'); P(-2, -4, w + 4, 2, '#2d3748');
        for (let i = -4; i < w + 4; i += 3) P(i, h * .2 + 1, 1, h * .26, '#6b7689');
      }
      break;
    }
    case 'mansion': {
      P(0, h * .4, w, h * .6, '#efe2c4');
      P(0, h - 6, w, 6, '#a8703f'); for (let i = 0; i < w; i += 6) P(i, h - 6, 1, 6, '#7a4a24');
      for (let i = 4; i < w; i += 20) P(i, h * .4, 3, h * .6 - 6, '#8b3a1e');
      for (let i = 10; i < w - 10; i += 20) { P(i, h * .5, 10, 10, '#fbf6e6'); P(i + 5, h * .5, 1, 10, '#c9b48a'); P(i, h * .5 + 5, 10, 1, '#c9b48a'); }
      P(-8, h * .12, w + 16, h * .32, '#3d4656'); P(-10, h * .12 - 3, 4, 4, '#3d4656'); P(w + 6, h * .12 - 3, 4, 4, '#3d4656');
      P(4, -6, w - 8, h * .2, '#4b5568'); P(0, -8, w, 3, '#252c38');
      for (let i = -8; i < w + 8; i += 3) P(i, h * .12 + 1, 1, h * .3, '#566177');
      // 처마 등불
      [[16, 1], [w - 20, 1]].forEach(([a]) => { P(a, h * .44, 4, 5, '#d7282f'); P(a, h * .44 + 5, 4, 2, '#1d4f9e'); });
      break;
    }
    case 'wall':
      P(0, 4, T, 12, '#b5a990'); P(2, 7, 5, 3, '#9d9078'); P(9, 11, 5, 3, '#9d9078'); P(5, 13, 3, 2, '#c8bea8');
      P(-1, 1, T + 2, 4, '#4a5568'); P(-1, 1, T + 2, 1, '#2d3748');
      break;
    case 'gate':
      P(-2, 0, w + 4, h, '#5a3a1a'); P(1, 3, w / 2 - 2, h - 3, '#8b4a22'); P(w / 2 + 1, 3, w / 2 - 2, h - 3, '#8b4a22');
      P(w / 2 - 2, 8, 1, 3, '#e9b53f'); P(w / 2 + 1, 8, 1, 3, '#e9b53f');
      P(-6, -8, w + 12, 8, '#3d4656'); P(-8, -10, w + 16, 3, '#252c38');
      P(4, -4, 8, 3, '#fff3c4'); c.fillStyle = '#7a3b1c'; c.font = '5px sans-serif'; c.fillText('큰집', x + 5, y - 1.3);
      break;
    case 'pavilion':
      P(-2, h - 8, w + 4, 6, '#a8703f'); P(-2, h - 8, w + 4, 1, '#c98b54');
      [0, w - 3].forEach(a => P(a, 0, 3, h - 2, '#8b3a1e'));
      P(-8, -10, w + 16, 12, '#3d4656'); P(-10, -12, 4, 4, '#3d4656'); P(w + 6, -12, 4, 4, '#3d4656'); P(0, -16, w, 6, '#4b5568'); P(-2, -17, w + 4, 2, '#252c38');
      c.fillStyle = '#7a3b1c'; c.font = '5px sans-serif'; c.fillText('쉼터 정자', x + 8, y + h - 10);
      break;
    case 'shop':
      P(0, h * .35, w, h * .65, '#f3e6c8');
      P(4, h * .5, w - 8, h * .5 - 2, '#7fb7c9'); P(w / 2 - 1, h * .5, 2, h * .5 - 2, '#5a8a9a');
      P(-3, h * .22, w + 6, 6, '#d7282f'); for (let i = -3; i < w + 3; i += 6) P(i, h * .22, 3, 6, '#fff');
      P(-2, -2, w + 4, h * .26, '#4a5568');
      P(6, h * .02, w - 12, 9, '#fff3c4'); c.fillStyle = '#7a3b1c'; c.font = 'bold 7px sans-serif'; c.fillText('구멍가게', x + 9, y + h * .02 + 7.5);
      P(-6, h - 8, 7, 6, '#a8703f'); P(-5, h - 10, 2, 2, '#e74c3c'); P(-2, h - 10, 2, 2, '#e74c3c'); P(w - 1, h - 8, 7, 6, '#a8703f'); P(w, h - 10, 2, 2, '#f1c40f'); P(w + 3, h - 10, 2, 2, '#f1c40f');
      break;
    case 'jangseung':
      P(5, -10, 6, 26, '#9a6b3e'); P(4, -13, 8, 4, '#2a2a2a'); P(6, -7, 1, 2, '#2a2a2a'); P(9, -7, 1, 2, '#2a2a2a'); P(7, -3, 2, 2, '#c0392b');
      P(5, 1, 6, 1, '#2a2a2a'); P(6, 3, 4, 1, '#d7282f');
      break;
    case 'stone':
      P(0, 2, T, 14, '#9a9a8e'); P(1, 1, T - 2, 2, '#b5b5a8'); c.fillStyle = '#3a3a30'; c.font = 'bold 5px sans-serif'; c.fillText('햇살', x + 3, y + 8); c.fillText('마을', x + 3, y + 14);
      break;
    case 'hay': blob(c, x + 8, y + 10, 7, '#d9b356'); P(2, 9, 12, 1, '#b08a2e'); P(4, 4, 8, 1, '#e8cc7a'); break;
    case 'scare': P(7, -4, 2, 16, '#6b4226'); P(1, -1, 14, 2, '#6b4226'); blob(c, x + 8, y - 7, 3, '#f3d9a4'); P(4, -11, 8, 2, '#c9a25a'); P(3, 0, 10, 6, '#3a7bd5'); break;
    case 'jangdok': [[1, 6, 8], [7, 4, 9], [3, 0, 6]].forEach(([a, b, s]) => { blob(c, x + a + s / 2, y + b + 6, s / 2, '#6b3d1c'); P(a + s / 2 - 2, b + 6 - s / 2 - 1, 4, 2, '#4a2a12'); }); break;
    case 'lantern': {
      P(7, -6, 2, 22, '#4a3020'); P(3, -8, 10, 2, '#4a3020');
      const g = .5 + .3 * Math.sin(time * 3 + o.x);
      c.fillStyle = `rgba(255,190,90,${g * .35})`; c.beginPath(); c.arc(x + 4, y + 2, 7, 0, Math.PI * 2); c.fill();
      P(2, -5, 5, 4, '#1d4f9e'); P(2, -1, 5, 5, '#d7282f'); P(3, 4, 3, 1, '#e9b53f');
      break;
    }
  }
}
function drawGarland(c, time) {
  const x1 = 28 * T + 4, x2 = 31 * T + 4, yy = 7 * T - 7;
  c.strokeStyle = '#4a3020'; c.lineWidth = 1; c.beginPath(); c.moveTo(x1, yy); c.quadraticCurveTo((x1 + x2) / 2, yy + 8, x2, yy); c.stroke();
  const cols = ['#d7282f', '#e9b53f', '#2f9e6b', '#1d4f9e', '#f5f0e5'];
  for (let i = 1; i < 12; i++) {
    const t = i / 12, px = x1 + (x2 - x1) * t, py = yy + 8 * 2 * t * (1 - t) + Math.sin(time * 4 + i) * .5;
    c.fillStyle = cols[i % cols.length]; c.beginPath(); c.moveTo(px - 2, py); c.lineTo(px + 2, py); c.lineTo(px, py + 4); c.fill();
  }
}
function drawVillage(time) {
  const mapW = MW * T, mapH = MH * T;
  let camX = mapW <= LW ? (mapW - LW) / 2 : clamp(player.x * T - LW / 2, 0, mapW - LW);
  let camY = mapH <= LH ? (mapH - LH) / 2 : clamp(player.y * T - 8 - LH / 2, 0, mapH - LH);
  // 대화창이 열리면 플레이어가 대화창 위 빈 곳에 보이도록 카메라를 내린다
  const d = $('#dialog');
  if (!d.hidden) {
    const visH = d.offsetTop / (stage.clientWidth / LW);
    camY = Math.max(camY, player.y * T - 8 - visH / 2);
  }
  state.camY = state.camY == null ? camY : state.camY + (camY - state.camY) * .18;
  camX = Math.round(camX); camY = Math.round(state.camY);
  ctx.fillStyle = '#3f6e2e'; ctx.fillRect(0, 0, LW, LH);
  ctx.save(); ctx.translate(-camX, -camY);
  const x0 = Math.max(0, Math.floor(camX / T)), y0 = Math.max(0, Math.floor(camY / T));
  const x1 = Math.min(MW - 1, Math.ceil((camX + LW) / T)), y1 = Math.min(MH - 1, Math.ceil((camY + LH) / T));
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) drawTile(ctx, tx, ty, ground[ty * MW + tx], time);
  const items = [];
  objects.forEach(o => { if ((o.x + o.w + 2) * T > camX && (o.x - 2) * T < camX + LW && (o.y + o.h + 2) * T > camY && (o.y - 2) * T < camY + LH) items.push({ y: (o.y + o.h) * T - .1, draw: () => drawObject(ctx, o, time) }); });
  npcs.forEach(n => items.push({ y: n.y * T, draw: () => {
    drawPerson(ctx, n.x * T, n.y * T, NPC[n.id].look, { dir: n.dir, frame: n.walking ? (Math.floor(n.anim) % 2) + 1 : 0 });
    if (!state.talked[n.id]) { const b = Math.sin(time * 5) * 1.5; ctx.fillStyle = '#fff'; ctx.fillRect(n.x * T - 3, n.y * T - 25 + b, 7, 8); ctx.fillStyle = '#e8692a'; ctx.fillRect(n.x * T - 1, n.y * T - 24 + b, 3, 4); ctx.fillRect(n.x * T - 1, n.y * T - 19 + b, 3, 1); }
  } }));
  followers.forEach(f => items.push({ y: f.y * T - .01, draw: () => drawPerson(ctx, f.x * T, f.y * T, f.look, { dir: f.dir, frame: f.anim ? (Math.floor(player.anim) % 2) + 1 : 0 }) }));
  items.push({ y: player.y * T, draw: () => drawPerson(ctx, player.x * T, player.y * T, playerLook(), { dir: player.dir, frame: player.anim ? (Math.floor(player.anim) % 2) + 1 : 0 }) });
  items.sort((a, b) => a.y - b.y).forEach(i => i.draw());
  drawGarland(ctx, time);
  // 가을 저녁빛
  ctx.restore();
  ctx.fillStyle = 'rgba(255,170,90,.08)'; ctx.fillRect(0, 0, LW, LH);
  return { sx: (player.x * T - camX), sy: (player.y * T - camY) - 16 * (playerLook().scale || 1) };
}

/* 시작 */
function startGame() {
  state = newState();
  opts.caption = $('#optCaption').checked;
  $('#optSoft').checked = setup.soft; $('#optSkipFamily').checked = setup.skipFamily; $('#optDefense').checked = opts.defense;
  $('#optSkipFamily').closest('label').hidden = !isMarried();
  buildMap();
  player = { x: 1.6, y: 24.2, dir: 'right', anim: 0 };
  trail = [];
  followers = [];
  const fl = (isMarried() ? [LOOKS.spouse] : []).concat(kidCount() ? kidLooks() : []);
  fl.forEach((L, i) => followers.push({ x: player.x - .1 * (i + 1), y: player.y, dir: 'right', look: L, anim: 0 }));
  closeDialog();
  stage.classList.remove('in-house');
  // 지난 판에서 '진짜 엎어요?' 상태로 끝났어도 새 판은 처음 문구로 시작한다
  $('#btnFlip').hidden = true; $('#btnFlip').classList.remove('armed'); $('#btnFlip').textContent = '🙃 상 엎기';
  $('#flipFx').hidden = true; hideFlipLayer();
  $('#touch').classList.remove('off');
  $('#warn').hidden = true; $('#hint').hidden = true;
  setTrack('main');
  show('scrGame');
  resize();
  updateHUD(); updateGoal();
  fade('햇살마을 어귀 · 추석 오후', 10).then(() => wait(900)).then(unfade);
  state.scene = 'village';
}

/* ================= 장면 2: 큰상 ================= */
let seats = {};
function layoutHouse() {
  const tw = Math.min(LW * .78, 230), th = 40;
  const tx = (LW - tw) / 2;
  // 대화창이 열리면 큰상을 대화창 위로 올려 플레이어 자리가 가려지지 않게 한다
  const d = $('#dialog');
  const sc = stage.clientWidth / LW || 1;
  const avail = d.hidden ? LH : d.offsetTop / sc;
  const minTy = 30;
  const want = clamp(avail - 4 - 26 - th, minTy, Math.max(minTy, LH * .42));
  state.houseTy = state.houseTy == null ? want : state.houseTy + (want - state.houseTy) * .15;
  const ty = Math.round(state.houseTy);
  const top = ty + 2;
  seats = {
    table: { x: tx, y: ty, w: tw, h: th },
    bigmom: { x: tx + tw * .22, y: top, dir: 'down' },
    bigdad: { x: tx + tw * .5, y: top, dir: 'down' },
    aunt: { x: tx + tw * .78, y: top, dir: 'down' },
    uncle: { x: tx - 8, y: ty + th - 2, dir: 'right' },
    cousin: { x: tx + tw + 8, y: ty + th - 2, dir: 'left' },
    player: { x: tx + tw * .5, y: ty + th + 26, dir: 'up' },
    spouse: { x: tx + tw * .5 - 22, y: ty + th + 26, dir: 'up' },
  };
  kidLooks().forEach((_, i) => { if (!kidCount()) return; seats['kid' + i] = { x: tx + tw * .5 + 20 + i * 13, y: ty + th + 26, dir: 'up' }; });
}
function drawHouse(time) {
  const c = ctx;
  layoutHouse();
  const P = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  if (state.flip) {
    // 상 엎기: 카메라가 큰상 쪽으로 천천히 다가간다(위 3D 레이어와 같은 배율)
    const t = seats.table, z = 1 + .3 * easeSine(clamp((time - state.flip.t0) / 3.2, 0, 1));
    c.save(); c.fillStyle = '#e7c37a'; c.fillRect(0, 0, LW, LH);
    c.translate(t.x + t.w / 2, t.y + t.h / 2); c.scale(z, z); c.translate(-(t.x + t.w / 2), -(t.y + t.h / 2));
  }
  const wallH = Math.round(LH * .34);
  P(0, 0, LW, wallH, '#efe2c4');
  for (let i = 0; i < LW; i += 40) { P(i, 0, 3, wallH, '#8b5a2b'); }
  P(0, wallH - 4, LW, 4, '#7a4a24');
  // 병풍
  const sw = Math.min(LW * .6, 200), sx = (LW - sw) / 2, sy = 8, sh = wallH - 16;
  for (let i = 0; i < 6; i++) {
    const px = sx + i * sw / 6;
    P(px, sy, sw / 6 - 1, sh, '#f7edd5'); P(px, sy, sw / 6 - 1, 2, '#7a3b1c'); P(px, sy + sh - 2, sw / 6 - 1, 2, '#7a3b1c');
    blob(c, px + sw / 12, sy + sh * .55, Math.max(2, sw / 30), i % 2 ? '#c96d6d' : '#7da36a');
    P(px + sw / 12 - .5, sy + sh * .55, 1, sh * .35, '#6b4226');
  }
  // 창호
  if (LW > 260) [[8, 10], [LW - 48, 10]].forEach(([x, y]) => { P(x, y, 40, wallH - 22, '#fbf6e6'); for (let i = 0; i <= 40; i += 10) P(x + i, y, 1, wallH - 22, '#a8703f'); for (let j = 0; j < wallH - 22; j += 10) P(x, y + j, 40, 1, '#a8703f'); });
  // 장판
  P(0, wallH, LW, LH - wallH, '#e7c37a');
  for (let y = wallH + 12; y < LH; y += 18) P(0, y, LW, 1, '#d4ab5e');
  const tb = seats.table;
  const F = state.flip;
  // 상 엎기 진행도(0~1)와 표정
  const fp = F ? clamp((time - F.t0) / FLIP_DUR, 0, 1) : 0;
  // 친척(상 뒤)
  const drawRel = id => {
    const s = seats[id]; if (!s) return;
    const L = NPC[id].look;
    if (F) {
      // 깜짝 놀라 두 손을 번쩍 들고 몸을 젖힌다(슬로모션)
      const jump = fp > .1 ? Math.round(-Math.abs(Math.sin((time - F.t0) * .5 + s.x)) * 3) : 0;
      drawPerson(c, s.x, s.y + jump, L, { dir: s.dir, seated: true, wave: fp > .08, waveR: fp > .08, mouth: '#5a1a1a' });
      return;
    }
    const talking = state.speaker === id;
    const bob = talking ? Math.round(Math.sin(time * 10)) : 0;
    drawPerson(c, s.x, s.y + bob, L, { dir: s.dir, seated: true, mouth: talking && Math.sin(time * 14) > 0 ? '#7a2a2a' : undefined, wave: id === 'cousin' && state.allyWave > time });
    if (talking) { P(s.x - 4, s.y - 30, 9, 9, '#fff'); P(s.x - 4, s.y - 30, 9, 1, '#2a1a12'); c.fillStyle = '#e0464f'; c.fillRect(Math.round(s.x - 1), Math.round(s.y - 28), 3, 4); c.fillRect(Math.round(s.x - 1), Math.round(s.y - 23), 3, 1); }
  };
  ['bigmom', 'bigdad', 'aunt'].forEach(drawRel);
  const cx = tb.x + tb.w / 2, cy = tb.y + tb.h / 2;
  if (F) {
    // 큰상과 음식은 위의 고해상도 레이어(drawFlipReal)가 그린다
    // 옆자리·앞줄
    ['uncle', 'cousin'].forEach(drawRel);
    if (isMarried()) drawPerson(c, seats.spouse.x, seats.spouse.y, LOOKS.spouse, { dir: 'up', seated: true, wave: fp > .1, waveR: fp > .1 });
    kidLooks().forEach((L, i) => { if (!kidCount()) return; const s = seats['kid' + i]; drawPerson(c, s.x, s.y, L, { dir: 'up', seated: true, wave: true }); });
    const ps = seats.player;
    // 내가 벌떡 일어나 상을 넘기는 자세
    drawPerson(c, ps.x, ps.y - (fp < .1 ? fp * 40 : 4), playerLook(), { dir: 'up', wave: true, waveR: true });
    c.restore();
    drawFlipReal(time);
    return { sx: ps.x, sy: ps.y - 20 };
  }
  // 큰상
  P(tb.x - 4, tb.y + tb.h - 2, tb.w + 8, 6, '#6b2a14');
  P(tb.x, tb.y + tb.h + 4, 6, 8, '#6b2a14'); P(tb.x + tb.w - 6, tb.y + tb.h + 4, 6, 8, '#6b2a14');
  P(tb.x - 4, tb.y, tb.w + 8, tb.h, '#a5492a'); P(tb.x - 4, tb.y, tb.w + 8, 2, '#c8643c'); P(tb.x - 2, tb.y + 2, tb.w + 4, 1, '#8b3a1e');
  // 음식
  const dish = (x, y, r, col, rim) => { blob(c, x, y, r + 1, rim || '#f3f3f3'); blob(c, x, y, r, col); };
  dish(cx, cy, 8, '#e9c46a', '#ffffff');
  for (let i = 0; i < Math.max(0, PIG_KG - state.st.wt); i++) { const a = i * 2.4; blob(c, cx + Math.cos(a) * 4, cy + Math.sin(a) * 3 - i * .4, 3, i % 2 ? '#e2b04a' : '#f0c75a'); P(cx + Math.cos(a) * 4 - 1, cy + Math.sin(a) * 3 - i * .4, 2, 1, '#5a8a3a'); }
  dish(tb.x + tb.w * .18, cy - 6, 6, '#f5f0e5'); [[-2, -1, '#f8f8f8'], [2, 0, '#a7d08c'], [0, 2, '#f4b6c2'], [-3, 2, '#f8f8f8']].forEach(([a, b, col]) => P(tb.x + tb.w * .18 + a - 1, cy - 6 + b - 1, 3, 2, col));
  dish(tb.x + tb.w * .82, cy - 6, 6, '#fffaf1'); P(tb.x + tb.w * .82 - 4, cy - 9, 4, 4, '#d7282f'); P(tb.x + tb.w * .82 + 1, cy - 8, 4, 4, '#e9c46a');
  dish(tb.x + tb.w * .3, cy + 9, 5, '#8b5a2b'); for (let i = -3; i < 4; i += 2) P(tb.x + tb.w * .3 + i, cy + 7, 1, 4, '#c47a3a');
  dish(tb.x + tb.w * .7, cy + 9, 5, '#f7e7c6'); P(tb.x + tb.w * .7 - 1, cy + 8, 2, 1, '#fff');
  // 김
  for (let i = 0; i < 3; i++) { const t = (time * .8 + i / 3) % 1; c.fillStyle = `rgba(255,255,255,${.5 * (1 - t)})`; c.fillRect(Math.round(cx - 3 + i * 3 + Math.sin(time * 3 + i) * 1.5), Math.round(cy - 10 - t * 12), 1, 3); }
  // 옆자리
  ['uncle', 'cousin'].forEach(drawRel);
  // 앞줄(플레이어 쪽)
  if (isMarried()) {
    const s = seats.spouse, talking = state.speaker === 'spouse';
    drawPerson(c, s.x, s.y + (talking ? Math.round(Math.sin(time * 10)) : 0), LOOKS.spouse, { dir: 'up', seated: true });
    if (talking) { P(s.x - 4, s.y - 30, 9, 9, '#fff'); c.fillStyle = '#2f9e6b'; c.fillRect(Math.round(s.x - 2), Math.round(s.y - 27), 5, 3); }
  }
  kidLooks().forEach((L, i) => { if (!kidCount()) return; const s = seats['kid' + i]; drawPerson(c, s.x, s.y, L, { dir: 'up', seated: true }); });
  const ps = seats.player;
  const eating = state.eatAnim > time;
  drawPerson(c, ps.x, ps.y + (eating ? Math.round(Math.sin(time * 20)) : 0), playerLook(), { dir: 'up', seated: true, belly: state.st.wt >= 6 });
  if (eating) {
    const t = 1 - (state.eatAnim - time) / .9;
    const fx = cx + (ps.x - cx) * Math.min(1, t * 1.6), fy = cy + (ps.y - 14 - cy) * Math.min(1, t * 1.6) - Math.sin(Math.min(1, t * 1.6) * Math.PI) * 12;
    if (t < .65) { blob(c, fx, fy, 3, '#f0c75a'); P(fx - 1, fy, 2, 1, '#5a8a3a'); }
    else { c.fillStyle = '#7a3b1c'; c.font = 'bold 7px sans-serif'; c.fillText('냠냠', ps.x + 7, ps.y - 18); }
  }
  // 저녁빛
  c.fillStyle = 'rgba(255,170,90,.06)'; c.fillRect(0, 0, LW, LH);
  return { sx: ps.x, sy: ps.y - 16 * (playerLook().scale || 1) };
}
const easeIO = t => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
/* ===== 상 엎기: 실사풍 슬로모션 연출 =====
 * 픽셀 장면 위에 고해상도 캔버스를 한 장 더 올려, 원근 3D로 계산한 큰상·그릇·음식을 그린다.
 * 픽셀 장면은 CSS로 흐리게(피사계 심도) 처리하고, 필름 그레인·비네팅·레터박스로 영화 같은 화면을 만든다. */
const SLOWMO = .26;                                    // 물리 시간 배율(작을수록 느리다)
let flipCv = null, flipCtx = null, grainCv = null, grainT = 0;
function flipLayer() {
  if (!flipCv) {
    flipCv = document.createElement('canvas');
    flipCv.className = 'flip-layer'; flipCv.setAttribute('aria-hidden', 'true');
    stage.insertBefore(flipCv, $('#headbars'));
    flipCtx = flipCv.getContext('2d');
  }
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = stage.clientWidth, h = stage.clientHeight;
  if (flipCv.width !== Math.round(w * dpr) || flipCv.height !== Math.round(h * dpr)) { flipCv.width = Math.round(w * dpr); flipCv.height = Math.round(h * dpr); }
  flipCv.hidden = false; stage.classList.add('flipping');
  return { c: flipCtx, w, h, dpr };
}
function hideFlipLayer() { if (flipCv) flipCv.hidden = true; stage.classList.remove('flipping'); cv.style.transform = ''; }
const easeSine = t => -(Math.cos(Math.PI * t) - 1) / 2;
const smooth = t => t * t * (3 - 2 * t);
function rgb(a, k) { return `rgb(${Math.round(clamp(a[0] * k, 0, 255))},${Math.round(clamp(a[1] * k, 0, 255))},${Math.round(clamp(a[2] * k, 0, 255))})`; }
// 큰상 위 차림(상 기준 좌표: x 좌우, z 앞(-)·뒤(+))
const FEAST = [
  { kind: 'jeonplate', x: 0, z: 0, r: .1 }, { kind: 'bowl', x: -.3, z: -.12, r: .055, food: [235, 230, 215] }, { kind: 'bowl', x: .3, z: -.12, r: .055, food: [150, 90, 50], soup: true },
  { kind: 'plate', x: -.36, z: .14, r: .065, food: [140, 190, 110] }, { kind: 'plate', x: .36, z: .14, r: .065, food: [215, 60, 50] },
  { kind: 'plate', x: -.15, z: .18, r: .055, food: [245, 210, 220] }, { kind: 'plate', x: .15, z: .18, r: .055, food: [240, 200, 90] },
  { kind: 'cup', x: -.43, z: -.2, r: .03 }, { kind: 'cup', x: .43, z: -.2, r: .03 }, { kind: 'bowl', x: 0, z: -.22, r: .05, food: [240, 240, 235] },
];
function drawFlipReal(time) {
  const F = state.flip, { c, w, h, dpr } = flipLayer();
  const el = time - F.t0, dt = clamp(el - (F.lastEl == null ? el : F.lastEl), 0, .05); F.lastEl = el;
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
  const sc = w / LW, tb = seats.table;
  const zoom = 1 + .3 * easeSine(clamp(el / 3.2, 0, 1));
  const shake = F.shakeT ? Math.max(0, 1 - (el - F.shakeT) / .9) : 0;
  const cx = (tb.x + tb.w / 2) * sc + Math.sin(el * 53) * 5 * shake, cy = (tb.y + tb.h / 2) * sc + Math.cos(el * 47) * 4 * shake;
  // 크기·카메라
  const W = tb.w * sc * zoom, D = W * .4, T = W * .028, L = W * .07;
  const pitch = .6, cp = Math.cos(pitch), sp = Math.sin(pitch), dist = W * 2.1;
  const yc0 = (L + T) * cp, zc0 = dist - (L + T) * sp, cy0 = cy + yc0 * dist / zc0;
  let cam = F.cam || 0;
  const proj = (x, y, z) => { const yc = y * cp + z * sp, zc = z * cp - y * sp + dist, k = dist / zc; return [cx + x * k, cy0 + cam - yc * k, zc, k]; };
  // 큰상 움직임: 천천히 들려 뒤로 넘어가며 공중에서 멈춘 듯 느려졌다가 바닥에 엎어진다
  const u = clamp((el - .9) / (FLIP_DUR - 2.6), 0, 1);
  const th = Math.PI * 1.02 * easeSine(u);
  const lift = Math.pow(Math.sin(u * Math.PI), .8) * W * .13;
  const drop = (L - T) * smooth(clamp((u - .72) / .28, 0, 1));
  const yaw = .2 * Math.sin(u * Math.PI), ct = Math.cos(th), st = Math.sin(th), cy2 = Math.cos(yaw), sy2 = Math.sin(yaw);
  const xf = (x, y, z) => {
    const ry = y - L, rz = z - D / 2;
    let y2 = ry * ct - rz * st, z2 = ry * st + rz * ct;
    y2 += L + lift - drop; z2 += D / 2;
    return [x * cy2 + z2 * sy2, y2, -x * sy2 + z2 * cy2];
  };
  // 카메라가 큰상을 천천히 따라간다(뒤 픽셀 장면도 같이 움직인다)
  const ctr = xf(0, L + T / 2, 0), want = clamp(cy - (proj(...ctr)[1] - cam), 0, h * .3);
  cam = F.cam = cam + (want - cam) * Math.min(1, dt * 2.2);
  cv.style.transform = `translateY(${cam.toFixed(1)}px)`;
  // 바닥 그림자(가장자리가 흐린 타원)
  const shadow = (x, z, rad, a) => {
    if (a <= .01) return;
    const p = proj(x, 0, z), rx = rad * p[3] * 1.3;
    c.save(); c.translate(p[0], p[1]); c.scale(1, .42);
    const gg = c.createRadialGradient(0, 0, 0, 0, 0, rx); gg.addColorStop(0, `rgba(20,10,5,${a})`); gg.addColorStop(1, 'rgba(20,10,5,0)');
    c.fillStyle = gg; c.beginPath(); c.arc(0, 0, rx, 0, Math.PI * 2); c.fill(); c.restore();
  };
  const corners = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]].map(([x, z]) => xf(x, L, z));
  const hgt = Math.max(0, ...corners.map(p => p[1])) / (W * .5);
  // 부드러운 그림자: 화면 밖에 그린 도형의 그림자만 화면 안으로 떨어뜨린다(흐림 효과)
  c.save(); const off = 10000;
  c.shadowColor = `rgba(20,10,5,${.42 * (1 - clamp(hgt * .8, 0, .75))})`; c.shadowBlur = 18 + hgt * 40; c.shadowOffsetY = off * dpr; c.fillStyle = '#000';
  c.beginPath();
  corners.forEach((p, i) => { const s = proj(p[0] * (.92 + hgt * .1), 0, p[2] * .9); i ? c.lineTo(s[0], s[1] - off) : c.moveTo(s[0], s[1] - off); }); c.closePath(); c.fill(); c.restore();
  // 큰상 면 만들기(상판 + 다리 4개)
  const faces = [];
  const LAC = [150, 46, 26], SIDE = [112, 36, 20], RAW = [186, 132, 82], LEG = [96, 34, 18];
  const box = (x0, x1, y0, y1, z0, z1, top, side, bottom) => {
    const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]].map(p => xf(...p));
    [[3, 2, 6, 7, top, 'top'], [0, 1, 5, 4, bottom, 'bottom'], [0, 1, 2, 3, side], [4, 5, 6, 7, side], [0, 3, 7, 4, side], [1, 2, 6, 5, side]].forEach(([a, b, e, d, col, tag]) => faces.push({ v: [v[a], v[b], v[e], v[d]], col, tag }));
  };
  box(-W / 2, W / 2, L, L + T, -D / 2, D / 2, LAC, SIDE, RAW);
  const lw = W * .035;
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sz]) => { const x = sx * (W / 2 - lw * 1.6), z = sz * (D / 2 - lw * 1.4); box(x - lw / 2, x + lw / 2, 0, L, z - lw / 2, z + lw / 2, LEG, LEG, LEG); });
  // 상판 테두리 장식(턱)
  box(-W / 2, W / 2, L + T, L + T * 1.6, -D / 2, -D / 2 + T * .8, SIDE, SIDE, SIDE);
  box(-W / 2, W / 2, L + T, L + T * 1.6, D / 2 - T * .8, D / 2, SIDE, SIDE, SIDE);
  const light = [-.35, .85, -.4], ll = Math.hypot(...light);
  const items = faces.map(f => {
    const [a, b, , d] = f.v, e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], nl = Math.hypot(...n) || 1;
    const lum = .42 + .62 * Math.abs((n[0] * light[0] + n[1] * light[1] + n[2] * light[2]) / nl / ll);
    const pts = f.v.map(p => proj(...p));
    return { depth: pts.reduce((s, p) => s + p[2], 0) / 4, draw: () => {
      c.fillStyle = rgb(f.col, lum); c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill();
      if (f.tag === 'top') { // 옻칠 광택
        const g = c.createLinearGradient(pts[0][0], pts[0][1], pts[2][0], pts[2][1]);
        g.addColorStop(0, 'rgba(255,230,200,.22)'); g.addColorStop(.45, 'rgba(255,230,200,0)'); g.addColorStop(1, 'rgba(255,240,220,.1)');
        c.fillStyle = g; c.fill();
      } else if (f.tag === 'bottom') { // 상 밑판 나뭇결
        c.save(); c.clip(); c.strokeStyle = 'rgba(110,70,40,.35)'; c.lineWidth = 1;
        for (let i = 1; i < 9; i++) { const a = pts[0], b = pts[1], d2 = pts[3], t = i / 9; c.beginPath(); c.moveTo(a[0] + (d2[0] - a[0]) * t, a[1] + (d2[1] - a[1]) * t); c.lineTo(b[0] + (pts[2][0] - b[0]) * t, b[1] + (pts[2][1] - b[1]) * t); c.stroke(); }
        c.restore();
      }
      c.strokeStyle = 'rgba(40,10,5,.35)'; c.lineWidth = .8; c.stroke();
    } };
  });
  const topDepth = items[0].depth;                     // 상판 윗면(상에 놓인 음식은 이 면 바로 위에 그린다)
  // 음식: 상이 충분히 기울면 상에서 떨어져 나와 느린 물리로 날아간다
  const release = u > .14;
  if (!F.parts3) {
    F.parts3 = [];
    FEAST.forEach(f => {
      const base = { kind: f.kind, lx: f.x * W, lz: f.z * D, r: f.r * W, food: f.food, soup: f.soup };
      F.parts3.push(base);
      if (f.kind === 'jeonplate') for (let i = 0; i < 6; i++) F.parts3.push({ kind: 'jeon', lx: f.x * W + (Math.random() - .5) * W * .08, lz: f.z * D + (Math.random() - .5) * D * .2, r: W * .032, ly: i * T * .4 });
      if (f.soup) for (let i = 0; i < 14; i++) F.parts3.push({ kind: 'drop', lx: f.x * W, lz: f.z * D, r: W * (.006 + Math.random() * .008), food: f.food });
      if (f.kind === 'bowl' && !f.soup && f.food[0] > 230) for (let i = 0; i < 16; i++) F.parts3.push({ kind: 'grain', lx: f.x * W, lz: f.z * D, r: W * .004 });
    });
    for (let i = 0; i < 8; i++) F.parts3.push({ kind: 'songpyeon', lx: (Math.random() - .5) * W * .5, lz: (Math.random() - .2) * D * .5, r: W * .014, food: pick([[230, 240, 220], [245, 200, 215], [190, 220, 160]]) });
  }
  const g = W * 2.4;
  F.parts3.forEach((p, i) => {
    if (!p.free) {
      const [x, y, z] = xf(p.lx, L + T + (p.ly || 0) + p.r * .3, p.lz);
      p.x = x; p.y = y; p.z = z;
      if (release && (p.kind !== 'jeonplate' || u > .2)) {
        p.free = true; p.trail = [];
        const spread = p.kind === 'drop' || p.kind === 'grain' ? 1.6 : 1;
        // 큰상 주변 화면 안에 흩어져 떨어지도록 옆·앞쪽으로도 퍼뜨린다
        p.vx = (p.lx / W) * W * 1.1 + (Math.random() - .5) * W * .6 * spread;
        p.vy = W * (.75 + Math.random() * .55) * (p.kind === 'drop' ? 1.15 : 1);
        p.vz = W * (Math.random() - .65) * .45 * spread;
        p.spin = (Math.random() - .5) * 14; p.rot = Math.random() * 6; p.flipA = 0; p.flipV = (2 + Math.random() * 5) * (Math.random() < .5 ? -1 : 1);
      }
    } else {
      const sd = dt * SLOWMO;
      p.vy -= g * sd; p.x += p.vx * sd; p.y += p.vy * sd; p.z += p.vz * sd; p.rot += p.spin * sd; p.flipA += p.flipV * sd;
      if (p.y < p.r * .3) { p.y = p.r * .3; if (Math.abs(p.vy) > W * .2) { p.vy *= -.22; p.vx *= .5; p.vz *= .5; p.flipV *= .4; } else { p.vy = 0; p.vx *= .8; p.vz *= .8; p.flipV = 0; } }
      p.trail.unshift([p.x, p.y, p.z]); if (p.trail.length > 6) p.trail.pop();
    }
    shadow(p.x, p.z, p.r * (1 + p.y / W), .25 * clamp(1 - p.y / (W * .9), 0, 1));
    const pr = proj(p.x, p.y, p.z);
    items.push({ depth: p.free ? pr[2] : topDepth - .01 - (D - p.lz) * 1e-4, draw: () => drawFood(c, p, pr, proj, i) });
  });
  items.sort((a, b) => b.depth - a.depth).forEach(it => it.draw());
  // 땅에 닿는 순간
  if (u > .97 && !F.crashed) { F.crashed = true; F.shakeT = el; sfx('flip'); }
  drawCinema(c, w, h, el, time, cx, cy);
}
function drawFood(c, p, pr, proj, i) {
  if (p.rot == null) { p.rot = 0; p.flipA = 0; }
  const k = pr[3], r = p.r * k, squash = p.free ? .25 + .75 * Math.abs(Math.cos(p.flipA)) : .42;
  // 잔상(모션 블러)
  if (p.free && p.trail && p.y > p.r) p.trail.forEach((q, j) => { if (!j) return; const s = proj(...q); c.fillStyle = `rgba(255,245,230,${.1 - j * .014})`; c.beginPath(); c.ellipse(s[0], s[1], r, r * squash, p.rot, 0, Math.PI * 2); c.fill(); });
  const ell = (rx, ry, fill) => { c.fillStyle = fill; c.beginPath(); c.ellipse(pr[0], pr[1], Math.max(.5, rx), Math.max(.5, ry), p.rot, 0, Math.PI * 2); c.fill(); };
  const grad = (col, rr) => { const gg = c.createRadialGradient(pr[0] - rr * .3, pr[1] - rr * .3, rr * .1, pr[0], pr[1], rr); gg.addColorStop(0, rgb(col, 1.15)); gg.addColorStop(1, rgb(col, .75)); return gg; };
  switch (p.kind) {
    case 'jeonplate': case 'plate':
      ell(r, r * squash, grad([245, 243, 236], r)); ell(r * .96, r * squash * .96, 'rgba(160,150,140,.25)'); ell(r * .78, r * squash * .78, grad([250, 249, 244], r));
      if (p.food) ell(r * .55, r * squash * .55, grad(p.food, r * .6));
      break;
    case 'bowl': case 'cup':
      ell(r, r * squash, grad(p.kind === 'cup' ? [200, 190, 175] : [240, 236, 228], r));
      ell(r * .8, r * squash * .8, p.food ? grad(p.food, r * .8) : 'rgba(120,80,40,.6)');
      break;
    case 'jeon': {
      ell(r, r * squash, grad([226, 168, 70], r));
      c.fillStyle = 'rgba(120,70,20,.35)'; c.beginPath(); c.ellipse(pr[0] + r * .2, pr[1], r * .5, r * squash * .4, p.rot, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(70,130,50,.9)'; for (let j = 0; j < 3; j++) { c.beginPath(); c.ellipse(pr[0] + Math.cos(i + j * 2) * r * .5, pr[1] + Math.sin(i + j * 2) * r * squash * .5, r * .16, r * .06, p.rot + j, 0, Math.PI * 2); c.fill(); }
      break;
    }
    case 'drop': ell(r, r * (.7 + .3 * Math.sin(p.flipA)), `rgba(${p.food[0]},${p.food[1]},${p.food[2]},.75)`); ell(r * .35, r * .3, 'rgba(255,255,255,.5)'); break;
    case 'grain': ell(r * 1.6, r * .7, '#f7f4ea'); break;
    case 'songpyeon': ell(r * 1.3, r * .85, grad(p.food, r * 1.3)); break;
  }
}
// 영화 같은 화면: 색보정·빛줄기·먼지·필름 그레인·비네팅·레터박스
function drawCinema(c, w, h, el, time, cx, cy) {
  const inA = clamp(el / 1.2, 0, 1);
  c.save();
  // 따뜻하고 빛바랜 색감(아련한 회상 톤)
  c.globalAlpha = .5 * inA; c.globalCompositeOperation = 'soft-light'; c.fillStyle = '#b07a4a'; c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = inA;
  const beam = c.createLinearGradient(w * .15, 0, w * .55, h);
  beam.addColorStop(0, 'rgba(255,236,200,.16)'); beam.addColorStop(.5, 'rgba(255,236,200,.05)'); beam.addColorStop(1, 'rgba(255,236,200,0)');
  c.fillStyle = beam; c.beginPath(); c.moveTo(w * .1, 0); c.lineTo(w * .42, 0); c.lineTo(w * .72, h); c.lineTo(w * .3, h); c.closePath(); c.fill();
  for (let i = 0; i < 46; i++) { // 빛 속을 떠다니는 먼지
    const x = (hash(i, 1) * w + Math.sin(time * .2 + i) * 20 + time * 4) % w, y = (hash(i, 2) * h + time * (3 + hash(i, 4) * 6)) % h;
    c.fillStyle = `rgba(255,240,210,${.12 + .2 * hash(i, 5)})`; c.beginPath(); c.arc(x, y, .6 + hash(i, 6) * 1.6, 0, Math.PI * 2); c.fill();
  }
  const vg = c.createRadialGradient(cx, cy, Math.min(w, h) * .25, w / 2, h / 2, Math.max(w, h) * .75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.62)');
  c.fillStyle = vg; c.fillRect(0, 0, w, h);
  if (!grainCv) { grainCv = document.createElement('canvas'); grainCv.width = grainCv.height = 128; }
  if (time - grainT > .06) {
    grainT = time;
    const gc = grainCv.getContext('2d'), id = gc.createImageData(128, 128);
    for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    gc.putImageData(id, 0, 0);
  }
  c.globalAlpha = .07 * inA; c.globalCompositeOperation = 'overlay';
  c.fillStyle = c.createPattern(grainCv, 'repeat'); c.fillRect(0, 0, w, h);
  c.restore();
  const bar = Math.round(h * .12 * smooth(clamp(el / 1.4, 0, 1)));
  c.fillStyle = '#000'; c.fillRect(0, 0, w, bar); c.fillRect(0, h - bar, w, bar);
}
function buildQuestions() {
  const cat = category();
  let spec = shuffle(Q[cat] || []);
  if (cat === 'kids') {
    spec.unshift(Q.kidsMix[setup.mix] || Q.kidsMix.mixed);
    if (setup.status === 'kid3') spec.splice(1, 0, Q.kid3);
  }
  spec = spec.slice(0, 4);
  const married = isMarried() ? Q.married.slice() : [];
  // 미성년자(10대 학생)에게는 재테크 같은 어른용 질문을 하지 않는다
  const minor = cat === 'minor';
  const general = Q.general.filter(g => (minor ? !g.adult : !g.minorOnly));
  return spec.concat(married, shuffle(general));
}
async function startHouse() {
  state.scene = 'house';
  stage.classList.add('in-house');
  resize();
  $('#hint').hidden = true;
  $('#touch').classList.add('off');
  $('#btnFlip').hidden = false;
  keys.clear(); input.x = input.y = 0;
  state.queue = buildQuestions();
  state.qi = 0;
  updateGoal();
  await wait(700);
  await say(NPC.bigmom, '왔니? 어서 앉아라. 부침개 방금 부쳤다!', [{ label: '잘 먹겠습니다!', value: 'ok' }], { speakerId: 'bigmom' });
  if (state.ended) return;
  let asked = 0;
  while (asked < state.qn && state.queue.length) {
    const q = state.queue.shift();
    if (q.sens && state.skipFamily) continue;
    state.qi = asked; updateGoal();
    await askQuestion(q);
    if (state.ended) return;
    asked++;
    closeDialog();
    await wait(500);
  }
  if (state.ended) return;
  state.qi = state.qn - 1; updateGoal();
  await say(NPC.bigdad, '자, 이제 과일 먹고 슬슬 일어나자. 다들 오느라 수고 많았다.', [{ label: '(큰상 자리를 마무리한다)', value: 'end' }], { speakerId: 'bigdad' });
  if (state.ended) return;
  endGame(null, '보름달 뜬 귀갓길');
}
async function askQuestion(q) {
  const rel = NPC[q.who];
  const text = state.soft && q.soft ? q.soft : q.text;
  // 미혼이면 스트레스가 높을 때 사촌 다온이 먼저 손을 내민다. 기혼은 배우자 성향(spouseReact)이 대신한다
  if (!isMarried() && state.st.stress >= 60 && state.allyOffers < 1) {
    state.allyOffers++;
    state.allyWave = performance.now() / 1000 + 3;
    const o = await say(NPC.cousin, '(다온이 눈짓한다) 내가 끼어들어 줄까? 싫으면 가만있을게.', [{ tag: '🤝 함께 대응', label: '응, 같이 얘기해 줘', value: 'yes' }, { tag: '🙂 고마워', label: '고마워. 이번엔 내가 말해 볼게', value: 'no' }], { speakerId: 'cousin' });
    if (state.ended) return;
    if (o.value === 'yes') {
      expose(state.soft ? 8 : 14);
      if (state.ended) return;
      await allyHelp(rel, q, true); return;
    }
    state.support++;
    apply({ cheer: 4 }, '든든함');
  }
  // 부침개를 고르면 대답 대신 먹기만 하고, 잔소리는 이어져 다시 고르게 된다
  let line = text, c;
  for (;;) {
    c = await say(rel, line, [
      { tag: '🔀 회피 · 화제 돌리기', label: q.deflect || pick(LINES.deflect), value: 'deflect' },
      { tag: '🚧 선 긋기', label: pick(LINES.boundary), value: 'boundary' },
      { tag: '🔁 되묻기', label: q.askback || pick(LINES.askback), value: 'askback' },
      { tag: '🥞 부침개 먹기', label: pick(LINES.jeon), value: 'jeon' },
      state.restUsed < REST_LIMIT
        ? { tag: `🌿 잠깐 쉬기 (남은 ${REST_LIMIT - state.restUsed}번)`, label: LINES.rest, value: 'rest' }
        : { tag: '🌿 잠깐 쉬기 (다 썼어요)', label: '…또 일어나기엔 눈치가 보인다. 꾹 참고 듣는다.', value: 'endure' },
      { tag: '💥 욱하기', label: pick(LINES.snap), value: 'snap', rude: true },
    ], { speakerId: q.who, skippable: true });
    if (state.ended) return;
    if (c.value !== 'jeon') break;
    await eatJeon();
    if (state.ended) return;
    line = pick(LINES.r_jeon);
  }
  const v = c.value;
  if (v !== 'skip') {
    // 부침개가 아닌 대답을 골랐을 때 비로소 질문의 스트레스를 받는다
    expose(state.soft ? 8 : 14);
    if (state.ended) return;
  }
  if (v === 'skip') {
    apply({ stress: -(state.soft ? 5 : 8), hp: state.soft ? 4 : 7 }, '주제 건너뜀');
    if (q.sens && !state.skipFamily) { state.skipFamily = true; $('#optSkipFamily').checked = true; }
    await say({ name: '안내', role: '편의 기능', look: playerLook() }, q.sens ? '이 주제를 건너뛰었어요. 이후 임신·출산·자녀 질문은 나오지 않아요. (⚙️ 설정에서 바꿀 수 있어요)' : '이 질문을 건너뛰었어요. 큰아버지가 슬쩍 다른 이야기를 꺼냅니다.');
    return;
  }
  if (v === 'endure') {
    state.count.short++;
    apply({ hp: -3 }, '', { hp: '꾹 참은 화' });
    if (state.ended) return;
    chainNag();
    if (state.ended) return;
    await say(rel, pick(LINES.jab), null, { speakerId: q.who });
    if (state.ended) return;
    if (isMarried()) await spouseReact(rel, q);
    return;
  }
  state.count[v]++;
  if (v === 'deflect' || v === 'boundary' || v === 'askback') {
    const line = c.label;
    const ok = await say(PLAYER(), line, null, { defense: true });
    if (state.ended) return;
    const success = ok.value === true;
    if (v === 'deflect') apply(success ? { stress: -6, rep: 4, cheer: 4, hp: 2 } : { stress: -2, rep: 2, cheer: 3 });
    if (v === 'boundary') apply(success ? { stress: -5, rep: 0, cheer: 12, hp: 3 } : { stress: -2, rep: -2, cheer: 10 }, '', { rep: '선 긋기' });
    if (v === 'askback') apply(success ? { stress: -4, rep: 2, cheer: 9 } : { stress: 0, rep: -3, cheer: 7, hp: -2 }, '', { rep: '되묻는 말', hp: '신경전' });
    if (state.ended) return;
    const pool = LINES['r_' + v + (ok.value === false ? '_meh' : '')];
    await say(rel, pick(pool), null, { speakerId: q.who });
    if (state.ended) return;
    // 방어에 성공하지 못하면 잔소리가 한 번 더 이어진다
    if (!success) {
      chainNag();
      if (state.ended) return;
      await say(rel, pick(LINES.jab), null, { speakerId: q.who });
    }
  } else if (v === 'rest') {
    await say(PLAYER(), LINES.rest);
    closeDialog();
    state.restUsed++; state.combo = 0;
    await breather(true);
    if (state.ended) return;
    apply({ hp: 10, stress: -15, rep: -2 }, '숨 고르고 복귀', { rep: '잠깐 자리 비움' });
    if (state.ended) return;
    await say(rel, pick(LINES.r_rest), null, { speakerId: q.who });
  } else if (v === 'snap') {
    apply({ stress: -6, rep: -18, hp: -4, cheer: -2 }, '', { rep: '욱한 말', hp: '치솟은 화' });
    if (state.ended) return;
    await say(rel, pick(LINES.r_snap), null, { speakerId: q.who });
  }
  if (state.ended) return;
  if (isMarried() && v !== 'rest') await spouseReact(rel, q);
}
// 배우자 성향별 반응: 고구마는 내 대답을 뒤집고, 보통은 대부분 가만히, 사이다는 속 시원하게 편을 든다
async function spouseReact(rel, q) {
  const type = setup.spouse || 'normal';
  if (Math.random() >= SPOUSE_CHANCE[type]) return;
  if (type === 'goguma') {
    await say(NPC.spouse, pick(LINES.sp_goguma), null, { speakerId: 'spouse' });
    if (state.ended) return;
    apply({ stress: 8, hp: -4, cheer: -3 }, '', { hp: '배우자의 배신', stress: '배우자의 한마디' });
    if (state.ended) return;
    await say(rel, pick(LINES.r_goguma), null, { speakerId: q.who });
  } else if (type === 'cider') {
    await say(NPC.spouse, pick(LINES.sp_cider), null, { speakerId: 'spouse' });
    if (state.ended) return;
    state.support++; state.combo = 0;
    apply({ stress: -10, hp: 5, cheer: 8 }, '사이다 한 모금!');
    if (state.ended) return;
    await say(rel, pick(LINES.r_ally), null, { speakerId: q.who });
  } else {
    await say(NPC.spouse, pick(LINES.sp_normal), null, { speakerId: 'spouse' });
  }
}
async function allyHelp(rel, q, offered) {
  const A = ally(), allyId = isMarried() ? 'spouse' : 'cousin';
  state.helpCount++; state.support++;
  if (offered) state.count.help++;
  await say(A, pick(isMarried() ? LINES.ally_spouse : LINES.ally_cousin), null, { speakerId: allyId });
  if (state.ended) return;
  state.combo = 0;
  apply({ stress: -12, hp: 6, cheer: 10, rep: 1 }, '함께 대응');
  if (state.ended) return;
  const c = await say(rel, pick(LINES.r_ally), [
    { tag: '🤝 서로 지지하기', label: isMarried() ? '(우정에게) 고마워, 다음엔 내가 네 편 들게.' : '(다온에게) 고마워, 다음엔 내가 도와줄게!', value: 'thanks' },
    { tag: '🙂 그냥 넘어가기', label: '(고개를 끄덕이고 식사를 이어 간다)', value: 'skip' },
  ], { speakerId: q.who });
  if (state.ended) return;
  if (c.value === 'thanks') { state.support++; apply({ cheer: 5 }, '서로 응원'); }
}

/* 부침개: 스트레스·평판은 그대로, 한 장에 1kg. 10kg이면 돼지 엔딩 */
async function eatJeon() {
  state.count.eat++;
  state.eatAnim = performance.now() / 1000 + .9;
  sfx('eat');
  await wait(600);
  apply({ wt: 1 }, '고소한 부침개', { wt: '부침개 한 장' });
}

/* 상 엎기: 두 번 눌러야 엎는다(실수 방지). 슬로모션 연출 뒤 평판 0, 밥상 엔딩 */
const FLIP_DUR = 10;                                   // 슬로모션 연출 길이(초)
function flipPress() {
  if (!state || state.scene !== 'house' || state.ended || state.flip) return;
  const b = $('#btnFlip');
  if (!b.classList.contains('armed')) {
    b.classList.add('armed'); b.textContent = '😤 진짜 엎어요? 한 번 더!';
    sfx('warn');
    clearTimeout(state.flipArm);
    state.flipArm = setTimeout(() => { b.classList.remove('armed'); b.textContent = '🙃 상 엎기'; }, 2600);
    return;
  }
  clearTimeout(state.flipArm);
  flipTable();
}
async function flipTable() {
  const s = state;
  $('#btnFlip').hidden = true;
  // 진행 중이던 대화·방어·숨 고르기를 모두 멈춘다
  closeDialog();
  if (defense.active) { defense.active = false; defense.press = null; $('#defense').hidden = true; }
  clearInterval(breathTimer); $('#ovBreath').hidden = true;
  toggleSettings(false);
  // 큰상과 음식의 움직임은 drawFlipReal이 매 프레임 계산한다(상이 바닥에 닿을 때 와장창 소리)
  s.flip = { t0: performance.now() / 1000 };
  s.speaker = null;
  s.st.rep = 0; s.st.stress = 0;
  updateHUD();
  sfx('whoosh');
  setTrack('ballad');
  $('#flipFx').hidden = false;
  await wait(FLIP_DUR * 1000);
  $('#flipFx').hidden = true;
  endGame('flip', '…그날, 큰상이 날았다');
}

/* ================= 머리 위 상태 바 배치 ================= */
function placeHeadbars(anchor) {
  const hb = $('#headbars');
  const sw = stage.clientWidth, sh = stage.clientHeight;
  const sc = sw / LW;
  let x = anchor.sx * sc, y = anchor.sy * sc - 6;
  const w = hb.offsetWidth, h = hb.offsetHeight;
  x = clamp(x, w / 2 + 6, sw - w / 2 - 6);
  const minTop = h + 6;
  const d = $('#dialog');
  let maxTop = sh - 6;
  if (!d.hidden) maxTop = d.offsetTop - 6;
  y = clamp(y, minTop, Math.max(minTop, maxTop));
  // 대화창에 가려지면 위쪽 빈 공간으로 올린다
  hb.style.left = x + 'px'; hb.style.top = y + 'px';
}

// 상 엎기 버튼은 큰상 그림 오른쪽 아래 모서리에 붙어 다닌다
function placeFlipButton() {
  const b = $('#btnFlip'), tb = seats.table;
  if (b.hidden || !tb) return;
  const sc = stage.clientWidth / LW;
  b.style.left = Math.round((tb.x + tb.w + 4) * sc) + 'px';
  b.style.top = Math.round((tb.y + tb.h + 6) * sc) + 'px';
}

/* ================= 루프 ================= */
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const time = now / 1000;
  if (state && !$('#scrGame').hidden) {
    let anchor = null;
    if (state.scene === 'village' && player) {
      const paused = dlg.open || state.busy || !$('#ovSettings').hidden || !$('#ovBreath').hidden || state.ended;
      if (!paused) updateVillage(dt); else if (!state.intercept) $('#hint').hidden = true;
      if ($('#ovSettings').hidden) updateNpcs(dt);
      anchor = drawVillage(time);
    } else if (state.scene === 'house') {
      anchor = drawHouse(time);
      placeFlipButton();
    }
    $('#headbars').hidden = !!state.flip;
    if (anchor) placeHeadbars(anchor);
  }
  requestAnimationFrame(frame);
}

/* ================= 타이틀 · 엔딩 그림 ================= */
function sky(c, w, h, top, bottom) { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(1, bottom); c.fillStyle = g; c.fillRect(0, 0, w, h); }
function moon(c, x, y, r) { c.fillStyle = 'rgba(255,243,196,.25)'; c.beginPath(); c.arc(x, y, r + 6, 0, 7); c.fill(); blob(c, x, y, r, '#fff3c4'); blob(c, x - r / 3, y - r / 4, 2, '#f1e3a6'); }
function drawTitleArt() {
  const cv2 = $('#titleArt'), c = cv2.getContext('2d'); c.imageSmoothingEnabled = false;
  const W = cv2.width, H = cv2.height;
  sky(c, W, H, '#5b3a6e', '#f3a86b');
  moon(c, 262, 32, 14);
  c.fillStyle = '#7a4a6e'; for (let x = 0; x < W; x++) c.fillRect(x, 70 + Math.sin(x / 30) * 8, 1, 80);
  c.fillStyle = '#5a6b3a'; for (let x = 0; x < W; x++) c.fillRect(x, 86 + Math.sin(x / 18 + 1) * 5, 1, 60);
  // 큰집 지붕
  const P = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  P(170, 74, 110, 26, '#efe2c4'); for (let i = 172; i < 280; i += 18) P(i, 74, 3, 26, '#8b3a1e');
  P(160, 62, 130, 14, '#3d4656'); P(156, 59, 6, 5, '#3d4656'); P(288, 59, 6, 5, '#3d4656'); P(172, 52, 106, 12, '#4b5568'); P(168, 50, 114, 3, '#252c38');
  P(0, 108, W, 32, '#dcbc80'); P(0, 106, W, 2, '#c4a265');
  // 감나무
  P(36, 70, 6, 40, '#6b4226'); blob(c, 39, 58, 22, '#4b7a34'); blob(c, 30, 52, 12, '#5f9142');
  [[24, 50], [44, 46], [50, 62], [30, 66], [40, 56], [56, 52]].forEach(([x, y]) => { P(x, y, 3, 3, '#ff7a1a'); P(x, y, 1, 1, '#ffb066'); });
  // 줄 깃발
  c.strokeStyle = '#3a2a20'; c.beginPath(); c.moveTo(70, 40); c.quadraticCurveTo(150, 60, 240, 44); c.stroke();
  for (let i = 1; i < 16; i++) { const t = i / 16, x = 70 + 170 * t, y = 40 + (1 - t) * t * 2 * 20 + (44 - 40) * t * t + 0; c.fillStyle = ['#d7282f', '#e9b53f', '#2f9e6b', '#1d4f9e', '#f5f0e5'][i % 5]; c.beginPath(); c.moveTo(x - 3, y); c.lineTo(x + 3, y); c.lineTo(x, y + 6); c.fill(); }
  // 인물
  c.save(); c.scale(2, 2);
  drawPerson(c, 48, 66, LOOKS.female, { dir: 'down' });
  drawPerson(c, 63, 66, LOOKS.spouse, { dir: 'down', wave: true });
  drawPerson(c, 78, 66, LOOKS.male, { dir: 'down' });
  drawPerson(c, 108, 66, LOOKS.bigmom, { dir: 'left' });
  drawPerson(c, 122, 66, LOOKS.bigdad, { dir: 'left' });
  c.restore();
  // 말풍선
  P(222, 78, 74, 22, '#fff'); P(222, 78, 74, 1, '#2a1a12'); P(222, 99, 74, 1, '#2a1a12'); P(222, 78, 1, 22, '#2a1a12'); P(295, 78, 1, 22, '#2a1a12'); P(232, 100, 6, 4, '#fff');
  c.fillStyle = '#2a1a12'; c.font = 'bold 9px sans-serif'; c.fillText('취업은? 결혼은?', 226, 92);
}
function drawEndArt(key) {
  const cv2 = $('#endArt'), c = cv2.getContext('2d'); c.imageSmoothingEnabled = false;
  const W = cv2.width, H = cv2.height;
  const P = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const pl = playerLook();
  const indoor = key === 'rude' || key === 'full' || key === 'flip' || key === 'together';
  if (indoor) {
    P(0, 0, W, 60, '#efe2c4'); for (let i = 0; i < W; i += 40) P(i, 0, 3, 60, '#8b5a2b'); P(0, 60, W, 60, '#e7c37a');
    if (key !== 'flip') { P(40, 70, 160, 22, '#a5492a'); P(40, 70, 160, 2, '#c8643c'); P(46, 92, 6, 10, '#6b2a14'); P(188, 92, 6, 10, '#6b2a14'); }
  } else {
    sky(c, W, H, '#2a2450', '#7a5a8a'); moon(c, 190, 30, 16);
    P(0, 90, W, 30, '#5a6b3a'); P(0, 98, W, 22, '#dcbc80');
  }
  c.save(); c.scale(2, 2);
  if (key === 'hwabyeong') {
    c.restore();
    P(20, 76, 120, 12, '#a8703f'); P(20, 76, 120, 2, '#c98b54');
    c.save(); c.scale(2, 2);
    drawPerson(c, 40, 40, pl, { dir: 'up', seated: true });
    c.restore();
    c.fillStyle = 'rgba(255,255,255,.7)'; c.font = '11px sans-serif'; c.fillText('후우…', 92, 52);
    blob(c, 100, 64, 3, '#f3f3f3'); P(98, 60, 1, 3, 'rgba(255,255,255,.5)');
    return;
  }
  if (key === 'rude') {
    ['bigmom', 'bigdad', 'aunt'].forEach((id, i) => drawPerson(c, 36 + i * 22, 36, NPC[id].look, { dir: 'down', seated: true }));
    drawPerson(c, 60, 58, pl, { dir: 'up', seated: true });
    c.restore();
    c.fillStyle = '#e0464f'; c.font = 'bold 14px sans-serif'; ['!', '!!', '?!'].forEach((t, i) => c.fillText(t, 66 + i * 44, 22));
    blob(c, 180, 84, 3, '#f8f8f8'); blob(c, 194, 88, 3, '#a7d08c');
    return;
  }
  if (key === 'full') {
    drawPerson(c, 46, 58, pl, { dir: 'down', seated: true, belly: true });
    c.restore();
    [70, 120, 170].forEach(x => { blob(c, x, 80, 9, '#fff'); blob(c, x, 80, 7, '#f3eee2'); });
    // 옆에 앉은 아기 돼지
    blob(c, 150, 74, 14, '#f4a6b8'); blob(c, 162, 66, 9, '#f7b8c6'); P(156, 56, 4, 5, '#e98aa2'); P(165, 55, 4, 5, '#e98aa2');
    blob(c, 168, 68, 4, '#e98aa2'); P(166, 67, 1, 2, '#7a3b4a'); P(169, 67, 1, 2, '#7a3b4a'); P(159, 63, 2, 2, '#2a1a12');
    P(140, 86, 3, 4, '#e98aa2'); P(156, 86, 3, 4, '#e98aa2');
    c.fillStyle = '#7a3b1c'; c.font = 'bold 11px sans-serif'; c.fillText(`꿀꿀 ♪ +${PIG_KG}kg`, 120, 30);
    return;
  }
  if (key === 'flip') {
    // 뒤집혀 다리가 하늘로 향한 큰상과 흩어진 음식, 두 손 든 친척들
    ['bigmom', 'bigdad', 'aunt'].forEach((id, i) => drawPerson(c, 30 + i * 26, 34, NPC[id].look, { dir: 'down', seated: true, wave: true, waveR: true }));
    drawPerson(c, 60, 58, pl, { dir: 'up', wave: true, waveR: true });
    c.restore();
    P(50, 84, 140, 14, '#7d3318'); P(50, 84, 140, 2, '#5e2610'); P(56, 70, 6, 14, '#6b2a14'); P(178, 70, 6, 14, '#6b2a14');
    [[30, 104, '#f0c75a'], [212, 100, '#e2b04a'], [24, 92, '#a7d08c'], [220, 112, '#f4b6c2'], [150, 108, '#f5f0e5'], [96, 110, '#d7282f'], [200, 76, '#e9c46a']].forEach(([x, y, col]) => blob(c, x, y, 4, col));
    c.fillStyle = '#e0464f'; c.font = 'bold 14px sans-serif'; ['!!', '?!', '!!'].forEach((t, i) => c.fillText(t, 50 + i * 52, 18));
    return;
  }
  if (key === 'together') {
    drawPerson(c, 52, 58, pl, { dir: 'down', seated: true, waveR: true });
    drawPerson(c, 68, 58, isMarried() ? LOOKS.spouse : LOOKS.cousin, { dir: 'down', seated: true, wave: true });
    c.restore();
    c.fillStyle = '#e0464f'; c.font = '14px sans-serif'; c.fillText('♥', 114, 40); c.fillText('♥', 150, 30);
    return;
  }
  // peace
  drawPerson(c, 50, 54, pl, { dir: 'right', frame: 1 });
  const fl = (isMarried() ? [LOOKS.spouse] : []).concat(kidCount() ? kidLooks() : []);
  fl.forEach((L, i) => drawPerson(c, 36 - i * 10, 54, L, { dir: 'right', frame: (i % 2) + 1 }));
  c.restore();
  P(118, 86, 10, 10, '#d7282f'); P(118, 86, 10, 2, '#e9b53f');
}

/* ================= 버튼 연결 ================= */
function toggleSettings(force) {
  const ov = $('#ovSettings');
  const open = force !== undefined ? force : ov.hidden;
  ov.hidden = !open;
  if (open) { keys.clear(); $('#btnSettingsClose').focus({ preventScroll: true }); }
  else if (dlg.buttons[0] && !isTouch()) dlg.buttons[0].focus({ preventScroll: true });
}
$('#btnStart').addEventListener('click', () => { stepIdx = 0; renderStep(); show('scrSetup'); sfx('select'); });
$('#btnSetupNext').addEventListener('click', nextStep);
$('#btnSetupBack').addEventListener('click', () => { if (stepIdx === 0) { show('scrTitle'); return; } stepIdx--; renderStep(); });
$('#btnMute').addEventListener('click', () => setMuted(!muted));
$('#btnSettings').addEventListener('click', () => toggleSettings(true));
$('#btnSettingsClose').addEventListener('click', () => toggleSettings(false));
$('#btnToTitle').addEventListener('click', () => { toggleSettings(false); closeDialog(); $('#btnFlip').hidden = true; hideFlipLayer(); $('#flipFx').hidden = true; if (state) { state.ended = true; state.scene = 'title'; } setTrack('main'); show('scrTitle'); });
$('#btnBgm').addEventListener('click', () => setBgm(!bgmOn));
$('#btnBgmHud').addEventListener('click', () => setBgm(!bgmOn));
$('#btnFlip').addEventListener('click', flipPress);
$('#optCaption').addEventListener('change', e => { opts.caption = e.target.checked; if (!opts.caption) $('#caption').hidden = true; });
$('#optDefense').addEventListener('change', e => { opts.defense = e.target.checked; });
$('#optSoft').addEventListener('change', e => { setup.soft = e.target.checked; if (state) state.soft = e.target.checked; });
$('#optSkipFamily').addEventListener('change', e => { setup.skipFamily = e.target.checked; if (state) state.skipFamily = e.target.checked; });
$('#btnBreathDone').addEventListener('keydown', e => e.stopPropagation());
$('#btnDefend').addEventListener('click', () => defense.press && defense.press());
$('#btnSkipTopic').addEventListener('click', () => { if (dlg.skip) { finishTyping(); dlg.skip(); } });
$('#btnRetry').addEventListener('click', () => startGame());
$('#btnReSetup').addEventListener('click', () => { stepIdx = 0; renderStep(); setTrack('main'); show('scrSetup'); });
window.addEventListener('resize', () => { if (!$('#scrGame').hidden) resize(); });

renderSources();
setMuted(muted);
setBgm(bgmOn);
drawTitleArt();
requestAnimationFrame(frame);
})();
