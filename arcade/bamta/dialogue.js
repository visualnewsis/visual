export const COWORKER_LINES={
  office:['갈려고? 조심히 들어가~~'],
  hallway:['국장 화장실에 있던데 빨리 도망가~'],
  writing:[
    '잠깐만. 이 문장만 고치면 끝이야.',
    '사진 설명이 제일 오래 걸리네. 먼저 가.',
    '저장만 하고 나도 나갈게.',
    '아, 제목 또 바뀌었어. 이번엔 진짜 마지막이래.'
  ],
  photos:[
    '이 사진 둘 중에 뭐가 나아? 아냐, 내가 더 볼게.',
    '사진 전송이 아직 안 끝났어. 먼저 가.',
    '모니터만 봤더니 눈 아프다. 너라도 얼른 퇴근해.',
    '내일 쓸 사진까지 정리하고 있어. 거의 끝났어.'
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
