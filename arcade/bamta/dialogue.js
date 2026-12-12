export const COWORKER_LINES={
  office:['갈려고? 조심히 들어가~~'],
  hallway:['국장 화장실에 있던데 빨리 도망가~'],
  writing:[
    '잠시만요. 이 문장만 고치면 끝나요.',
    '사진 설명이 제일 오래 걸리네요. 먼저 들어가세요.',
    '저도 저장만 하고 나갈게요.',
    '아, 제목이 또 바뀌었어요. 이번엔 진짜 마지막이래요.'
  ],
  photos:[
    '두 장 중에 어떤 게 나아요? 제가 좀 더 볼게요.',
    '아직 사진 보내는 중이에요. 먼저 들어가세요.',
    '계속 모니터만 봤더니 눈이 아프네요. 얼른 퇴근하세요.',
    '내일 쓸 사진까지 정리하고 있어요. 거의 다 됐어요.'
  ],
  desk:[
    '응, 나 들었어. 먼저 가도 돼.',
    '이거 저장하고 바로 일어날 거야.',
    '오늘 진짜 길었다. 조심히 가.',
    '퇴근하고 연락해. 저녁은 먹어야지.'
  ]
};

export function nextCoworkerLine(person){
  const lines=COWORKER_LINES[person.dialogue]||COWORKER_LINES.desk;
  const index=person.talkIndex||0;person.talkIndex=(index+1)%lines.length;
  return lines[index];
}

export function newspaperReaction(person){
  if(person.boss)return '국장: 신문은 읽으라고 있는 겁니다.';
  if(person.dialogue==='hallway')return '앗, 깜짝이야. 신문 좀 내려 줘.';
  if(person.dialogue==='office'||person.dialogue==='desk')return '앗, 놀랐잖아. 신문 좀 내려 봐.';
  return '앗, 놀랐어요! 신문 좀 내려 주세요.';
}
